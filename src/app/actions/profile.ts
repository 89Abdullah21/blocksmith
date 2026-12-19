"use server";

import { createClient } from "@/lib/supabase/server";
import { cacheKeys, invalidate } from "@/lib/cache";

/**
 * The settings page updates the profile row with the browser client, so it
 * calls this afterwards to drop the cached public profile (src/lib/cache.ts)
 * under both the current and, after a rename, the previous username, plus the
 * cached details of the user's public items (they show the author's name).
 */
export async function invalidateProfileCacheAction(
  previousUsername?: string | null,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { data } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();
  const currentUsername = (data as { username: string } | null)?.username;

  const usernames = [currentUsername, previousUsername]
    .filter((value): value is string => typeof value === "string" && value.length > 0)
    .map((value) => value.slice(0, 100));

  // Cached public item details embed the author's name and avatar.
  const { data: rawItems } = await supabase
    .from("items")
    .select("id")
    .eq("owner_id", user.id)
    .eq("visibility", "public")
    .is("deleted_at", null)
    .limit(500);
  const itemKeys = ((rawItems ?? []) as { id: string }[]).map((item) =>
    cacheKeys.publicItem(item.id),
  );

  await invalidate(...new Set(usernames.map(cacheKeys.profile)), ...itemKeys);
  return {};
}
