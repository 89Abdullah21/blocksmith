"use client";

import * as React from "react";
import { CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { markAllNotificationsReadAction } from "@/app/actions/notifications";
import { toast } from "sonner";

export function MarkAllReadButton({ disabled }: { disabled?: boolean }) {
  const [pending, setPending] = React.useState(false);

  async function handleClick() {
    setPending(true);
    const result = await markAllNotificationsReadAction();
    setPending(false);
    if (result.error) toast.error(result.error);
    else toast.success("All notifications marked as read");
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="gap-2"
      onClick={handleClick}
      disabled={disabled || pending}
    >
      <CheckCheck className="h-4 w-4" />
      {pending ? "Marking…" : "Mark all as read"}
    </Button>
  );
}
