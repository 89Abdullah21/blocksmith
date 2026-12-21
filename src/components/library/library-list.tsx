import Link from "next/link";
import { Library, Lock, Globe, Link as LinkIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { BlockThumb, EmptyState, ItemCard } from "@/components/shared/item-card";
import { formatRelativeTime } from "@/lib/utils";
import type { Item } from "@/types/database";

type ItemRow = Pick<
  Item,
  "id" | "name" | "description" | "kind" | "slot" | "tags" | "technologies" | "visibility" | "is_builder_ready" | "save_count" | "like_count" | "updated_at" | "created_at"
>;

interface LibraryListProps {
  items: ItemRow[];
  view: "grid" | "list";
  ownerUsername?: string | null;
}

function VisibilityIcon({ visibility }: { visibility: string }) {
  if (visibility === "public") return <Globe className="h-3.5 w-3.5" />;
  if (visibility === "unlisted") return <LinkIcon className="h-3.5 w-3.5" />;
  return <Lock className="h-3.5 w-3.5" />;
}

export function LibraryList({ items, view, ownerUsername }: LibraryListProps) {
  const developerLabel = ownerUsername ? `@${ownerUsername}` : "You";
  if (items.length === 0) {
    return (
      <EmptyState icon={Library} title="Nothing here yet">
        <p className="mt-1.5">Try another search or filter, or create a new block.</p>
      </EmptyState>
    );
  }

  if (view === "list") {
    return (
      <div className="glass rounded-[22px] p-2">
        {items.map((item) => (
          <Link
            key={item.id}
            href={`/library/${item.id}`}
            className="flex items-center gap-3.5 rounded-[14px] px-3.5 py-[11px] transition-colors hover:bg-white/78 dark:hover:bg-white/[0.07]"
          >
            <BlockThumb
              kind={item.kind}
              slot={item.slot}
              className="aspect-auto h-[38px] w-[52px] shrink-0 rounded-[9px]"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold">{item.name}</p>
              <p className="text-muted-foreground truncate text-[13px]">
                {item.description || developerLabel}
              </p>
            </div>
            <div className="text-muted-foreground flex shrink-0 items-center gap-3 text-[13px]">
              {item.is_builder_ready && (
                <Badge variant="success" className="hidden sm:inline-flex">
                  Builder-ready
                </Badge>
              )}
              <span className="hidden capitalize sm:inline">{item.slot ?? item.kind}</span>
              <VisibilityIcon visibility={item.visibility} />
              <span className="whitespace-nowrap">{formatRelativeTime(item.updated_at)}</span>
            </div>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3.5">
      {items.map((item) => (
        <ItemCard
          key={item.id}
          item={item}
          href={`/library/${item.id}`}
          byline={developerLabel}
          corner={<VisibilityIcon visibility={item.visibility} />}
          showCounts={false}
        />
      ))}
    </div>
  );
}
