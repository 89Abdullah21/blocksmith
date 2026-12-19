"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { invalidatePublicItem } from "@/lib/cache";

export async function moderateReportAction(
  reportId: string,
  status: "actioned" | "dismissed",
  itemId: string,
  removeItem: boolean,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  // Verify admin
  const { data: rawProfile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();
  if (!(rawProfile as { is_admin: boolean } | null)?.is_admin) return { error: "Forbidden" };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any;

  const { error: reportError } = await sb
    .from("reports")
    .update({ status, handled_by: user.id })
    .eq("id", reportId);

  if (reportError) return { error: reportError.message };

  if (removeItem) {
    await sb
      .from("items")
      .update({ deleted_at: new Date().toISOString(), visibility: "private" })
      .eq("id", itemId);
    // Owner is unknown here, so this clears every cached profile item list.
    await invalidatePublicItem(itemId, null);
  }

  revalidatePath("/admin/reports");
  return {};
}
