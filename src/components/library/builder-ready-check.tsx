"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Sparkles, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkBuilderReadyAction } from "@/app/actions/versions";
import { toast } from "sonner";

interface BuilderReadyCheckProps {
  itemId: string;
  versionId: string;
  isBuilderReady: boolean;
  isOwner: boolean;
}

export function BuilderReadyCheck({
  itemId,
  versionId,
  isBuilderReady: initialReady,
  isOwner,
}: BuilderReadyCheckProps) {
  const router = useRouter();
  const [checking, setChecking] = React.useState(false);
  const [result, setResult] = React.useState<{
    isReady: boolean;
    issues: string[];
  } | null>(null);
  const ready = result?.isReady ?? initialReady;

  async function handleCheck() {
    setChecking(true);
    const res = await checkBuilderReadyAction(itemId, versionId);
    setChecking(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setResult({ isReady: res.isReady, issues: res.issues });
    if (res.isReady) {
      toast.success("Block is Builder-ready!");
      router.refresh();
    }
  }

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {ready ? (
            <CheckCircle2 className="h-5 w-5 text-green-500" />
          ) : (
            <XCircle className="h-5 w-5 text-muted-foreground" />
          )}
          <span className="text-sm font-medium">
            {ready ? "Builder-ready" : "Not yet Builder-ready"}
          </span>
        </div>
        {isOwner && (
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            disabled={checking}
            onClick={handleCheck}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {checking ? "Checking…" : "Run check"}
          </Button>
        )}
      </div>

      {result && !result.isReady && result.issues.length > 0 && (
        <div className="rounded-md bg-destructive/5 p-3">
          <p className="text-xs font-medium text-destructive mb-2">Issues to fix:</p>
          <ul className="space-y-1">
            {result.issues.map((issue, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-destructive">
                <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
                {issue}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result?.isReady && result.issues.length > 0 && (
        <div className="rounded-md bg-yellow-50 dark:bg-yellow-900/10 p-3">
          <p className="text-xs font-medium text-yellow-700 dark:text-yellow-400 mb-2">Warnings:</p>
          <ul className="space-y-1">
            {result.issues.map((w, i) => (
              <li key={i} className="text-xs text-yellow-600 dark:text-yellow-500">{w}</li>
            ))}
          </ul>
        </div>
      )}

      {!ready && !result && (
        <p className="text-xs text-muted-foreground">
          Builder-ready blocks must have <code className="text-xs">block.html</code> and <code className="text-xs">block.json</code> and pass the Block Standard validation.
        </p>
      )}
    </div>
  );
}
