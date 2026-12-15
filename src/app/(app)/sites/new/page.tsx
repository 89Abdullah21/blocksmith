import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SiteComposer } from "@/components/builder/site-composer";
import type { ComposerTemplate } from "@/components/builder/site-composer";
import type { Item, Profile } from "@/types/database";

export const metadata = { title: "Create your own site" };

type ItemRow = Pick<
  Item,
  | "id"
  | "name"
  | "description"
  | "kind"
  | "slot"
  | "visibility"
  | "owner_id"
  | "current_version_id"
  | "tags"
  | "updated_at"
>;

type ProfileRow = Pick<Profile, "id" | "username" | "display_name">;

const ITEM_FIELDS =
  "id, name, description, kind, slot, visibility, owner_id, current_version_id, tags, updated_at";

export default async function NewSitePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [ownRes, publicRes, profileRes, savesRes, favoritesRes] = await Promise.all([
    supabase
      .from("items")
      .select(ITEM_FIELDS)
      .eq("owner_id", user.id)
      .not("current_version_id", "is", null)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(200),
    supabase
      .from("items")
      .select(ITEM_FIELDS)
      .eq("visibility", "public")
      .neq("owner_id", user.id)
      .not("current_version_id", "is", null)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(200),
    supabase.from("profiles").select("id, username, display_name").eq("id", user.id).maybeSingle(),
    supabase.from("saves").select("item_id").eq("user_id", user.id),
    supabase.from("favorites").select("item_id").eq("user_id", user.id),
  ]);

  const ownItems = (ownRes.data ?? []) as ItemRow[];
  const publicItems = (publicRes.data ?? []) as ItemRow[];
  const profile = profileRes.data as ProfileRow | null;

  const savedItemIds = new Set<string>([
    ...((savesRes.data ?? []) as Array<{ item_id: string }>).map((save) => save.item_id),
    ...((favoritesRes.data ?? []) as Array<{ item_id: string }>).map((favorite) => favorite.item_id),
  ]);

  const knownIds = new Set([...ownItems, ...publicItems].map((item) => item.id));
  const missingSavedIds = [...savedItemIds].filter((id) => !knownIds.has(id));
  let savedExtraItems: ItemRow[] = [];
  if (missingSavedIds.length > 0) {
    const { data: rawSavedItems } = await supabase
      .from("items")
      .select(ITEM_FIELDS)
      .in("id", missingSavedIds)
      .not("current_version_id", "is", null)
      .is("deleted_at", null);
    savedExtraItems = (rawSavedItems ?? []) as ItemRow[];
  }

  const ownerIds = [
    ...new Set([...publicItems, ...savedExtraItems].map((item) => item.owner_id)),
  ];
  let owners = new Map<string, ProfileRow>();
  if (ownerIds.length > 0) {
    const { data: rawOwners } = await supabase
      .from("profiles")
      .select("id, username, display_name")
      .in("id", ownerIds);
    owners = new Map(((rawOwners ?? []) as ProfileRow[]).map((owner) => [owner.id, owner]));
  }

  const toTemplate = (item: ItemRow, isOwn: boolean): ComposerTemplate => {
    const owner = owners.get(item.owner_id);
    return {
      id: item.id,
      versionId: item.current_version_id!,
      name: item.name,
      description: item.description,
      kind: item.kind,
      slot: item.slot,
      visibility: item.visibility,
      ownerId: item.owner_id,
      ownerName: isOwn ? "You" : (owner?.display_name ?? owner?.username ?? "Community"),
      isOwn,
      isSaved: savedItemIds.has(item.id),
      tags: item.tags,
    };
  };

  const templates: ComposerTemplate[] = [
    ...ownItems.map((item) => toTemplate(item, true)),
    ...publicItems.map((item) => toTemplate(item, false)),
    ...savedExtraItems.map((item) => toTemplate(item, item.owner_id === user.id)),
  ];

  const displayName = profile?.display_name ?? profile?.username;

  return (
    <SiteComposer
      templates={templates}
      defaultName={displayName ? `${displayName}'s site` : "My site"}
    />
  );
}
