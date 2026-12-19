import Link from "next/link";
import { Boxes, Library, Lock, Globe, Link as LinkIcon, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-20">
        <Library className="mb-4 h-10 w-10 text-muted-foreground/40" />
        <p className="text-muted-foreground">No items found.</p>
      </div>
    );
  }

  if (view === "list") {
    return (
      <div className="space-y-1">
        {items.map((item) => (
          <Link key={item.id} href={`/library/${item.id}`}>
            <div className="flex items-center gap-4 rounded-lg border bg-card px-4 py-3 hover:bg-accent/50 transition-colors">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 shrink-0">
                {item.kind === "block" ? (
                  <Boxes className="h-4 w-4 text-primary" />
                ) : (
                  <Library className="h-4 w-4 text-primary" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{item.name}</p>
                <p className="text-muted-foreground mt-0.5 flex items-center gap-1 text-[11px]">
                  <User className="h-3 w-3 shrink-0" />
                  {developerLabel}
                </p>
                {item.description && (
                  <p className="text-xs text-muted-foreground truncate">{item.description}</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {item.is_builder_ready && (
                  <Badge variant="success" className="text-[10px]">Builder-ready</Badge>
                )}
                <span className="text-xs text-muted-foreground capitalize">
                  {item.slot ?? item.kind}
                </span>
                <span className="text-muted-foreground">
                  <VisibilityIcon visibility={item.visibility} />
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatRelativeTime(item.updated_at)}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((item) => (
        <Link key={item.id} href={`/library/${item.id}`}>
          <Card className="h-full transition-shadow hover:shadow-md">
            {/* Preview placeholder / kind icon */}
            <div className="flex h-32 items-center justify-center rounded-t-xl border-b bg-muted/40">
              {item.kind === "block" ? (
                <Boxes className="h-10 w-10 text-primary/30" />
              ) : (
                <Library className="h-10 w-10 text-primary/30" />
              )}
            </div>
            <CardContent className="p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium line-clamp-1">{item.name}</p>
                <span className="text-muted-foreground shrink-0">
                  <VisibilityIcon visibility={item.visibility} />
                </span>
              </div>
              <p className="text-muted-foreground mt-0.5 flex items-center gap-1 text-[11px]">
                <User className="h-3 w-3 shrink-0" />
                {developerLabel}
              </p>
              {item.description && (
                <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{item.description}</p>
              )}
              <div className="mt-2 flex flex-wrap gap-1">
                {item.is_builder_ready && (
                  <Badge variant="success" className="text-[10px]">Builder-ready</Badge>
                )}
                {item.slot && (
                  <Badge variant="secondary" className="text-[10px] capitalize">{item.slot}</Badge>
                )}
                {item.tags.slice(0, 2).map((tag) => (
                  <Badge key={tag} variant="outline" className="text-[10px]">{tag}</Badge>
                ))}
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">
                Updated {formatRelativeTime(item.updated_at)}
              </p>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
