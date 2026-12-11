import Link from "next/link";
import { Globe, Boxes, Library, Heart, Bookmark } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ExploreFilters } from "@/components/feed/explore-filters";
import { formatRelativeTime } from "@/lib/utils";
import type { Item } from "@/types/database";

export const metadata = { title: "Explore" };

type FeedItem = Pick<
  Item,
  "id" | "name" | "description" | "kind" | "slot" | "tags" | "is_builder_ready" | "save_count" | "like_count" | "owner_id" | "updated_at"
>;

type SearchParams = {
  kind?: string;
  q?: string;
  sort?: string;
};

async function getFeedItems(params: SearchParams): Promise<FeedItem[]> {
  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (supabase as any)
    .from("items")
    .select("id, name, description, kind, slot, tags, is_builder_ready, save_count, like_count, owner_id, updated_at")
    .eq("visibility", "public")
    .is("deleted_at", null);

  if (params.kind) query = query.eq("kind", params.kind);
  if (params.q) query = query.textSearch("search_vec", params.q, { type: "websearch" });

  const sort = params.sort ?? "saves";
  if (sort === "likes") query = query.order("like_count", { ascending: false });
  else if (sort === "updated") query = query.order("updated_at", { ascending: false });
  else query = query.order("save_count", { ascending: false });

  const { data } = await query.limit(60);
  return (data ?? []) as FeedItem[];
}

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const items = await getFeedItems(params);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Explore</h1>
          <p className="text-muted-foreground">Browse community blocks and snippets.</p>
        </div>
      </div>

      <ExploreFilters params={params} />

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-20">
          <Globe className="mb-4 h-10 w-10 text-muted-foreground/40" />
          <p className="text-muted-foreground">No public items found.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <Link key={item.id} href={`/explore/${item.id}`}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <div className="flex h-28 items-center justify-center rounded-t-xl border-b bg-muted/40">
                  {item.kind === "block" ? (
                    <Boxes className="h-10 w-10 text-primary/30" />
                  ) : (
                    <Library className="h-10 w-10 text-primary/30" />
                  )}
                </div>
                <CardContent className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium line-clamp-1">{item.name}</p>
                    <Globe className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  </div>
                  {item.description && (
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.is_builder_ready && <Badge variant="success" className="text-[10px]">Builder-ready</Badge>}
                    {item.slot && <Badge variant="secondary" className="text-[10px] capitalize">{item.slot}</Badge>}
                    {item.tags.slice(0, 2).map((tag) => (
                      <Badge key={tag} variant="outline" className="text-[10px]">{tag}</Badge>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center gap-3 text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Heart className="h-3 w-3" />{item.like_count}
                    </span>
                    <span className="flex items-center gap-1">
                      <Bookmark className="h-3 w-3" />{item.save_count}
                    </span>
                    <span>{formatRelativeTime(item.updated_at)}</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
