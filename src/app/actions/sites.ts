"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_THEME } from "@/lib/constants";
import type { SiteTheme, SiteSection } from "@/types/database";
import { STARTER_BLOCKS } from "@/lib/blocks/starters";

const STARTING_LAYOUTS: Record<string, Array<{ slot: string; starterSlug: string }>> = {
  blank: [],
  landing: [
    { slot: "header", starterSlug: "header-glass" },
    { slot: "hero", starterSlug: "hero-centered" },
    { slot: "features", starterSlug: "features-grid" },
    { slot: "pricing", starterSlug: "pricing-cards" },
    { slot: "testimonials", starterSlug: "testimonials-grid" },
    { slot: "cta", starterSlug: "cta-simple" },
    { slot: "footer", starterSlug: "footer-simple" },
  ],
  saas: [
    { slot: "header", starterSlug: "header-glass" },
    { slot: "hero", starterSlug: "hero-announcement" },
    { slot: "features", starterSlug: "features-alternating" },
    { slot: "features", starterSlug: "features-stats" },
    { slot: "pricing", starterSlug: "pricing-toggle" },
    { slot: "cta", starterSlug: "cta-banner" },
    { slot: "footer", starterSlug: "footer-multi-col" },
  ],
  portfolio: [
    { slot: "header", starterSlug: "header-minimal" },
    { slot: "hero", starterSlug: "hero-split" },
    { slot: "features", starterSlug: "features-icon-list" },
    { slot: "cta", starterSlug: "cta-newsletter" },
    { slot: "footer", starterSlug: "footer-simple" },
  ],
  agency: [
    { slot: "header", starterSlug: "header-glass" },
    { slot: "hero", starterSlug: "hero-dark" },
    { slot: "features", starterSlug: "features-logo-cloud" },
    { slot: "features", starterSlug: "features-grid" },
    { slot: "testimonials", starterSlug: "testimonials-marquee" },
    { slot: "cta", starterSlug: "cta-simple" },
    { slot: "footer", starterSlug: "footer-multi-col" },
  ],
};

function buildStartingSections(layout: string): SiteSection[] {
  const slots = STARTING_LAYOUTS[layout] ?? [];
  return slots.map((s, idx) => {
    const block = STARTER_BLOCKS.find((b) => b.slug === s.starterSlug);
    return {
      id: `section-${idx}`,
      slot: s.slot as SiteSection["slot"],
      itemId: `starter:${s.starterSlug}`,
      versionId: `starter:${s.starterSlug}`,
      hidden: false,
      content: block
        ? Object.fromEntries(
            block.blockJson.fields.map((f) => [f.key, "default" in f ? f.default : ""]),
          )
        : {},
    };
  });
}

const createSiteSchema = z.object({
  name: z.string().min(1).max(120),
  layout: z.enum(["blank", "landing", "saas", "portfolio", "agency"]),
});

export type CreateSiteState = { error?: string; siteId?: string };

export async function createSiteAction(
  _prev: CreateSiteState,
  formData: FormData,
): Promise<CreateSiteState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const parsed = createSiteSchema.safeParse({
    name: formData.get("name"),
    layout: formData.get("layout"),
  });
  if (!parsed.success) return { error: "Invalid input" };

  const sections = buildStartingSections(parsed.data.layout);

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
  redirect(`/sites/${(site as { id: string }).id}/builder`);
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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("sites")
    .update(patch)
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
  const site = rawSite as { id: string; theme: SiteTheme; sections: SiteSection[]; owner_id: string } | null;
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
