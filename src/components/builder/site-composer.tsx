"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Boxes,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Globe,
  GripVertical,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { DEFAULT_THEME } from "@/lib/constants";
import { createSiteFromTemplatesAction } from "@/app/actions/sites";
import { renderPage, resolveSiteSections } from "@/lib/sites/render-page";
import type { SiteFragmentMap } from "@/lib/sites/render-page";
import type { SiteSection, SiteTheme } from "@/types/database";

export interface ComposerTemplate {
  id: string;
  versionId: string;
  name: string;
  description: string | null;
  kind: "block" | "snippet";
  slot: string | null;
  visibility: "private" | "unlisted" | "public";
  ownerId: string;
  ownerName: string;
  isOwn: boolean;
  tags: string[];
}

interface SelectedTemplate {
  uid: string;
  template: ComposerTemplate;
  hidden: boolean;
}

const SLOT_ORDER = [
  "header",
  "hero",
  "features",
  "pricing",
  "testimonials",
  "cta",
  "footer",
  "other",
  "snippet",
] as const;

const SLOT_LABELS: Record<string, string> = {
  header: "Headers",
  hero: "Heroes",
  features: "Features",
  pricing: "Pricing",
  testimonials: "Testimonials",
  cta: "Call to action",
  footer: "Footers",
  other: "Other blocks",
  snippet: "Snippets",
};

type Scope = "all" | "mine" | "community";
type MobilePanel = "templates" | "order" | null;

interface SiteComposerProps {
  templates: ComposerTemplate[];
  defaultName: string;
}

