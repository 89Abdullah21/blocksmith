"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { LIMITS } from "@/lib/constants";
import { isEditableFilePath } from "@/lib/files/editable";
import { applyVisualOverrides } from "@/lib/visual-editor/css";
import { applyVisualTextOverrides, MAX_VISUAL_TEXT_LENGTH } from "@/lib/visual-editor/text";
import { isVisualEditableHtmlPath } from "@/lib/visual-editor/schema";
import { validateBlock } from "@/lib/blocks/validate";
import { rateLimitUser } from "@/lib/rate-limit";
import { invalidatePublicItem } from "@/lib/cache";
import type { BlockJson, FileManifestEntry } from "@/types/database";
import type { VisualStyleRule } from "@/lib/visual-editor/types";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

const editableFileSchema = z.object({
  itemId: z.string().uuid(),
  versionId: z.string().uuid(),
  path: z.string().min(1).max(255),
});

const saveFileSchema = editableFileSchema.extend({
  content: z.string().max(LIMITS.MAX_FILE_SIZE_BYTES),
});

const saveCopySchema = saveFileSchema.extend({
  newName: z.string().trim().min(1, "A name is required.").max(LIMITS.MAX_NAME_LENGTH),
  visibility: z.enum(["private", "public"]),
});

const visualOverrideSchema = z.object({
  selector: z.string(),
  styles: z.record(z.string(), z.string()),
});

const visualTextOverrideSchema = z.object({
  selector: z.string(),
  text: z.string().max(MAX_VISUAL_TEXT_LENGTH),
});

const saveVisualSchema = editableFileSchema.extend({
  overrides: z.array(visualOverrideSchema).max(80),
  textOverrides: z.array(visualTextOverrideSchema).max(80),
});

const saveVisualCopySchema = saveVisualSchema.extend({
  newName: z.string().trim().min(1, "A name is required.").max(LIMITS.MAX_NAME_LENGTH),
  visibility: z.enum(["private", "public"]),
});

interface ItemRow {
  id: string;
  owner_id: string;
  kind: "block" | "snippet";
  slot: string | null;
  name: string;
  description: string | null;
  category_id: string | null;
  tags: string[];
  technologies: string[];
  visibility: "private" | "unlisted" | "public";
  license: string | null;
  current_version_id: string | null;
  is_builder_ready: boolean;
}

interface VersionRow {
  id: string;
  number: number;
  file_manifest: FileManifestEntry[];
  storage_prefix: string;
  block_json: BlockJson | null;
}

interface LoadedEditContext {
  item: ItemRow;
  version: VersionRow;
  manifest: FileManifestEntry[];
  entry: FileManifestEntry;
  isOwner: boolean;
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function isBlockDefinitionPath(path: string): boolean {
  return path === "block.html" || path === "index.html" || path === "block.json";
}

async function loadEditableContext(
  supabase: SupabaseServerClient,
  userId: string,
  data: { itemId: string; versionId: string; path: string },
  options: { ownerOnly?: boolean } = {},
): Promise<{ context?: LoadedEditContext; error?: string }> {
  const { data: rawItem } = await supabase
    .from("items")
    .select(
      "id, owner_id, kind, slot, name, description, category_id, tags, technologies, visibility, license, current_version_id, is_builder_ready",
    )
    .eq("id", data.itemId)
    .is("deleted_at", null)
    .maybeSingle();

  const item = rawItem as ItemRow | null;
  if (!item) return { error: "Template not found." };

  const isOwner = item.owner_id === userId;
  if (!isOwner && item.visibility === "private") {
    return { error: "You do not have access to this template." };
  }
  if (options.ownerOnly && !isOwner) {
    return {
      error:
        "Only the template owner can save changes to this template. Save your edits as a copy instead.",
    };
  }

  if (item.current_version_id !== data.versionId) {
    return {
      error: "This template has been updated since you opened it. Refresh the page and try again.",
    };
  }

  const { data: rawVersion } = await supabase
    .from("item_versions")
    .select("id, number, file_manifest, storage_prefix, block_json")
    .eq("id", data.versionId)
    .eq("item_id", data.itemId)
    .maybeSingle();

  const version = rawVersion as VersionRow | null;
  if (!version) return { error: "Version not found." };

  const manifest = Array.isArray(version.file_manifest) ? version.file_manifest : [];
  const entry = manifest.find((file) => file.path === data.path);
  if (!entry) return { error: "File not found in this version." };
  if (!isEditableFilePath(entry.path)) {
    return { error: "This file type cannot be edited as text." };
  }

  return { context: { item, version, manifest, entry, isOwner } };
}

function buildEditedManifest(
  manifest: FileManifestEntry[],
  entry: FileManifestEntry,
  bytes: Uint8Array,
): { manifest: FileManifestEntry[]; entry: FileManifestEntry } | { error: string } {
  if (bytes.byteLength > LIMITS.MAX_FILE_SIZE_BYTES) {
    return { error: "File exceeds the 2 MB limit." };
  }

  const totalSize = manifest.reduce(
    (sum, file) => sum + (file.path === entry.path ? bytes.byteLength : file.size),
    0,
  );
  if (totalSize > LIMITS.MAX_VERSION_SIZE_BYTES) {
    return { error: "The template would exceed the 15 MB total size limit." };
  }

  const updatedEntry: FileManifestEntry = {
    ...entry,
    size: bytes.byteLength,
    sha256: sha256Hex(bytes),
  };

  return {
    manifest: manifest.map((file) => (file.path === entry.path ? updatedEntry : file)),
    entry: updatedEntry,
  };
}

async function removeStoragePaths(supabase: SupabaseServerClient, paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    await supabase.storage.from("item-files").remove(paths);
  } catch {
    // Best-effort cleanup.
  }
}

