import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { rateLimitUser } from "@/lib/rate-limit";
import {
  buildSiteExportZip,
  checkSiteExportAccess,
  loadSiteExportTemplates,
} from "@/lib/sites/export-source";
import { enqueueSiteExport, isExportQueueEnabled } from "@/lib/queue/export-queue";
import type { SiteSection, SiteTheme } from "@/types/database";

export const runtime = "nodejs";

const sectionSchema = z.object({
  id: z.string().min(1).max(120),
  slot: z.enum([
    "header",
    "hero",
    "features",
    "pricing",
    "testimonials",
    "cta",
    "footer",
    "other",
  ]),
  itemId: z.string().min(1).max(200),
  versionId: z.string().min(1).max(200),
  hidden: z.boolean(),
  content: z.record(z.string(), z.unknown()),
  visual: z
    .object({
      styles: z.array(z.unknown()).max(80).optional(),
      texts: z.array(z.unknown()).max(80).optional(),
      links: z.array(z.unknown()).max(80).optional(),
    })
    .optional(),
});

const exportRequestSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  theme: z.record(z.string(), z.unknown()).optional(),
  sections: z.array(sectionSchema).max(60).optional(),
});

type SiteRow = {
  id: string;
  name: string;
  theme: SiteTheme;
  sections: SiteSection[];
};

function isSiteTheme(value: unknown): value is SiteTheme {
  if (!value || typeof value !== "object") return false;
  const keys = [
    "primary",
    "onPrimary",
    "surface",
    "surfaceAlt",
    "ink",
    "muted",
    "line",
    "fontHeading",
    "fontBody",
    "radius",
    "logoText",
  ];
  return keys.every((key) => typeof (value as Record<string, unknown>)[key] === "string");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ siteId: string }> },
) {
  const { siteId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rateLimit = await rateLimitUser("site-export", user.id, 10);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many exports — please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSec) } },
    );
  }

  const { data: rawSite } = await supabase
    .from("sites")
    .select("id, name, theme, sections")
    .eq("id", siteId)
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .single();

  const site = rawSite as SiteRow | null;
  if (!site) return NextResponse.json({ error: "Site not found" }, { status: 404 });

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = exportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid export request" },
      { status: 400 },
    );
  }

  const name = parsed.data.name ?? site.name;
  const sections = (parsed.data.sections ?? site.sections ?? []) as SiteSection[];
  const theme = isSiteTheme(parsed.data.theme)
    ? parsed.data.theme
    : (site.theme as SiteTheme);

  // Queue mode (EXPORT_QUEUE_ENABLED=true + Redis): check access now so bad
  // requests still fail fast, then let worker/export-worker.ts build the ZIP.
  // The worker repeats every check. Any queue error falls back to inline.
  if (isExportQueueEnabled()) {
    const access = await checkSiteExportAccess(supabase, user.id, sections);
    if (!access.ok) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    try {
      const jobId = await enqueueSiteExport({ userId: user.id, siteId, name, sections, theme });
      return NextResponse.json(
        { jobId },
        { status: 202, headers: { "Cache-Control": "private, no-store" } },
      );
    } catch (error) {
      console.warn(
        "[export] Could not enqueue the export; building it inline instead.",
        error instanceof Error ? error.message : error,
      );
    }
  }

  // Inline mode (default): build and return the ZIP in this request.
  const loaded = await loadSiteExportTemplates(supabase, user.id, sections);
  if (!loaded.ok) {
    return NextResponse.json({ error: loaded.error }, { status: loaded.status });
  }

  try {
    const { archive, filename } = await buildSiteExportZip({
      name,
      theme,
      sections,
      templates: loaded.templates,
    });

    return new NextResponse(archive, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Site export failed:", error);
    return NextResponse.json({ error: "Failed to export the site" }, { status: 500 });
  }
}
