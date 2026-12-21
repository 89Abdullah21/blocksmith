import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Boxes,
  Library,
  Globe,
  Heart,
  Bookmark,
  User,
  FileText,
  Download,
  ChevronRight,
  Clock,
  Tag,
  Code2,
} from "lucide-react";
import { createClient, getClaimsUser } from "@/lib/supabase/server";
import { cached, cacheKeys } from "@/lib/cache";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatRelativeTime } from "@/lib/utils";
import { ItemPreviewTab } from "@/components/preview/item-preview-tab";
import { CommunityItemActions } from "@/components/feed/community-item-actions";
import { EditFileButton } from "@/components/library/edit-file-button";
import { inlineLocalAssets } from "@/lib/preview/inline-assets";
import { extractVisualOverrides } from "@/lib/visual-editor/css";
import { extractVisualTextOverrides } from "@/lib/visual-editor/text";
import { isEditableFilePath } from "@/lib/files/editable";
import type { Item, ItemVersion, Profile, BlockJson } from "@/types/database";
import type { VisualStyleRule, VisualTextRule } from "@/lib/visual-editor/types";

type ItemRow = Pick<
  Item,
  | "id"
  | "name"
  | "description"
  | "kind"
  | "slot"
  | "tags"
  | "technologies"
  | "is_builder_ready"
  | "save_count"
  | "like_count"
  | "owner_id"
  | "current_version_id"
  | "license"
  | "updated_at"
>;

type VersionRow = Pick<
  ItemVersion,
  "id" | "number" | "file_manifest" | "storage_prefix" | "created_at"
>;
type ProfileRow = Pick<Profile, "username" | "display_name" | "avatar_url">;

type PublicItemDetail = { item: ItemRow; author: ProfileRow | null; versions: VersionRow[] };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadPublicItemDetail(
  supabase: Awaited<ReturnType<typeof createClient>>,
  itemId: string,
): Promise<PublicItemDetail | null> {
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
  if (!item) return null;

  const [{ data: rawProfile }, { data: rawVersions }] = await Promise.all([
    // Author profile
    supabase
      .from("profiles")
      .select("username, display_name, avatar_url")
      .eq("id", item.owner_id)
      .single(),
    // Latest versions
    supabase
      .from("item_versions")
      .select("id, number, file_manifest, storage_prefix, created_at")
      .eq("item_id", itemId)
      .order("number", { ascending: false })
      .limit(10),
  ]);

  return {
    item,
    author: rawProfile as ProfileRow | null,
    versions: (rawVersions ?? []) as VersionRow[],
  };
}

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  return `${(size / 1024).toFixed(1)} KB`;
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/60 bg-white/45 px-3 py-2.5 dark:border-white/10 dark:bg-white/5">
      <dt className="text-muted-foreground text-[10px] font-semibold tracking-[0.12em] uppercase">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium">{value}</dd>
    </div>
  );
}

