"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Copy,
  ExternalLink,
  ListTree,
  Loader2,
  MousePointer2,
  RefreshCw,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { StructurePanel } from "./structure-panel";
import { VisualStylePanel } from "./visual-style-panel";
import {
  injectVisualEditorBridge,
  VISUAL_EDITOR_MESSAGE_SOURCE,
} from "@/lib/visual-editor/bridge-script";
import { withStyleOverride } from "@/lib/visual-editor/overrides";
import { applyStoredVisualTextOverrides } from "@/lib/visual-editor/text";
import {
  saveVisualEditsAction,
  saveVisualEditsAsCopyAction,
} from "@/app/actions/item-files";
import type {
  VisualSelectedElement,
  VisualStructureNode,
  VisualStyleRule,
  VisualTextRule,
} from "@/lib/visual-editor/types";

export interface VisualEditorConfig {
  itemId: string;
  itemName: string;
  versionId: string;
  versionNumber: number;
  htmlPath: string;
  isOwner: boolean;
  initialOverrides: VisualStyleRule[];
  initialTextOverrides: VisualTextRule[];
}

interface VisualPreviewEditorProps {
  srcDoc: string;
  editor: VisualEditorConfig;
  className?: string;
}

type DeviceMode = "desktop" | "tablet" | "mobile";

const DEVICE_WIDTHS: Record<DeviceMode, number> = {
  desktop: 1280,
  tablet: 768,
  mobile: 375,
};

interface RuntimeError {
  message: string;
  filename?: string;
  lineno?: number;
}

function cloneRules(rules: VisualStyleRule[]): VisualStyleRule[] {
  return rules.map((rule) => ({ selector: rule.selector, styles: { ...rule.styles } }));
}

function cloneTextRules(rules: VisualTextRule[]): VisualTextRule[] {
  return rules.map((rule) => ({ selector: rule.selector, text: rule.text }));
}

