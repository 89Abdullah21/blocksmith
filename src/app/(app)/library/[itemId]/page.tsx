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
  ChevronRight,
  FileText,
  Download,
  Tag,
  Code2,
} from "lucide-react";
import { createClient, getClaimsUser } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatRelativeTime } from "@/lib/utils";
import { ItemActions } from "@/components/library/item-actions";
import { ItemPreviewTab } from "@/components/preview/item-preview-tab";
import { VersionHistory } from "@/components/library/version-history";
import { BuilderReadyCheck } from "@/components/library/builder-ready-check";
import { EditFileButton } from "@/components/library/edit-file-button";
import { inlineLocalAssets } from "@/lib/preview/inline-assets";
import { extractVisualOverrides } from "@/lib/visual-editor/css";
import { extractVisualTextOverrides } from "@/lib/visual-editor/text";
import { isEditableFilePath } from "@/lib/files/editable";
import type { Item, ItemVersion, BlockJson } from "@/types/database";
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

export default async function ItemDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ itemId: string }>;
  searchParams: Promise<{ version?: string; tab?: string }>;
}) {
  const { itemId } = await params;
  const { version: requestedVersionId, tab: requestedTab } = await searchParams;
  const supabase = await createClient();

  const user = await getClaimsUser(supabase);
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
  const viewedVersion =
    (requestedVersionId && versions.find((version) => version.id === requestedVersionId)) ||
    latestVersion;
  const isViewingOlderVersion =
    viewedVersion != null && latestVersion != null && viewedVersion.id !== latestVersion.id;
  const isCurrentVersion =
    viewedVersion != null && viewedVersion.id === item.current_version_id;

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
  let previewHtmlPath: string | null = null;
  let previewBlockJson: BlockJson | null = null;
  let initialVisualOverrides: VisualStyleRule[] = [];
  let initialVisualTextOverrides: VisualTextRule[] = [];
  if (viewedVersion) {
    const htmlEntry = viewedVersion.file_manifest.find(
      (file) => file.path === "block.html" || file.path === "index.html",
    );
    if (htmlEntry) {
      const { data: htmlFile } = await supabase.storage
        .from("item-files")
        .download(`${viewedVersion.storage_prefix}/${htmlEntry.path}`);
      if (htmlFile) {
        const rawHtml = await htmlFile.text();
        previewHtmlPath = htmlEntry.path;
        initialVisualOverrides = extractVisualOverrides(rawHtml);
        initialVisualTextOverrides = extractVisualTextOverrides(rawHtml);
        previewHtml = await inlineLocalAssets({
          html: rawHtml,
          entryPath: htmlEntry.path,
          manifest: viewedVersion.file_manifest,
          load: async (path) => {
            const { data } = await supabase.storage
              .from("item-files")
              .download(`${viewedVersion.storage_prefix}/${path}`);
            return data ?? null;
          },
        });
      }
    }
    const jsonEntry = viewedVersion.file_manifest.find((file) => file.path === "block.json");
    if (jsonEntry) {
      const { data: jsonFile } = await supabase.storage
        .from("item-files")
        .download(`${viewedVersion.storage_prefix}/${jsonEntry.path}`);
      if (jsonFile) {
        try {
          previewBlockJson = JSON.parse(await jsonFile.text()) as BlockJson;
        } catch {
          // ignore malformed block.json
        }
      }
    }
  }

  const validTabs = ["preview", "files", "versions", "meta"] as const;
  const tabParam = validTabs.find((tab) => tab === requestedTab) ?? null;
  const activeTab = tabParam === "preview" && !previewHtml ? "files" : (tabParam ?? (previewHtml ? "preview" : "files"));

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="text-muted-foreground flex min-w-0 items-center gap-1 text-sm">
        <Button asChild variant="ghost" size="sm" className="-ml-2 h-8 shrink-0 gap-1.5">
          <Link href="/library">
            <ArrowLeft className="h-4 w-4" />
            Library
          </Link>
        </Button>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        <span className="text-foreground/80 truncate">{item.name}</span>
      </div>

      {/* Hero */}
      <section className="glass rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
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
                  <VisibilityBadge visibility={item.visibility} />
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

            {item.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {item.tags.map((tag) => (
                  <Badge key={tag} variant="outline">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {isOwner && (
            <div className="shrink-0">
              <ItemActions
                itemId={item.id}
                isFavorite={isFavorite}
                currentVisibility={item.visibility}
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
      <Tabs
        key={`${viewedVersion?.id ?? "latest"}:${activeTab}`}
        defaultValue={activeTab}
        className="space-y-4"
      >
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <TabsList className="w-max min-w-full sm:min-w-0">
            {previewHtml && <TabsTrigger value="preview">Preview</TabsTrigger>}
            <TabsTrigger value="files">Files</TabsTrigger>
            <TabsTrigger value="versions">
              Versions{versions.length > 0 ? ` (${versions.length})` : ""}
            </TabsTrigger>
            <TabsTrigger value="meta">Details</TabsTrigger>
          </TabsList>
        </div>

        {previewHtml && (
          <TabsContent value="preview" className="mt-0">
            <ItemPreviewTab
              htmlContent={previewHtml}
              blockJson={previewBlockJson}
              editor={
                previewHtmlPath && isCurrentVersion && viewedVersion
                  ? {
                      itemId: item.id,
                      itemName: item.name,
                      versionId: viewedVersion.id,
                      versionNumber: viewedVersion.number,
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
          {viewedVersion ? (
            <div className="overflow-hidden rounded-2xl border border-white/60 bg-white/40 dark:border-white/10 dark:bg-white/5">
              {isViewingOlderVersion && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs">
                  <span className="text-amber-700 dark:text-amber-300">
                    You are viewing version {viewedVersion.number}, not the current version.
                  </span>
                  <Button asChild variant="outline" size="sm" className="h-7 gap-1.5 text-xs">
                    <Link href={`/library/${item.id}`}>Back to current version</Link>
                  </Button>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/60 bg-white/50 px-4 py-2.5 dark:border-white/10 dark:bg-white/5">
                <span className="text-sm font-medium">
                  Version {viewedVersion.number}
                  {isViewingOlderVersion && (
                    <span className="text-muted-foreground ml-1.5 font-normal">(older)</span>
                  )}
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="text-muted-foreground text-xs">
                    {viewedVersion.file_manifest.length} file
                    {viewedVersion.file_manifest.length !== 1 ? "s" : ""}
                  </span>
                  <Button asChild variant="outline" size="sm" className="h-8 gap-1.5">
                    <a
                      href={`/api/items/${item.id}/zip?versionId=${encodeURIComponent(viewedVersion.id)}`}
                      download
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download ZIP
                    </a>
                  </Button>
                </div>
              </div>
                <div className="divide-y divide-white/50 dark:divide-white/10">
                  {viewedVersion.file_manifest.map((file) => (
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
                        {isCurrentVersion && isEditableFilePath(file.path) && (
                          <EditFileButton
                            itemId={item.id}
                            itemName={item.name}
                            versionId={viewedVersion.id}
                            versionNumber={viewedVersion.number}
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
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-14 text-center">
              <Library className="text-muted-foreground/40 mb-3 h-8 w-8" />
              <p className="text-sm font-medium">No files saved for this template</p>
              <p className="text-muted-foreground mt-1 max-w-sm text-xs">
                Templates created before the upload fix may have no stored files. Delete this entry
                and create it again to attach files.
              </p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="versions" className="mt-0 space-y-4">
          {item.kind === "block" && latestVersion && (
            <BuilderReadyCheck
              itemId={item.id}
              versionId={latestVersion.id}
              isBuilderReady={item.is_builder_ready}
              isOwner={isOwner}
            />
          )}
          <VersionHistory
            itemId={item.id}
            versions={versions.map((version) => ({
              id: version.id,
              number: version.number,
              changelog: version.changelog,
              fileCount: version.file_manifest.length,
              createdAt: version.created_at,
              isCurrent: version.id === item.current_version_id,
              hasPreview: version.file_manifest.some(
                (file) => file.path === "block.html" || file.path === "index.html",
              ),
            }))}
            currentVersionId={item.current_version_id}
            viewedVersionId={viewedVersion?.id}
            isOwner={isOwner}
          />
        </TabsContent>

        <TabsContent value="meta" className="mt-0 space-y-5">
          <dl className="grid gap-2.5 sm:grid-cols-2">
            <DetailRow label="Type" value={<span className="capitalize">{item.kind}</span>} />
            <DetailRow
              label="Category"
              value={<span className="capitalize">{item.slot ?? "Uncategorized"}</span>}
            />
            <DetailRow
              label="Visibility"
              value={<span className="capitalize">{item.visibility}</span>}
            />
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