export default async function ExploreItemPage({ params }: { params: Promise<{ itemId: string }> }) {
  const { itemId } = await params;
  const supabase = await createClient();

  const user = await getClaimsUser(supabase);

  // Public item data is cached for 120s. Safe to share: the loader only
  // returns items whose visibility is "public" (never private/unlisted) and
  // selects no per-user fields. Not-found results are not cached. Publish,
  // delete, new-version, like and save actions invalidate this key.
  const detail = UUID_RE.test(itemId)
    ? await cached(cacheKeys.publicItem(itemId), 120, () => loadPublicItemDetail(supabase, itemId))
    : null;
  if (!detail) notFound();

  const { item, author, versions } = detail;
  const latestVersion = versions[0] ?? null;

  const isOwner = user?.id === item.owner_id;

  // Per-user state: never cached. Check if current user liked/saved this item
  let isLiked = false;
  let isSaved = false;
  if (user) {
    const [likeRes, saveRes] = await Promise.all([
      supabase
        .from("likes")
        .select("user_id")
        .eq("user_id", user.id)
        .eq("item_id", itemId)
        .maybeSingle(),
      supabase
        .from("saves")
        .select("user_id")
        .eq("user_id", user.id)
        .eq("item_id", itemId)
        .maybeSingle(),
    ]);
    isLiked = likeRes.data != null;
    isSaved = saveRes.data != null;
  }

  // Fetch HTML for preview
  let previewHtml: string | null = null;
  let previewHtmlPath: string | null = null;
  let previewBlockJson: BlockJson | null = null;
  let initialVisualOverrides: VisualStyleRule[] = [];
  let initialVisualTextOverrides: VisualTextRule[] = [];
  if (latestVersion) {
    const htmlEntry = latestVersion.file_manifest.find(
      (file) => file.path === "block.html" || file.path === "index.html",
    );
    if (htmlEntry) {
      const { data: htmlFile } = await supabase.storage
        .from("item-files")
        .download(`${latestVersion.storage_prefix}/${htmlEntry.path}`);
      if (htmlFile) {
        const rawHtml = await htmlFile.text();
        previewHtmlPath = htmlEntry.path;
        initialVisualOverrides = extractVisualOverrides(rawHtml);
        initialVisualTextOverrides = extractVisualTextOverrides(rawHtml);
        previewHtml = await inlineLocalAssets({
          html: rawHtml,
          entryPath: htmlEntry.path,
          manifest: latestVersion.file_manifest,
          load: async (path) => {
            const { data } = await supabase.storage
              .from("item-files")
              .download(`${latestVersion.storage_prefix}/${path}`);
            return data ?? null;
          },
        });
      }
    }
    const jsonEntry = latestVersion.file_manifest.find((file) => file.path === "block.json");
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
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="text-muted-foreground flex min-w-0 items-center gap-1 text-sm">
        <Button asChild variant="ghost" size="sm" className="-ml-2 h-8 shrink-0 gap-1.5">
          <Link href="/explore">
            <ArrowLeft className="h-4 w-4" />
            Explore
          </Link>
        </Button>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        <span className="text-foreground/80 truncate">{item.name}</span>
      </div>

      {/* Hero */}
      <section className="glass rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                {item.kind === "block" ? (
                  <Boxes className="text-primary h-5 w-5" />
                ) : (
                  <Library className="text-primary h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-semibold tracking-[-0.035em] sm:text-[32px] sm:leading-[1.08]">{item.name}</h1>
                  <Badge variant="secondary" className="gap-1">
                    <Globe className="h-3 w-3" /> Public
                  </Badge>
                  {item.is_builder_ready && <Badge variant="success">Builder-ready</Badge>}
                </div>
                <div className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="capitalize">{item.kind}</span>
                  {item.slot && (
                    <>
                      <span aria-hidden>·</span>
                      <span className="capitalize">{item.slot}</span>
                    </>
                  )}
                  <span aria-hidden>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Updated {formatRelativeTime(item.updated_at)}
                  </span>
                </div>
              </div>
            </div>

            {item.description && (
              <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
                {item.description}
              </p>
            )}

            {(item.license || item.tags.length > 0) && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {item.license && <Badge variant="outline">{item.license}</Badge>}
                {item.tags.map((tag) => (
                  <Badge key={tag} variant="outline">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}

            {author && (
              <Link
                href={`/u/${author.username}`}
                className="text-muted-foreground hover:text-foreground mt-4 inline-flex items-center gap-2 text-sm transition-colors"
              >
                <span className="bg-primary/10 text-primary flex h-7 w-7 items-center justify-center rounded-full">
                  <User className="h-3.5 w-3.5" />
                </span>
                <span>
                  by{" "}
                  <span className="text-foreground font-medium">
                    {author.display_name ?? author.username}
                  </span>
                  <span className="ml-1.5 text-xs">@{author.username}</span>
                </span>
              </Link>
            )}
          </div>

          {user && (
            <div className="w-full shrink-0 lg:w-auto">
              <CommunityItemActions
                itemId={item.id}
                versionId={latestVersion?.id ?? ""}
                isLiked={isLiked}
                isSaved={isSaved}
                likeCount={item.like_count}
                saveCount={item.save_count}
                isOwner={isOwner}
              />
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="mt-5 grid grid-cols-3 gap-2 sm:max-w-sm">
          <div className="rounded-xl border border-white/60 bg-white/45 px-2.5 py-2 text-center dark:border-white/10 dark:bg-white/5">
            <span className="text-muted-foreground flex items-center justify-center gap-1 text-[10px] font-medium tracking-wide uppercase">
              <Heart className="h-3 w-3" /> Likes
            </span>
            <p className="mt-0.5 text-lg font-semibold">{item.like_count}</p>
          </div>
          <div className="rounded-xl border border-white/60 bg-white/45 px-2.5 py-2 text-center dark:border-white/10 dark:bg-white/5">
            <span className="text-muted-foreground flex items-center justify-center gap-1 text-[10px] font-medium tracking-wide uppercase">
              <Bookmark className="h-3 w-3" /> Saves
            </span>
            <p className="mt-0.5 text-lg font-semibold">{item.save_count}</p>
          </div>
          <div className="rounded-xl border border-white/60 bg-white/45 px-2.5 py-2 text-center dark:border-white/10 dark:bg-white/5">
            <span className="text-muted-foreground flex items-center justify-center gap-1 text-[10px] font-medium tracking-wide uppercase">
              <FileText className="h-3 w-3" /> Files
            </span>
            <p className="mt-0.5 text-lg font-semibold">
              {latestVersion?.file_manifest.length ?? 0}
            </p>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <Tabs defaultValue={previewHtml ? "preview" : "files"} className="space-y-4">
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <TabsList className="w-max min-w-full sm:min-w-0">
            {previewHtml && <TabsTrigger value="preview">Preview</TabsTrigger>}
            <TabsTrigger value="files">Files</TabsTrigger>
            <TabsTrigger value="meta">Details</TabsTrigger>
          </TabsList>
        </div>

        {previewHtml && (
          <TabsContent value="preview" className="mt-0">
            <ItemPreviewTab
              htmlContent={previewHtml}
              blockJson={previewBlockJson}
              editor={
                user &&
                previewHtmlPath &&
                latestVersion &&
                latestVersion.id === item.current_version_id
                  ? {
                      itemId: item.id,
                      itemName: item.name,
                      versionId: latestVersion.id,
                      versionNumber: latestVersion.number,
                      htmlPath: previewHtmlPath,
                      isOwner,
                      initialOverrides: initialVisualOverrides,
                      initialTextOverrides: initialVisualTextOverrides,
                    }
                  : null
              }
            />
          </TabsContent>
        )}

        <TabsContent value="files" className="mt-0">
          {latestVersion ? (
            <div className="overflow-hidden rounded-2xl border border-white/60 bg-white/40 dark:border-white/10 dark:bg-white/5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/60 bg-white/50 px-4 py-2.5 dark:border-white/10 dark:bg-white/5">
                <span className="text-sm font-medium">Version {latestVersion.number}</span>
                <div className="flex items-center gap-2.5">
                  <span className="text-muted-foreground text-xs">
                    {latestVersion.file_manifest.length} file
                    {latestVersion.file_manifest.length !== 1 ? "s" : ""}
                  </span>
                  <Button asChild variant="outline" size="sm" className="h-8 gap-1.5">
                    <a
                      href={`/api/items/${item.id}/zip?versionId=${encodeURIComponent(latestVersion.id)}`}
                      download
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download ZIP
                    </a>
                  </Button>
                </div>
              </div>
              <div className="divide-y divide-white/50 dark:divide-white/10">
                {latestVersion.file_manifest.map((file) => (
                  <div
                    key={file.path}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="text-muted-foreground h-4 w-4 shrink-0" />
                      <span className="truncate font-mono text-xs">{file.path}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="text-muted-foreground text-xs">
                        {formatBytes(file.size)}
                      </span>
                      {user && isEditableFilePath(file.path) && (
                        <EditFileButton
                          itemId={item.id}
                          itemName={item.name}
                          versionId={latestVersion.id}
                          versionNumber={latestVersion.number}
                          filePath={file.path}
                          isOwner={isOwner}
                        />
                      )}
                      <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                        <a
                          href={`/api/items/${item.id}/file?path=${encodeURIComponent(file.path)}`}
                          download={file.path.split("/").pop()}
                          aria-label={`Download ${file.path}`}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-16">
              <FileText className="text-muted-foreground/40 mb-3 h-8 w-8" />
              <p className="text-muted-foreground text-sm">No files available.</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="meta" className="mt-0 space-y-5">
          <dl className="grid gap-2.5 sm:grid-cols-2">
            <DetailRow label="Type" value={<span className="capitalize">{item.kind}</span>} />
            <DetailRow
              label="Category"
              value={<span className="capitalize">{item.slot ?? "Uncategorized"}</span>}
            />
            <DetailRow label="License" value={item.license ?? "Not specified"} />
            <DetailRow
              label="Last updated"
              value={new Date(item.updated_at).toLocaleDateString(undefined, {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            />
          </dl>

          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
              <Code2 className="text-muted-foreground h-4 w-4" />
              Technologies
            </h3>
            {item.technologies.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {item.technologies.map((tech) => (
                  <Badge key={tech} variant="outline">
                    {tech}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">No technologies listed.</p>
            )}
          </div>

          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
              <Tag className="text-muted-foreground h-4 w-4" />
              Tags
            </h3>
            {item.tags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {item.tags.map((tag) => (
                  <Badge key={tag} variant="secondary">
                    {tag}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">No tags.</p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
