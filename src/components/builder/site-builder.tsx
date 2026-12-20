"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Undo2,
  Redo2,
  Download,
  Save,
  Monitor,
  Tablet,
  Smartphone,
  Settings,
  Layers,
  Plus,
  Trash2,
  EyeOff,
  GripVertical,
  ChevronRight,
  ListTree,
  MousePointer2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { saveSiteAction, saveSiteVersionAction } from "@/app/actions/sites";
import { renderPage, resolveSiteSections } from "@/lib/sites/render-page";
import type { SiteFragmentMap } from "@/lib/sites/render-page";
import { ExportDialog } from "@/components/builder/export-dialog";
import { ContentForm } from "@/components/builder/content-form";
import { BlockPicker } from "@/components/builder/block-picker";
import { StructurePanel } from "@/components/preview/structure-panel";
import { LinkEditor } from "@/components/preview/link-editor";
import { VisualStylePanel } from "@/components/preview/visual-style-panel";
import {
  injectVisualEditorBridge,
  VISUAL_EDITOR_MESSAGE_SOURCE,
} from "@/lib/visual-editor/bridge-script";
import {
  buildSectionBridgePayload,
  countVisualEdits,
  withLink,
  withoutElementEdits,
  withoutLink,
  withStyleOverride,
  withTextOverride,
} from "@/lib/visual-editor/overrides";
import type {
  VisualOverrides,
  VisualSelectedElement,
  VisualStructureNode,
} from "@/lib/visual-editor/types";
import type { SiteTheme, SiteSection } from "@/types/database";
import { STARTER_BLOCKS } from "@/lib/blocks/starters";

type DeviceMode = "desktop" | "tablet" | "mobile";

const DEVICE_WIDTHS: Record<DeviceMode, number> = {
  desktop: 1280,
  tablet: 768,
  mobile: 375,
};

interface SiteBuilderProps {
  siteId: string;
  initialName: string;
  initialTheme: SiteTheme;
  initialSections: SiteSection[];
  initialFragments?: SiteFragmentMap;
  sectionNames?: Record<string, string>;
}

