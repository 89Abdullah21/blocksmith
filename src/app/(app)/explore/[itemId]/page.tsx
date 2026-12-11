import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Boxes, Library, Globe, Heart, Bookmark, User } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { formatRelativeTime } from "@/lib/utils";
import { ItemPreviewTab } from "@/components/preview/item-preview-tab";
import { CommunityItemActions } from "@/components/feed/community-item-actions";
import type { Item, ItemVersion, Profile, BlockJson } from "@/types/database";

type ItemRow = Pick<
  Item,
  "id" | "name" | "description" | "kind" | "slot" | "tags" | "technologies" | "is_builder_ready"
  | "save_count" | "like_count" | "owner_id" | "current_version_id" | "license" | "updated_at"
>;

type VersionRow = Pick<ItemVersion, "id" | "number" | "file_manifest" | "storage_prefix" | "created_at">;
type ProfileRow = Pick<Profile, "username" | "display_name" | "avatar_url">;

export default async function ExploreItemPage({
  params,
}: {
  params: Promise<{ itemId: string }>;
}) {
  const { itemId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: rawItem } = await supabase
    .from("items")
    .select(
      "id, name, description, kind, slot, tags, technologies, is_builder_ready, save_count, like_count, owner_id, current_version_id, license, updated_at",
    )
    .eq("id", itemId)
    .eq("visibility", "public")
    .is("deleted_at", null)
    .single();

  const item = rawItem as ItemRow | null;
  if (!item) notFound();

  // Fetch author profile
  const { data: rawProfile } = await supabase
    .from("profiles")
    .select("username, display_name, avatar_url")
    .eq("id", item.owner_id)
    .single();
  const author = rawProfile as ProfileRow | null;

  // Fetch latest version
  const { data: rawVersions } = await supabase
    .from("item_versions")
    .select("id, number, file_manifest, storage_prefix, created_at")
    .eq("item_id", itemId)
    .order("number", { ascending: false })
    .limit(10);
  const versions = (rawVersions ?? []) as VersionRow[];
  const latestVersion = versions[0] ?? null;

  // Check if current user liked/saved this item
  let isLiked = false;
  let isSaved = false;
  if (user) {
    const [likeRes, saveRes] = await Promise.all([
      supabase.from("likes").select("user_id").eq("user_id", user.id).eq("item_id", itemId).maybeSingle(),
      supabase.from("saves").select("user_id").eq("user_id", user.id).eq("item_id", itemId).maybeSingle(),
    ]);
    isLiked = likeRes.data != null;
    isSaved = saveRes.data != null;
  }

  // Fetch HTML for preview
  let previewHtml: string | null = null;
  let previewBlockJson: BlockJson | null = null;
  if (latestVersion) {
    const htmlEntry = latestVersion.file_manifest.find(
      (f) => f.path === "block.html" || f.path === "index.html",
    );
    if (htmlEntry) {
      const { data: htmlFile } = await supabase.storage
        .from("item-files")
        .download(`${latestVersion.storage_prefix}/${htmlEntry.path}`);
      if (htmlFile) previewHtml = await htmlFile.text();
    }
    const jsonEntry = latestVersion.file_manifest.find((f) => f.path === "block.json");
    if (jsonEntry) {
      const { data: jsonFile } = await supabase.storage
        .from("item-files")
        .download(`${latestVersion.storage_prefix}/${jsonEntry.path}`);
      if (jsonFile) {
        try { previewBlockJson = JSON.parse(await jsonFile.text()) as BlockJson; } catch { /* ignore */ }
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link href="/explore">
            <Button variant="ghost" size="icon" className="mt-0.5">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10">
                {item.kind === "block" ? (
                  <Boxes className="h-4 w-4 text-primary" />
                ) : (
                  <Library className="h-4 w-4 text-primary" />
                )}
              </div>
              <h1 className="text-xl font-bold tracking-tight">{item.name}</h1>
            </div>
            {item.description && (
              <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="gap-1">
                <Globe className="h-3 w-3" /> Public
              </Badge>
              {item.is_builder_ready && <Badge variant="success">Builder-ready</Badge>}
              {item.slot && (
                <Badge variant="secondary" className="capitalize">{item.slot}</Badge>
              )}
              {item.license && (
                <Badge variant="outline">{item.license}</Badge>
              )}
              {item.tags.map((tag) => (
                <Badge key={tag} variant="outline">{tag}</Badge>
              ))}
            </div>
            {author && (
              <Link
                href={`/u/${author.username}`}
                className="mt-2 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                <User className="h-3.5 w-3.5" />
                {author.display_name ?? author.username}
              </Link>
            )}
          </div>
        </div>

        {user && (
          <CommunityItemActions
            itemId={item.id}
            versionId={latestVersion?.id ?? ""}
            isLiked={isLiked}
            isSaved={isSaved}
            likeCount={item.like_count}
            saveCount={item.save_count}
            isOwner={user.id === item.owner_id}
          />
        )}
      </div>

      <div className="flex gap-4 text-sm text-muted-foreground">
        <span className="flex items-center gap-1">
          <Heart className="h-3.5 w-3.5" /> {item.like_count} likes
        </span>
        <span className="flex items-center gap-1">
          <Bookmark className="h-3.5 w-3.5" /> {item.save_count} saves
        </span>
        <span>Updated {formatRelativeTime(item.updated_at)}</span>
      </div>

      <Separator />

      <Tabs defaultValue={previewHtml ? "preview" : "files"}>
        <TabsList>
          {previewHtml && <TabsTrigger value="preview">Preview</TabsTrigger>}
          <TabsTrigger value="files">Files</TabsTrigger>
          {item.technologies.length > 0 && <TabsTrigger value="meta">Details</TabsTrigger>}
        </TabsList>

        {previewHtml && (
          <TabsContent value="preview" className="mt-4">
            <ItemPreviewTab htmlContent={previewHtml} blockJson={previewBlockJson} />
          </TabsContent>
        )}

        <TabsContent value="files" className="mt-4">
          {latestVersion ? (
            <div className="rounded-md border">
              <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-2">
                <span className="text-sm font-medium">Version {latestVersion.number}</span>
                <span className="text-xs text-muted-foreground">
                  {latestVersion.file_manifest.length} files
                </span>
              </div>
              <div className="divide-y">
                {latestVersion.file_manifest.map((f) => (
                  <div key={f.path} className="flex items-center justify-between px-4 py-2 text-sm">
                    <span className="font-mono text-xs">{f.path}</span>
                    <span className="text-xs text-muted-foreground">
                      {f.size < 1024 ? `${f.size}B` : `${(f.size / 1024).toFixed(1)}KB`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No files available.</p>
          )}
        </TabsContent>

        <TabsContent value="meta" className="mt-4">
          {item.technologies.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium">Technologies</p>
              <div className="flex flex-wrap gap-1.5">
                {item.technologies.map((tech) => (
                  <Badge key={tech} variant="outline">{tech}</Badge>
                ))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