async function copyVersionFiles(
  supabase: SupabaseServerClient,
  params: {
    sourcePrefix: string;
    destPrefix: string;
    manifest: FileManifestEntry[];
    editedPath: string;
    editedBytes: Uint8Array;
    editedMime: string;
  },
): Promise<string[]> {
  const uploaded: string[] = [];
  try {
    for (const file of params.manifest) {
      const destPath = `${params.destPrefix}/${file.path}`;
      let bytes: Uint8Array;

      if (file.path === params.editedPath) {
        bytes = params.editedBytes;
      } else {
        const { data, error } = await supabase.storage
          .from("item-files")
          .download(`${params.sourcePrefix}/${file.path}`);
        if (error || !data) {
          throw new Error(`Could not read "${file.path}" from storage.`);
        }
        bytes = new Uint8Array(await data.arrayBuffer());
      }

      const contentType =
        file.path === params.editedPath
          ? params.editedMime || "text/plain"
          : file.mime || "application/octet-stream";

      const { error: uploadError } = await supabase.storage
        .from("item-files")
        .upload(destPath, bytes, { contentType, upsert: true });
      if (uploadError) {
        throw new Error(`Could not save "${file.path}": ${uploadError.message}`);
      }
      uploaded.push(destPath);
    }
    return uploaded;
  } catch (error) {
    await removeStoragePaths(supabase, uploaded);
    throw error;
  }
}

async function computeBuilderReady(
  supabase: SupabaseServerClient,
  kind: string,
  manifest: FileManifestEntry[],
  prefix: string,
  fallback: boolean,
  editedPath: string,
): Promise<boolean> {
  if (kind !== "block" || !isBlockDefinitionPath(editedPath)) return fallback;

  const htmlEntry = manifest.find(
    (file) => file.path === "block.html" || file.path === "index.html",
  );
  const jsonEntry = manifest.find((file) => file.path === "block.json");
  if (!htmlEntry || !jsonEntry) return false;

  try {
    const [htmlFile, jsonFile] = await Promise.all([
      supabase.storage.from("item-files").download(`${prefix}/${htmlEntry.path}`),
      supabase.storage.from("item-files").download(`${prefix}/${jsonEntry.path}`),
    ]);
    if (!htmlFile.data || !jsonFile.data) return false;

    const blockJson = JSON.parse(await jsonFile.data.text());
    const result = validateBlock(await htmlFile.data.text(), blockJson);
    return result.valid;
  } catch {
    return false;
  }
}

