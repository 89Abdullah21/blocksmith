"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Heart } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { markNotificationReadAction } from "@/app/actions/notifications";
import { formatRelativeTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

export interface NotificationView {
  id: string;
  type: "like" | "save";
  itemId: string | null;
  itemName: string;
  actorName: string;
  actorUsername: string | null;
  actorAvatarUrl: string | null;
  createdAt: string;
  readAt: string | null;
}

export function NotificationList({ notifications }: { notifications: NotificationView[] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/60 bg-white/45 backdrop-blur-md dark:border-white/10 dark:bg-white/5">
      {notifications.map((notification, index) => (
        <NotificationRow
          key={notification.id}
          notification={notification}
          isLast={index === notifications.length - 1}
        />
      ))}
    </div>
  );
}

function NotificationRow({
  notification,
  isLast,
}: {
  notification: NotificationView;
  isLast: boolean;
}) {
  const router = useRouter();
  const [read, setRead] = React.useState(notification.readAt !== null);
  const [pending, setPending] = React.useState(false);

  const initials = notification.actorName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  async function handleOpen() {
    if (pending) return;
    setPending(true);
    if (!read) {
      setRead(true);
      await markNotificationReadAction(notification.id);
    }
    if (notification.itemId) {
      router.push(`/library/${notification.itemId}`);
    } else {
      setPending(false);
    }
  }

  const isLike = notification.type === "like";

  return (
    <button
      type="button"
      onClick={handleOpen}
      disabled={pending}
      className={cn(
        "flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-white/60 disabled:opacity-80 dark:hover:bg-white/10",
        !isLast && "border-b border-white/50 dark:border-white/10",
        !read && "bg-primary/[0.06] dark:bg-primary/10",
      )}
    >
      <div className="relative shrink-0">
        <Avatar className="h-10 w-10 ring-2 ring-white/80 dark:ring-white/10">
          <AvatarImage src={notification.actorAvatarUrl ?? undefined} alt="" />
          <AvatarFallback className="text-xs">{initials || "?"}</AvatarFallback>
        </Avatar>
        <span
          className={cn(
            "absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full text-white shadow-sm",
            isLike ? "bg-rose-500" : "bg-indigo-500",
          )}
        >
          {isLike ? (
            <Heart className="h-3 w-3 fill-current" />
          ) : (
            <Bookmark className="h-3 w-3 fill-current" />
          )}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug">
          <span className="font-semibold">{notification.actorName}</span>{" "}
          <span className="text-muted-foreground">{isLike ? "liked" : "saved"}</span>{" "}
          <span className="font-medium">{notification.itemName}</span>
        </p>
        <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-2 text-xs">
          <span>{formatRelativeTime(notification.createdAt)}</span>
          {notification.actorUsername && <span>@{notification.actorUsername}</span>}
          {!read && (
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
              New
            </Badge>
          )}
        </div>
      </div>

      {!read && (
        <span className="bg-primary mt-2 h-2 w-2 shrink-0 rounded-full" aria-label="Unread" />
      )}
    </button>
  );
}
