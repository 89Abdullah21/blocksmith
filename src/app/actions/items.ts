"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ALLOWED_EXTENSIONS, LIMITS } from "@/lib/constants";
import { validateBlock } from "@/lib/blocks/validate";
import { rateLimitUser } from "@/lib/rate-limit";
import { invalidatePublicItem } from "@/lib/cache";
import type { ItemKind, BlockSlot, ItemVisibility, FileManifestEntry } from "@/types/database";

const uploadedFileSchema = z.object({
  path: z.string().min(1).max(255),
  size: z.number().int().nonnegative(),
  mime: z.string().min(1).max(120),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});

const createItemSchema = z.object({
  itemId: z.string().uuid(),
  name: z.string().min(1).max(LIMITS.MAX_NAME_LENGTH),
  description: z.string().max(LIMITS.MAX_DESCRIPTION_LENGTH).optional(),
  kind: z.enum(["block", "snippet"]),
  slot: z
    .enum(["header", "hero", "features", "pricing", "testimonials", "cta", "footer", "other"])
    .optional(),
  categoryId: z.string().uuid().optional(),
  tags: z.array(z.string().max(30)).max(10).optional(),
  technologies: z.array(z.string()).optional(),
  visibility: z.enum(["private", "unlisted", "public"]).default("private"),
  changelog: z.string().min(1).max(LIMITS.MAX_CHANGELOG_LENGTH),
  files: z.array(uploadedFileSchema).min(1).max(LIMITS.MAX_FILES_PER_VERSION),
});

function extensionOf(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".env.example")) return ".env.example";
  const index = lower.lastIndexOf(".");
  return index >= 0 ? lower.slice(index) : "";
}

function isSafeRelativePath(path: string): boolean {
  if (!path || path.startsWith("/") || path.includes("\\") || path.includes("\0")) return false;
  return path.split("/").every((part) => part.length > 0 && part !== "." && part !== "..");
}

export type CreateItemState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  itemId?: string;
};

export async function createItemAction(
  _prevState: CreateItemState,
  formData: FormData,
): Promise<CreateItemState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const rateLimit = await rateLimitUser("upload", user.id, 20);
  if (!rateLimit.allowed) return { error: "Too many uploads — please wait before trying again." };

  const rawTags = formData.get("tags");
  const rawTechnologies = formData.get("technologies");

  let files: unknown;
  try {
    files = JSON.parse((formData.get("files") as string) || "[]");
  } catch {
    return { fieldErrors: { files: ["The uploaded file list is invalid."] } };
  }

  const parsed = createItemSchema.safeParse({
    itemId: formData.get("itemId"),
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    kind: formData.get("kind"),
    slot: formData.get("slot") || undefined,
    categoryId: formData.get("categoryId") || undefined,
    tags: rawTags ? JSON.parse(rawTags as string) : [],
    technologies: rawTechnologies ? JSON.parse(rawTechnologies as string) : [],
    visibility: formData.get("visibility") || "private",
    changelog: formData.get("changelog"),
    files,
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]> };
  }

  const data = parsed.data;
  const itemId = data.itemId;
  const userId = user.id;
  const storagePrefix = `${userId}/${itemId}/1`;

  const fileErrors: string[] = [];
  let totalSize = 0;
  for (const file of data.files) {
    if (!isSafeRelativePath(file.path)) {
      fileErrors.push(`${file.path}: invalid path`);
      continue;
    }
    if (!ALLOWED_EXTENSIONS.has(extensionOf(file.path))) {
      fileErrors.push(`${file.path}: file type is not allowed`);
      continue;
    }
    if (file.size > LIMITS.MAX_FILE_SIZE_BYTES) {
      fileErrors.push(`${file.path}: exceeds the 2 MB limit`);
      continue;
    }
    totalSize += file.size;
  }
  if (totalSize > LIMITS.MAX_VERSION_SIZE_BYTES) {
    fileErrors.push("The combined upload exceeds the 15 MB version limit.");
  }
  if (fileErrors.length > 0) {
    return { fieldErrors: { files: fileErrors } };
  }

  const manifest: FileManifestEntry[] = data.files.map((file) => ({
    path: file.path,
    size: file.size,
    sha256: file.sha256,
    mime: file.mime,
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any;

  async function rollback() {
    await sb.from("items").delete().eq("id", itemId).eq("owner_id", userId);
    await supabase.storage
      .from("item-files")
      .remove(manifest.map((file) => `${storagePrefix}/${file.path}`));
  }

  const { error: itemError } = await sb.from("items").insert({
    id: itemId,
    owner_id: userId,
    kind: data.kind as ItemKind,
    slot: (data.slot as BlockSlot) ?? null,
    name: data.name,
    description: data.description ?? null,
    category_id: data.categoryId ?? null,
    tags: data.tags ?? [],
    technologies: data.technologies ?? [],
    visibility: data.visibility as ItemVisibility,
  });

  if (itemError) {
    return { error: itemError.message };
  }

  const { data: version, error: versionError } = await sb
    .from("item_versions")
    .insert({
      item_id: itemId,
      number: 1,
      changelog: data.changelog,
      storage_prefix: storagePrefix,
      file_manifest: manifest,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (versionError || !version) {
    await rollback();
    return { error: versionError?.message ?? "Failed to save the uploaded files" };
  }

  const versionId = (version as { id: string }).id;

  const { error: updateError } = await sb
    .from("items")
    .update({ current_version_id: versionId })
    .eq("id", itemId)
    .eq("owner_id", user.id);

  if (updateError) {
    await rollback();
    return { error: updateError.message };
  }

  // Mark builder-ready straight away when the upload includes valid block files.
  const htmlEntry = manifest.find(
    (file) => file.path === "block.html" || file.path === "index.html",
  );
  const jsonEntry = manifest.find((file) => file.path === "block.json");
  if (htmlEntry && jsonEntry) {
    const [htmlFile, jsonFile] = await Promise.all([
      supabase.storage.from("item-files").download(`${storagePrefix}/${htmlEntry.path}`),
      supabase.storage.from("item-files").download(`${storagePrefix}/${jsonEntry.path}`),
    ]);
    if (htmlFile.data && jsonFile.data) {
      try {
        const blockJson = JSON.parse(await jsonFile.data.text());
        const result = validateBlock(await htmlFile.data.text(), blockJson);
        if (result.valid) {
          await sb
            .from("items")
            .update({ is_builder_ready: true })
            .eq("id", itemId)
            .eq("owner_id", user.id);
        }
      } catch {
        // Ignore malformed block metadata; the item is still created.
      }
    }
  }

  if (data.visibility === "public") await invalidatePublicItem(itemId, userId);
  revalidatePath("/library");
  revalidatePath("/dashboard");
  revalidatePath("/explore");

  return { itemId };
}

export async function deleteItemAction(itemId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  // Soft delete
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("items")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", itemId)
    .eq("owner_id", user.id);

  if (error) return { error: error.message };
  await invalidatePublicItem(itemId, user.id);
  revalidatePath("/library");
  revalidatePath("/dashboard");
  return {};
}

export async function toggleFavoriteAction(
  itemId: string,
  isFavorite: boolean,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any;
  if (isFavorite) {
    await sb.from("favorites").delete().eq("user_id", user.id).eq("item_id", itemId);
  } else {
    await sb.from("favorites").insert({ user_id: user.id, item_id: itemId });
  }
  revalidatePath(`/library/${itemId}`);
  revalidatePath("/library");
  return {};
}