export async function getItemFileContentAction(
  itemId: string,
  versionId: string,
  path: string,
): Promise<{ content?: string; mime?: string; error?: string }> {
  const parsed = editableFileSchema.safeParse({ itemId, versionId, path });
  if (!parsed.success) return { error: "Invalid file reference." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const loaded = await loadEditableContext(supabase, user.id, parsed.data);
  if (!loaded.context) return { error: loaded.error ?? "Could not open file." };
  const { version, entry } = loaded.context;

  if (entry.size > LIMITS.MAX_FILE_SIZE_BYTES) {
    return { error: "File exceeds the 2 MB edit limit." };
  }

  const { data: fileData, error: downloadError } = await supabase.storage
    .from("item-files")
    .download(`${version.storage_prefix}/${entry.path}`);
  if (downloadError || !fileData) {
    return { error: "Could not load the file from storage." };
  }

  const bytes = new Uint8Array(await fileData.arrayBuffer());
  if (bytes.byteLength > LIMITS.MAX_FILE_SIZE_BYTES) {
    return { error: "File exceeds the 2 MB edit limit." };
  }

  return {
    content: new TextDecoder().decode(bytes),
    mime: entry.mime,
  };
}

interface SaveVersionResult {
  versionId?: string;
  versionNumber?: number;
  error?: string;
}

interface SaveCopyResult {
  newItemId?: string;
  error?: string;
}

function revalidateTemplatePaths(itemId: string, extraItemId?: string): void {
  revalidatePath("/library");
  revalidatePath(`/library/${itemId}`);
  if (extraItemId) revalidatePath(`/library/${extraItemId}`);
  revalidatePath("/explore");
  revalidatePath(`/explore/${itemId}`);
  if (extraItemId) revalidatePath(`/explore/${extraItemId}`);
  revalidatePath("/dashboard");
}

async function createEditedVersion(
  supabase: SupabaseServerClient,
  userId: string,
  context: LoadedEditContext,
  content: string,
  changelog: string,
): Promise<SaveVersionResult> {
  const { item, version, manifest, entry } = context;
  const bytes = new TextEncoder().encode(content);
  const built = buildEditedManifest(manifest, entry, bytes);
  if ("error" in built) return { error: built.error };

  const { data: rawLatest } = await supabase
    .from("item_versions")
    .select("number")
    .eq("item_id", item.id)
    .order("number", { ascending: false })
    .limit(1)
    .maybeSingle();
  const latestNumber = (rawLatest as { number: number } | null)?.number ?? version.number;
  const nextNumber = latestNumber + 1;
  const newPrefix = `${userId}/${item.id}/${nextNumber}`;

  let uploaded: string[];
  try {
    uploaded = await copyVersionFiles(supabase, {
      sourcePrefix: version.storage_prefix,
      destPrefix: newPrefix,
      manifest: built.manifest,
      editedPath: entry.path,
      editedBytes: bytes,
      editedMime: entry.mime,
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not copy template files." };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any;
  const { data: newVersionData, error: insertError } = await sb
    .from("item_versions")
    .insert({
      item_id: item.id,
      number: nextNumber,
      changelog: changelog.slice(0, LIMITS.MAX_CHANGELOG_LENGTH),
      storage_prefix: newPrefix,
      file_manifest: built.manifest,
      block_json: version.block_json ?? null,
      created_by: userId,
    })
    .select("id")
    .single();

  if (insertError || !newVersionData) {
    await removeStoragePaths(supabase, uploaded);
    return { error: insertError?.message ?? "Failed to create a new version." };
  }

  const newVersionId = (newVersionData as { id: string }).id;
  const isBuilderReady = await computeBuilderReady(
    supabase,
    item.kind,
    built.manifest,
    newPrefix,
    item.is_builder_ready,
    entry.path,
  );

  const { error: updateError } = await sb
    .from("items")
    .update({ current_version_id: newVersionId, is_builder_ready: isBuilderReady })
    .eq("id", item.id)
    .eq("owner_id", userId);

  if (updateError) {
    await removeStoragePaths(supabase, uploaded);
    return { error: updateError.message };
  }

  return { versionId: newVersionId, versionNumber: nextNumber };
}

async function createEditedCopy(
  supabase: SupabaseServerClient,
  userId: string,
  context: LoadedEditContext,
  content: string,
  newName: string,
  visibility: "private" | "public",
  changelog: string,
): Promise<SaveCopyResult> {
  const { item, version, manifest, entry, isOwner } = context;
  const bytes = new TextEncoder().encode(content);
  const built = buildEditedManifest(manifest, entry, bytes);
  if ("error" in built) return { error: built.error };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any;
  const { data: newItemData, error: itemError } = await sb
    .from("items")
    .insert({
      owner_id: userId,
      kind: item.kind,
      slot: item.slot,
      name: newName,
      description: item.description,
      category_id: isOwner ? item.category_id : null,
      tags: item.tags,
      technologies: item.technologies,
      visibility,
      license: item.license,
      forked_from_item_id: item.id,
      forked_from_version_id: version.id,
      is_builder_ready: false,
    })
    .select("id")
    .single();

  if (itemError || !newItemData) {
    return { error: itemError?.message ?? "Failed to create the new template." };
  }

  const newItemId = (newItemData as { id: string }).id;
  const newPrefix = `${userId}/${newItemId}/1`;

  let uploaded: string[];
  try {
    uploaded = await copyVersionFiles(supabase, {
      sourcePrefix: version.storage_prefix,
      destPrefix: newPrefix,
      manifest: built.manifest,
      editedPath: entry.path,
      editedBytes: bytes,
      editedMime: entry.mime,
    });
  } catch (error) {
    await sb.from("items").delete().eq("id", newItemId).eq("owner_id", userId);
    return { error: error instanceof Error ? error.message : "Could not copy template files." };
  }

  const isBuilderReady = await computeBuilderReady(
    supabase,
    item.kind,
    built.manifest,
    newPrefix,
    item.is_builder_ready,
    entry.path,
  );

  const { data: newVersionData, error: versionError } = await sb
    .from("item_versions")
    .insert({
      item_id: newItemId,
      number: 1,
      changelog: changelog.slice(0, LIMITS.MAX_CHANGELOG_LENGTH),
      storage_prefix: newPrefix,
      file_manifest: built.manifest,
      block_json: version.block_json ?? null,
      created_by: userId,
    })
    .select("id")
    .single();

  if (versionError || !newVersionData) {
    await removeStoragePaths(supabase, uploaded);
    await sb.from("items").delete().eq("id", newItemId).eq("owner_id", userId);
    return { error: versionError?.message ?? "Failed to create the new template version." };
  }

  const newVersionId = (newVersionData as { id: string }).id;
  const { error: updateError } = await sb
    .from("items")
    .update({ current_version_id: newVersionId, is_builder_ready: isBuilderReady })
    .eq("id", newItemId)
    .eq("owner_id", userId);

  if (updateError) {
    await removeStoragePaths(supabase, uploaded);
    await sb.from("items").delete().eq("id", newItemId).eq("owner_id", userId);
    return { error: updateError.message };
  }

  return { newItemId };
}

export async function saveItemFileAction(
  itemId: string,
  versionId: string,
  path: string,
  content: string,
): Promise<{ versionId?: string; versionNumber?: number; error?: string }> {
  const parsed = saveFileSchema.safeParse({ itemId, versionId, path, content });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid file content." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const rateLimit = await rateLimitUser("new-version", user.id, 20);
  if (!rateLimit.allowed) {
    return { error: "Too many new versions — please wait before trying again." };
  }

  const loaded = await loadEditableContext(supabase, user.id, parsed.data, { ownerOnly: true });
  if (!loaded.context) return { error: loaded.error ?? "Could not save file." };

  const result = await createEditedVersion(
    supabase,
    user.id,
    loaded.context,
    parsed.data.content,
    `Edited ${parsed.data.path}`,
  );
  if (result.error) return result;

  if (loaded.context.item.visibility === "public") await invalidatePublicItem(itemId, user.id);
  revalidateTemplatePaths(itemId);
  return result;
}

export async function saveItemFileAsCopyAction(
  itemId: string,
  versionId: string,
  path: string,
  content: string,
  newName: string,
  visibility: "private" | "public",
): Promise<{ newItemId?: string; error?: string }> {
  const parsed = saveCopySchema.safeParse({
    itemId,
    versionId,
    path,
    content,
    newName,
    visibility,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid copy request." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const rateLimit = await rateLimitUser("new-version", user.id, 20);
  if (!rateLimit.allowed) {
    return { error: "Too many new versions — please wait before trying again." };
  }

  const loaded = await loadEditableContext(supabase, user.id, parsed.data);
  if (!loaded.context) return { error: loaded.error ?? "Could not create copy." };
  const { item } = loaded.context;

  const result = await createEditedCopy(
    supabase,
    user.id,
    loaded.context,
    parsed.data.content,
    parsed.data.newName,
    parsed.data.visibility,
    `Copy of ${item.name} with edited ${parsed.data.path}`,
  );
  if (result.error || !result.newItemId) return result;

  if (parsed.data.visibility === "public") {
    await invalidatePublicItem(result.newItemId, user.id);
  }
  revalidateTemplatePaths(itemId, result.newItemId);
  return result;
}

async function loadVisualHtmlContext(
  supabase: SupabaseServerClient,
  userId: string,
  data: { itemId: string; versionId: string; path: string },
  options: { ownerOnly?: boolean } = {},
): Promise<{ context?: LoadedEditContext; error?: string }> {
  if (!isVisualEditableHtmlPath(data.path)) {
    return { error: "Visual editing is only available for the template preview file." };
  }
  return loadEditableContext(supabase, userId, data, options);
}

async function readHtmlFile(
  supabase: SupabaseServerClient,
  context: LoadedEditContext,
): Promise<{ html?: string; error?: string }> {
  const { version, entry } = context;
  const { data: fileData, error } = await supabase.storage
    .from("item-files")
    .download(`${version.storage_prefix}/${entry.path}`);
  if (error || !fileData) return { error: "Could not load the template HTML from storage." };
  return { html: await fileData.text() };
}

function applyAllVisualEdits(
  html: string,
  overrides: VisualStyleRule[],
  textOverrides: unknown,
): { html: string } | { error: string } {
  const styled = applyVisualOverrides(html, overrides);
  if ("error" in styled) return styled;
  const withText = applyVisualTextOverrides(styled.html, textOverrides);
  if ("error" in withText) return withText;
  return withText;
}

export async function saveVisualEditsAction(
  itemId: string,
  versionId: string,
  path: string,
  overrides: VisualStyleRule[],
  textOverrides: unknown[] = [],
): Promise<{ versionId?: string; versionNumber?: number; error?: string }> {
  const parsed = saveVisualSchema.safeParse({ itemId, versionId, path, overrides, textOverrides });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid visual edit request." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const rateLimit = await rateLimitUser("new-version", user.id, 20);
  if (!rateLimit.allowed) {
    return { error: "Too many new versions — please wait before trying again." };
  }

  const loaded = await loadVisualHtmlContext(supabase, user.id, parsed.data, { ownerOnly: true });
  if (!loaded.context) return { error: loaded.error ?? "Could not save visual changes." };

  const raw = await readHtmlFile(supabase, loaded.context);
  if (raw.error || raw.html === undefined) return { error: raw.error ?? "Could not load HTML." };

  const applied = applyAllVisualEdits(raw.html, parsed.data.overrides, parsed.data.textOverrides);
  if ("error" in applied) return { error: applied.error };

  const result = await createEditedVersion(
    supabase,
    user.id,
    loaded.context,
    applied.html,
    `Updated visual styles and text in ${loaded.context.entry.path}`,
  );
  if (result.error) return result;

  if (loaded.context.item.visibility === "public") await invalidatePublicItem(itemId, user.id);
  revalidateTemplatePaths(itemId);
  return result;
}

export async function saveVisualEditsAsCopyAction(
  itemId: string,
  versionId: string,
  path: string,
  overrides: VisualStyleRule[],
  textOverrides: unknown[],
  newName: string,
  visibility: "private" | "public",
): Promise<{ newItemId?: string; error?: string }> {
  const parsed = saveVisualCopySchema.safeParse({
    itemId,
    versionId,
    path,
    overrides,
    textOverrides,
    newName,
    visibility,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid copy request." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const rateLimit = await rateLimitUser("new-version", user.id, 20);
  if (!rateLimit.allowed) {
    return { error: "Too many new versions — please wait before trying again." };
  }

  const loaded = await loadVisualHtmlContext(supabase, user.id, parsed.data);
  if (!loaded.context) return { error: loaded.error ?? "Could not create copy." };

  const raw = await readHtmlFile(supabase, loaded.context);
  if (raw.error || raw.html === undefined) return { error: raw.error ?? "Could not load HTML." };

  const applied = applyAllVisualEdits(raw.html, parsed.data.overrides, parsed.data.textOverrides);
  if ("error" in applied) return { error: applied.error };

  const result = await createEditedCopy(
    supabase,
    user.id,
    loaded.context,
    applied.html,
    parsed.data.newName,
    parsed.data.visibility,
    `Copy of ${loaded.context.item.name} with visual edits`,
  );
  if (result.error || !result.newItemId) return result;

  if (parsed.data.visibility === "public") {
    await invalidatePublicItem(result.newItemId, user.id);
  }
  revalidateTemplatePaths(itemId, result.newItemId);
  return result;
}
