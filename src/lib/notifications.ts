import { createServiceClient } from "@/lib/supabase/server";
import type { NotificationType } from "@/types/database";

interface NotifyOwnerInput {
  actorId: string;
  itemId: string;
  type: NotificationType;
}

/**
 * Record a like/save notification for the owner of an item.
 *
 * Runs with the service role because the actor is not allowed to write rows
 * for another account. Failures are swallowed so community actions keep
 * working when the notifications migration has not been applied yet.
 */
export async function notifyItemOwner({ actorId, itemId, type }: NotifyOwnerInput) {
  try {
    const service = await createServiceClient();

    const { data: rawItem } = await service
      .from("items")
      .select("owner_id")
      .eq("id", itemId)
      .is("deleted_at", null)
      .maybeSingle();

    const item = rawItem as { owner_id: string } | null;
    if (!item || item.owner_id === actorId) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sb = service as any;
    await sb.from("notifications").insert({
      user_id: item.owner_id,
      actor_id: actorId,
      type,
      item_id: itemId,
    });
  } catch {
    // Notifications are best-effort; never block the underlying action.
  }
}
