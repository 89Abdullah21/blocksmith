import type { SupabaseClient } from "@supabase/supabase-js";
import { inlineLocalAssets } from "@/lib/preview/inline-assets";
import type { BlockJson, Database } from "@/types/database";

type Client = SupabaseClient<Database>;

export interface ItemFragment {
  html: string;
  blockJson: BlockJson | null;
}

export interface ItemFragmentMap {
  [versionId: string]: ItemFragment;
}

/**
 * Convert a standalone template document into a fragment that can be stacked
 * with other templates on a single page.
 *
 * Styles and scripts from the document head are kept, and the body content is
 * returned so a full `<html>` document does not nest inside the composed page.
 */
const MANAGED_VISUAL_BLOCK_RE =
  /<style\b[^>]*\bdata-bs-visual\b[^>]*>[\s\S]*?<\/style>|<script\b[^>]*\bdata-bs-visual-text\b[^>]*>[\s\S]*?<\/script>/gi;

export function extractHtmlFragment(document: string): string {
  const headMatch = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(document);
  const head = headMatch?.[1] ?? "";
  const bodyMatch = /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(document);
  const body = bodyMatch?.[1] ?? document;

  const kept: string[] = [];
  for (const match of head.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi)) {
    kept.push(match[0]);
  }
  for (const match of head.matchAll(/<link\b[^>]*>/gi)) {
    if (/\brel\s*=\s*["'][^"']*stylesheet/i.test(match[0])) kept.push(match[0]);
  }
  for (const match of head.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)) {
    kept.push(match[0]);
  }

  // Visual editor style/text blocks are appended after </html>, outside the
  // body that is kept above. Preserve them so saved edits continue to apply
  // when the template is composed into the site builder or export.
  if (bodyMatch) {
    const headStart = headMatch?.index ?? -1;
    const headEnd = headMatch ? headStart + headMatch[0].length : -1;
    const bodyStart = bodyMatch.index;
    const bodyEnd = bodyStart + bodyMatch[0].length;
    for (const match of document.matchAll(MANAGED_VISUAL_BLOCK_RE)) {
      const index = match.index ?? 0;
      const inHead = index >= headStart && index < headEnd;
      const inBody = index >= bodyStart && index < bodyEnd;
      if (!inHead && !inBody) kept.push(match[0]);
    }
  }

  return `${kept.join("\n")}\n${body}`.trim();
}

async function readBlockJson(
  supabase: Client,
  version: {
    storage_prefix: string;
    file_manifest: Array<{ path: string; mime: string; size: number }>;
    block_json: BlockJson | null;
  },
): Promise<BlockJson | null> {
  if (version.block_json && typeof version.block_json === "object") {
    return version.block_json;
  }

  const entry = version.file_manifest.find((file) => file.path === "block.json");
  if (!entry) return null;

  const { data } = await supabase.storage
    .from("item-files")
    .download(`${version.storage_prefix}/${entry.path}`);
  if (!data) return null;

  try {
    return JSON.parse(await data.text()) as BlockJson;
  } catch {
    return null;
  }
}

/**
 * Load one item version as an inline-asset-free HTML fragment.
 *
 * Access mirrors the file API: owners can use any of their own templates,
 * everyone else can only use public templates.
 */
export async function loadItemFragment(
  supabase: Client,
  itemId: string,
  options: { versionId?: string | null; viewerId: string | null },
): Promise<ItemFragment | null> {
  const { data: rawItem } = await supabase
    .from("items")
    .select("id, owner_id, visibility, current_version_id")
    .eq("id", itemId)
    .is("deleted_at", null)
    .maybeSingle();

  const item = rawItem as {
    id: string;
    owner_id: string;
    visibility: "private" | "unlisted" | "public";
    current_version_id: string | null;
  } | null;

  if (!item) return null;
  if (item.visibility === "private" && options.viewerId !== item.owner_id) return null;

  const versionId = options.versionId ?? item.current_version_id;
  if (!versionId) return null;

  const { data: rawVersion } = await supabase
    .from("item_versions")
    .select("id, item_id, storage_prefix, file_manifest, block_json")
    .eq("id", versionId)
    .eq("item_id", itemId)
    .maybeSingle();

  const version = rawVersion as {
    id: string;
    item_id: string;
    storage_prefix: string;
    file_manifest: Array<{ path: string; mime: string; size: number }>;
    block_json: BlockJson | null;
  } | null;

  if (!version) return null;

  const entry = version.file_manifest.find(
    (file) => file.path === "block.html" || file.path === "index.html",
  );
  if (!entry) return null;

  const { data: htmlFile } = await supabase.storage
    .from("item-files")
    .download(`${version.storage_prefix}/${entry.path}`);
  if (!htmlFile) return null;

  const html = await inlineLocalAssets({
    html: await htmlFile.text(),
    entryPath: entry.path,
    manifest: version.file_manifest,
    load: async (path) => {
      const { data } = await supabase.storage
        .from("item-files")
        .download(`${version.storage_prefix}/${path}`);
      return data ?? null;
    },
  });

  return {
    html: extractHtmlFragment(html),
    blockJson: await readBlockJson(supabase, version),
  };
}
