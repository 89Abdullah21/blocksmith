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

  const [ownRes, publicRes, profileRes] = await Promise.all([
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
  ]);

  const ownItems = (ownRes.data ?? []) as ItemRow[];
  const publicItems = (publicRes.data ?? []) as ItemRow[];
  const profile = profileRes.data as ProfileRow | null;

  const ownerIds = [...new Set(publicItems.map((item) => item.owner_id))];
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
      tags: item.tags,
    };
  };

  const templates: ComposerTemplate[] = [
    ...ownItems.map((item) => toTemplate(item, true)),
    ...publicItems.map((item) => toTemplate(item, false)),
  ];

  const displayName = profile?.display_name ?? profile?.username;

  return (
    <SiteComposer
      templates={templates}
      defaultName={displayName ? `${displayName}'s site` : "My site"}
    />
  );
}