export function SiteComposer({ templates, defaultName }: SiteComposerProps) {
  const router = useRouter();
  const [name, setName] = React.useState(defaultName);
  const [selected, setSelected] = React.useState<SelectedTemplate[]>([]);
  const [query, setQuery] = React.useState("");
  const [scope, setScope] = React.useState<Scope>("all");
  const [libraryOpen, setLibraryOpen] = React.useState(true);
  const [mobilePanel, setMobilePanel] = React.useState<MobilePanel>(null);
  const [creating, setCreating] = React.useState(false);
  const [dragIndex, setDragIndex] = React.useState<number | null>(null);

  const [fragments, setFragments] = React.useState<SiteFragmentMap>({});
  const fragmentsRef = React.useRef<SiteFragmentMap>({});
  const loadingRef = React.useRef<Set<string>>(new Set());
  const [fragmentErrors, setFragmentErrors] = React.useState<Set<string>>(new Set());
  const [, rerender] = React.useReducer((tick: number) => tick + 1, 0);

  const sections = React.useMemo<SiteSection[]>(
    () =>
      selected.map((entry, index) => ({
        id: `section-${index}`,
        slot: (entry.template.slot ?? "other") as SiteSection["slot"],
        itemId: entry.template.id,
        versionId: entry.template.versionId,
        hidden: entry.hidden,
        content: {},
      })),
    [selected],
  );

  const previewHtml = React.useMemo(() => {
    if (selected.length === 0) return null;
    const resolved = resolveSiteSections(sections, fragments);
    return renderPage(DEFAULT_THEME as SiteTheme, resolved, { mode: "preview" });
  }, [sections, fragments, selected.length]);

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return templates.filter((template) => {
      if (scope === "mine" && !template.isOwn) return false;
      if (scope === "community" && template.isOwn) return false;
      if (!needle) return true;
      return [
        template.name,
        template.description,
        template.slot,
        template.ownerName,
        ...template.tags,
      ]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(needle));
    });
  }, [templates, scope, query]);

  const groups = React.useMemo(
    () =>
      SLOT_ORDER.map((slot) => ({
        slot,
        label: SLOT_LABELS[slot] ?? slot,
        items: filtered.filter(
          (template) =>
            (template.slot ?? (template.kind === "snippet" ? "snippet" : "other")) === slot,
        ),
      })).filter((group) => group.items.length > 0),
    [filtered],
  );

  const isLoading = selected.some(
    (entry) =>
      !fragments[entry.template.versionId] && loadingRef.current.has(entry.template.versionId),
  );
  const hasFragmentError = selected.some((entry) => fragmentErrors.has(entry.template.versionId));

  async function loadFragment(template: ComposerTemplate, force = false) {
    if (loadingRef.current.has(template.versionId)) return;
    if (!force && fragmentsRef.current[template.versionId]) return;

    loadingRef.current.add(template.versionId);
    setFragmentErrors((previous) => {
      if (!previous.has(template.versionId)) return previous;
      const next = new Set(previous);
      next.delete(template.versionId);
      return next;
    });
    rerender();

    try {
      const response = await fetch(
        `/api/items/${template.id}/fragment?versionId=${encodeURIComponent(template.versionId)}`,
      );
      if (!response.ok) throw new Error("Preview unavailable");
      const data = (await response.json()) as SiteFragmentMap[string];
      fragmentsRef.current = { ...fragmentsRef.current, [template.versionId]: data };
      setFragments(fragmentsRef.current);
    } catch {
      setFragmentErrors((previous) => new Set(previous).add(template.versionId));
      toast.error(`Couldn't load the preview for “${template.name}”.`);
    } finally {
      loadingRef.current.delete(template.versionId);
      rerender();
    }
  }

  function addTemplate(template: ComposerTemplate) {
    const uid = `${template.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setSelected((previous) => [...previous, { uid, template, hidden: false }]);
    if (!fragmentsRef.current[template.versionId]) void loadFragment(template);
    toast.success(`Added “${template.name}”.`);
  }

  function removeSection(uid: string) {
    setSelected((previous) => previous.filter((entry) => entry.uid !== uid));
  }

  function moveSection(from: number, to: number) {
    if (from === to || from < 0 || to < 0) return;
    setSelected((previous) => {
      if (from >= previous.length || to >= previous.length) return previous;
      const next = [...previous];
      const [moved] = next.splice(from, 1);
      if (!moved) return previous;
      next.splice(to, 0, moved);
      return next;
    });
  }

  function toggleHidden(uid: string) {
    setSelected((previous) =>
      previous.map((entry) => (entry.uid === uid ? { ...entry, hidden: !entry.hidden } : entry)),
    );
  }

  async function handleCreate() {
    if (!name.trim()) {
      toast.error("Give your site a name first.");
      return;
    }
    if (selected.length === 0) {
      toast.error("Add at least one template to your page.");
      return;
    }

    setCreating(true);
    const result = await createSiteFromTemplatesAction({
      name: name.trim(),
      sections: selected.map((entry) => ({
        itemId: entry.template.id,
        versionId: entry.template.versionId,
      })),
    });
    setCreating(false);

    if (result.error || !result.siteId) {
      toast.error(result.error ?? "Failed to create the site.");
      return;
    }

    toast.success("Site created. Time to fine-tune it.");
    router.push(`/sites/${result.siteId}/builder`);
  }

  const addedCount = (template: ComposerTemplate) =>
    selected.filter((entry) => entry.template.id === template.id).length;

  const libraryPanel = (
    <aside
      aria-label="Available templates"
      className={cn(
        "fixed inset-y-0 left-0 z-40 w-[88vw] max-w-sm flex-col border-r border-white/60 bg-white/95 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/95",
        mobilePanel === "templates" ? "flex" : "hidden",
        "md:static md:z-auto md:w-[320px] md:max-w-none md:shrink-0 md:shadow-none",
        libraryOpen ? "md:flex" : "md:hidden",
      )}
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/60 px-3 dark:border-white/10">
        <div>
          <p className="text-sm font-semibold">Templates</p>
          <p className="text-muted-foreground text-[11px]">
            {templates.length} available · {selected.length} on page
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 md:hidden"
          onClick={() => setMobilePanel(null)}
          aria-label="Close templates"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="shrink-0 space-y-2 border-b border-white/60 p-3 dark:border-white/10">
        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search templates…"
            className="h-8 pl-8 text-xs"
          />
        </div>
        <div className="bg-muted/60 flex rounded-lg p-0.5 text-[11px] font-medium">
          {(
            [
              { id: "all", label: "All" },
              { id: "mine", label: "Mine" },
              { id: "community", label: "Community" },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setScope(option.id)}
              className={cn(
                "flex-1 rounded-md px-2 py-1 transition-colors",
                scope === option.id
                  ? "text-foreground bg-white shadow-sm dark:bg-white/10"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {templates.length === 0 ? (
          <div className="rounded-xl border border-dashed p-4 text-center">
            <Boxes className="text-muted-foreground/40 mx-auto mb-2 h-7 w-7" />
            <p className="text-sm font-medium">No templates yet</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Create a block in your library, or use a public community template.
            </p>
            <Button asChild size="sm" className="mt-3" variant="outline">
              <a href="/library/new">Create a template</a>
            </Button>
          </div>
        ) : groups.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-xs">
            No templates match your search.
          </p>
        ) : (
          <div className="space-y-5">
            {groups.map((group) => (
              <div key={group.slot}>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <p className="text-muted-foreground text-[10px] font-semibold tracking-[0.12em] uppercase">
                    {group.label}
                  </p>
                  <span className="text-muted-foreground/70 text-[10px]">{group.items.length}</span>
                </div>
                <div className="space-y-1.5">
                  {group.items.map((template) => {
                    const count = addedCount(template);
                    return (
                      <button
                        key={template.id}
                        type="button"
                        onClick={() => addTemplate(template)}
                        className={cn(
                          "group hover:border-primary/40 w-full rounded-xl border border-white/60 bg-white/50 p-2.5 text-left transition-colors hover:bg-white/80 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10",
                          count > 0 && "border-primary/30 bg-primary/5 dark:bg-primary/10",
                        )}
                      >
                        <div className="flex items-start gap-2">
                          <span className="bg-primary/10 text-primary mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">
                            {template.kind === "block" ? (
                              <Boxes className="h-3.5 w-3.5" />
                            ) : (
                              <Layers className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold">{template.name}</p>
                            <p className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px]">
                              <span className="capitalize">{template.slot ?? template.kind}</span>
                              <span aria-hidden>·</span>
                              <span className="inline-flex items-center gap-0.5">
                                {template.visibility === "public" ? (
                                  <Globe className="h-2.5 w-2.5" />
                                ) : (
                                  <Lock className="h-2.5 w-2.5" />
                                )}
                                {template.isOwn ? "Yours" : template.ownerName}
                              </span>
                            </p>
                            {template.description && (
                              <p className="text-muted-foreground mt-1 line-clamp-2 text-[10px]">
                                {template.description}
                              </p>
                            )}
                          </div>
                          <span
                            className={cn(
                              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                              count > 0
                                ? "border-primary bg-primary text-on-primary"
                                : "border-muted-foreground/30 text-muted-foreground group-hover:border-primary group-hover:text-primary",
                            )}
                          >
                            {count > 0 ? (
                              <span className="text-[10px] font-bold">{count}</span>
                            ) : (
                              <Plus className="h-3 w-3" />
                            )}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );

  const orderPanel = (
    <aside
      aria-label="Page section order"
      className={cn(
        "fixed inset-y-0 right-0 z-40 w-[88vw] max-w-sm flex-col border-l border-white/60 bg-white/95 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/95",
        mobilePanel === "order" ? "flex" : "hidden",
        "lg:static lg:z-auto lg:flex lg:w-[292px] lg:max-w-none lg:shrink-0 lg:shadow-none",
      )}
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/60 px-3 dark:border-white/10">
        <div>
          <p className="text-sm font-semibold">Page order</p>
          <p className="text-muted-foreground text-[11px]">Stack templates from top to bottom</p>
        </div>
        <div className="flex items-center gap-1">
          <Badge variant="secondary" className="text-[10px]">
            {selected.length}
          </Badge>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 lg:hidden"
            onClick={() => setMobilePanel(null)}
            aria-label="Close page order"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {selected.length === 0 ? (
          <div className="px-3 py-10 text-center">
            <Layers className="text-muted-foreground/40 mx-auto mb-2 h-7 w-7" />
            <p className="text-sm font-medium">Nothing selected</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Add templates from the left to start building your page.
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={() => setMobilePanel("templates")}
            >
              Browse templates
            </Button>
          </div>
        ) : (
          <div className="space-y-1.5">
            {selected.map((entry, index) => (
              <div
                key={entry.uid}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragEnd={() => setDragIndex(null)}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (dragIndex !== null && dragIndex !== index) {
                    moveSection(dragIndex, index);
                    setDragIndex(index);
                  }
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragIndex(null);
                }}
                className={cn(
                  "flex items-center gap-1.5 rounded-xl border border-white/60 bg-white/55 px-1.5 py-1.5 dark:border-white/10 dark:bg-white/5",
                  entry.hidden && "opacity-55",
                  dragIndex === index && "border-primary/50 bg-primary/5",
                )}
              >
                <GripVertical className="text-muted-foreground/60 h-4 w-4 shrink-0 cursor-grab" />
                <span className="bg-muted text-muted-foreground flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium">{entry.template.name}</p>
                  <p className="text-muted-foreground flex items-center gap-1 text-[10px] capitalize">
                    {entry.template.slot ?? entry.template.kind}
                    {fragmentErrors.has(entry.template.versionId) && (
                      <span className="text-destructive inline-flex items-center gap-0.5">
                        <AlertCircle className="h-2.5 w-2.5" /> preview failed
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    onClick={() => moveSection(index, index - 1)}
                    disabled={index === 0}
                    className="text-muted-foreground hover:text-foreground p-0.5 disabled:opacity-25"
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSection(index, index + 1)}
                    disabled={index === selected.length - 1}
                    className="text-muted-foreground hover:text-foreground p-0.5 disabled:opacity-25"
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleHidden(entry.uid)}
                    className="text-muted-foreground hover:text-foreground p-0.5"
                    aria-label={entry.hidden ? "Show section" : "Hide section"}
                  >
                    {entry.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  </button>
                  {fragmentErrors.has(entry.template.versionId) && (
                    <button
                      type="button"
                      onClick={() => void loadFragment(entry.template, true)}
                      className="text-muted-foreground hover:text-primary p-0.5"
                      aria-label="Retry preview"
                    >
                      <RefreshCw className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeSection(entry.uid)}
                    className="text-muted-foreground hover:text-destructive p-0.5"
                    aria-label="Remove section"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-white/60 p-3 dark:border-white/10">
        <Button
          variant="outline"
          size="sm"
          className="w-full text-xs"
          onClick={handleCreate}
          disabled={creating || selected.length === 0}
        >
          {creating ? (
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="mr-1.5 h-3.5 w-3.5" />
          )}
          Create site
        </Button>
        <p className="text-muted-foreground mt-1.5 text-center text-[10px]">
          {selected.length} section{selected.length !== 1 ? "s" : ""} ·{" "}
          {selected.filter((entry) => !entry.hidden).length} visible
        </p>
      </div>
    </aside>
  );

  return (
    <div className="bg-background fixed inset-0 z-40 flex flex-col overflow-hidden">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/60 bg-white/70 px-2 backdrop-blur-xl sm:px-3 dark:border-white/10 dark:bg-slate-950/70">
        <div className="flex min-w-0 items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={() => router.push("/sites")}
            aria-label="Back to sites"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden h-8 w-8 shrink-0 md:inline-flex"
            onClick={() => setLibraryOpen((open) => !open)}
            aria-label={libraryOpen ? "Hide template sidebar" : "Show template sidebar"}
            title={libraryOpen ? "Hide template sidebar" : "Show template sidebar"}
          >
            <ChevronRight
              className={cn("h-4 w-4 transition-transform", !libraryOpen && "rotate-180")}
            />
          </Button>
          <div className="min-w-0">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="h-8 w-[42vw] text-sm font-semibold sm:w-[18rem]"
              aria-label="Site name"
              maxLength={120}
            />
            <p className="text-muted-foreground mt-0.5 hidden text-[10px] sm:block">
              Create your own site from templates
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="hidden h-8 gap-1.5 text-xs md:inline-flex lg:hidden"
            onClick={() => setMobilePanel("order")}
          >
            <GripVertical className="h-3.5 w-3.5" />
            Order
            {selected.length > 0 && (
              <span className="bg-primary/10 text-primary rounded-full px-1.5 text-[10px]">
                {selected.length}
              </span>
            )}
          </Button>
          <Button
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={handleCreate}
            disabled={creating || selected.length === 0}
          >
            {creating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Create site
          </Button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {libraryPanel}

        {/* Preview */}
        <main className="bg-muted/20 flex min-w-0 flex-1 flex-col overflow-hidden">
          {selected.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="max-w-md text-center">
                <div className="bg-primary/10 text-primary mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
                  <Layers className="h-7 w-7" />
                </div>
                <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                  Create your own site
                </h1>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                  Pick blocks from your private library and public community templates, then arrange
                  them in the exact order you want.
                </p>
                <div className="text-muted-foreground mx-auto mt-5 grid max-w-sm gap-2 text-left text-xs">
                  {[
                    "Choose templates from the sidebar",
                    "Drag or use the arrows to set the order",
                    "Create the site and fine-tune it in the builder",
                  ].map((step, index) => (
                    <div key={step} className="flex items-center gap-2">
                      <span className="bg-primary/10 text-primary flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold">
                        {index + 1}
                      </span>
                      {step}
                    </div>
                  ))}
                </div>
                <Button
                  className="mt-6 gap-1.5"
                  onClick={() => {
                    setLibraryOpen(true);
                    setMobilePanel("templates");
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Browse templates
                </Button>
              </div>
            </div>
          ) : (
            <div className="relative flex-1 overflow-auto p-2 sm:p-4">
              <div className="mx-auto w-full max-w-[1280px] overflow-hidden rounded-xl border border-white/60 bg-white shadow-lg dark:border-white/10">
                {previewHtml && (
                  <iframe
                    title="Your site preview"
                    srcDoc={previewHtml}
                    sandbox="allow-scripts"
                    className="block h-[calc(100dvh-6.5rem)] w-full border-0"
                  />
                )}
              </div>
              {isLoading && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/40 backdrop-blur-[1px]">
                  <span className="bg-card flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Loading templates…
                  </span>
                </div>
              )}
              {hasFragmentError && !isLoading && (
                <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
                  <span className="bg-destructive/10 text-destructive border-destructive/20 rounded-full border px-3 py-1.5 text-xs font-medium">
                    Some templates could not be previewed. Retry from the page order panel.
                  </span>
                </div>
              )}
            </div>
          )}
        </main>

        {orderPanel}

        {mobilePanel && (
          <button
            type="button"
            aria-label="Close panel"
            onClick={() => setMobilePanel(null)}
            className="absolute inset-0 z-30 bg-slate-950/40 backdrop-blur-[2px] lg:hidden"
          />
        )}
      </div>

      {/* Mobile toolbar */}
      <div className="bg-card flex h-12 shrink-0 items-center gap-2 border-t px-2 md:hidden">
        <Button
          variant="outline"
          size="sm"
          className="h-8 flex-1 gap-1.5 text-xs"
          onClick={() => setMobilePanel("templates")}
        >
          <Layers className="h-3.5 w-3.5" />
          Templates
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-8 flex-1 gap-1.5 text-xs"
          onClick={() => setMobilePanel("order")}
        >
          <GripVertical className="h-3.5 w-3.5" />
          Order ({selected.length})
        </Button>
      </div>
    </div>
  );
}
