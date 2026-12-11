import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Globe,
  Lock,
  Link as LinkIcon,
  Boxes,
  Library,
  Heart,
  Bookmark,
  Clock,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { formatRelativeTime } from "@/lib/utils";
import { ItemActions } from "@/components/library/item-actions";
import { ItemPreviewTab } from "@/components/preview/item-preview-tab";
import type { Item, ItemVersion, BlockJson } from "@/types/database";

type ItemRow = Pick<
  Item,
  | "id"
  | "name"
  | "description"
  | "kind"
  | "slot"
  | "tags"
  | "technologies"
  | "visibility"
  | "is_builder_ready"
  | "is_starter"
  | "save_count"
  | "like_count"
  | "current_version_id"
  | "owner_id"
  | "updated_at"
  | "created_at"
>;

type VersionRow = Pick<
  ItemVersion,
  "id" | "number" | "changelog" | "file_manifest" | "storage_prefix" | "created_at"
>;

function VisibilityBadge({ visibility }: { visibility: string }) {
  if (visibility === "public")
    return (
      <Badge variant="secondary" className="gap-1">
        <Globe className="h-3 w-3" /> Public
      </Badge>
    );
  if (visibility === "unlisted")
    return (
      <Badge variant="secondary" className="gap-1">
        <LinkIcon className="h-3 w-3" /> Unlisted
      </Badge>
    );
  return (
    <Badge variant="secondary" className="gap-1">
      <Lock className="h-3 w-3" /> Private
    </Badge>
  );
}

export default async function ItemDetailPage({
  params,
}: {
  params: Promise<{ itemId: string }>;
}) {
  const { itemId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: rawItem } = await supabase
    .from("items")
    .select(
      "id, name, description, kind, slot, tags, technologies, visibility, is_builder_ready, is_starter, save_count, like_count, current_version_id, owner_id, updated_at, created_at",
    )
    .eq("id", itemId)
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .single();

  const item = rawItem as ItemRow | null;
  if (!item) notFound();

  const { data: rawVersions } = await supabase
    .from("item_versions")
    .select("id, number, changelog, file_manifest, storage_prefix, created_at")
    .eq("item_id", itemId)
    .order("number", { ascending: false })
    .limit(20);

  const versions = (rawVersions ?? []) as VersionRow[];
  const latestVersion = versions[0] ?? null;

  const { data: rawFav } = await supabase
    .from("favorites")
    .select("item_id")
    .eq("user_id", user.id)
    .eq("item_id", itemId)
    .maybeSingle();

  const isFavorite = rawFav != null;
  const isOwner = item.owner_id === user.id;

  // Fetch HTML content for preview (from storage)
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
      if (htmlFile) {
        previewHtml = await htmlFile.text();
      }
    }
    // Fetch block.json if available
    const jsonEntry = latestVersion.file_manifest.find((f) => f.path === "block.json");
    if (jsonEntry) {
      const { data: jsonFile } = await supabase.storage
        .from("item-files")
        .download(`${latestVersion.storage_prefix}/${jsonEntry.path}`);
      if (jsonFile) {
        try {
          previewBlockJson = JSON.parse(await jsonFile.text()) as BlockJson;
        } catch {
          // ignore malformed block.json
        }
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link href="/library">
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
              <VisibilityBadge visibility={item.visibility} />
              {item.is_builder_ready && <Badge variant="success">Builder-ready</Badge>}
              {item.slot && (
                <Badge variant="secondary" className="capitalize">
                  {item.slot}
                </Badge>
              )}
              {item.tags.map((tag) => (
                <Badge key={tag} variant="outline">
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        {isOwner && (
          <ItemActions itemId={item.id} isFavorite={isFavorite} />
        )}
      </div>

      {/* Stats */}
      <div className="flex gap-6 text-sm text-muted-foreground">
        <span className="flex items-center gap-1">
          <Heart className="h-3.5 w-3.5" /> {item.like_count} likes
        </span>
        <span className="flex items-center gap-1">
          <Bookmark className="h-3.5 w-3.5" /> {item.save_count} saves
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" /> Updated {formatRelativeTime(item.updated_at)}
        </span>
      </div>

      <Separator />

      {/* Tabs */}
      <Tabs defaultValue={previewHtml ? "preview" : "files"}>
        <TabsList>
          {previewHtml && <TabsTrigger value="preview">Preview</TabsTrigger>}
          <TabsTrigger value="files">Files</TabsTrigger>
          <TabsTrigger value="versions">
            Versions{versions.length > 0 ? ` (${versions.length})` : ""}
          </TabsTrigger>
          {item.technologies.length > 0 && (
            <TabsTrigger value="meta">Details</TabsTrigger>
          )}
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
                <span className="text-sm font-medium">
                  Version {latestVersion.number}
                </span>
                <span className="text-xs text-muted-foreground">
                  {latestVersion.file_manifest.length} file
                  {latestVersion.file_manifest.length !== 1 ? "s" : ""}
                </span>
              </div>
              <div className="divide-y">
                {latestVersion.file_manifest.map((f) => (
                  <div key={f.path} className="flex items-center justify-between px-4 py-2 text-sm">
                    <span className="font-mono text-xs">{f.path}</span>
                    <span className="text-xs text-muted-foreground">
                      {f.size < 1024
                        ? `${f.size}B`
                        : `${(f.size / 1024).toFixed(1)}KB`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16">
              <Library className="mb-3 h-8 w-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No versions yet.</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="versions" className="mt-4">
          {versions.length > 0 ? (
            <div className="space-y-2">
              {versions.map((v) => (
                <div
                  key={v.id}
                  className="flex items-start gap-3 rounded-lg border bg-card px-4 py-3"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    v{v.number}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm">{v.changelog}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatRelativeTime(v.created_at)} ·{" "}
                      {v.file_manifest.length} file
                      {v.file_manifest.length !== 1 ? "s" : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16">
              <Clock className="mb-3 h-8 w-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No version history yet.</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="meta" className="mt-4">
          <div className="space-y-4">
            {item.technologies.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-medium">Technologies</p>
                <div className="flex flex-wrap gap-1.5">
                  {item.technologies.map((tech) => (
                    <Badge key={tech} variant="outline">
                      {tech}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
