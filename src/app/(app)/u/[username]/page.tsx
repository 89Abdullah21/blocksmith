import { notFound } from "next/navigation";
import Link from "next/link";
import { User, Globe, Boxes, Library, Heart, Bookmark } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { cached, cacheKeys } from "@/lib/cache";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatRelativeTime } from "@/lib/utils";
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

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="bg-primary/10 flex h-16 w-16 items-center justify-center rounded-full">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.display_name ?? profile.username}
              className="h-16 w-16 rounded-full object-cover"
            />
          ) : (
            <User className="text-primary h-7 w-7" />
          )}
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {profile.display_name ?? profile.username}
          </h1>
          <p className="text-muted-foreground text-sm">@{profile.username}</p>
          {profile.bio && <p className="text-muted-foreground mt-1 text-sm">{profile.bio}</p>}
        </div>
      </div>

      <div>
        <h2 className="mb-4 text-lg font-semibold">Public items ({items.length})</h2>

        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16">
            <Globe className="text-muted-foreground/40 mb-3 h-8 w-8" />
            <p className="text-muted-foreground text-sm">No public items yet.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <Link key={item.id} href={`/explore/${item.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <div className="bg-muted/40 flex h-28 items-center justify-center rounded-t-xl border-b">
                    {item.kind === "block" ? (
                      <Boxes className="text-primary/30 h-10 w-10" />
                    ) : (
                      <Library className="text-primary/30 h-10 w-10" />
                    )}
                  </div>
                  <CardContent className="p-3">
                    <p className="line-clamp-1 text-sm font-medium">{item.name}</p>
                    {item.description && (
                      <p className="text-muted-foreground mt-1 line-clamp-2 text-xs">
                        {item.description}
                      </p>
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
