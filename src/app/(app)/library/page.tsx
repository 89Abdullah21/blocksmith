import Link from "next/link";
import { Plus } from "lucide-react";
import { createClient, getClaimsUser } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { LibraryList } from "@/components/library/library-list";
import { LibraryFilters } from "@/components/library/library-filters";
import type { ItemKind, Item } from "@/types/database";

export const metadata = { title: "Library" };

type SearchParams = {
  kind?: string;
  cat?: string;
  slot?: string;
  q?: string;
  sort?: string;
  filter?: string;
  view?: string;
};

type ItemRow = Pick<
  Item,
  "id" | "name" | "description" | "kind" | "slot" | "tags" | "technologies" | "visibility" | "is_builder_ready" | "save_count" | "like_count" | "updated_at" | "created_at"
>;

async function getItems(userId: string, params: SearchParams): Promise<ItemRow[]> {
  const supabase = await createClient();

  let query = supabase
    .from("items")
    .select("id, name, description, kind, slot, tags, technologies, visibility, is_builder_ready, save_count, like_count, updated_at, created_at")
    .eq("owner_id", userId)
    .is("deleted_at", null);

  if (params.kind) query = query.eq("kind", params.kind as ItemKind);
  if (params.slot) query = query.eq("slot", params.slot);

  if (params.q) {
    query = query.textSearch("search_vec", params.q, { type: "websearch" });
  }

  if (params.filter === "favorites") {
    const { data: rawFavs } = await supabase
      .from("favorites")
      .select("item_id")
      .eq("user_id", userId);
    const favs = rawFavs as { item_id: string }[] | null;
    const favIds = (favs ?? []).map((f) => f.item_id);
    if (favIds.length === 0) return [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    query = (query as any).in("id", favIds);
  }

  const sort = params.sort ?? "updated";
  if (sort === "name") {
    query = query.order("name");
  } else if (sort === "created") {
    query = query.order("created_at", { ascending: false });
  } else if (sort === "saves") {
    query = query.order("save_count", { ascending: false });
  } else {
    query = query.order("updated_at", { ascending: false });
  }

  const { data } = await query.limit(100);
  return (data ?? []) as ItemRow[];
}

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const user = await getClaimsUser(supabase);
  if (!user) return null;

  const items = await getItems(user.id, params);
  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();
  const ownerUsername = (profile as { username?: string } | null)?.username ?? null;

  return (
    <div className="anim-enter space-y-[18px]">
      <div className="mb-[26px] flex flex-wrap items-end gap-4">
        <div className="mr-auto">
          <h1 className="page-title">My library</h1>
          <p className="text-muted-foreground mt-2">
            Every block and snippet you’ve saved. {items.length} item
            {items.length !== 1 ? "s" : ""}.
          </p>
        </div>
        <Button asChild className="h-11 px-5 text-[15px]">
          <Link href="/library/new">
            <Plus />
            New block
          </Link>
        </Button>
      </div>

      <LibraryFilters params={params} />
      <LibraryList
        items={items}
        view={(params.view as "grid" | "list") ?? "grid"}
        ownerUsername={ownerUsername}
      />
    </div>
  );
}
