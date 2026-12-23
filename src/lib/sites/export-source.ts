import type { SupabaseClient } from "@supabase/supabase-js";
import JSZip from "jszip";
import { buildSiteExport } from "@/lib/sites/export";
import type { ExportTemplateVersion } from "@/lib/sites/export";
import { loadGoogleFonts } from "@/lib/sites/export-fonts";
import type {
  BlockJson,
  Database,
  FileManifestEntry,
  SiteSection,
  SiteTheme,
} from "@/types/database";

/**
 * Loads everything a site export needs from Supabase and builds the ZIP.
 * Shared by POST /api/sites/[siteId]/export (inline mode, user client) and
 * worker/export-worker.ts (queue mode, service-role client). Takes the client
 * as a parameter and never touches next/headers, so it runs outside Next.js.
 */

// The server (cookie) client and a plain supabase-js client have slightly
// different generic parameters; only these query shapes are used here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ExportClient = SupabaseClient<Database, any, any>;

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ItemAccessRow = {
  id: string;
  owner_id: string;
  visibility: "private" | "unlisted" | "public";
  is_starter?: boolean | null;
};

type VersionRow = {
  id: string;
  item_id: string;
  storage_prefix: string;
  file_manifest: FileManifestEntry[];
  block_json: BlockJson | null;
};

export interface SiteExportLoadOptions {
  /**
   * Set when `supabase` is a service-role client (the worker). RLS is bypassed
   * there, so this re-applies in code what RLS gives the route for free:
   *   - items: the same read rule as public.can_read_item();
   *   - storage: only files under the item's own `{owner_id}/{item_id}/`
   *     folder, with safe relative paths (version rows are owner-written, so a
   *     crafted storage_prefix could otherwise point at someone else's files).
   */
  serviceRole?: boolean;
}

type ExportAccessError = { ok: false; status: 400 | 403; error: string };

export type SiteExportAccessResult =
  | { ok: true; templateSections: SiteSection[]; items: Map<string, ItemAccessRow> }
  | ExportAccessError;

export type SiteExportTemplatesResult =
  { ok: true; templates: Record<string, ExportTemplateVersion> } | ExportAccessError;

function isSafeRelativePath(path: string): boolean {
  if (!path || path.startsWith("/") || path.includes("\\") || path.includes("\0")) return false;
  return path.split("/").every((part) => part.length > 0 && part !== "." && part !== "..");
}

function isOwnStoragePrefix(version: VersionRow, item: ItemAccessRow): boolean {
  const prefix = `${item.owner_id}/${item.id}/`;
  return (
    version.storage_prefix.startsWith(prefix) &&
    isSafeRelativePath(version.storage_prefix.slice(prefix.length))
  );
}

async function loadTemplateVersion(
  supabase: ExportClient,
  version: VersionRow,
  options: SiteExportLoadOptions,
): Promise<ExportTemplateVersion> {
  const allEntries = Array.isArray(version.file_manifest) ? version.file_manifest : [];
  const manifest = options.serviceRole
    ? allEntries.filter((entry) => isSafeRelativePath(entry.path))
    : allEntries;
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

  const entry = manifest.find((file) => file.path === "block.html" || file.path === "index.html");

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

/**
 * Validates the template references in `sections` and checks that every
 * referenced item is owned by `userId` or not private. One query, no file
 * downloads: the route runs it before enqueueing so errors come back at once.
 */
export async function checkSiteExportAccess(
  supabase: ExportClient,
  userId: string,
  sections: SiteSection[],
  options: SiteExportLoadOptions = {},
): Promise<SiteExportAccessResult> {
  const templateSections = sections.filter((section) => !section.versionId.startsWith("starter:"));

  for (const section of templateSections) {
    if (!UUID_RE.test(section.itemId) || !UUID_RE.test(section.versionId)) {
      return { ok: false, status: 400, error: "Invalid template reference" };
    }
  }

  const itemIds = [...new Set(templateSections.map((section) => section.itemId))];
  const items = new Map<string, ItemAccessRow>();

  if (itemIds.length > 0) {
    const { data: rawItems } = await supabase
      .from("items")
      .select(
        options.serviceRole ? "id, owner_id, visibility, is_starter" : "id, owner_id, visibility",
      )
      .in("id", itemIds)
      .is("deleted_at", null);

    for (const item of (rawItems ?? []) as unknown as ItemAccessRow[]) {
      // Service role sees every row: skip what RLS would have hidden from this
      // user (public.can_read_item), exactly as the user client would.
      if (
        options.serviceRole &&
        !(item.owner_id === userId || item.visibility !== "private" || item.is_starter === true)
      ) {
        continue;
      }

      const accessible = item.owner_id === userId || item.visibility !== "private";
      if (!accessible) {
        return {
          ok: false,
          status: 403,
          error: "You do not have access to one of the selected templates.",
        };
      }
      items.set(item.id, item);
    }
  }

  return { ok: true, templateSections, items };
}

/**
 * Resolves the template files referenced by `sections` after the same access
 * check as checkSiteExportAccess (same rules as before the queue existed).
 */
export async function loadSiteExportTemplates(
  supabase: ExportClient,
  userId: string,
  sections: SiteSection[],
  options: SiteExportLoadOptions = {},
): Promise<SiteExportTemplatesResult> {
  const access = await checkSiteExportAccess(supabase, userId, sections, options);
  if (!access.ok) return access;
  const { templateSections, items } = access;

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
    const item = items.get(section.itemId);
    if (!item) continue;
    if (usedVersionIds.has(section.versionId)) continue;
    const version = versionsByItem.get(`${section.itemId}:${section.versionId}`);
    if (!version) continue;
    if (options.serviceRole && !isOwnStoragePrefix(version, item)) continue;

    usedVersionIds.add(section.versionId);
    templates[section.versionId] = await loadTemplateVersion(supabase, version, options);
  }

  return { ok: true, templates };
}

export interface SiteExportArchive {
  archive: ArrayBuffer;
  filename: string;
}

/** Compiles the site (Tailwind + merged assets) and zips it. */
export async function buildSiteExportZip(input: {
  name: string;
  theme: SiteTheme;
  sections: SiteSection[];
  templates: Record<string, ExportTemplateVersion>;
}): Promise<SiteExportArchive> {
  const bundle = await buildSiteExport({ fontLoader: loadGoogleFonts, ...input });
  const zip = new JSZip();
  for (const [filePath, content] of bundle.files) {
    zip.file(filePath, content);
  }

  const archive = await zip.generateAsync({ type: "arraybuffer" });
  const slug =
    input.name
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "site";

  return { archive, filename: `${slug}.zip` };
}
