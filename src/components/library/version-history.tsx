"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatRelativeTime } from "@/lib/utils";
import { restoreVersionAction } from "@/app/actions/versions";
import { toast } from "sonner";

interface Version {
  id: string;
  number: number;
  changelog: string;
  fileCount: number;
  createdAt: string;
  isCurrent: boolean;
  hasPreview: boolean;
}

interface VersionHistoryProps {
  itemId: string;
  versions: Version[];
  currentVersionId?: string | null;
  viewedVersionId?: string | null;
  isOwner: boolean;
}

export function VersionHistory({
  itemId,
  versions,
  viewedVersionId,
  isOwner,
}: VersionHistoryProps) {
  const router = useRouter();
  const [restoring, setRestoring] = React.useState<string | null>(null);

  async function handleRestore(versionId: string, versionNumber: number) {
    if (!confirm(`Restore version ${versionNumber}? This creates a new version — no data is lost.`)) return;
    setRestoring(versionId);
    const result = await restoreVersionAction(itemId, versionId);
    setRestoring(null);
    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success(`Version ${versionNumber} restored as a new version.`);
      router.refresh();
    }
  }

  if (versions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16">
        <p className="text-sm text-muted-foreground">No versions yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {versions.map((v) => (
        <div
          key={v.id}
          className={`flex items-start gap-4 rounded-lg border px-4 py-3 ${
            v.isCurrent ? "border-primary/40 bg-primary/5" : "bg-card"
          }`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
            v{v.number}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-medium">{v.changelog}</p>
              {v.isCurrent && (
                <Badge variant="success" className="text-[10px]">Current</Badge>
              )}
              {viewedVersionId === v.id && !v.isCurrent && (
                <Badge variant="secondary" className="text-[10px]">Viewing</Badge>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {formatRelativeTime(v.createdAt)} · {v.fileCount} file{v.fileCount !== 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-xs"
              onClick={() => {
                const preview = v.hasPreview ? "preview" : "files";
                router.push(
                  v.isCurrent
                    ? `/library/${itemId}?tab=${preview}`
                    : `/library/${itemId}?version=${v.id}&tab=${preview}`,
                );
              }}
            >
              <Eye className="h-3.5 w-3.5" />
              View
            </Button>
            {isOwner && !v.isCurrent && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1 px-2 text-xs"
                disabled={restoring === v.id}
                onClick={() => handleRestore(v.id, v.number)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {restoring === v.id ? "Restoring…" : "Restore"}
              </Button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
