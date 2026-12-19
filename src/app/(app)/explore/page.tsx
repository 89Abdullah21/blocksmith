import Link from "next/link";
import {
  Globe,
  Boxes,
  Library,
  Heart,
  Bookmark,
  PanelTop,
  Sparkles,
  LayoutGrid,
  BadgeDollarSign,
  MessageSquareQuote,
  Megaphone,
  PanelBottom,
  Code2,
  Layers,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { cached, cacheKeys } from "@/lib/cache";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ExploreFilters } from "@/components/feed/explore-filters";
import { formatRelativeTime } from "@/lib/utils";
import type { Item } from "@/types/database";

export const metadata = { title: "Explore" };

type FeedItem = Pick<
  Item,
  | "id"
  | "name"
  | "description"
  | "kind"
  | "slot"
  | "tags"
  | "is_builder_ready"
  | "save_count"
  | "like_count"
  | "owner_id"
  | "updated_at"
> & {
  ownerUsername: string | null;
};

type SearchParams = {
  kind?: string;
  q?: string;
  sort?: string;
};

const CATEGORY_META = {
  header: {
    label: "Headers",
    description: "Navigation bars and page tops",
    icon: PanelTop,
  },
  hero: {
    label: "Heroes",
    description: "Above-the-fold intros and banners",
    icon: Sparkles,
  },
  features: {
    label: "Features",
    description: "Feature grids and benefit sections",
    icon: LayoutGrid,
  },
  pricing: {
    label: "Pricing",
    description: "Plans, tables and comparisons",
    icon: BadgeDollarSign,
  },
  testimonials: {
    label: "Testimonials",
    description: "Reviews, quotes and social proof",
    icon: MessageSquareQuote,
  },
  cta: {
    label: "Call to action",
    description: "Conversion-focused sections",
    icon: Megaphone,
  },
  footer: {
    label: "Footers",
    description: "Closing sections and site maps",
    icon: PanelBottom,
  },
  other: {
    label: "Other blocks",
    description: "Everything else in the community",
    icon: Layers,
  },
  snippet: {
    label: "Snippets",
    description: "Small reusable pieces of code",
    icon: Code2,
  },
} as const;

type CategoryKey = keyof typeof CATEGORY_META;

const CATEGORY_ORDER: CategoryKey[] = [
  "header",
  "hero",
  "features",
  "pricing",
  "testimonials",
  "cta",
  "footer",
  "other",
  "snippet",
];

function categoryOf(item: FeedItem): CategoryKey {
  if (item.kind === "snippet") return "snippet";
  return (item.slot as CategoryKey | null) ?? "other";
}

// Cached for 60s per filter/search combination. Safe to share across viewers:
// the query only returns public, non-deleted items and selects no per-user
// fields. Publish/delete/new-version actions invalidate it; like/save counts
// may lag by up to the TTL.
async function getFeedItems(params: SearchParams): Promise<FeedItem[]> {
  const key = cacheKeys.exploreFeed([params.kind ?? null, params.q ?? null, params.sort ?? null]);
  return cached(key, 60, () => loadFeedItems(params));
}

async function loadFeedItems(params: SearchParams): Promise<FeedItem[]> {
  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (supabase as any)
    .from("items")
    .select(
      "id, name, description, kind, slot, tags, is_builder_ready, save_count, like_count, owner_id, updated_at",
    )
    .eq("visibility", "public")
    .not("current_version_id", "is", null)
    .is("deleted_at", null);

  if (params.kind) query = query.eq("kind", params.kind);
  if (params.q) query = query.textSearch("search_vec", params.q, { type: "websearch" });

  const sort = params.sort ?? "saves";
  if (sort === "likes") query = query.order("like_count", { ascending: false });
  else if (sort === "updated") query = query.order("updated_at", { ascending: false });
  else query = query.order("save_count", { ascending: false });

  const { data } = await query.limit(60);
  const rows = (data ?? []) as Omit<FeedItem, "ownerUsername">[];
  if (rows.length === 0) return [];

  const ownerIds = [...new Set(rows.map((row) => row.owner_id))];
  const { data: profileRows } = await supabase
    .from("profiles")
    .select("id, username")
    .in("id", ownerIds);
  const usernames = new Map(
    ((profileRows ?? []) as { id: string; username: string }[]).map((profile) => [
      profile.id,
      profile.username,
    ]),
  );

  return rows.map((row) => ({
    ...row,
    ownerUsername: usernames.get(row.owner_id) ?? null,
  }));
}

