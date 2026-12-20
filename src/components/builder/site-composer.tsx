"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bookmark,
  Boxes,
  Check,
  Eye,
  EyeOff,
  Globe,
  ExternalLink,
  GripVertical,
  Layers,
  ListTree,
  Loader2,
  Lock,
  Monitor,
  MousePointer2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DEFAULT_THEME } from "@/lib/constants";
import { createSiteFromTemplatesAction } from "@/app/actions/sites";
import { renderPage, resolveSiteSections } from "@/lib/sites/render-page";
import type { SiteFragmentMap } from "@/lib/sites/render-page";
import {
  TEMPLATE_GROUP_LABELS,
  TEMPLATE_GROUP_ORDER,
  resolveTemplateGroup,
} from "@/lib/sites/template-groups";
import { StructurePanel } from "@/components/preview/structure-panel";
import { LinkEditor } from "@/components/preview/link-editor";
import { VisualStylePanel } from "@/components/preview/visual-style-panel";
import {
  injectVisualEditorBridge,
  VISUAL_EDITOR_MESSAGE_SOURCE,
} from "@/lib/visual-editor/bridge-script";
import { sectionAnchorId } from "@/lib/visual-editor/links";
import {
  buildSectionBridgePayload,
  countVisualEdits,
  withLink,
  withoutElementEdits,
  withoutLink,
  withStyleOverride,
} from "@/lib/visual-editor/overrides";
import type {
  VisualOverrides,
  VisualSelectedElement,
  VisualStructureNode,
} from "@/lib/visual-editor/types";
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
  isSaved: boolean;
  tags: string[];
}

interface SelectedTemplate {
  uid: string;
  template: ComposerTemplate;
  hidden: boolean;
}

type Scope = "all" | "mine" | "community" | "saved";
type MobilePanel = "templates" | "order" | null;
type PreviewDevice = "desktop" | "tablet" | "mobile";

