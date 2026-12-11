"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Heart, Trash2, MoreHorizontal, Pencil, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toggleFavoriteAction, deleteItemAction } from "@/app/actions/items";
import { toast } from "sonner";
import { PublishDialog } from "@/components/library/publish-dialog";

interface ItemActionsProps {
  itemId: string;
  isFavorite: boolean;
  currentVisibility: string;
}

export function ItemActions({ itemId, isFavorite: initialFavorite, currentVisibility }: ItemActionsProps) {
  const router = useRouter();
  const [fav, setFav] = React.useState(initialFavorite);
  const [favPending, setFavPending] = React.useState(false);
  const [showPublish, setShowPublish] = React.useState(false);

  async function handleToggleFavorite() {
    setFavPending(true);
    const result = await toggleFavoriteAction(itemId, fav);
    setFavPending(false);
    if (result.error) {
      toast.error(result.error);
    } else {
      setFav(!fav);
      toast.success(fav ? "Removed from favorites" : "Added to favorites");
    }
  }

  async function handleDelete() {
    if (!confirm("Delete this item? This cannot be undone.")) return;
    const result = await deleteItemAction(itemId);
    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success("Item deleted");
      router.push("/library");
    }
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={handleToggleFavorite}
          disabled={favPending}
          aria-label={fav ? "Remove from favorites" : "Add to favorites"}
        >
          <Heart className={fav ? "h-4 w-4 fill-current text-red-500" : "h-4 w-4"} />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setShowPublish(true)}>
              <Globe className="mr-2 h-4 w-4" />
              Publish to community
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <a href={`/library/${itemId}/edit`}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit metadata
              </a>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={handleDelete}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {showPublish && (
        <PublishDialog
          itemId={itemId}
          currentVisibility={currentVisibility}
          onClose={() => setShowPublish(false)}
        />
      )}
    </>
  );
}