function rulesEqual(a: unknown[], b: unknown[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function VisualPreviewEditor({ srcDoc, editor, className }: VisualPreviewEditorProps) {
  const router = useRouter();
  const iframeRef = React.useRef<HTMLIFrameElement>(null);

  const [device, setDevice] = React.useState<DeviceMode>("desktop");
  const [active, setActive] = React.useState(false);
  const [selected, setSelected] = React.useState<VisualSelectedElement | null>(null);
  const [structureOpen, setStructureOpen] = React.useState(false);
  const [structure, setStructure] = React.useState<VisualStructureNode[]>([]);
  const [overrides, setOverrides] = React.useState<VisualStyleRule[]>(() =>
    cloneRules(editor.initialOverrides),
  );
  const [savedOverrides, setSavedOverrides] = React.useState<VisualStyleRule[]>(() =>
    cloneRules(editor.initialOverrides),
  );
  const [textOverrides, setTextOverrides] = React.useState<VisualTextRule[]>(() =>
    cloneTextRules(editor.initialTextOverrides),
  );
  const [savedTextOverrides, setSavedTextOverrides] = React.useState<VisualTextRule[]>(() =>
    cloneTextRules(editor.initialTextOverrides),
  );
  const [iframeKey, setIframeKey] = React.useState(0);
  const [errors, setErrors] = React.useState<RuntimeError[]>([]);
  const [showErrors, setShowErrors] = React.useState(false);
  const [saving, setSaving] = React.useState<"save" | "copy" | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [showCopy, setShowCopy] = React.useState(false);
  const [copyName, setCopyName] = React.useState("");
  const [copyVisibility, setCopyVisibility] = React.useState<"private" | "public">("private");

  const activeRef = React.useRef(active);
  const overridesRef = React.useRef(overrides);
  const textOverridesRef = React.useRef(textOverrides);

  // The editor preview leaves stored text edits for the bridge so they can be
  // reset to the real original. The fullscreen document has no parent editor,
  // so stored edits are applied before opening it.
  const editorSrcDoc = React.useMemo(() => injectVisualEditorBridge(srcDoc), [srcDoc]);
  const fullSrcDoc = React.useMemo(
    () => injectVisualEditorBridge(applyStoredVisualTextOverrides(srcDoc)),
    [srcDoc],
  );

  const stylesDirty = React.useMemo(
    () => !rulesEqual(overrides, savedOverrides),
    [overrides, savedOverrides],
  );
  const textsDirty = React.useMemo(
    () => !rulesEqual(textOverrides, savedTextOverrides),
    [textOverrides, savedTextOverrides],
  );
  const dirty = stylesDirty || textsDirty;
  const selectedRule = selected
    ? overrides.find((rule) => rule.selector === selected.selector)
    : undefined;
  const selectedTextRule = selected
    ? textOverrides.find((rule) => rule.selector === selected.selector)
    : undefined;

  // Reset working state whenever a different template version is loaded.
  React.useEffect(() => {
    const initial = cloneRules(editor.initialOverrides);
    const initialText = cloneTextRules(editor.initialTextOverrides);
    setOverrides(initial);
    setSavedOverrides(initial);
    setTextOverrides(initialText);
    setSavedTextOverrides(initialText);
    setSelected(null);
    setShowCopy(false);
    setActionError(null);
    setSaving(null);
    setActive(false);
  }, [editor.itemId, editor.versionId]);

  const sendToIframe = React.useCallback((message: Record<string, unknown>) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ source: VISUAL_EDITOR_MESSAGE_SOURCE, ...message }, "*");
  }, []);

  const sendState = React.useCallback(() => {
    sendToIframe({ type: "set-active", active: activeRef.current });
    sendToIframe({ type: "set-overrides", overrides: overridesRef.current });
    sendToIframe({ type: "set-text-overrides", texts: textOverridesRef.current });
  }, [sendToIframe]);

  React.useEffect(() => {
    activeRef.current = active;
    sendToIframe({ type: "set-active", active });
    if (!active) setSelected(null);
  }, [active, sendToIframe]);

  React.useEffect(() => {
    overridesRef.current = overrides;
    sendToIframe({ type: "set-overrides", overrides });
  }, [overrides, sendToIframe]);

  React.useEffect(() => {
    textOverridesRef.current = textOverrides;
    sendToIframe({ type: "set-text-overrides", texts: textOverrides });
  }, [textOverrides, sendToIframe]);

  React.useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (iframeRef.current && event.source !== iframeRef.current.contentWindow) return;
      if (typeof event.data !== "object" || !event.data) return;

      const msg = event.data as {
        source?: string;
        type?: string;
        message?: string;
        filename?: string;
        lineno?: number;
        active?: boolean;
        element?: VisualSelectedElement;
        nodes?: VisualStructureNode[];
      };

      if (msg.source === VISUAL_EDITOR_MESSAGE_SOURCE) {
        if (msg.type === "ready") {
          sendState();
          return;
        }
        if (msg.type === "selected" && msg.element) {
          setSelected(msg.element);
          return;
        }
        if (msg.type === "structure" && Array.isArray(msg.nodes)) {
          setStructure(msg.nodes);
          return;
        }
        if (msg.type === "deselected") {
          setSelected(null);
          return;
        }
        return;
      }

      if (msg.type === "runtime-error") {
        setErrors((prev) => [
          ...prev.slice(-19),
          { message: msg.message ?? "Unknown error", filename: msg.filename, lineno: msg.lineno },
        ]);
        setShowErrors(true);
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [sendState]);

  function refresh() {
    setErrors([]);
    setSelected(null);
    setIframeKey((value) => value + 1);
  }

  function openFullscreen() {
    const blob = new Blob([fullSrcDoc], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank");
    if (win) {
      win.addEventListener("unload", () => URL.revokeObjectURL(url));
    }
  }

  function handleStyleChange(property: string, value: string | null) {
    if (!selected) return;
    const selector = selected.selector;
    setOverrides((prev) => withStyleOverride(prev, selector, property, value));
  }

  function handleTextChange(text: string) {
    if (!selected) return;
    const selector = selected.selector;
    setTextOverrides((prev) => {
      const next = prev.filter((rule) => rule.selector !== selector);
      next.push({ selector, text });
      return next;
    });
  }

  function resetSelectedText() {
    if (!selected) return;
    setTextOverrides((prev) => prev.filter((rule) => rule.selector !== selected.selector));
  }

  function resetSelectedElement() {
    if (!selected) return;
    setOverrides((prev) => prev.filter((rule) => rule.selector !== selected.selector));
    setTextOverrides((prev) => prev.filter((rule) => rule.selector !== selected.selector));
  }

  function discardChanges() {
    setOverrides(cloneRules(savedOverrides));
    setTextOverrides(cloneTextRules(savedTextOverrides));
  }

  function selectAncestor(selector: string) {
    sendToIframe({ type: "select-selector", selector });
  }

  function toggleStructure() {
    const open = !(structureOpen && active);
    setStructureOpen(open);
    if (open) setActive(true);
  }

  function openCopyForm() {
    setShowCopy(true);
    setActionError(null);
    setCopyName(`${editor.itemName} copy`.slice(0, 120));
    setCopyVisibility("private");
  }

  async function handleSave() {
    if (saving || !dirty) return;
    setSaving("save");
    setActionError(null);
    try {
      const result = await saveVisualEditsAction(
        editor.itemId,
        editor.versionId,
        editor.htmlPath,
        overrides,
        textOverrides,
      );
      if (result.error) {
        setActionError(result.error);
        return;
      }
      toast.success(
        `Saved visual changes${result.versionNumber ? ` as version ${result.versionNumber}` : ""}.`,
      );
      setSavedOverrides(cloneRules(overrides));
      setSavedTextOverrides(cloneTextRules(textOverrides));
      setShowCopy(false);
      router.refresh();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not save visual changes.",
      );
    } finally {
      setSaving(null);
    }
  }

  async function handleSaveAsCopy() {
    const name = copyName.trim();
    if (!name) {
      setActionError("Enter a name for the new template.");
      return;
    }
    if (saving) return;

    setSaving("copy");
    setActionError(null);
    try {
      const result = await saveVisualEditsAsCopyAction(
        editor.itemId,
        editor.versionId,
        editor.htmlPath,
        overrides,
        textOverrides,
        name,
        copyVisibility,
      );
      if (result.error || !result.newItemId) {
        setActionError(result.error ?? "Could not create the copy.");
        return;
      }
      toast.success(`Created "${name}" with your visual edits.`);
      router.push(`/library/${result.newItemId}`);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not create the copy.");
    } finally {
      setSaving(null);
    }
  }

  const showPanel = active || dirty || showCopy;
  const width = DEVICE_WIDTHS[device];

  return (
    <div
      className={cn(
        "bg-muted/30 flex flex-col overflow-hidden rounded-xl border",
        className,
      )}
    >
      {/* Toolbar */}
      <div className="bg-card flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5">
        <div className="flex gap-1">
          {(["desktop", "tablet", "mobile"] as DeviceMode[]).map((mode) => (
            <Button
              key={mode}
              type="button"
              variant="ghost"
              size="sm"
              className={cn(
                "h-7 px-2.5 text-xs capitalize",
                device === mode && "bg-primary/10 text-primary",
              )}
              onClick={() => setDevice(mode)}
            >
              {DEVICE_WIDTHS[mode]}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn(
              "h-7 gap-1.5 px-2.5 text-xs",
              active && "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary",
            )}
            onClick={() => setActive((value) => !value)}
            aria-pressed={active}
          >
            <MousePointer2 className="h-3.5 w-3.5" />
            {active ? "Editing preview" : "Edit in preview"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn(
              "h-7 gap-1.5 px-2.5 text-xs",
              structureOpen &&
                active &&
                "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary",
            )}
            onClick={toggleStructure}
            aria-pressed={structureOpen && active}
          >
            <ListTree className="h-3.5 w-3.5" />
            Structure
          </Button>
          {errors.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive h-7 gap-1 px-2 text-xs"
              onClick={() => setShowErrors((value) => !value)}
            >
              <AlertCircle className="h-3.5 w-3.5" />
              {errors.length} error{errors.length !== 1 ? "s" : ""}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={refresh}
            aria-label="Refresh preview"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={openFullscreen}
            aria-label="Open preview in a new tab"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Preview + properties */}
      <div className="flex flex-col lg:h-[676px] lg:flex-row">
        <div className="bg-muted/20 flex min-w-0 flex-1 justify-center overflow-auto p-4">
          <div
            className="relative overflow-hidden rounded bg-white shadow-sm transition-all duration-200"
            style={{ width, minHeight: 300, maxWidth: "100%" }}
          >
            <iframe
              key={iframeKey}
              ref={iframeRef}
              srcDoc={editorSrcDoc}
              sandbox="allow-scripts"
              className="block w-full border-0"
              style={{ height: 644 }}
              title="Template preview"
              onLoad={sendState}
            />
          </div>
        </div>

        {showPanel && (
          <aside className="bg-card flex w-full shrink-0 flex-col border-t lg:h-full lg:w-[340px] lg:border-t-0 lg:border-l">
            <div className="min-h-0 flex-1 overflow-y-auto">
              {selected ? (
                <VisualStylePanel
                  selected={selected}
                  rule={selectedRule}
                  textOverridden={!!selectedTextRule}
                  onStyleChange={handleStyleChange}
                  onTextChange={handleTextChange}
                  onResetText={resetSelectedText}
                  onResetElement={resetSelectedElement}
                  onSelectAncestor={selectAncestor}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
                  <MousePointer2 className="text-muted-foreground/50 mb-3 h-7 w-7" />
                  <p className="text-sm font-medium">
                    {active ? "Click any element to edit it" : "Visual editing is paused"}
                  </p>
                  <p className="text-muted-foreground mt-1 max-w-xs text-xs leading-relaxed">
                    {active
                      ? "Click a button, heading, section, image or text in the preview. Its settings will appear here."
                      : "Use Edit in preview in the toolbar to continue editing."}
                  </p>
                </div>
              )}
            </div>

            {/* Save controls */}
            <div className="bg-card space-y-2 border-t p-3">
              {!editor.isOwner && (
                <p className="text-muted-foreground text-[11px] leading-relaxed">
                  This template belongs to another developer. You can edit it visually, but saving
                  creates a copy in your library. The original stays unchanged.
                </p>
              )}

              {dirty && !showCopy && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                    Unsaved visual changes
                  </span>
                  <button
                    type="button"
                    onClick={discardChanges}
                    disabled={!!saving}
                    className="text-muted-foreground hover:text-foreground text-[11px] underline-offset-2 hover:underline disabled:opacity-50"
                  >
                    Discard
                  </button>
                </div>
              )}

              {showCopy && (
                <div className="bg-muted/40 space-y-2 rounded-lg border p-2.5">
                  <div>
                    <Label htmlFor="visual-copy-name" className="text-[11px]">
                      New template name
                    </Label>
                    <div className="mt-1 flex flex-col gap-2 sm:flex-row lg:flex-col">
                      <Input
                        id="visual-copy-name"
                        value={copyName}
                        onChange={(event) => setCopyName(event.target.value)}
                        maxLength={120}
                        disabled={!!saving}
                        placeholder="My template copy"
                        className="h-8 text-xs"
                      />
                      <Select
                        value={copyVisibility}
                        onValueChange={(value) =>
                          setCopyVisibility(value as "private" | "public")
                        }
                        disabled={!!saving}
                      >
                        <SelectTrigger className="h-8 text-xs" aria-label="Copy visibility">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="private">Private</SelectItem>
                          <SelectItem value="public">Public</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 gap-1.5 text-xs sm:shrink-0"
                        onClick={handleSaveAsCopy}
                        disabled={!!saving || !copyName.trim()}
                      >
                        {saving === "copy" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {saving === "copy" ? "Creating…" : "Create copy"}
                      </Button>
                    </div>
                  </div>
                  <p className="text-muted-foreground text-[10px] leading-relaxed">
                    A new {copyVisibility} template will be created with these visual changes and
                    all template files.
                  </p>
                </div>
              )}

              {actionError && (
                <div className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-xs">
                  {actionError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                {showCopy && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => setShowCopy(false)}
                    disabled={!!saving}
                  >
                    Cancel copy
                  </Button>
                )}
                {!showCopy && (
                  <Button
                    type="button"
                    variant={editor.isOwner ? "outline" : "default"}
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                    onClick={openCopyForm}
                    disabled={!!saving}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Save as copy…
                  </Button>
                )}
                {editor.isOwner && (
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                    onClick={handleSave}
                    disabled={!dirty || !!saving}
                  >
                    {saving === "save" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    {saving === "save" ? "Saving…" : "Save changes"}
                  </Button>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>

      {structureOpen && active && (
        <StructurePanel
          nodes={structure}
          selected={selected}
          onSelect={(node) =>
            sendToIframe({ type: "select-selector", selector: node.selector, scroll: true })
          }
          onHover={(node) => sendToIframe({ type: "hover-selector", selector: node?.selector })}
          onClose={() => setStructureOpen(false)}
        />
      )}

      {/* Error console */}
      {showErrors && errors.length > 0 && (
        <div className="bg-destructive/5 border-t p-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-destructive text-xs font-medium">Runtime errors</span>
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground text-xs"
              onClick={() => setErrors([])}
            >
              Clear
            </button>
          </div>
          <div className="space-y-1">
            {errors.map((error, index) => (
              <div key={index} className="text-destructive font-mono text-xs">
                {error.filename && (
                  <span className="text-muted-foreground">
                    {error.filename.split("/").pop()}:{error.lineno}{" "}
                  </span>
                )}
                {error.message}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
