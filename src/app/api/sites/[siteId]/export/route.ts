import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { buildSiteExport } from "@/lib/sites/export";
import type { ExportTemplateVersion } from "@/lib/sites/export";
import type { BlockJson, FileManifestEntry, SiteSection, SiteTheme } from "@/types/database";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    })
    .optional(),
});

const exportRequestSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  theme: z.record(z.string(), z.unknown()).optional(),
  sections: z.array(sectionSchema).max(60).optional(),
});

type ItemAccessRow = {
  id: string;
  owner_id: string;
  visibility: "private" | "unlisted" | "public";
};

type VersionRow = {
  id: string;
  item_id: string;
  storage_prefix: string;
  file_manifest: FileManifestEntry[];
  block_json: BlockJson | null;
};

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

async function loadTemplateVersion(
  supabase: Awaited<ReturnType<typeof createClient>>,
  version: VersionRow,
): Promise<ExportTemplateVersion> {
  const manifest = Array.isArray(version.file_manifest) ? version.file_manifest : [];
  const files = new Map<string, Uint8Array>();

  await Promise.all(
    manifest.map(async (entry) => {
      const { data } = await supabase.storage
        .from("item-files")
        .download(`${version.storage_prefix}/${entry.path}`);
      if (!data) return;
      files.set(entry.path, new Uint8Array(await data.arrayBuffer()));
    }),
  );

  const entry = manifest.find(
    (file) => file.path === "block.html" || file.path === "index.html",
  );

  let blockJson: BlockJson | null =
    version.block_json && typeof version.block_json === "object" ? version.block_json : null;
  if (!blockJson) {
    const blockJsonBytes = files.get("block.json");
    if (blockJsonBytes) {
      try {
        blockJson = JSON.parse(new TextDecoder().decode(blockJsonBytes)) as BlockJson;
      } catch {
        // Ignore malformed block metadata.
      }
    }
  }

  return {
    entryPath: entry?.path ?? null,
    files,
    manifest,
    blockJson,
  };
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

  const templateSections = sections.filter(
    (section) => !section.versionId.startsWith("starter:"),
  );

  for (const section of templateSections) {
    if (!UUID_RE.test(section.itemId) || !UUID_RE.test(section.versionId)) {
      return NextResponse.json({ error: "Invalid template reference" }, { status: 400 });
    }
  }

  const itemIds = [...new Set(templateSections.map((section) => section.itemId))];
  const items = new Map<string, ItemAccessRow>();

  if (itemIds.length > 0) {
    const { data: rawItems } = await supabase
      .from("items")
      .select("id, owner_id, visibility")
      .in("id", itemIds)
      .is("deleted_at", null);

    for (const item of (rawItems ?? []) as ItemAccessRow[]) {
      const accessible = item.owner_id === user.id || item.visibility !== "private";
      if (!accessible) {
        return NextResponse.json(
          { error: "You do not have access to one of the selected templates." },
          { status: 403 },
        );
      }
      items.set(item.id, item);
    }
  }

  const versionIds = [...new Set(templateSections.map((section) => section.versionId))];
  const versionsByItem = new Map<string, VersionRow>();

  if (versionIds.length > 0) {
    const { data: rawVersions } = await supabase
      .from("item_versions")
      .select("id, item_id, storage_prefix, file_manifest, block_json")
      .in("id", versionIds);

    for (const version of (rawVersions ?? []) as VersionRow[]) {
      versionsByItem.set(`${version.item_id}:${version.id}`, version);
    }
  }

  const templates: Record<string, ExportTemplateVersion> = {};
  const usedVersionIds = new Set<string>();

  for (const section of templateSections) {
    if (!items.has(section.itemId)) continue;
    if (usedVersionIds.has(section.versionId)) continue;
    const version = versionsByItem.get(`${section.itemId}:${section.versionId}`);
    if (!version) continue;

    usedVersionIds.add(section.versionId);
    templates[section.versionId] = await loadTemplateVersion(supabase, version);
  }

  try {
    const bundle = await buildSiteExport({ name, theme, sections, templates });
    const zip = new JSZip();
    for (const [filePath, content] of bundle.files) {
      zip.file(filePath, content);
    }

    const archive = await zip.generateAsync({ type: "arraybuffer" });
    const slug =
      name
        .replace(/[^a-z0-9]+/gi, "-")
        .replace(/^-+|-+$/g, "")
        .toLowerCase() || "site";

    return new NextResponse(archive, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${slug}.zip"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Site export failed:", error);
    return NextResponse.json({ error: "Failed to export the site" }, { status: 500 });
  }
}
