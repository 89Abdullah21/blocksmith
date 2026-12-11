"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { STARTER_BLOCKS } from "@/lib/blocks/starters";
import type { BlockSlot } from "@/types/database";

interface BlockPickerProps {
  slot: string;
  currentSlug: string | null;
  onSelect: (slug: string) => void;
}

export function BlockPicker({ slot, currentSlug, onSelect }: BlockPickerProps) {
  const compatibleBlocks = STARTER_BLOCKS.filter(
    (b) => b.blockJson.slot === (slot as BlockSlot),
  );

  if (compatibleBlocks.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">No starter blocks for slot &ldquo;{slot}&rdquo;.</p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground capitalize">
        Starter blocks for &ldquo;{slot}&rdquo;
      </p>
      <div className="space-y-1.5">
        {compatibleBlocks.map((block) => {
          const isActive = block.slug === currentSlug;
          return (
            <button
              key={block.slug}
              onClick={() => onSelect(block.slug)}
              className={cn(
                "relative w-full rounded-md border p-3 text-left transition-colors hover:border-primary/50",
                isActive && "border-primary bg-primary/5",
              )}
            >
              {isActive && (
                <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary">
                  <Check className="h-3 w-3 text-on-primary" />
                </span>
              )}
              <p className="text-xs font-medium">{block.blockJson.name}</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground line-clamp-2">
                {block.blockJson.description}
              </p>
              {block.blockJson.tags.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {block.blockJson.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
