"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ItemVersion, FileManifestEntry } from "@/types/database";
import { validateBlock } from "@/lib/blocks/validate";
import { rateLimitUser } from "@/lib/rate-limit";
import { cacheKeys, invalidate, invalidatePublicItem } from "@/lib/cache";
import { notifyItemOwner } from "@/lib/notifications";

const publishSchema = z.object({
  itemId: z.string().uuid(),
  license: z.enum(["MIT", "Apache-2.0", "CC-BY-4.0", "view-only"]),
  visibility: z.enum(["public", "unlisted"]),
});

export type PublishState = { error?: string; warnings?: string[] };

export async function publishItemAction(
  _prev: PublishState,
  formData: FormData,
): Promise<PublishState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const rateLimit = await rateLimitUser("publish", user.id, 10);
  if (!rateLimit.allowed) return { error: "Too many publishes — please wait before trying again." };

  const parsed = publishSchema.safeParse({
    itemId: formData.get("itemId"),
    license: formData.get("license"),
    visibility: formData.get("visibility"),
  });
  if (!parsed.success) return { error: "Invalid input" };

  const { itemId, license, visibility } = parsed.data;

  // Get item + latest version
  const { data: rawItem } = await supabase
    .from("items")
    .select("id, owner_id, kind, current_version_id")
    .eq("id", itemId)
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .single();
  const item = rawItem as {
    id: string;
    owner_id: string;
    kind: string;
    current_version_id: string | null;
  } | null;
  if (!item) return { error: "Item not found" };
  if (!item.current_version_id) return { error: "Item has no version — upload files first" };

  // For blocks: validate before publishing
  const warnings: string[] = [];
  if (item.kind === "block") {
    const { data: rawVersion } = await supabase
      .from("item_versions")
      .select("file_manifest, storage_prefix")
      .eq("id", item.current_version_id)
      .single();

    const version = rawVersion as Pick<ItemVersion, "file_manifest" | "storage_prefix"> | null;
    if (version) {
      const htmlEntry = version.file_manifest.find(
        (f: FileManifestEntry) => f.path === "block.html",
      );
      const jsonEntry = version.file_manifest.find(
        (f: FileManifestEntry) => f.path === "block.json",
      );
      if (htmlEntry && jsonEntry) {
        const [htmlFile, jsonFile] = await Promise.all([
          supabase.storage
            .from("item-files")
            .download(`${version.storage_prefix}/${htmlEntry.path}`),
          supabase.storage
            .from("item-files")
            .download(`${version.storage_prefix}/${jsonEntry.path}`),
        ]);
        if (htmlFile.data && jsonFile.data) {
          let blockJson: unknown;
          try {
            blockJson = JSON.parse(await jsonFile.data.text());
          } catch {
            /* ignore */
          }
          if (blockJson) {
            const result = validateBlock(await htmlFile.data.text(), blockJson);
            if (!result.valid) {
              return {
                error: `Block fails validation and cannot be published: ${result.errors[0] ?? "Unknown error"}`,
              };
            }
            warnings.push(...result.warnings);
          }
        }
      }
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("items")
    .update({ visibility, license })
    .eq("id", itemId)
    .eq("owner_id", user.id);

  if (error) return { error: error.message };
  await invalidatePublicItem(itemId, user.id);
  revalidatePath(`/library/${itemId}`);
  revalidatePath("/explore");
  return { warnings };
}

export async function likeItemAction(
  itemId: string,
  isLiked: boolean,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const rateLimit = await rateLimitUser("like", user.id, 100);
  if (!rateLimit.allowed) return { error: "Too many likes — please wait before trying again." };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any;
  if (isLiked) {
    await sb.from("likes").delete().eq("user_id", user.id).eq("item_id", itemId);
  } else {
    const { error } = await sb.from("likes").insert({ user_id: user.id, item_id: itemId });
    if (!error) {
      await notifyItemOwner({ actorId: user.id, itemId, type: "like" });
    }
  }
  // like_count is part of the cached item detail. Feed/profile lists also show
  // counts but rely on their short TTL rather than a SCAN on every like.
  await invalidate(cacheKeys.publicItem(itemId));
  revalidatePath(`/explore/${itemId}`);
  return {};
}

export async function saveItemAction(
  itemId: string,
  versionId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const rateLimit = await rateLimitUser("save", user.id, 100);
  if (!rateLimit.allowed) return { error: "Too many saves — please wait before trying again." };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any;
  const { error } = await sb
    .from("saves")
    .upsert({ user_id: user.id, item_id: itemId, pinned_version_id: versionId });

  if (error) return { error: error.message };
  await notifyItemOwner({ actorId: user.id, itemId, type: "save" });
  // save_count is part of the cached item detail (see likeItemAction).
  await invalidate(cacheKeys.publicItem(itemId));
  revalidatePath(`/explore/${itemId}`);
  revalidatePath("/library");
  return {};
}

export async function forkItemAction(
  itemId: string,
): Promise<{ error?: string; newItemId?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const rateLimit = await rateLimitUser("fork", user.id, 20);
  if (!rateLimit.allowed) return { error: "Too many forks — please wait before trying again." };

  // Get original item
  const { data: rawItem } = await supabase
    .from("items")
    .select("id, kind, slot, name, description, tags, technologies, current_version_id")
    .eq("id", itemId)
    .single();
  const original = rawItem as {
    id: string;
    kind: string;
    slot: string | null;
    name: string;
    description: string | null;
    tags: string[];
    technologies: string[];
    current_version_id: string | null;
  } | null;
  if (!original) return { error: "Item not found" };
  if (!original.current_version_id) return { error: "Item has no version" };

  // Get original version
  const { data: rawVersion } = await supabase
    .from("item_versions")
    .select("file_manifest, storage_prefix, block_json, number")
    .eq("id", original.current_version_id)
    .single();
  const version = rawVersion as Pick<
    ItemVersion,
    "file_manifest" | "storage_prefix" | "block_json" | "number"
  > | null;
  if (!version) return { error: "Version not found" };

  // Runs as the signed-in user on purpose: RLS and the storage policies limit
  // the copy to files this user may read, and writes to their own folder.
  const serviceSupabase = supabase;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = serviceSupabase as any;

  // Create new item
  const { data: newItemData, error: itemError } = await sb
    .from("items")
    .insert({
      owner_id: user.id,
      kind: original.kind,
      slot: original.slot,
      name: `${original.name} (fork)`,
      description: original.description,
      tags: original.tags,
      technologies: original.technologies,
      visibility: "private",
      forked_from_item_id: itemId,
      forked_from_version_id: original.current_version_id,
    })
    .select("id")
    .single();

  if (itemError || !newItemData) return { error: itemError?.message ?? "Failed to create fork" };
  const newItemId = (newItemData as { id: string }).id;

  // Copy files
  const newPrefix = `${user.id}/${newItemId}/1`;
  for (const entry of version.file_manifest) {
    const srcPath = `${version.storage_prefix}/${entry.path}`;
    const destPath = `${newPrefix}/${entry.path}`;
    const { data: fileData } = await serviceSupabase.storage.from("item-files").download(srcPath);
    if (fileData) {
      await serviceSupabase.storage
        .from("item-files")
        .upload(destPath, fileData, { contentType: entry.mime, upsert: true });
    }
  }

  // Create version record
  const { data: newVersionData, error: versionError } = await sb
    .from("item_versions")
    .insert({
      item_id: newItemId,
      number: 1,
      changelog: `Forked from original`,
      storage_prefix: newPrefix,
      file_manifest: version.file_manifest,
      block_json: version.block_json ?? null,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (versionError || !newVersionData) return { error: "Failed to create version" };

  // Update item with version
  await sb
    .from("items")
    .update({ current_version_id: (newVersionData as { id: string }).id })
    .eq("id", newItemId);

  revalidatePath("/library");
  return { newItemId };
}

export async function reportItemAction(
  itemId: string,
  reason: string,
  details: string,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const rateLimit = await rateLimitUser("report", user.id, 20);
  if (!rateLimit.allowed) return { error: "Too many reports — please wait before trying again." };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("reports")
    .insert({ item_id: itemId, reporter_id: user.id, reason, details, status: "open" });

  if (error) return { error: error.message };
  return {};
}
