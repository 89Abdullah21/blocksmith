import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, Inbox, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { NotificationList } from "@/components/notifications/notification-list";
import type { NotificationView } from "@/components/notifications/notification-list";
import { MarkAllReadButton } from "@/components/notifications/mark-all-read";
import type { Notification, Profile } from "@/types/database";

export const metadata = { title: "Notifications" };

type NotificationRow = Pick<
  Notification,
  "id" | "actor_id" | "type" | "item_id" | "read_at" | "created_at"
>;

async function getNotifications(userId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("notifications")
    .select("id, actor_id, type, item_id, read_at, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    const missingTable =
      error.code === "PGRST205" || error.message.toLowerCase().includes("could not find the table");
    return {
      notifications: [] as NotificationView[],
      error: missingTable ? "missing" : error.message,
    };
  }

  const rows = (data ?? []) as NotificationRow[];
  if (rows.length === 0) {
    return { notifications: [] as NotificationView[], error: null };
  }

  const actorIds = Array.from(new Set(rows.map((row) => row.actor_id)));
  const itemIds = Array.from(
    new Set(rows.map((row) => row.item_id).filter((id): id is string => Boolean(id))),
  );

  const [profilesRes, itemsRes] = await Promise.all([
    supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", actorIds),
    itemIds.length > 0
      ? supabase.from("items").select("id, name").in("id", itemIds)
      : Promise.resolve({ data: [] as Array<{ id: string; name: string }>, error: null }),
  ]);

  const profiles = new Map(
    (
      (profilesRes.data ?? []) as Pick<Profile, "id" | "username" | "display_name" | "avatar_url">[]
    ).map((profile) => [profile.id, profile]),
  );
  const items = new Map(
    ((itemsRes.data ?? []) as Array<{ id: string; name: string }>).map((item) => [item.id, item]),
  );

  const notifications: NotificationView[] = rows.map((row) => {
    const actor = profiles.get(row.actor_id);
    const item = row.item_id ? items.get(row.item_id) : undefined;
    return {
      id: row.id,
      type: row.type,
      itemId: row.item_id,
      itemName: item?.name ?? "a deleted template",
      actorName: actor?.display_name ?? actor?.username ?? "Someone",
      actorUsername: actor?.username ?? null,
      actorAvatarUrl: actor?.avatar_url ?? null,
      createdAt: row.created_at,
      readAt: row.read_at,
    };
  });

  return { notifications, error: null };
}

export default async function NotificationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { notifications, error } = await getNotifications(user.id);
  const unreadCount = notifications.filter((notification) => notification.readAt === null).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-primary/10 text-primary flex h-9 w-9 items-center justify-center rounded-xl">
              <Bell className="h-4 w-4" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            {unreadCount > 0
              ? `${unreadCount} unread — likes and saves from the community.`
              : "Likes and saves on your public templates appear here."}
          </p>
        </div>
        {unreadCount > 0 && <MarkAllReadButton />}
      </div>

      {error === "missing" ? (
        <div className="rounded-2xl border border-dashed p-8 text-center">
          <Bell className="text-muted-foreground/40 mx-auto mb-3 h-9 w-9" />
          <h2 className="text-sm font-semibold">Notifications need one database step</h2>
          <p className="text-muted-foreground mx-auto mt-2 max-w-md text-sm leading-relaxed">
            Run{" "}
            <code className="rounded-md bg-white/70 px-1.5 py-0.5 text-xs dark:bg-white/10">
              supabase/migrations/006_notifications.sql
            </code>{" "}
            in the Supabase SQL Editor, then reload this page.
          </p>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-dashed p-8 text-center">
          <p className="text-destructive text-sm">{error}</p>
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-16 text-center">
          <Inbox className="text-muted-foreground/40 mb-4 h-10 w-10" />
          <h2 className="text-sm font-semibold">No notifications yet</h2>
          <p className="text-muted-foreground mt-1 max-w-sm text-sm">
            When someone likes or saves one of your public templates, you&apos;ll see it here with
            their name.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-5 gap-2">
            <Link href="/explore">
              Explore community templates
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      ) : (
        <NotificationList notifications={notifications} />
      )}
    </div>
  );
}
