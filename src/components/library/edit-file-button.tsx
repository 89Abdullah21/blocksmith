"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Editor from "@monaco-editor/react";
import { useTheme } from "next-themes";
import { AlignLeft, Code2, Copy, Loader2, Pencil, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getLanguage } from "@/components/editor/code-viewer";
import {
  getItemFileContentAction,
  saveItemFileAction,
  saveItemFileAsCopyAction,
} from "@/app/actions/item-files";

interface EditFileButtonProps {
  itemId: string;
  itemName: string;
  versionId: string;
  versionNumber: number;
  filePath: string;
  isOwner: boolean;
}

interface EditorInstance {
  focus: () => void;
  getAction: (id: string) => { run: () => Promise<void> } | null;
}

export function EditFileButton({
  itemId,
  itemName,
  versionId,
  versionNumber,
  filePath,
  isOwner,
}: EditFileButtonProps) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const editorRef = React.useRef<EditorInstance | null>(null);

  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [content, setContent] = React.useState("");
  const [originalContent, setOriginalContent] = React.useState("");
  const [saving, setSaving] = React.useState<"save" | "copy" | null>(null);
  const [showCopy, setShowCopy] = React.useState(false);
  const [copyName, setCopyName] = React.useState("");
  const [copyVisibility, setCopyVisibility] = React.useState<"private" | "public">("private");
  const [editorReady, setEditorReady] = React.useState(false);

  const fileName = filePath.split("/").pop() ?? filePath;
  const language = getLanguage(filePath);
  const dirty = content !== originalContent;
  const lineCount = content.length === 0 ? 0 : content.split("\n").length;

  React.useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setActionError(null);
    setContent("");
    setOriginalContent("");
    setSaving(null);
    setShowCopy(false);
    setEditorReady(false);
    setCopyName(`${itemName} copy`.slice(0, 120));
    setCopyVisibility("private");

    getItemFileContentAction(itemId, versionId, filePath)
      .then((result) => {
        if (cancelled) return;
        if (result.error || result.content === undefined) {
          setLoadError(result.error ?? "Could not load this file.");
          return;
        }
        setContent(result.content);
        setOriginalContent(result.content);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "Could not load this file.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, itemId, versionId, filePath, itemName]);

  async function handleSave() {
    if (saving || !dirty) return;

    setSaving("save");
    setActionError(null);
    try {
      const result = await saveItemFileAction(itemId, versionId, filePath, content);
      if (result.error) {
        setActionError(result.error);
        return;
      }

      toast.success(
        `Saved ${fileName}${result.versionNumber ? ` as version ${result.versionNumber}` : ""}.`,
      );
      setOpen(false);
      router.refresh();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not save this file.");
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
      const result = await saveItemFileAsCopyAction(
        itemId,
        versionId,
        filePath,
        content,
        name,
        copyVisibility,
      );
      if (result.error || !result.newItemId) {
        setActionError(result.error ?? "Could not create the copy.");
        return;
      }

      toast.success(`Created "${name}" with your edited file.`);
      setOpen(false);
      router.push(`/library/${result.newItemId}`);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not create the copy.");
    } finally {
      setSaving(null);
    }
  }

  async function handleFormat() {
    const action = editorRef.current?.getAction("editor.action.formatDocument");
    if (!action) return;

    try {
      await action.run();
    } catch {
      toast.error("Could not format this file.");
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && saving) return;
    setOpen(nextOpen);
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        onClick={() => setOpen(true)}
        aria-label={`Edit ${filePath}`}
        title="Edit file"
      >
        <Pencil className="h-3.5 w-3.5" />
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-h-[92vh] w-[calc(100vw-2rem)] max-w-5xl gap-0 overflow-y-auto p-0">
          <DialogHeader className="border-b px-5 py-4 pr-12 text-left">
            <DialogTitle className="flex items-center gap-2 text-base">
              <Pencil className="text-primary h-4 w-4 shrink-0" />
              Edit {fileName}
            </DialogTitle>
            <DialogDescription className="truncate font-mono text-xs">
              {filePath} · Version {versionNumber}
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="text-muted-foreground flex items-center justify-center gap-2 py-20 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading file…
            </div>
          ) : loadError ? (
            <div className="p-5">
              <div className="bg-destructive/10 text-destructive rounded-lg px-4 py-3 text-sm">
                {loadError}
              </div>
              <div className="mt-4 flex justify-end">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="bg-muted/40 flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
                <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-foreground flex items-center gap-1.5 font-medium">
                    <Code2 className="h-3.5 w-3.5" />
                    {language}
                  </span>
                  <span aria-hidden>·</span>
                  <span>{lineCount} lines</span>
                  {dirty && (
                    <span className="font-medium text-amber-600 dark:text-amber-400">
                      Unsaved changes
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1.5 px-2 text-xs"
                  onClick={handleFormat}
                  disabled={!editorReady || !!saving}
                >
                  <AlignLeft className="h-3.5 w-3.5" />
                  Format
                </Button>
              </div>

              <div style={{ height: "min(52vh, 520px)" }}>
                <Editor
                  height="100%"
                  language={language}
                  value={content}
                  theme={resolvedTheme === "dark" ? "vs-dark" : "vs"}
                  onChange={(value) => setContent(value ?? "")}
                  onMount={(instance) => {
                    editorRef.current = instance;
                    setEditorReady(true);
                    instance.focus();
                  }}
                  loading={
                    <div className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading editor…
                    </div>
                  }
                  options={{
                    readOnly: false,
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    wordWrap: "on",
                    fontSize: 13,
                    lineNumbers: "on",
                    folding: true,
                    automaticLayout: true,
                    formatOnPaste: true,
                    tabSize: 2,
                    renderWhitespace: "selection",
                    guides: { indentation: true },
                    padding: { top: 12, bottom: 12 },
                  }}
                />
              </div>

              <div className="border-t px-5 py-4">
                {!isOwner && (
                  <p className="text-muted-foreground mb-3 text-xs">
                    This template belongs to another developer. You can edit the code, but saving
                    creates a new copy in your library. The original template stays unchanged.
                  </p>
                )}

                {actionError && (
                  <div className="bg-destructive/10 text-destructive mb-3 rounded-lg px-3 py-2 text-sm">
                    {actionError}
                  </div>
                )}

                {showCopy && (
                  <div className="bg-muted/30 mb-3 rounded-xl border p-3">
                    <Label htmlFor={`copy-name-${fileName}`} className="text-xs">
                      New template name
                    </Label>
                    <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                      <Input
                        id={`copy-name-${fileName}`}
                        value={copyName}
                        onChange={(event) => setCopyName(event.target.value)}
                        maxLength={120}
                        disabled={!!saving}
                        autoFocus
                        placeholder="My template copy"
                        className="sm:flex-1"
                      />
                      <Select
                        value={copyVisibility}
                        onValueChange={(value) =>
                          setCopyVisibility(value as "private" | "public")
                        }
                        disabled={!!saving}
                      >
                        <SelectTrigger className="sm:w-32" aria-label="Copy visibility">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="private">Private</SelectItem>
                          <SelectItem value="public">Public</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        className="gap-1.5 sm:shrink-0"
                        onClick={handleSaveAsCopy}
                        disabled={!!saving || !copyName.trim()}
                      >
                        {saving === "copy" ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                        {saving === "copy" ? "Creating…" : "Create copy"}
                      </Button>
                    </div>
                    <p className="text-muted-foreground mt-1.5 text-xs">
                      A new {copyVisibility} template will be created with this edited file and all
                      other files. The original template stays unchanged.
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setOpen(false)}
                    disabled={!!saving}
                  >
                    Cancel
                  </Button>
                  {!showCopy && (
                    <Button
                      type="button"
                      variant={isOwner ? "outline" : "default"}
                      className="gap-1.5"
                      onClick={() => {
                        setShowCopy(true);
                        setActionError(null);
                      }}
                      disabled={!!saving}
                    >
                      <Copy className="h-4 w-4" />
                      Save as copy…
                    </Button>
                  )}
                  {isOwner && (
                    <Button
                      type="button"
                      className="gap-1.5"
                      onClick={handleSave}
                      disabled={!dirty || !!saving}
                    >
                      {saving === "save" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      {saving === "save" ? "Saving…" : "Save file"}
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
