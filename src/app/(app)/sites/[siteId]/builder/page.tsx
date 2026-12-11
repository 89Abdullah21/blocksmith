import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SiteBuilder } from "@/components/builder/site-builder";
import type { Site, SiteTheme, SiteSection } from "@/types/database";

type SiteRow = Pick<Site, "id" | "name" | "theme" | "sections" | "current_version_id">;

export default async function BuilderPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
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

  return (
    <SiteBuilder
      siteId={site.id}
      initialName={site.name}
      initialTheme={site.theme as SiteTheme}
      initialSections={site.sections as SiteSection[]}
    />
  );
}