function FeedCard({ item }: { item: FeedItem }) {
  return (
    <Link href={`/explore/${item.id}`} className="block h-full">
      <Card className="hover:border-primary/30 h-full overflow-hidden transition-all hover:shadow-md">
        <div className="bg-muted/40 flex h-24 items-center justify-center border-b sm:h-28">
          {item.kind === "block" ? (
            <Boxes className="text-primary/30 h-9 w-9" />
          ) : (
            <Library className="text-primary/30 h-9 w-9" />
          )}
        </div>
        <CardContent className="p-3">
          <div className="flex items-start justify-between gap-2">
            <p className="line-clamp-1 text-sm font-medium">{item.name}</p>
            <Globe className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
          </div>
          <p className="text-muted-foreground mt-0.5 flex items-center gap-1 text-[11px]">
            <User className="h-3 w-3 shrink-0" />
            <span className="truncate">@{item.ownerUsername ?? "unknown"}</span>
          </p>
          {item.description && (
            <p className="text-muted-foreground mt-1 line-clamp-2 text-xs">{item.description}</p>
          )}
          <div className="mt-2 flex flex-wrap gap-1">
            {item.is_builder_ready && (
              <Badge variant="success" className="text-[10px]">
                Builder-ready
              </Badge>
            )}
            {item.slot && (
              <Badge variant="secondary" className="text-[10px] capitalize">
                {item.slot}
              </Badge>
            )}
            {item.tags.slice(0, 2).map((tag) => (
              <Badge key={tag} variant="outline" className="text-[10px]">
                {tag}
              </Badge>
            ))}
          </div>
          <div className="text-muted-foreground mt-2 flex items-center gap-3 text-[10px]">
            <span className="flex items-center gap-1">
              <Heart className="h-3 w-3" />
              {item.like_count}
            </span>
            <span className="flex items-center gap-1">
              <Bookmark className="h-3 w-3" />
              {item.save_count}
            </span>
            <span>{formatRelativeTime(item.updated_at)}</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const items = await getFeedItems(params);

  const grouped = CATEGORY_ORDER.map((key) => ({
    key,
    meta: CATEGORY_META[key],
    items: items.filter((item) => categoryOf(item) === key),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Explore</h1>
          <p className="text-muted-foreground">Browse community templates, grouped by category.</p>
        </div>
        <div className="flex items-center gap-2">
          {items.length > 0 && (
            <Badge variant="secondary" className="hidden sm:inline-flex">
              {items.length} public {items.length === 1 ? "template" : "templates"}
            </Badge>
          )}
          <Button asChild size="sm" className="gap-1.5">
            <Link href="/sites/new">
              <Sparkles className="h-4 w-4" />
              Create your own site
            </Link>
          </Button>
        </div>
      </div>

      <ExploreFilters params={params} />

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-20">
          <Globe className="text-muted-foreground/40 mb-4 h-10 w-10" />
          <p className="text-muted-foreground">No public items found.</p>
        </div>
      ) : (
        <div className="space-y-9">
          {grouped.map((group) => {
            const Icon = group.meta.icon;
            return (
              <section key={group.key} aria-labelledby={`category-${group.key}`}>
                <div className="mb-3 flex items-start gap-3 sm:mb-4">
                  <span className="bg-primary/10 text-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        id={`category-${group.key}`}
                        className="text-base font-semibold tracking-tight sm:text-lg"
                      >
                        {group.meta.label}
                      </h2>
                      <Badge variant="secondary" className="text-[10px]">
                        {group.items.length}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground text-xs sm:text-sm">
                      {group.meta.description}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
                  {group.items.map((item) => (
                    <FeedCard key={item.id} item={item} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