const PREVIEW_WIDTHS: Record<PreviewDevice, number> = {
  desktop: 1280,
  tablet: 768,
  mobile: 375,
};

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
  const [previewTemplate, setPreviewTemplate] = React.useState<ComposerTemplate | null>(null);
  const [previewDevice, setPreviewDevice] = React.useState<PreviewDevice>("desktop");
  const [previewFrameKey, setPreviewFrameKey] = React.useState(0);
  const [isNarrow, setIsNarrow] = React.useState(false);

  React.useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setIsNarrow(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const [visuals, setVisuals] = React.useState<Record<string, VisualOverrides>>({});
  const [selectedElement, setSelectedElement] = React.useState<VisualSelectedElement | null>(null);
  const [editActive, setEditActive] = React.useState(true);
  const [structureOpen, setStructureOpen] = React.useState(false);
  const [structure, setStructure] = React.useState<VisualStructureNode[]>([]);
  const [rightTab, setRightTab] = React.useState<"order" | "style">("style");
  const previewIframeRef = React.useRef<HTMLIFrameElement>(null);
  const visualsRef = React.useRef<Record<string, VisualOverrides>>({});
  const editActiveRef = React.useRef(true);

  const [fragments, setFragments] = React.useState<SiteFragmentMap>({});
  const fragmentsRef = React.useRef<SiteFragmentMap>({});
  const loadingRef = React.useRef<Set<string>>(new Set());
  const [fragmentErrors, setFragmentErrors] = React.useState<Set<string>>(new Set());
  const [, rerender] = React.useReducer((tick: number) => tick + 1, 0);

  const sections = React.useMemo<SiteSection[]>(
    () =>
      selected.map((entry) => ({
        // Stable per-selection IDs keep style/text edits attached to their
        // section when sections are reordered or removed.
        id: entry.uid,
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

  const previewSrcDoc = React.useMemo(
    () => (previewHtml ? injectVisualEditorBridge(previewHtml) : null),
    [previewHtml],
  );

  const selectedSectionId = selectedElement?.sectionId ?? null;
  const selectedVisual = selectedSectionId ? visuals[selectedSectionId] : undefined;
  const selectedRule = selectedElement
    ? selectedVisual?.styles.find((rule) => rule.selector === selectedElement.selector)
    : undefined;
  const selectedTextOverridden = !!(
    selectedElement &&
    selectedVisual?.texts.some((rule) => rule.selector === selectedElement.selector)
  );
  const selectedLinks = (selectedVisual?.links ?? []).filter(
    (rule) => rule.selector === selectedElement?.selector,
  );
  const linkSections = selected
    .filter((entry) => !entry.hidden)
    .map((entry) => ({ id: entry.uid, name: entry.template.name }));
  const visualEditCount = React.useMemo(
    () =>
      Object.values(visuals).reduce(
        (count, visual) => count + countVisualEdits(visual),
        0,
      ),
    [visuals],
  );
  const templatesSidebarOpen = isNarrow ? mobilePanel === "templates" : libraryOpen;

  const sendToPreview = React.useCallback((message: Record<string, unknown>) => {
    const win = previewIframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ source: VISUAL_EDITOR_MESSAGE_SOURCE, ...message }, "*");
  }, []);

  const sendFullState = React.useCallback(() => {
    const payload = buildSectionBridgePayload(visualsRef.current);
    // Links are matched after the text edits below have been applied.
    sendToPreview({ type: "set-active", active: editActiveRef.current });
    sendToPreview({ type: "set-overrides", overrides: payload.styles, keepStored: true });
    sendToPreview({ type: "set-text-overrides", texts: payload.texts });
    sendToPreview({ type: "set-links", links: payload.links });
  }, [sendToPreview]);

  // Reset selection whenever the composed preview reloads (fragments, order, hidden).
  React.useEffect(() => {
    setSelectedElement(null);
  }, [previewHtml]);

  React.useEffect(() => {
    editActiveRef.current = editActive;
    sendToPreview({ type: "set-active", active: editActive });
    if (!editActive) {
      setSelectedElement(null);
      setMobilePanel((panel) => (panel === "order" ? null : panel));
    }
  }, [editActive, sendToPreview]);

  React.useEffect(() => {
    visualsRef.current = visuals;
    const payload = buildSectionBridgePayload(visuals);
    sendToPreview({ type: "set-overrides", overrides: payload.styles, keepStored: true });
    sendToPreview({ type: "set-text-overrides", texts: payload.texts });
    sendToPreview({ type: "set-links", links: payload.links });
  }, [visuals, sendToPreview]);

  React.useEffect(() => {
    function handleMessage(event: MessageEvent) {
      const frame = previewIframeRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      if (typeof event.data !== "object" || !event.data) return;

      const msg = event.data as {
        source?: string;
        type?: string;
        element?: VisualSelectedElement;
        nodes?: VisualStructureNode[];
        isNew?: boolean;
      };
      if (msg.source !== VISUAL_EDITOR_MESSAGE_SOURCE) return;

      if (msg.type === "ready") {
        sendFullState();
        return;
      }
      if (msg.type === "selected" && msg.element) {
        setSelectedElement(msg.element);
        if (msg.isNew === false) return;
        setRightTab("style");
        if (
          typeof window !== "undefined" &&
          window.matchMedia("(max-width: 1023px)").matches
        ) {
          setMobilePanel("order");
        }
        return;
      }
      if (msg.type === "structure" && Array.isArray(msg.nodes)) {
        setStructure(msg.nodes);
        return;
      }
      if (msg.type === "deselected") {
        setSelectedElement(null);
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [sendFullState]);

  function updateVisual(
    sectionId: string,
    updater: (current: VisualOverrides) => VisualOverrides,
  ) {
    setVisuals((previous) => {
      const current = previous[sectionId] ?? { styles: [], texts: [] };
      const nextVisual = updater(current);
      const next = { ...previous };
      if (countVisualEdits(nextVisual) === 0) {
        delete next[sectionId];
      } else {
        next[sectionId] = nextVisual;
      }
      return next;
    });
  }

  function handleStyleChange(property: string, value: string | null) {
    if (!selectedElement?.sectionId) return;
    const { sectionId, selector } = selectedElement;
    updateVisual(sectionId, (current) => ({
      ...current,
      styles: withStyleOverride(current.styles, selector, property, value),
    }));
  }

  function handleTextChange(text: string) {
    if (!selectedElement?.sectionId) return;
    const { sectionId, selector } = selectedElement;
    updateVisual(sectionId, (current) => ({
      ...current,
      texts: [
        ...current.texts.filter((rule) => rule.selector !== selector),
        { selector, text },
      ],
    }));
  }

  function resetSelectedText() {
    if (!selectedElement?.sectionId) return;
    const { sectionId, selector } = selectedElement;
    updateVisual(sectionId, (current) => ({
      ...current,
      texts: current.texts.filter((rule) => rule.selector !== selector),
    }));
  }

  function resetSelectedElement() {
    if (!selectedElement?.sectionId) return;
    const { sectionId, selector } = selectedElement;
    updateVisual(sectionId, (current) => withoutElementEdits(current, selector));
  }

  function resetAllVisualEdits() {
    setVisuals({});
  }

  function selectAncestor(selector: string) {
    if (!selectedSectionId) return;
    sendToPreview({ type: "select-selector", selector, sectionId: selectedSectionId });
  }

  function toggleStructure() {
    const open = !(structureOpen && editActive);
    setStructureOpen(open);
    if (open) setEditActive(true);
  }

  const structureNames = React.useMemo(
    () => Object.fromEntries(selected.map((entry) => [entry.uid, entry.template.name])),
    [selected],
  );

  const templatePreviewHtml = React.useMemo(() => {
    if (!previewTemplate) return null;
    const fragment = fragments[previewTemplate.versionId];
    if (!fragment) return null;
    const resolved = resolveSiteSections(
      [
        {
          id: "template-preview",
          slot: (previewTemplate.slot ?? "other") as SiteSection["slot"],
          itemId: previewTemplate.id,
          versionId: previewTemplate.versionId,
          hidden: false,
          content: {},
        },
      ],
      { [previewTemplate.versionId]: fragment },
    );
    return renderPage(DEFAULT_THEME as SiteTheme, resolved, { mode: "preview" });
  }, [previewTemplate, fragments]);

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return templates.filter((template) => {
      if (scope === "mine" && !template.isOwn) return false;
      if (scope === "community" && template.isOwn) return false;
      if (scope === "saved" && !template.isSaved) return false;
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
      TEMPLATE_GROUP_ORDER.map((groupKey) => ({
        slot: groupKey,
        label: TEMPLATE_GROUP_LABELS[groupKey],
        items: filtered
          .filter((template) => resolveTemplateGroup(template) === groupKey)
          .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
      })).filter((group) => group.items.length > 0),
    [filtered],
  );

  const isLoading = selected.some(
    (entry) =>
      !fragments[entry.template.versionId] && loadingRef.current.has(entry.template.versionId),
  );
  const hasFragmentError = selected.some((entry) => fragmentErrors.has(entry.template.versionId));
  const previewFragmentError = previewTemplate
    ? fragmentErrors.has(previewTemplate.versionId)
    : false;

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
    setVisuals((previous) => {
      if (!(uid in previous)) return previous;
      const next = { ...previous };
      delete next[uid];
      return next;
    });
    setSelectedElement((previous) => (previous?.sectionId === uid ? null : previous));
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

  function openTemplatesSidebar() {
    setLibraryOpen(true);
    if (isNarrow) setMobilePanel("templates");
  }

  function toggleTemplatesSidebar() {
    if (isNarrow) {
      setMobilePanel((panel) => (panel === "templates" ? null : "templates"));
    } else {
      setLibraryOpen((open) => !open);
    }
  }

  function openTemplatePreview(template: ComposerTemplate) {
    setPreviewTemplate(template);
    setPreviewDevice("desktop");
    setPreviewFrameKey((key) => key + 1);
    if (!fragmentsRef.current[template.versionId]) void loadFragment(template);
  }

  function openPreviewInNewTab() {
    if (!templatePreviewHtml) return;
    const blob = new Blob([templatePreviewHtml], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank");
    if (!win) {
      URL.revokeObjectURL(url);
      toast.error("Your browser blocked the new tab. Allow pop-ups and try again.");
      return;
    }
    win.addEventListener("unload", () => URL.revokeObjectURL(url));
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
      sections: selected.map((entry) => {
        const visual = visuals[entry.uid];
        return visual && countVisualEdits(visual) > 0
          ? {
              itemId: entry.template.id,
              versionId: entry.template.versionId,
              visual: {
                styles: visual.styles.map((rule) => ({
                  selector: rule.selector,
                  styles: { ...rule.styles },
                })),
                texts: visual.texts.map((rule) => ({ selector: rule.selector, text: rule.text })),
                links: visual.links?.flatMap((link) => {
                  if (!link.href.startsWith("#site-")) return [link];
                  // The saved site names its sections by position, and links to
                  // sections that were removed again are dropped.
                  const index = selected.findIndex(
                    (item) => `#${sectionAnchorId(item.uid)}` === link.href,
                  );
                  return index < 0
                    ? []
                    : [{ ...link, href: `#${sectionAnchorId(`section-${index}`)}` }];
                }),
              },
            }
          : { itemId: entry.template.id, versionId: entry.template.versionId };
      }),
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
              { id: "saved", label: "Saved" },
              { id: "community", label: "Community" },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setScope(option.id)}
              className={cn(
                "flex-1 rounded-md px-1.5 py-1 transition-colors",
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
          scope === "saved" && !query.trim() ? (
            <div className="rounded-xl border border-dashed p-4 text-center">
              <Bookmark className="text-muted-foreground/40 mx-auto mb-2 h-7 w-7" />
              <p className="text-sm font-medium">No saved templates yet</p>
              <p className="text-muted-foreground mt-1 text-xs">
                Save templates from Explore or favorite them in your library to find them here.
              </p>
              <Button asChild size="sm" className="mt-3" variant="outline">
                <a href="/explore">Browse Explore</a>
              </Button>
            </div>
          ) : (
            <p className="text-muted-foreground py-8 text-center text-xs">
              No templates match your search.
            </p>
          )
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
                      <div
                        key={template.id}
                        className={cn(
                          "group hover:border-primary/40 relative rounded-xl border border-white/60 bg-white/50 transition-colors hover:bg-white/80 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10",
                          count > 0 && "border-primary/30 bg-primary/5 dark:bg-primary/10",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => addTemplate(template)}
                          aria-label={`Add ${template.name} to page`}
                          className="flex w-full items-start gap-2 rounded-xl p-2.5 pr-14 text-left"
                        >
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
                        </button>
                        <div className="absolute top-2 right-2 flex flex-col items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openTemplatePreview(template)}
                            aria-label={`Preview ${template.name}`}
                            title="Preview live template"
                            className="border-muted-foreground/30 text-muted-foreground hover:border-primary hover:text-primary hover:bg-primary/5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border bg-white/70 transition-colors dark:bg-slate-900/70"
                          >
                            <Eye className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => addTemplate(template)}
                            aria-label={`Add ${template.name}`}
                            title={count > 0 ? "Add another copy" : "Add to page"}
                            className={cn(
                              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                              count > 0
                                ? "border-primary bg-primary text-on-primary"
                                : "border-muted-foreground/30 text-muted-foreground hover:border-primary hover:bg-primary/5 hover:text-primary",
                            )}
                          >
                            {count > 0 ? (
                              <span className="text-[10px] font-bold">{count}</span>
                            ) : (
                              <Plus className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>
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
      aria-label={rightTab === "order" ? "Page section order" : "Visual style and text editor"}
      className={cn(
        "fixed inset-y-0 right-0 z-40 w-[88vw] max-w-sm flex-col border-l border-white/60 bg-white/95 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/95",
        mobilePanel === "order" ? "flex" : "hidden",
        "lg:static lg:z-auto lg:flex lg:w-[340px] lg:max-w-none lg:shrink-0 lg:shadow-none",
      )}
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/60 px-3 dark:border-white/10">
        <div className="bg-muted/60 flex items-center gap-0.5 rounded-lg p-0.5 text-[11px] font-medium">
          <button
            type="button"
            onClick={() => setRightTab("style")}
            aria-pressed={rightTab === "style"}
            className={cn(
              "flex items-center gap-1 rounded-md px-2 py-1 transition-colors",
              rightTab === "style"
                ? "text-foreground bg-white shadow-sm dark:bg-white/10"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <MousePointer2 className="h-3 w-3" />
            Style &amp; text
          </button>
          <button
            type="button"
            onClick={() => setRightTab("order")}
            aria-pressed={rightTab === "order"}
            className={cn(
              "flex items-center gap-1 rounded-md px-2 py-1 transition-colors",
              rightTab === "order"
                ? "text-foreground bg-white shadow-sm dark:bg-white/10"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Layers className="h-3 w-3" />
            Order
          </button>
        </div>
        <div className="flex items-center gap-1">
          <Badge variant="secondary" className="text-[10px]">
            {rightTab === "order" ? selected.length : visualEditCount}
          </Badge>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 lg:hidden"
            onClick={() => setMobilePanel(null)}
            aria-label="Close panel"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {rightTab === "order" ? (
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
                onClick={openTemplatesSidebar}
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
                      {countVisualEdits(visuals[entry.uid]) > 0 && (
                        <span className="text-primary">· visual edits</span>
                      )}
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
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto">
            {selectedElement && selectedSectionId ? (
              <VisualStylePanel
                selected={selectedElement}
                rule={selectedRule}
                textOverridden={selectedTextOverridden}
                onStyleChange={handleStyleChange}
                onTextChange={handleTextChange}
                onResetText={resetSelectedText}
                onResetElement={resetSelectedElement}
                onSelectAncestor={selectAncestor}
                hasOtherEdits={selectedLinks.length > 0}
                linkEditor={
                  <LinkEditor
                    selected={selectedElement}
                    links={selectedLinks}
                    sections={linkSections}
                    onSave={(link) =>
                      updateVisual(selectedSectionId, (current) => ({
                        ...current,
                        links: withLink(current.links, link),
                      }))
                    }
                    onRemove={(link) =>
                      updateVisual(selectedSectionId, (current) => ({
                        ...current,
                        links: withoutLink(current.links, link),
                      }))
                    }
                  />
                }
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
                <MousePointer2 className="text-muted-foreground/50 mb-3 h-7 w-7" />
                <p className="text-sm font-medium">
                  {selected.length === 0
                    ? "Add a template to start live editing"
                    : editActive
                      ? "Click any element to edit it"
                      : "Visual editing is paused"}
                </p>
                <p className="text-muted-foreground mt-1 max-w-xs text-xs leading-relaxed">
                  {selected.length === 0
                    ? "Choose a template from the sidebar. Your live page preview will appear here, and every style and text option for each selected tag will show in this panel."
                    : editActive
                      ? "Click any button, heading, text, image, section or container in the preview. All style options and the text editor for that tag appear here."
                      : "Use Edit in preview in the preview toolbar to continue editing."}
                </p>
                {selected.length === 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3"
                    onClick={openTemplatesSidebar}
                  >
                    Browse templates
                  </Button>
                )}
              </div>
            )}
          </div>
          <p className="text-muted-foreground shrink-0 border-t border-white/60 px-3 py-2 text-[10px] leading-relaxed dark:border-white/10">
            {selected.length === 0
              ? "The live editor works the same way as in the template area. Nothing is saved until you click Create site."
              : "Visual edits apply to this site only and are saved when you click Create site. The original templates stay unchanged."}
          </p>
        </div>
      )}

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
          {visualEditCount > 0
            ? ` · ${visualEditCount} visual edit${visualEditCount !== 1 ? "s" : ""}`
            : ""}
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
            className="h-8 w-8 shrink-0"
            onClick={toggleTemplatesSidebar}
            aria-label={templatesSidebarOpen ? "Hide templates sidebar" : "Show templates sidebar"}
            title={templatesSidebarOpen ? "Hide templates sidebar" : "Show templates sidebar"}
            aria-expanded={templatesSidebarOpen}
          >
            {templatesSidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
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
            onClick={() => {
              setEditActive(true);
              setRightTab("style");
              setMobilePanel("order");
            }}
          >
            <MousePointer2 className="h-3.5 w-3.5" />
            Live editor
            {visualEditCount > 0 && (
              <span className="bg-primary/10 text-primary rounded-full px-1.5 text-[10px]">
                {visualEditCount}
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
                    "Click any element in the preview to style it or rewrite its text",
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
                  onClick={openTemplatesSidebar}
                >
                  <Plus className="h-4 w-4" />
                  Browse templates
                </Button>
              </div>
            </div>
          ) : (
            <div className="relative flex min-h-0 flex-1 flex-col p-2 sm:p-4">
              <div className="mx-auto flex min-h-0 w-full max-w-[1280px] flex-1 flex-col overflow-hidden rounded-xl border border-white/60 bg-white shadow-lg dark:border-white/10">
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/60 bg-white/80 px-3 py-2 dark:border-white/10 dark:bg-slate-950/60">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-[10px] font-semibold",
                        editActive
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <MousePointer2 className="h-3 w-3" />
                      Live editor {editActive ? "on" : "paused"}
                    </span>
                    <span className="text-muted-foreground hidden truncate text-[11px] sm:inline">
                      Click any element in the preview to edit its style and text
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant={editActive ? "default" : "outline"}
                      size="sm"
                      className="h-7 gap-1.5 px-2.5 text-[11px]"
                      onClick={() => setEditActive((value) => !value)}
                      aria-pressed={editActive}
                    >
                      <MousePointer2 className="h-3 w-3" />
                      {editActive ? "Editing preview" : "Edit in preview"}
                    </Button>
                    <Button
                      type="button"
                      variant={structureOpen && editActive ? "default" : "outline"}
                      size="sm"
                      className="h-7 gap-1.5 px-2.5 text-[11px]"
                      onClick={toggleStructure}
                      aria-pressed={structureOpen && editActive}
                    >
                      <ListTree className="h-3 w-3" />
                      Structure
                    </Button>
                    {visualEditCount > 0 && (
                      <button
                        type="button"
                        onClick={resetAllVisualEdits}
                        className="text-muted-foreground hover:text-foreground px-1.5 text-[11px] underline-offset-2 hover:underline"
                      >
                        Reset all
                      </button>
                    )}
                  </div>
                </div>
                {previewSrcDoc && (
                  <iframe
                    ref={previewIframeRef}
                    title="Your site preview"
                    srcDoc={previewSrcDoc}
                    sandbox="allow-scripts"
                    onLoad={sendFullState}
                    className="block min-h-0 w-full flex-1 border-0"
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

        {editActive && orderPanel}

        {editActive && mobilePanel && (
          <button
            type="button"
            aria-label="Close panel"
            onClick={() => setMobilePanel(null)}
            className="absolute inset-0 z-30 bg-slate-950/40 backdrop-blur-[2px] lg:hidden"
          />
        )}
      </div>

      {/* Mobile toolbar */}
      <div className="bg-card flex h-12 shrink-0 items-center gap-1.5 border-t px-2 md:hidden">
        <Button
          variant="outline"
          size="sm"
          className="h-8 flex-1 gap-1 px-1.5 text-[11px]"
          onClick={openTemplatesSidebar}
        >
          <Layers className="h-3.5 w-3.5" />
          Templates
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-8 flex-1 gap-1 px-1.5 text-[11px]"
          onClick={() => {
            setEditActive(true);
            setRightTab("order");
            setMobilePanel("order");
          }}
        >
          <GripVertical className="h-3.5 w-3.5" />
          Order ({selected.length})
        </Button>
        <Button
          variant={visualEditCount > 0 ? "default" : "outline"}
          size="sm"
          className="h-8 flex-1 gap-1 px-1.5 text-[11px]"
          onClick={() => {
            setEditActive(true);
            setRightTab("style");
            setMobilePanel("order");
          }}
        >
          <MousePointer2 className="h-3.5 w-3.5" />
          Live editor
        </Button>
      </div>

      {structureOpen && editActive && selected.length > 0 && (
        <StructurePanel
          nodes={structure}
          selected={selectedElement}
          sectionNames={structureNames}
          onSelect={(node) =>
            sendToPreview({
              type: node.selectable ? "select-selector" : "scroll-to-selector",
              selector: node.selector,
              sectionId: node.sectionId,
              scroll: true,
            })
          }
          onHover={(node) =>
            sendToPreview({
              type: "hover-selector",
              selector: node?.selector,
              sectionId: node?.sectionId,
            })
          }
          onClose={() => setStructureOpen(false)}
        />
      )}

      <Dialog
        open={previewTemplate !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewTemplate(null);
        }}
      >
        <DialogContent className="flex h-[90dvh] max-h-[900px] w-[96vw] max-w-5xl flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:rounded-2xl">
          {previewTemplate && (
            <>
              <DialogHeader className="shrink-0 space-y-1 border-b border-white/60 px-4 py-3 pr-12 text-left dark:border-white/10">
                <DialogTitle className="flex flex-wrap items-center gap-2 text-base">
                  <span className="truncate">{previewTemplate.name}</span>
                  <Badge variant="secondary" className="text-[10px] capitalize">
                    {previewTemplate.slot ?? previewTemplate.kind}
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Live view · {previewTemplate.isOwn ? "Yours" : previewTemplate.ownerName}
                  {previewTemplate.description ? ` · ${previewTemplate.description}` : ""}
                </DialogDescription>
              </DialogHeader>

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/60 bg-white/50 px-4 py-2 dark:border-white/10 dark:bg-white/5">
                <div className="bg-muted/60 flex items-center gap-0.5 rounded-lg p-0.5">
                  {(
                    [
                      { id: "desktop", label: "Desktop", icon: Monitor },
                      { id: "tablet", label: "Tablet", icon: Tablet },
                      { id: "mobile", label: "Mobile", icon: Smartphone },
                    ] as const
                  ).map((device) => (
                    <button
                      key={device.id}
                      type="button"
                      onClick={() => setPreviewDevice(device.id)}
                      aria-label={`${device.label} view`}
                      aria-pressed={previewDevice === device.id}
                      title={`${device.label} view`}
                      className={cn(
                        "flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium transition-colors",
                        previewDevice === device.id
                          ? "text-foreground bg-white shadow-sm dark:bg-white/10"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <device.icon className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{device.label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setPreviewFrameKey((key) => key + 1)}
                    aria-label="Reload preview"
                    title="Reload preview"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                    onClick={openPreviewInNewTab}
                    disabled={!templatePreviewHtml}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in new tab
                  </Button>
                  <Button
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                    onClick={() => {
                      addTemplate(previewTemplate);
                      setPreviewTemplate(null);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add to page
                  </Button>
                </div>
              </div>

              <div className="bg-muted/20 min-h-0 flex-1 overflow-auto p-3">
                {templatePreviewHtml ? (
                  <div
                    className="mx-auto h-full transition-all duration-200"
                    style={{ width: PREVIEW_WIDTHS[previewDevice], maxWidth: "100%" }}
                  >
                    <iframe
                      key={previewFrameKey}
                      title={`${previewTemplate.name} live preview`}
                      srcDoc={templatePreviewHtml}
                      sandbox="allow-scripts"
                      className="block h-full min-h-[360px] w-full rounded-lg border bg-white shadow-sm"
                    />
                  </div>
                ) : previewFragmentError ? (
                  <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                    <AlertCircle className="text-destructive h-7 w-7" />
                    <p className="text-sm font-medium">
                      Couldn&apos;t load the live preview for this template.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => void loadFragment(previewTemplate, true)}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry
                    </Button>
                  </div>
                ) : (
                  <div className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading live preview…
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
