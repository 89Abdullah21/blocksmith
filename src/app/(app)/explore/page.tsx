import Link from "next/link";
import {
  Globe,
  PanelTop,
  Sparkles,
  LayoutGrid,
  BadgeDollarSign,
  MessageSquareQuote,
  Megaphone,
  PanelBottom,
  Code2,
  Layers,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { cached, cacheKeys } from "@/lib/cache";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Blob, DotGrid } from "@/components/shared/atmosphere";
import { DarkHero, EmptyState, ItemCard } from "@/components/shared/item-card";
import { ExploreFilters } from "@/components/feed/explore-filters";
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
    <ItemCard
      item={item}
      href={`/explore/${item.id}`}
      byline={`by @${item.ownerUsername ?? "unknown"}`}
    />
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
    <div className="anim-enter">
      <DarkHero>
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <DotGrid mask="radial-gradient(ellipse 60% 80% at 70% 30%, #000 10%, transparent 70%)" />
          <Blob
            tone="teal"
            strength={0.32}
            style={{ left: "-10%", top: "20%", width: "50%", height: "120%" }}
          />
          <Blob
            tone="indigo"
            strength={0.3}
            style={{ right: "-6%", top: "-40%", width: "50%", height: "130%", animationDelay: "-6s" }}
          />
        </div>
        <div className="relative max-w-[1200px]">
          <h1 className="text-[clamp(36px,4.4vw,58px)] leading-[1.04] font-semibold tracking-[-0.045em]">
            Explore the community
          </h1>
          <p className="mt-3 max-w-[560px] text-[17px] text-[#B8BCC5]">
            Open-source sections from other builders. Save the ones you like, or fork them into
            your library and make them yours.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button asChild variant="white" className="h-11 px-5 text-[15px]">
              <Link href="/sites/new">
                <Sparkles />
                Create your own site
              </Link>
            </Button>
            {items.length > 0 && (
              <span className="text-sm text-[#A3A8B2]">
                {items.length} public {items.length === 1 ? "block" : "blocks"}
              </span>
            )}
          </div>
        </div>
      </DarkHero>

      <div className="mt-5 space-y-6">
        <ExploreFilters params={params} />

        {items.length === 0 ? (
          <EmptyState icon={Globe} title="No community blocks match">
            <p className="mt-1.5">Try a different word or category.</p>
          </EmptyState>
        ) : (
          <div className="space-y-10">
            {grouped.map((group) => {
              const Icon = group.meta.icon;
              return (
                <section key={group.key} aria-labelledby={`category-${group.key}`}>
                  <div className="mb-4 flex items-center gap-3">
                    <span className="border-foreground/[0.09] flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] border bg-white/78 dark:border-white/10 dark:bg-white/[0.07]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2
                          id={`category-${group.key}`}
                          className="text-[22px] font-semibold tracking-[-0.03em]"
                        >
                          {group.meta.label}
                        </h2>
                        <Badge variant="secondary">{group.items.length}</Badge>
                      </div>
                      <p className="text-muted-foreground text-sm">{group.meta.description}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3.5">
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
    </div>
  );
}
