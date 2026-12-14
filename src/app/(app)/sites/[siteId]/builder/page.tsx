import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SiteBuilder } from "@/components/builder/site-builder";
import { loadItemFragment } from "@/lib/preview/item-fragment";
import type { SiteFragmentMap } from "@/lib/sites/render-page";
import type { Site, SiteTheme, SiteSection } from "@/types/database";

type SiteRow = Pick<Site, "id" | "name" | "theme" | "sections" | "current_version_id">;

export default async function BuilderPage({ params }: { params: Promise<{ siteId: string }> }) {
  const { siteId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: rawSite } = await supabase
    .from("sites")
    .select("id, name, theme, sections, current_version_id")
    .eq("id", siteId)
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .single();

  const site = rawSite as SiteRow | null;
  if (!site) notFound();

  // Templates from the database are stored as references, so their HTML is
  // loaded once on the server and handed to the client builder.
  const fragments: SiteFragmentMap = {};
  const sectionNames: Record<string, string> = {};
  const templateSections = (site.sections ?? []).filter(
    (section) => !section.versionId.startsWith("starter:"),
  );
  await Promise.all(
    templateSections.map(async (section) => {
      const fragment = await loadItemFragment(supabase, section.itemId, {
        versionId: section.versionId,
        viewerId: user.id,
      });
      if (fragment) fragments[section.versionId] = fragment;
    }),
  );

  const itemIds = [...new Set(templateSections.map((section) => section.itemId))];
  if (itemIds.length > 0) {
    const { data: rawItems } = await supabase.from("items").select("id, name").in("id", itemIds);
    for (const item of (rawItems ?? []) as Array<{ id: string; name: string }>) {
      sectionNames[item.id] = item.name;
    }
  }

  return (
    <SiteBuilder
      siteId={site.id}
      initialName={site.name}
      initialTheme={site.theme as SiteTheme}
      initialSections={site.sections as SiteSection[]}
      initialFragments={fragments}
      sectionNames={sectionNames}
    />
  );
}
