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
  Paintbrush,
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
import { ExportDialog } from "@/components/builder/export-dialog";
import { ContentForm } from "@/components/builder/content-form";
import { BlockPicker } from "@/components/builder/block-picker";
import { ThemePanel } from "@/components/builder/theme-panel";
import type { SiteTheme, SiteSection } from "@/types/database";
import { STARTER_BLOCKS } from "@/lib/blocks/starters";

type DeviceMode = "desktop" | "tablet" | "mobile";

const DEVICE_WIDTHS: Record<DeviceMode, number> = {
  desktop: 1280,
  tablet: 768,
  mobile: 375,
};

interface HistoryEntry {
  sections: SiteSection[];
  theme: SiteTheme;
}

interface SiteBuilderProps {
  siteId: string;
  initialName: string;
  initialTheme: SiteTheme;
  initialSections: SiteSection[];
}

export function SiteBuilder({
  siteId,
  initialName,
  initialTheme,
  initialSections,
}: SiteBuilderProps) {
  const router = useRouter();
  const [name, setName] = React.useState(initialName);
  const [editingName, setEditingName] = React.useState(false);
  const [theme, setTheme] = React.useState<SiteTheme>(initialTheme);
  const [sections, setSections] = React.useState<SiteSection[]>(initialSections);
  const [selectedSectionId, setSelectedSectionId] = React.useState<string | null>(
    sections[0]?.id ?? null,
  );
  const [device, setDevice] = React.useState<DeviceMode>("desktop");
  const [saveStatus, setSaveStatus] = React.useState<"saved" | "saving" | "unsaved">("saved");
  const [showExport, setShowExport] = React.useState(false);
  const [leftTab, setLeftTab] = React.useState("sections");
  const [rightTab, setRightTab] = React.useState("content");

  // History (undo/redo)
  const [history, setHistory] = React.useState<HistoryEntry[]>([{ sections, theme }]);
  const [historyIndex, setHistoryIndex] = React.useState(0);

  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const saveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [previewKey] = React.useState(0);

  const selectedSection = sections.find((s) => s.id === selectedSectionId) ?? null;

  // Listen to iframe postMessage
  React.useEffect(() => {
    function handleMessage(e: MessageEvent) {
      if (iframeRef.current && e.source !== iframeRef.current.contentWindow) return;
      if (typeof e.data !== "object" || !e.data) return;
      const msg = e.data as { type: string; id?: string };
      if (msg.type === "select-section" && msg.id) {
        setSelectedSectionId(msg.id);
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  function pushHistory(newSections: SiteSection[], newTheme: SiteTheme) {
    const entry: HistoryEntry = { sections: newSections, theme: newTheme };
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(entry);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }

  function undo() {
    if (historyIndex > 0) {
      const idx = historyIndex - 1;
      setHistoryIndex(idx);
      const entry = history[idx];
      if (entry) { setSections(entry.sections); setTheme(entry.theme); }
    }
  }

  function redo() {
    if (historyIndex < history.length - 1) {
      const idx = historyIndex + 1;
      setHistoryIndex(idx);
      const entry = history[idx];
      if (entry) { setSections(entry.sections); setTheme(entry.theme); }
    }
  }

  function updateSections(newSections: SiteSection[]) {
    setSections(newSections);
    pushHistory(newSections, theme);
    scheduleSave(newSections, theme);
  }

  function updateTheme(newTheme: SiteTheme) {
    setTheme(newTheme);
    pushHistory(sections, newTheme);
    scheduleSave(sections, newTheme);
  }

  function scheduleSave(s: SiteSection[], t: SiteTheme) {
    setSaveStatus("unsaved");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => doSave(s, t), 1500);
  }

  async function doSave(s: SiteSection[], t: SiteTheme) {
    setSaveStatus("saving");
    const result = await saveSiteAction(siteId, { sections: s, theme: t });
    setSaveStatus(result.error ? "unsaved" : "saved");
    if (result.error) toast.error(result.error);
  }

  async function handleSaveVersion() {
    const changelog = prompt("Version changelog:", "Saved version");
    if (!changelog) return;
    // Save current state first
    await doSave(sections, theme);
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

  function swapBlock(id: string, starterSlug: string) {
    const starter = STARTER_BLOCKS.find((b) => b.slug === starterSlug);
    if (!starter) return;
    const existing = sections.find((s) => s.id === id);
    // Preserve content for matching field keys
    const existingContent = existing?.content as Record<string, unknown> ?? {};
    const newContent = Object.fromEntries(
      starter.blockJson.fields.map((f) => [
        f.key,
        f.key in existingContent ? existingContent[f.key] : ("default" in f ? f.default : ""),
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
            }
          : s,
      ),
    );
  }

  // Build preview HTML
  const previewHtml = React.useMemo(() => {
    const resolved = resolveSiteSections(sections);
    return renderPage(theme, resolved, { mode: "preview" });
  }, [sections, theme]);

  const selectedStarter = selectedSection?.versionId.startsWith("starter:")
    ? STARTER_BLOCKS.find((b) => b.slug === selectedSection.versionId.replace("starter:", ""))
    : null;

  return (
    <div className="fixed inset-0 flex flex-col bg-background overflow-hidden">
      {/* Top bar */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b bg-card px-3 gap-2">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => router.push("/sites")} className="text-xs">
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
              className="text-sm font-medium hover:text-primary transition-colors truncate max-w-48"
            >
              {name}
            </button>
          )}
          <span className="text-xs text-muted-foreground">
            {saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "Saved" : "Unsaved"}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={undo} disabled={historyIndex === 0}>
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={redo} disabled={historyIndex >= history.length - 1}>
            <Redo2 className="h-4 w-4" />
          </Button>
          <Separator orientation="vertical" className="h-5 mx-1" />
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
          <Separator orientation="vertical" className="h-5 mx-1" />
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={handleSaveVersion}>
            <Save className="h-3.5 w-3.5" />
            Save version
          </Button>
          <Button variant="default" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setShowExport(true)}>
            <Download className="h-3.5 w-3.5" />
            Export
          </Button>
        </div>
      </div>

      {/* Main area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left panel */}
        <div className="w-64 shrink-0 border-r flex flex-col overflow-hidden">
          <Tabs value={leftTab} onValueChange={setLeftTab} className="flex flex-col flex-1 overflow-hidden">
            <TabsList className="w-full rounded-none border-b h-9 shrink-0">
              <TabsTrigger value="sections" className="flex-1 text-xs gap-1">
                <Layers className="h-3.5 w-3.5" /> Sections
              </TabsTrigger>
              <TabsTrigger value="theme" className="flex-1 text-xs gap-1">
                <Paintbrush className="h-3.5 w-3.5" /> Theme
              </TabsTrigger>
            </TabsList>

            <TabsContent value="sections" className="flex-1 overflow-y-auto m-0 p-0">
              <div className="space-y-0.5 p-2">
                {sections.map((section, idx) => (
                  <div
                    key={section.id}
                    className={cn(
                      "flex items-center gap-1 rounded px-2 py-1.5 cursor-pointer transition-colors",
                      selectedSectionId === section.id ? "bg-primary/10 text-primary" : "hover:bg-muted",
                      section.hidden && "opacity-50",
                    )}
                    onClick={() => setSelectedSectionId(section.id)}
                  >
                    <GripVertical className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="flex-1 text-xs capitalize truncate">{section.slot}</span>
                    <div className="flex gap-0.5">
                      <button
                        onClick={(e) => { e.stopPropagation(); moveSection(section.id, -1); }}
                        disabled={idx === 0}
                        className="p-0.5 hover:text-primary disabled:opacity-30"
                      >
                        <ChevronRight className="h-3 w-3 -rotate-90" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); moveSection(section.id, 1); }}
                        disabled={idx === sections.length - 1}
                        className="p-0.5 hover:text-primary disabled:opacity-30"
                      >
                        <ChevronRight className="h-3 w-3 rotate-90" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleHide(section.id); }}
                        className="p-0.5 hover:text-primary"
                      >
                        <EyeOff className="h-3 w-3" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteSection(section.id); }}
                        className="p-0.5 hover:text-destructive"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-2 border-t">
                <AddSectionMenu onAdd={addSection} />
              </div>
            </TabsContent>

            <TabsContent value="theme" className="flex-1 overflow-y-auto m-0">
              <ThemePanel theme={theme} onChange={updateTheme} />
            </TabsContent>
          </Tabs>
        </div>

        {/* Center — preview */}
        <div className="flex-1 overflow-auto bg-muted/20 flex flex-col items-center py-4 px-2">
          <div
            className="relative bg-white shadow-lg overflow-hidden transition-all duration-200"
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
            />
          </div>
        </div>

        {/* Right panel */}
        <div className="w-72 shrink-0 border-l flex flex-col overflow-hidden">
          {selectedSection ? (
            <Tabs value={rightTab} onValueChange={setRightTab} className="flex flex-col flex-1 overflow-hidden">
              <div className="border-b px-3 py-2 shrink-0">
                <p className="text-xs font-medium capitalize text-muted-foreground">{selectedSection.slot}</p>
              </div>
              <TabsList className="w-full rounded-none border-b h-9 shrink-0">
                <TabsTrigger value="content" className="flex-1 text-xs">Content</TabsTrigger>
                <TabsTrigger value="block" className="flex-1 text-xs">Block</TabsTrigger>
              </TabsList>
              <TabsContent value="content" className="flex-1 overflow-y-auto m-0 p-3">
                {selectedStarter ? (
                  <ContentForm
                    fields={selectedStarter.blockJson.fields}
                    content={selectedSection.content as Record<string, unknown>}
                    onChange={(content) => updateContent(selectedSection.id, content)}
                  />
                ) : (
                  <p className="text-xs text-muted-foreground">No editable fields.</p>
                )}
              </TabsContent>
              <TabsContent value="block" className="flex-1 overflow-y-auto m-0 p-3">
                <BlockPicker
                  slot={selectedSection.slot}
                  currentSlug={
                    selectedSection.versionId.startsWith("starter:")
                      ? selectedSection.versionId.replace("starter:", "")
                      : null
                  }
                  onSelect={(slug) => swapBlock(selectedSection.id, slug)}
                />
              </TabsContent>
            </Tabs>
          ) : (
            <div className="flex flex-col items-center justify-center flex-1 text-center p-6">
              <Settings className="h-8 w-8 text-muted-foreground/40 mb-3" />
              <p className="text-sm text-muted-foreground">Select a section to edit</p>
            </div>
          )}
        </div>
      </div>

      {showExport && (
        <ExportDialog
          siteName={name}
          theme={theme}
          sections={sections}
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
      <Button variant="outline" size="sm" className="w-full gap-1.5 text-xs" onClick={() => setOpen(true)}>
        <Plus className="h-3.5 w-3.5" /> Add section
      </Button>
    );
  }

  return (
    <div className="rounded-md border bg-card p-3 space-y-2">
      <div className="space-y-1">
        <Label className="text-xs">Slot</Label>
        <select
          value={slot}
          onChange={(e) => setSlot(e.target.value)}
          className="w-full rounded border border-input bg-background px-2 py-1 text-xs"
        >
          {["header", "hero", "features", "pricing", "testimonials", "cta", "footer"].map((s) => (
            <option key={s} value={s} className="capitalize">{s}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        {compatibleBlocks.map((b) => (
          <button
            key={b.slug}
            className="w-full rounded px-2 py-1 text-left text-xs hover:bg-muted"
            onClick={() => { onAdd(slot, b.slug); setOpen(false); }}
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
