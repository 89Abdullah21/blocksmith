"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { moderateReportAction } from "@/app/actions/admin";
import { toast } from "sonner";

interface ReportActionsProps {
  reportId: string;
  currentStatus: string;
  itemId: string;
}

export function ReportActions({ reportId, currentStatus, itemId }: ReportActionsProps) {
  const [pending, setPending] = React.useState(false);

  async function handle(action: "actioned" | "dismissed") {
    setPending(true);
    const result = await moderateReportAction(reportId, action, itemId, action === "actioned");
    setPending(false);
    if (result.error) toast.error(result.error);
    else toast.success(action === "actioned" ? "Item removed and report resolved." : "Report dismissed.");
  }

  if (currentStatus !== "open") return null;

  return (
    <div className="flex shrink-0 gap-2">
      <Button
        size="sm"
        variant="destructive"
        disabled={pending}
        onClick={() => handle("actioned")}
      >
        Remove item
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => handle("dismissed")}
      >
        Dismiss
      </Button>
    </div>
  );
}
