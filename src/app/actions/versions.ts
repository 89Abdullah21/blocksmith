"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ItemVersion, FileManifestEntry } from "@/types/database";
import { validateBlock } from "@/lib/blocks/validate";
import { rateLimitUser } from "@/lib/rate-limit";
import { invalidatePublicItem } from "@/lib/cache";


export async function restoreVersionAction(
  itemId: string,
  versionId: string,
): Promise<{ error?: string; newVersionId?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const rateLimit = await rateLimitUser("new-version", user.id, 20);
  if (!rateLimit.allowed) {
    return { error: "Too many new versions — please wait before trying again." };
  }

  // Verify ownership
  const { data: rawItem } = await supabase
    .from("items")
    .select("id, owner_id, current_version_id")
    .eq("id", itemId)
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .single();
  const item = rawItem as { id: string; owner_id: string; current_version_id: string | null } | null;
  if (!item) return { error: "Item not found" };

  // Get the version to restore
  const { data: rawVersion } = await supabase
    .from("item_versions")
    .select("id, number, file_manifest, storage_prefix, block_json")
    .eq("id", versionId)
    .eq("item_id", itemId)
    .single();
  const version = rawVersion as Pick<ItemVersion, "id" | "number" | "file_manifest" | "storage_prefix" | "block_json"> | null;
  if (!version) return { error: "Version not found" };

  // Get current max version number
  const { data: rawLatest } = await supabase
    .from("item_versions")
    .select("number")
    .eq("item_id", itemId)
    .order("number", { ascending: false })
    .limit(1)
    .single();
  const latest = rawLatest as { number: number } | null;
  const nextNumber = (latest?.number ?? 0) + 1;

  // Create new storage prefix for the restored version
  const newPrefix = `${user.id}/${itemId}/${nextNumber}`;
  // Runs as the signed-in owner on purpose: RLS and the storage policies keep
  // the copy inside files this user may read and their own folder.
  const serviceSupabase = supabase;

  // Copy files from old prefix to new prefix
  for (const entry of version.file_manifest) {
    const srcPath = `${version.storage_prefix}/${entry.path}`;
    const destPath = `${newPrefix}/${entry.path}`;
    const { data: fileData } = await serviceSupabase.storage
      .from("item-files")
      .download(srcPath);
    if (fileData) {
      await serviceSupabase.storage
        .from("item-files")
        .upload(destPath, fileData, { contentType: entry.mime, upsert: true });
    }
  }

  // Insert new version record
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = serviceSupabase as any;
  const { data: newVersionData, error: insertError } = await sb
    .from("item_versions")
    .insert({
      item_id: itemId,
      number: nextNumber,
      changelog: `Restored from version ${version.number}`,
      storage_prefix: newPrefix,
      file_manifest: version.file_manifest,
      block_json: version.block_json ?? null,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (insertError || !newVersionData) {
    return { error: insertError?.message ?? "Failed to create restore version" };
  }

  const newVersionId = (newVersionData as { id: string }).id;

  // Update item's current_version_id
  await sb
    .from("items")
    .update({ current_version_id: newVersionId })
    .eq("id", itemId)
    .eq("owner_id", user.id);

  await invalidatePublicItem(itemId, user.id);
  revalidatePath(`/library/${itemId}`);
  return { newVersionId };
}

export async function checkBuilderReadyAction(
  itemId: string,
  versionId: string,
): Promise<{ error?: string; isReady: boolean; issues: string[] }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated", isReady: false, issues: [] };

  const { data: rawVersion } = await supabase
    .from("item_versions")
    .select("file_manifest, storage_prefix, block_json")
    .eq("id", versionId)
    .eq("item_id", itemId)
    .single();

  const version = rawVersion as Pick<ItemVersion, "file_manifest" | "storage_prefix" | "block_json"> | null;
  if (!version) return { error: "Version not found", isReady: false, issues: [] };

  const htmlEntry = version.file_manifest.find(
    (f: FileManifestEntry) => f.path === "block.html",
  );
  const jsonEntry = version.file_manifest.find(
    (f: FileManifestEntry) => f.path === "block.json",
  );

  if (!htmlEntry || !jsonEntry) {
    const missing = [];
    if (!htmlEntry) missing.push("Missing block.html");
    if (!jsonEntry) missing.push("Missing block.json");
    return { isReady: false, issues: missing };
  }

  const [htmlFile, jsonFile] = await Promise.all([
    supabase.storage
      .from("item-files")
      .download(`${version.storage_prefix}/${htmlEntry.path}`),
    supabase.storage
      .from("item-files")
      .download(`${version.storage_prefix}/${jsonEntry.path}`),
  ]);

  if (!htmlFile.data || !jsonFile.data) {
    return { isReady: false, issues: ["Could not read block files"] };
  }

  let blockJson: unknown;
  try {
    blockJson = JSON.parse(await jsonFile.data.text());
  } catch {
    return { isReady: false, issues: ["block.json is not valid JSON"] };
  }

  const htmlContent = await htmlFile.data.text();
  const result = validateBlock(htmlContent, blockJson);

  if (result.valid) {
    // Mark as builder-ready
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase as any)
      .from("items")
      .update({ is_builder_ready: true })
      .eq("id", itemId)
      .eq("owner_id", user.id);
    await invalidatePublicItem(itemId, user.id);
    revalidatePath(`/library/${itemId}`);
    return { isReady: true, issues: result.warnings };
  }

  return { isReady: false, issues: result.errors };
}
