import { notFound } from "next/navigation";
import Link from "next/link";
import { Globe, Settings } from "lucide-react";
import { createClient, getClaimsUser } from "@/lib/supabase/server";
import { cached, cacheKeys } from "@/lib/cache";
import { Button } from "@/components/ui/button";
import { Blob, DotGrid } from "@/components/shared/atmosphere";
import { DarkHero, EmptyState, ItemCard } from "@/components/shared/item-card";
import type { Item, Profile } from "@/types/database";

type ProfileRow = Pick<Profile, "id" | "username" | "display_name" | "avatar_url" | "bio">;
type ItemRow = Pick<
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
  | "updated_at"
>;

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const supabase = await createClient();

  // Both reads below are cached for 120s. Safe to share across viewers: the
  // profile columns are public (RLS lets everyone read profiles) and the item
  // list only contains public, non-deleted items. Profile edits invalidate the
  // profile key; publish/delete/new-version actions invalidate the items key.
  const profile = await cached(cacheKeys.profile(username), 120, async () => {
    const { data: rawProfile } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url, bio")
      .eq("username", username)
      .single();
    return rawProfile as ProfileRow | null;
  });
  if (!profile) notFound();

  const items = await cached(cacheKeys.profileItems(profile.id), 120, async () => {
    const { data: rawItems } = await supabase
      .from("items")
      .select(
        "id, name, description, kind, slot, tags, is_builder_ready, save_count, like_count, updated_at",
      )
      .eq("owner_id", profile.id)
      .eq("visibility", "public")
      .not("current_version_id", "is", null)
      .is("deleted_at", null)
      .order("save_count", { ascending: false })
      .limit(48);
    return (rawItems ?? []) as ItemRow[];
  });

  const viewer = await getClaimsUser(supabase);
  const isOwner = viewer?.id === profile.id;
  const displayName = profile.display_name ?? profile.username;
  const initials =
    displayName
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "U";
  const totals = items.reduce(
    (sum, item) => ({ likes: sum.likes + item.like_count, saves: sum.saves + item.save_count }),
    { likes: 0, saves: 0 },
  );
  const stats = [
    { label: "Blocks", value: items.length },
    { label: "Likes", value: totals.likes },
    { label: "Saves", value: totals.saves },
  ];

  return (
    <div className="anim-enter">
      <DarkHero className="pt-14">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <DotGrid mask="radial-gradient(ellipse 60% 80% at 20% 30%, #000 10%, transparent 70%)" />
          <Blob
            tone="indigo"
            strength={0.32}
            style={{ left: "-10%", top: "-20%", width: "50%", height: "140%" }}
          />
          <Blob
            tone="teal"
            strength={0.3}
            style={{ right: 0, top: "10%", width: "46%", height: "120%", animationDelay: "-8s" }}
          />
        </div>
        <div className="relative flex max-w-[1200px] flex-wrap items-center gap-[22px]">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt=""
              className="h-24 w-24 shrink-0 rounded-full object-cover shadow-[0_0_0_4px_rgba(255,255,255,0.12),0_20px_50px_-20px_rgba(91,124,255,0.8)]"
            />
          ) : (
            <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2A5A8E] to-[#1FB89A] text-[32px] font-semibold text-white shadow-[0_0_0_4px_rgba(255,255,255,0.12),0_20px_50px_-20px_rgba(91,124,255,0.8)]">
              {initials}
            </span>
          )}
          <div className="flex-[1_1_300px]">
            <h1 className="page-title">{displayName}</h1>
            <p className="mt-1.5 text-[#B8BCC5]">@{profile.username}</p>
            {profile.bio && <p className="mt-3 max-w-[560px] text-[#D3D6DC]">{profile.bio}</p>}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {stats.map((stat) => (
              <div key={stat.label} className="glass-dark rounded-2xl px-[18px] py-3 text-center">
                <b className="block text-2xl leading-none font-semibold tracking-[-0.03em]">
                  {stat.value}
                </b>
                <span className="mt-1.5 block text-[13px] text-[#A3A8B2]">{stat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </DarkHero>

      <div className="mt-7">
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <h2 className="mr-auto text-[clamp(26px,2.6vw,34px)] leading-[1.08] font-semibold tracking-[-0.035em]">
            Published blocks
          </h2>
          {isOwner && (
            <Button asChild variant="outline" size="sm" className="h-9">
              <Link href="/settings">
                <Settings />
                Edit profile
              </Link>
            </Button>
          )}
        </div>

        {items.length === 0 ? (
          <EmptyState icon={Globe} title="Nothing published yet">
            <p className="mt-1.5">Public blocks from @{profile.username} will show up here.</p>
          </EmptyState>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3.5">
            {items.map((item) => (
              <ItemCard key={item.id} item={item} href={`/explore/${item.id}`} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
