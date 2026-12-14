"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Heart, Bookmark, GitFork, Flag, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  likeItemAction,
  saveItemAction,
  forkItemAction,
  reportItemAction,
} from "@/app/actions/community";
import { toast } from "sonner";

interface CommunityItemActionsProps {
  itemId: string;
  versionId: string;
  isLiked: boolean;
  isSaved: boolean;
  likeCount: number;
  saveCount: number;
  isOwner: boolean;
}

export function CommunityItemActions({
  itemId,
  versionId,
  isLiked: initLiked,
  isSaved: initSaved,
  likeCount: initLikeCount,
  isOwner,
}: CommunityItemActionsProps) {
  const router = useRouter();
  const [liked, setLiked] = React.useState(initLiked);
  const [saved, setSaved] = React.useState(initSaved);
  const [likeCount, setLikeCount] = React.useState(initLikeCount);
  const [likePending, setLikePending] = React.useState(false);
  const [savePending, setSavePending] = React.useState(false);

  async function handleLike() {
    setLikePending(true);
    const result = await likeItemAction(itemId, liked);
    setLikePending(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    setLiked(!liked);
    setLikeCount((c) => (liked ? c - 1 : c + 1));
  }

  async function handleSave() {
    if (!versionId) {
      toast.error("No version to save");
      return;
    }
    setSavePending(true);
    const result = await saveItemAction(itemId, versionId);
    setSavePending(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    setSaved(true);
    toast.success("Saved to your library!");
  }

  async function handleFork() {
    const result = await forkItemAction(itemId);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    toast.success("Forked to your library!");
    router.push(`/library/${result.newItemId}`);
  }

  async function handleReport() {
    const reason = prompt("Reason for report (malicious_code, stolen_code, spam, inappropriate):");
    if (!reason) return;
    const details = prompt("Additional details:") ?? "";
    const result = await reportItemAction(itemId, reason, details);
    if (result.error) toast.error(result.error);
    else toast.success("Report submitted. Thank you.");
  }

  return (
    <div className="flex w-full items-center gap-2 lg:w-auto">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5"
        disabled={likePending}
        onClick={handleLike}
        aria-pressed={liked}
      >
        <Heart className={liked ? "h-4 w-4 fill-current text-red-500" : "h-4 w-4"} />
        {likeCount}
      </Button>

      {!isOwner && (
        <>
          <Button
            variant="outline"
            size="sm"
            className="flex-1 justify-center gap-1.5 lg:flex-none"
            disabled={saved || savePending}
            onClick={handleSave}
          >
            <Bookmark className={saved ? "h-4 w-4 fill-current" : "h-4 w-4"} />
            {saved ? "Saved" : "Save"}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleFork}>
                <GitFork className="mr-2 h-4 w-4" />
                Fork to my library
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={handleReport}
              >
                <Flag className="mr-2 h-4 w-4" />
                Report
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
    </div>
  );
}
