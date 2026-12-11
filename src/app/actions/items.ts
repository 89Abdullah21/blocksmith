"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { LIMITS } from "@/lib/constants";
import type { ItemKind, BlockSlot, ItemVisibility } from "@/types/database";

const createItemSchema = z.object({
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
});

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

  const rawTags = formData.get("tags");
  const rawTechnologies = formData.get("technologies");

  const parsed = createItemSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    kind: formData.get("kind"),
    slot: formData.get("slot") || undefined,
    categoryId: formData.get("categoryId") || undefined,
    tags: rawTags ? JSON.parse(rawTags as string) : [],
    technologies: rawTechnologies ? JSON.parse(rawTechnologies as string) : [],
    visibility: formData.get("visibility") || "private",
    changelog: formData.get("changelog"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]> };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: item, error: itemError } = await (supabase as any)
    .from("items")
    .insert({
      owner_id: user.id,
      kind: parsed.data.kind as ItemKind,
      slot: (parsed.data.slot as BlockSlot) ?? null,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      category_id: parsed.data.categoryId ?? null,
      tags: parsed.data.tags ?? [],
      technologies: parsed.data.technologies ?? [],
      visibility: parsed.data.visibility as ItemVisibility,
    })
    .select("id")
    .single();

  if (itemError || !item) {
    return { error: itemError?.message ?? "Failed to create item" };
  }

  const itemId = (item as { id: string }).id;
  revalidatePath("/library");
  revalidatePath("/dashboard");
  redirect(`/library/${itemId}`);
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