export function SiteBuilder({
  siteId,
  initialName,
  initialTheme,
  initialSections,
  initialFragments = {},
  sectionNames = {},
}: SiteBuilderProps) {
  const router = useRouter();
  const [name, setName] = React.useState(initialName);
  const [editingName, setEditingName] = React.useState(false);
  const [sections, setSections] = React.useState<SiteSection[]>(initialSections);
  const [fragments] = React.useState<SiteFragmentMap>(initialFragments);
  const [selectedSectionId, setSelectedSectionId] = React.useState<string | null>(
    sections[0]?.id ?? null,
  );
  const [device, setDevice] = React.useState<DeviceMode>("desktop");
  const [saveStatus, setSaveStatus] = React.useState<"saved" | "saving" | "unsaved">("saved");
  const [showExport, setShowExport] = React.useState(false);
  const [leftTab, setLeftTab] = React.useState("sections");
  const [rightTab, setRightTab] = React.useState("content");
  const [editActive, setEditActive] = React.useState(true);
  const [structureOpen, setStructureOpen] = React.useState(false);
  const [structure, setStructure] = React.useState<VisualStructureNode[]>([]);
  const [selectedElement, setSelectedElement] = React.useState<VisualSelectedElement | null>(null);

  // History (undo/redo)
  const [history, setHistory] = React.useState<SiteSection[][]>([sections]);
  const [historyIndex, setHistoryIndex] = React.useState(0);

  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const saveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [previewKey] = React.useState(0);

  const selectedSection = sections.find((s) => s.id === selectedSectionId) ?? null;

  // Latest sections, so several edits in one event build on each other.
  const sectionsRef = React.useRef(sections);

  const sendToPreview = React.useCallback((message: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage(
      { source: VISUAL_EDITOR_MESSAGE_SOURCE, ...message },
      "*",
    );
  }, []);

  const bridgePayload = React.useMemo(
    () =>
      buildSectionBridgePayload(
        Object.fromEntries(sections.flatMap((s) => (s.visual ? [[s.id, s.visual]] : []))),
      ),
    [sections],
  );

  const sendEdits = React.useCallback(() => {
    sendToPreview({ type: "set-overrides", overrides: bridgePayload.styles, keepStored: true });
    sendToPreview({ type: "set-text-overrides", texts: bridgePayload.texts });
    sendToPreview({ type: "set-links", links: bridgePayload.links });
  }, [bridgePayload, sendToPreview]);

  const sendFullState = React.useCallback(() => {
    sendToPreview({ type: "set-active", active: editActive });
    sendEdits();
  }, [editActive, sendEdits, sendToPreview]);

  React.useEffect(() => {
    sendToPreview({ type: "set-active", active: editActive });
    if (!editActive) setSelectedElement(null);
  }, [editActive, sendToPreview]);

  React.useEffect(() => {
    sendEdits();
  }, [sendEdits]);

  // Listen to iframe postMessage
  React.useEffect(() => {
    function handleMessage(e: MessageEvent) {
      if (iframeRef.current && e.source !== iframeRef.current.contentWindow) return;
      if (typeof e.data !== "object" || !e.data) return;
      const msg = e.data as {
        source?: string;
        type: string;
        id?: string;
        element?: VisualSelectedElement;
        nodes?: VisualStructureNode[];
        isNew?: boolean;
      };
      if (msg.source === VISUAL_EDITOR_MESSAGE_SOURCE) {
        if (msg.type === "ready") {
          sendFullState();
        } else if (msg.type === "structure" && Array.isArray(msg.nodes)) {
          setStructure(msg.nodes);
        } else if (msg.type === "selected" && msg.element) {
          setSelectedElement(msg.element);
          if (msg.isNew) {
            if (msg.element.sectionId) setSelectedSectionId(msg.element.sectionId);
            setRightTab("style");
          }
        } else if (msg.type === "deselected") {
          setSelectedElement(null);
        }
        return;
      }
      if (msg.type === "select-section" && msg.id) {
        setSelectedSectionId(msg.id);
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [sendFullState]);

  function pushHistory(newSections: SiteSection[]) {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newSections);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }

  function restoreHistory(entry: SiteSection[]) {
    sectionsRef.current = entry;
    setSections(entry);
    scheduleSave(entry);
  }

  function undo() {
    if (historyIndex > 0) {
      const idx = historyIndex - 1;
      setHistoryIndex(idx);
      const entry = history[idx];
      if (entry) restoreHistory(entry);
    }
  }

  function redo() {
    if (historyIndex < history.length - 1) {
      const idx = historyIndex + 1;
      setHistoryIndex(idx);
      const entry = history[idx];
      if (entry) restoreHistory(entry);
    }
  }

  function updateSections(newSections: SiteSection[]) {
    sectionsRef.current = newSections;
    setSections(newSections);
    pushHistory(newSections);
    scheduleSave(newSections);
  }

  function scheduleSave(s: SiteSection[]) {
    setSaveStatus("unsaved");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => doSave(s), 1500);
  }

  async function doSave(s: SiteSection[]) {
    setSaveStatus("saving");
    const result = await saveSiteAction(siteId, { sections: s });
    setSaveStatus(result.error ? "unsaved" : "saved");
    if (result.error) toast.error(result.error);
  }

  async function handleSaveVersion() {
    const changelog = prompt("Version changelog:", "Saved version");
    if (!changelog) return;
    // Save current state first
    await doSave(sections);
    const result = await saveSiteVersionAction(siteId, changelog);
    if (result.error) toast.error(result.error);
    else toast.success("Version saved!");
  }

  async function handleRename() {
    setEditingName(false);
    if (name !== initialName) {
      const result = await saveSiteAction(siteId, { name });
      if (result.error) toast.error(result.error);
    }
  }

  function moveSection(id: string, dir: -1 | 1) {
    const idx = sections.findIndex((s) => s.id === id);
    if (idx < 0) return;
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= sections.length) return;
    const next = [...sections];
    [next[idx], next[newIdx]] = [next[newIdx]!, next[idx]!];
    updateSections(next);
  }

  function toggleHide(id: string) {
    updateSections(sections.map((s) => (s.id === id ? { ...s, hidden: !s.hidden } : s)));
  }

  function deleteSection(id: string) {
    updateSections(sections.filter((s) => s.id !== id));
    if (selectedSectionId === id) setSelectedSectionId(sections[0]?.id ?? null);
  }

  function addSection(slot: string, starterSlug: string) {
    const starter = STARTER_BLOCKS.find((b) => b.slug === starterSlug);
    const newSection: SiteSection = {
      id: `section-${Date.now()}`,
      slot: slot as SiteSection["slot"],
      itemId: `starter:${starterSlug}`,
      versionId: `starter:${starterSlug}`,
      hidden: false,
      content: starter
        ? Object.fromEntries(
            starter.blockJson.fields.map((f) => [f.key, "default" in f ? f.default : ""]),
          )
        : {},
    };
    updateSections([...sections, newSection]);
    setSelectedSectionId(newSection.id);
  }

  function updateContent(id: string, content: Record<string, unknown>) {
    updateSections(sections.map((s) => (s.id === id ? { ...s, content } : s)));
  }

  function updateSelectedVisual(updater: (current: VisualOverrides) => VisualOverrides) {
    const sectionId = selectedElement?.sectionId;
    if (!sectionId) return;
    updateSections(
      sectionsRef.current.map((s) => {
        if (s.id !== sectionId) return s;
        const visual = updater(s.visual ?? { styles: [], texts: [] });
        return { ...s, visual: countVisualEdits(visual) === 0 ? undefined : visual };
      }),
    );
  }

  function handleStyleChange(property: string, value: string | null) {
    if (!selectedElement) return;
    updateSelectedVisual((current) => ({
      ...current,
      styles: withStyleOverride(current.styles, selectedElement.selector, property, value),
    }));
  }

  function handleTextChange(text: string | null) {
    if (!selectedElement) return;
    updateSelectedVisual((current) => ({
      ...current,
      texts: withTextOverride(current.texts, selectedElement.selector, text),
    }));
  }

  function resetSelectedElement() {
    if (!selectedElement) return;
    const { selector } = selectedElement;
    updateSelectedVisual((current) => withoutElementEdits(current, selector));
  }

  function resetAllVisualEdits() {
    updateSections(sectionsRef.current.map((s) => ({ ...s, visual: undefined })));
  }

  function toggleStructure() {
    const open = !(structureOpen && editActive);
    setStructureOpen(open);
    if (open) setEditActive(true);
  }

  function swapBlock(id: string, starterSlug: string) {
    const starter = STARTER_BLOCKS.find((b) => b.slug === starterSlug);
    if (!starter) return;
    const existing = sections.find((s) => s.id === id);
    // Preserve content for matching field keys
    const existingContent = (existing?.content as Record<string, unknown>) ?? {};
    const newContent = Object.fromEntries(
      starter.blockJson.fields.map((f) => [
        f.key,
        f.key in existingContent ? existingContent[f.key] : "default" in f ? f.default : "",
      ]),
    );
    updateSections(
      sections.map((s) =>
        s.id === id
          ? {
              ...s,
              itemId: `starter:${starterSlug}`,
              versionId: `starter:${starterSlug}`,
              content: newContent,
              // Element edits point at the old block's markup.
              visual: undefined,
            }
          : s,
      ),
    );
  }

  // Build preview HTML. Element edits are left out and applied live through the
  // bridge, so editing an element does not reload the preview.
  const previewHtml = React.useMemo(() => {
    const withoutVisual = sections.map((s) => ({ ...s, visual: undefined }));
    const resolved = resolveSiteSections(withoutVisual, fragments);
    return injectVisualEditorBridge(renderPage(initialTheme, resolved, { mode: "preview" }));
  }, [sections, initialTheme, fragments]);

  // A changed document reloads the iframe, which drops its selection.
  React.useEffect(() => {
    setSelectedElement(null);
  }, [previewHtml]);

  const selectedElementVisual = selectedElement
    ? sections.find((s) => s.id === selectedElement.sectionId)?.visual
    : undefined;

  const selectedLinks = (selectedElementVisual?.links ?? []).filter(
    (rule) => rule.selector === selectedElement?.selector,
  );
  const visualEditCount = sections.reduce((count, s) => count + countVisualEdits(s.visual), 0);

  const structureNames = React.useMemo(
    () =>
      Object.fromEntries(
        sections.map((s) => [
          s.id,
          sectionNames[s.itemId] ?? s.slot.charAt(0).toUpperCase() + s.slot.slice(1),
        ]),
      ),
    [sections, sectionNames],
  );

  const selectedStarter = selectedSection?.versionId.startsWith("starter:")
    ? STARTER_BLOCKS.find((b) => b.slug === selectedSection.versionId.replace("starter:", ""))
    : null;

  const selectedBlockJson = selectedSection
    ? selectedSection.versionId.startsWith("starter:")
      ? (selectedStarter?.blockJson ?? null)
      : (fragments[selectedSection.versionId]?.blockJson ?? null)
    : null;

  return (
    <div className="bg-background fixed inset-0 z-40 flex flex-col overflow-hidden">
      {/* Top bar */}
      <div className="bg-card flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/sites")}
            className="text-xs"
          >
            ← Sites
          </Button>
          <Separator orientation="vertical" className="h-5" />
          {editingName ? (
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={handleRename}
              onKeyDown={(e) => e.key === "Enter" && handleRename()}
              className="h-7 w-40 text-sm"
              autoFocus
            />
          ) : (
            <button
              onClick={() => setEditingName(true)}
              className="hover:text-primary max-w-48 truncate text-sm font-medium transition-colors"
            >
              {name}
            </button>
          )}
          <span className="text-muted-foreground text-xs">
            {saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "Saved" : "Unsaved"}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={undo}
            disabled={historyIndex === 0}
          >
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={redo}
            disabled={historyIndex >= history.length - 1}
          >
            <Redo2 className="h-4 w-4" />
          </Button>
          <Separator orientation="vertical" className="mx-1 h-5" />
          {(["desktop", "tablet", "mobile"] as DeviceMode[]).map((d) => {
            const Icon = d === "desktop" ? Monitor : d === "tablet" ? Tablet : Smartphone;
            return (
              <Button
                key={d}
                variant="ghost"
                size="icon"
                className={cn("h-8 w-8", device === d && "bg-primary/10 text-primary")}
                onClick={() => setDevice(d)}
              >
                <Icon className="h-4 w-4" />
              </Button>
            );
          })}
          <Separator orientation="vertical" className="mx-1 h-5" />
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "h-8 gap-1.5 text-xs",
              structureOpen && editActive && "bg-primary/10 text-primary",
            )}
            onClick={toggleStructure}
            aria-pressed={structureOpen && editActive}
          >
            <ListTree className="h-3.5 w-3.5" />
            Structure
          </Button>
          <Separator orientation="vertical" className="mx-1 h-5" />
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={handleSaveVersion}
          >
            <Save className="h-3.5 w-3.5" />
            Save version
          </Button>
          <Button
            variant="default"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setShowExport(true)}
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </Button>
        </div>
      </div>

      {/* Main area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left panel */}
        <div className="flex w-64 shrink-0 flex-col overflow-hidden border-r">
          <Tabs
            value={leftTab}
            onValueChange={(tab) => {
              setLeftTab(tab);
              if (tab === "live") {
                setEditActive(true);
                setRightTab("style");
              }
            }}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <TabsList className="h-9 w-full shrink-0 rounded-none border-b">
              <TabsTrigger value="sections" className="flex-1 gap-1 text-xs">
                <Layers className="h-3.5 w-3.5" /> Sections
              </TabsTrigger>
              <TabsTrigger value="live" className="flex-1 gap-1 text-xs">
                <MousePointer2 className="h-3.5 w-3.5" /> Live editor
              </TabsTrigger>
            </TabsList>

            <TabsContent value="sections" className="m-0 flex-1 overflow-y-auto p-0">
              <div className="space-y-0.5 p-2">
                {sections.map((section, idx) => (
                  <div
                    key={section.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-1 rounded px-2 py-1.5 transition-colors",
                      selectedSectionId === section.id
                        ? "bg-primary/10 text-primary"
                        : "hover:bg-muted",
                      section.hidden && "opacity-50",
                    )}
                    onClick={() => setSelectedSectionId(section.id)}
                  >
                    <GripVertical className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
                    <span className="flex-1 truncate text-xs capitalize">
                      {sectionNames[section.itemId] ?? section.slot}
                    </span>
                    <div className="flex gap-0.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          moveSection(section.id, -1);
                        }}
                        disabled={idx === 0}
                        className="hover:text-primary p-0.5 disabled:opacity-30"
                      >
                        <ChevronRight className="h-3 w-3 -rotate-90" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          moveSection(section.id, 1);
                        }}
                        disabled={idx === sections.length - 1}
                        className="hover:text-primary p-0.5 disabled:opacity-30"
                      >
                        <ChevronRight className="h-3 w-3 rotate-90" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleHide(section.id);
                        }}
                        className="hover:text-primary p-0.5"
                      >
                        <EyeOff className="h-3 w-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSection(section.id);
                        }}
                        className="hover:text-destructive p-0.5"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t p-2">
                <AddSectionMenu onAdd={addSection} />
              </div>
            </TabsContent>

            <TabsContent value="live" className="m-0 flex-1 space-y-3 overflow-y-auto p-3">
              <p className="text-xs font-medium">Live editor is {editActive ? "on" : "paused"}</p>
              <p className="text-muted-foreground text-[11px] leading-relaxed">
                {editActive
                  ? "Click any text, button, image or container in the preview. Its text, link and style settings open on the right. To link a few words, double-click or drag over them first."
                  : "Clicks in the preview no longer select elements. Turn the live editor back on to keep editing."}
              </p>
              <Button
                variant={editActive ? "outline" : "default"}
                size="sm"
                className="w-full gap-1.5 text-xs"
                onClick={() => setEditActive((value) => !value)}
              >
                <MousePointer2 className="h-3.5 w-3.5" />
                {editActive ? "Pause live editor" : "Turn on live editor"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full gap-1.5 text-xs"
                onClick={toggleStructure}
                aria-pressed={structureOpen && editActive}
              >
                <ListTree className="h-3.5 w-3.5" />
                {structureOpen && editActive ? "Hide structure" : "Show structure"}
              </Button>
              {visualEditCount > 0 && (
                <div className="text-muted-foreground flex items-center justify-between text-[11px]">
                  <span>
                    {visualEditCount} edit{visualEditCount !== 1 ? "s" : ""} on this site
                  </span>
                  <button
                    type="button"
                    onClick={resetAllVisualEdits}
                    className="hover:text-foreground underline-offset-2 hover:underline"
                  >
                    Reset all
                  </button>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>

        {/* Center — preview */}
        <div className="bg-muted/20 flex flex-1 flex-col items-center overflow-auto px-2 py-4">
          <div
            className="relative overflow-hidden bg-white shadow-lg transition-all duration-200"
            style={{ width: DEVICE_WIDTHS[device], maxWidth: "100%" }}
          >
            <iframe
              key={previewKey}
              ref={iframeRef}
              srcDoc={previewHtml}
              sandbox="allow-scripts"
              className="block w-full border-0"
              style={{ height: "100vh", minHeight: 600 }}
              title="Site preview"
              onLoad={sendFullState}
            />
          </div>
        </div>

        {/* Right panel */}
        <div className="flex w-72 shrink-0 flex-col overflow-hidden border-l">
          {selectedSection ? (
            <Tabs
              value={rightTab}
              onValueChange={setRightTab}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="shrink-0 border-b px-3 py-2">
                <p className="text-muted-foreground text-xs font-medium capitalize">
                  {sectionNames[selectedSection.itemId] ?? selectedSection.slot}
                </p>
              </div>
              <TabsList className="h-9 w-full shrink-0 rounded-none border-b">
                <TabsTrigger value="style" className="flex-1 text-xs">
                  Element
                </TabsTrigger>
                <TabsTrigger value="content" className="flex-1 text-xs">
                  Content
                </TabsTrigger>
                <TabsTrigger value="block" className="flex-1 text-xs">
                  Block
                </TabsTrigger>
              </TabsList>
              <TabsContent value="style" className="m-0 flex-1 overflow-y-auto">
                {selectedElement ? (
                  <VisualStylePanel
                    selected={selectedElement}
                    rule={selectedElementVisual?.styles.find(
                      (rule) => rule.selector === selectedElement.selector,
                    )}
                    textOverridden={
                      !!selectedElementVisual?.texts.some(
                        (rule) => rule.selector === selectedElement.selector,
                      )
                    }
                    onStyleChange={handleStyleChange}
                    onTextChange={handleTextChange}
                    onResetText={() => handleTextChange(null)}
                    onResetElement={resetSelectedElement}
                    onSelectAncestor={(selector) =>
                      sendToPreview({
                        type: "select-selector",
                        selector,
                        sectionId: selectedElement.sectionId,
                      })
                    }
                    hasOtherEdits={selectedLinks.length > 0}
                    linkEditor={
                      <LinkEditor
                        selected={selectedElement}
                        links={selectedLinks}
                        sections={sections
                          .filter((s) => !s.hidden)
                          .map((s) => ({ id: s.id, name: structureNames[s.id] ?? s.slot }))}
                        onSave={(link) =>
                          updateSelectedVisual((current) => ({
                            ...current,
                            links: withLink(current.links, link),
                          }))
                        }
                        onRemove={(link) =>
                          updateSelectedVisual((current) => ({
                            ...current,
                            links: withoutLink(current.links, link),
                          }))
                        }
                      />
                    }
                  />
                ) : (
                  <p className="text-muted-foreground p-3 text-xs">
                    {editActive
                      ? "Click any element in the preview or in Structure to edit it."
                      : "Turn on the live editor to change text, links and styles."}
                  </p>
                )}
              </TabsContent>
              <TabsContent value="content" className="m-0 flex-1 overflow-y-auto p-3">
                {selectedBlockJson && selectedBlockJson.fields.length > 0 ? (
                  <ContentForm
                    fields={selectedBlockJson.fields}
                    content={selectedSection.content as Record<string, unknown>}
                    onChange={(content) => updateContent(selectedSection.id, content)}
                  />
                ) : (
                  <p className="text-muted-foreground text-xs">
                    {selectedSection.versionId.startsWith("starter:")
                      ? "No editable fields."
                      : "This template has no content fields. Use the live editor: click any element in the preview to edit it."}
                  </p>
                )}
              </TabsContent>
              <TabsContent value="block" className="m-0 flex-1 overflow-y-auto p-3">
                {selectedSection.versionId.startsWith("starter:") ? (
                  <BlockPicker
                    slot={selectedSection.slot}
                    currentSlug={selectedSection.versionId.replace("starter:", "")}
                    onSelect={(slug) => swapBlock(selectedSection.id, slug)}
                  />
                ) : (
                  <div className="space-y-2 rounded-md border p-3">
                    <p className="text-xs font-medium">Library template</p>
                    <p className="text-muted-foreground text-[11px]">
                      This section references a template from your library. Edit the original
                      template to update it everywhere, or replace it from the composer.
                    </p>
                    <Button asChild variant="outline" size="sm" className="w-full text-xs">
                      <a
                        href={`/library/${selectedSection.itemId}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open template
                      </a>
                    </Button>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <Settings className="text-muted-foreground/40 mb-3 h-8 w-8" />
              <p className="text-muted-foreground text-sm">Select a section to edit</p>
            </div>
          )}
        </div>
      </div>

      {structureOpen && editActive && (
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

      {showExport && (
        <ExportDialog
          siteId={siteId}
          siteName={name}
          theme={initialTheme}
          sections={sections}
          fragments={fragments}
          onClose={() => setShowExport(false)}
        />
      )}
    </div>
  );
}

function AddSectionMenu({ onAdd }: { onAdd: (slot: string, starterSlug: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const [slot, setSlot] = React.useState("hero");

  const compatibleBlocks = STARTER_BLOCKS.filter((b) => b.blockJson.slot === slot);

  if (!open) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="w-full gap-1.5 text-xs"
        onClick={() => setOpen(true)}
      >
        <Plus className="h-3.5 w-3.5" /> Add section
      </Button>
    );
  }

  return (
    <div className="bg-card space-y-2 rounded-md border p-3">
      <div className="space-y-1">
        <Label className="text-xs">Slot</Label>
        <select
          value={slot}
          onChange={(e) => setSlot(e.target.value)}
          className="border-input bg-background w-full rounded border px-2 py-1 text-xs"
        >
          {["header", "hero", "features", "pricing", "testimonials", "cta", "footer"].map((s) => (
            <option key={s} value={s} className="capitalize">
              {s}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        {compatibleBlocks.map((b) => (
          <button
            key={b.slug}
            className="hover:bg-muted w-full rounded px-2 py-1 text-left text-xs"
            onClick={() => {
              onAdd(slot, b.slug);
              setOpen(false);
            }}
          >
            {b.blockJson.name}
          </button>
        ))}
      </div>
      <Button variant="ghost" size="sm" className="w-full text-xs" onClick={() => setOpen(false)}>
        Cancel
      </Button>
    </div>
  );
}
