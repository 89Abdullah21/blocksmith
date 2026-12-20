"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_THEME } from "@/lib/constants";
import { sanitizeSiteVisualOverrides } from "@/lib/sites/visual";
import type { SiteTheme, SiteSection } from "@/types/database";

const visualInputSchema = z
  .object({
    styles: z.array(z.unknown()).max(80).optional(),
    texts: z.array(z.unknown()).max(80).optional(),
    links: z.array(z.unknown()).max(80).optional(),
  })
  .optional();

const templateSectionSchema = z.object({
  itemId: z.string().uuid(),
  versionId: z.string().uuid(),
  visual: visualInputSchema,
});

const createFromTemplatesSchema = z.object({
  name: z.string().trim().min(1).max(120),
  sections: z.array(templateSectionSchema).min(1, "Add at least one template").max(60),
});

export type CreateSiteFromTemplatesState = { error?: string; siteId?: string };

/**
 * Create a site from an ordered list of library/community templates.
 *
 * Only the item and version IDs are trusted from the client. Slot names and
 * versions are re-read from the database so a crafted payload cannot reference
 * a template the caller is not allowed to use.
 */
export async function createSiteFromTemplatesAction(
  input: unknown,
): Promise<CreateSiteFromTemplatesState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const parsed = createFromTemplatesSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid site data" };
  }

  const uniqueIds = [...new Set(parsed.data.sections.map((section) => section.itemId))];
  const { data: rawItems, error: itemsError } = await supabase
    .from("items")
    .select("id, owner_id, visibility, slot, current_version_id")
    .in("id", uniqueIds)
    .is("deleted_at", null);

  if (itemsError) return { error: itemsError.message };

  const items = (rawItems ?? []) as Array<{
    id: string;
    owner_id: string;
    visibility: "private" | "unlisted" | "public";
    slot: SiteSection["slot"] | null;
    current_version_id: string | null;
  }>;
  const byId = new Map(items.map((item) => [item.id, item]));

  const sections: SiteSection[] = [];
  for (const [index, requested] of parsed.data.sections.entries()) {
    const item = byId.get(requested.itemId);
    if (!item || !item.current_version_id) {
      return { error: "One of the selected templates is no longer available." };
    }

    const canUse =
      item.owner_id === user.id || item.visibility === "public" || item.visibility === "unlisted";
    if (!canUse) {
      return { error: "You do not have access to one of the selected templates." };
    }

    const visualResult = sanitizeSiteVisualOverrides(requested.visual);
    if ("error" in visualResult) return { error: visualResult.error };

    const section: SiteSection = {
      id: `section-${index}`,
      slot: item.slot ?? "other",
      itemId: item.id,
      versionId: item.current_version_id,
      hidden: false,
      content: {},
    };
    if (visualResult.visual) section.visual = visualResult.visual;
    sections.push(section);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: site, error } = await (supabase as any)
    .from("sites")
    .insert({
      owner_id: user.id,
      name: parsed.data.name,
      theme: DEFAULT_THEME as unknown as SiteTheme,
      sections,
    })
    .select("id")
    .single();

  if (error || !site) return { error: error?.message ?? "Failed to create site" };

  revalidatePath("/sites");
  return { siteId: (site as { id: string }).id };
}

export async function deleteSiteAction(siteId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("sites")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", siteId)
    .eq("owner_id", user.id);

  if (error) return { error: error.message };
  revalidatePath("/sites");
  return {};
}

export async function saveSiteAction(
  siteId: string,
  patch: { name?: string; theme?: SiteTheme; sections?: SiteSection[] },
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  let nextPatch = patch;
  if (patch.sections) {
    const sanitizedSections: SiteSection[] = [];
    for (const section of patch.sections) {
      const visualResult = sanitizeSiteVisualOverrides(section.visual);
      if ("error" in visualResult) return { error: visualResult.error };
      const cleaned: SiteSection = { ...section };
      if (visualResult.visual) cleaned.visual = visualResult.visual;
      else delete cleaned.visual;
      sanitizedSections.push(cleaned);
    }
    nextPatch = { ...patch, sections: sanitizedSections };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("sites")
    .update(nextPatch)
    .eq("id", siteId)
    .eq("owner_id", user.id);

  if (error) return { error: error.message };
  revalidatePath(`/sites/${siteId}/builder`);
  return {};
}

export async function saveSiteVersionAction(
  siteId: string,
  changelog: string,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { data: rawSite } = await supabase
    .from("sites")
    .select("id, theme, sections, owner_id")
    .eq("id", siteId)
    .eq("owner_id", user.id)
    .single();
  const site = rawSite as {
    id: string;
    theme: SiteTheme;
    sections: SiteSection[];
    owner_id: string;
  } | null;
  if (!site) return { error: "Site not found" };

  const { data: rawLatest } = await supabase
    .from("site_versions")
    .select("number")
    .eq("site_id", siteId)
    .order("number", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextNumber = ((rawLatest as { number: number } | null)?.number ?? 0) + 1;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any;
  const { data: version, error: versionError } = await sb
    .from("site_versions")
    .insert({
      site_id: siteId,
      number: nextNumber,
      changelog,
      theme: site.theme,
      sections: site.sections,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (versionError || !version) return { error: versionError?.message ?? "Failed to save version" };

  await sb
    .from("sites")
    .update({ current_version_id: (version as { id: string }).id })
    .eq("id", siteId)
    .eq("owner_id", user.id);

  revalidatePath(`/sites/${siteId}/builder`);
  return {};
}
