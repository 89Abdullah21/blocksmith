"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Upload, X, Plus, Globe, Link as LinkIcon, Lock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { createItemAction } from "@/app/actions/items";
import type { CreateItemState } from "@/app/actions/items";
import { createClient } from "@/lib/supabase/client";
import { BLOCK_SLOTS, TECHNOLOGIES } from "@/lib/constants";
import { processFileList, processZipFile, buildFileTree } from "@/lib/utils/upload";
import type { FileTreeNode, FileEntry } from "@/lib/utils/upload";
import { FileTree } from "@/components/library/file-tree";
import { cn } from "@/lib/utils";

const VISIBILITY_OPTIONS = [
  {
    value: "private",
    label: "Private",
    description: "Only you can see it",
    icon: Lock,
  },
  {
    value: "unlisted",
    label: "Unlisted",
    description: "Anyone with the link",
    icon: LinkIcon,
  },
  {
    value: "public",
    label: "Public",
    description: "Listed in Explore",
    icon: Globe,
  },
] as const;

export function NewItemForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [state, setState] = React.useState<CreateItemState>({});
  const [pending, setPending] = React.useState(false);
  const [progress, setProgress] = React.useState<string | null>(null);

  const [kind, setKind] = React.useState<"block" | "snippet">("block");
  const [slot, setSlot] = React.useState<string>("");
  const [visibility, setVisibility] = React.useState("private");
  const [tags, setTags] = React.useState<string[]>([]);
  const [tagInput, setTagInput] = React.useState("");
  const [technologies, setTechnologies] = React.useState<string[]>([]);
  const [fileTree, setFileTree] = React.useState<FileTreeNode | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [processing, setProcessing] = React.useState(false);
  const [processedFiles, setProcessedFiles] = React.useState<FileEntry[]>([]);
  const [dragActive, setDragActive] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const dragDepthRef = React.useRef(0);

  async function processFiles(files: FileList | readonly File[]) {
    setUploadError(null);
    setState({});
    setProcessedFiles([]);
    setFileTree(null);
    if (files.length === 0) return;

    setProcessing(true);
    const isZip = files.length === 1 && files[0]?.name.toLowerCase().endsWith(".zip");
    try {
      const result =
        isZip && files[0] ? await processZipFile(files[0]) : await processFileList(files);

      if (result.errors.length > 0) {
        setUploadError(
          result.errors
            .slice(0, 4)
            .map((error) => `${error.path}: ${error.reason}`)
            .join(" · "),
        );
      }
      setProcessedFiles(result.files);
      setFileTree(result.files.length > 0 ? buildFileTree(result.files) : null);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Upload failed");
      setProcessedFiles([]);
      setFileTree(null);
    } finally {
      setProcessing(false);
    }
  }

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    await processFiles(files ? Array.from(files) : []);
    // Allow selecting the same file again after removing or changing it.
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleDragEnter(event: React.DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (pending || processing) return;
    dragDepthRef.current += 1;
    setDragActive(true);
  }

  function handleDragOver(event: React.DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (pending || processing) return;
    event.dataTransfer.dropEffect = "copy";
  }

  function handleDragLeave(event: React.DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragActive(false);
  }

  function handleDrop(event: React.DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setDragActive(false);
    if (pending || processing) return;
    const files = event.dataTransfer.files;
    if (files && files.length > 0) void processFiles(files);
  }

  function addTag() {
    const value = tagInput.trim().toLowerCase();
    if (value && !tags.includes(value) && tags.length < 10) {
      setTags([...tags, value]);
      setTagInput("");
    }
  }

  function removeTag(tag: string) {
    setTags(tags.filter((current) => current !== tag));
  }

  function toggleTech(tech: string) {
    setTechnologies((previous) =>
      previous.includes(tech)
        ? previous.filter((current) => current !== tech)
        : [...previous, tech],
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setState({});

    if (processedFiles.length === 0) {
      setState({ fieldErrors: { files: ["Add at least one file before creating the item."] } });
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);
    const itemId = crypto.randomUUID();
    const storagePrefix = `${userId}/${itemId}/1`;
    const supabase = createClient();
    const uploadedPaths: string[] = [];

    setPending(true);
    try {
      for (const [index, file] of processedFiles.entries()) {
        setProgress(`Uploading ${index + 1} of ${processedFiles.length} — ${file.path}`);
        const storagePath = `${storagePrefix}/${file.path}`;
        const { error } = await supabase.storage
          .from("item-files")
          .upload(storagePath, file.content, { contentType: file.mime });
        if (error) {
          throw new Error(`Could not upload ${file.path}: ${error.message}`);
        }
        uploadedPaths.push(storagePath);
      }

      setProgress("Saving template…");
      formData.set("itemId", itemId);
      formData.set(
        "files",
        JSON.stringify(
          processedFiles.map((file) => ({
            path: file.path,
            size: file.size,
            mime: file.mime,
            sha256: file.sha256,
          })),
        ),
      );

      const result = await createItemAction({}, formData);
      if (result.itemId) {
        router.push(`/library/${result.itemId}`);
        return;
      }
      if (result.error || result.fieldErrors) {
        // Validation failed on the server: remove the orphaned uploads.
        if (uploadedPaths.length > 0) {
          await supabase.storage.from("item-files").remove(uploadedPaths);
        }
        setState(result);
      }
    } catch (error) {
      if (uploadedPaths.length > 0) {
        await supabase.storage
          .from("item-files")
          .remove(uploadedPaths)
          .catch(() => undefined);
      }
      setState({
        error: error instanceof Error ? error.message : "Could not create the item.",
      });
    } finally {
      setPending(false);
      setProgress(null);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {(state.error || uploadError) && (
        <div className="bg-destructive/10 text-destructive rounded-xl px-4 py-3 text-sm">
          {state.error ?? uploadError}
        </div>
      )}

      {/* Hidden fields */}
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="slot" value={slot} />
      <input type="hidden" name="visibility" value={visibility} />
      <input type="hidden" name="tags" value={JSON.stringify(tags)} />
      <input type="hidden" name="technologies" value={JSON.stringify(technologies)} />
      <input type="hidden" name="changelog" value="Initial version" />

      {/* Name */}
      <div className="space-y-1.5">
        <Label htmlFor="name">Name *</Label>
        <Input
          id="name"
          name="name"
          placeholder="My hero block"
          required
          maxLength={120}
          aria-describedby={state.fieldErrors?.name ? "name-error" : undefined}
        />
        {state.fieldErrors?.name && (
          <p id="name-error" className="text-destructive text-xs">
            {state.fieldErrors.name[0]}
          </p>
        )}
      </div>

      {/* Description */}
      <div className="space-y-1.5">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          placeholder="A short description of what this item does…"
          rows={3}
          maxLength={500}
        />
      </div>

      {/* Kind + Slot */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Kind *</Label>
          <Select value={kind} onValueChange={(value) => setKind(value as "block" | "snippet")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="block">Block</SelectItem>
              <SelectItem value="snippet">Snippet</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {kind === "block" && (
          <div className="space-y-1.5">
            <Label>Category / slot</Label>
            <Select value={slot} onValueChange={setSlot}>
              <SelectTrigger>
                <SelectValue placeholder="Select slot…" />
              </SelectTrigger>
              <SelectContent>
                {BLOCK_SLOTS.map((option) => (
                  <SelectItem key={option} value={option} className="capitalize">
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Visibility */}
      <div className="space-y-1.5">
        <Label>Visibility</Label>
        <div className="grid gap-2 sm:grid-cols-3">
          {VISIBILITY_OPTIONS.map((option) => {
            const selected = visibility === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setVisibility(option.value)}
                className={cn(
                  "flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors",
                  selected
                    ? "border-primary bg-primary/10"
                    : "hover:border-primary/50 border-border bg-white/40 dark:bg-white/5",
                )}
              >
                <option.icon
                  className={cn(
                    "mt-0.5 h-4 w-4 shrink-0",
                    selected ? "text-primary" : "text-muted-foreground",
                  )}
                />
                <span>
                  <span className="block text-sm font-medium">{option.label}</span>
                  <span className="text-muted-foreground block text-xs">{option.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Technologies */}
      <div className="space-y-1.5">
        <Label>Technologies</Label>
        <div className="flex flex-wrap gap-2">
          {TECHNOLOGIES.map((tech) => (
            <button
              key={tech}
              type="button"
              onClick={() => toggleTech(tech)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs transition-colors",
                technologies.includes(tech)
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border hover:border-primary/50",
              )}
            >
              {tech}
            </button>
          ))}
        </div>
      </div>

      {/* Tags */}
      <div className="space-y-1.5">
        <Label>Tags</Label>
        <div className="flex gap-2">
          <Input
            value={tagInput}
            onChange={(event) => setTagInput(event.target.value)}
            placeholder="Add a tag…"
            maxLength={30}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addTag();
              }
            }}
          />
          <Button type="button" variant="secondary" size="sm" onClick={addTag}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="gap-1">
                {tag}
                <button type="button" onClick={() => removeTag(tag)}>
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* File Upload */}
      <div className="space-y-1.5">
        <Label>Files *</Label>
        <label
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          data-drag-active={dragActive ? "true" : "false"}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-8 transition-colors",
            dragActive
              ? "border-primary bg-primary/10"
              : "hover:border-primary/50 hover:bg-muted/30",
            pending && "pointer-events-none opacity-60",
          )}
        >
          {processing ? (
            <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
          ) : (
            <Upload className="text-muted-foreground h-8 w-8" />
          )}
          <div className="text-center">
            <p className="text-sm font-medium">
              {processing
                ? "Checking files…"
                : dragActive
                  ? "Drop files to attach them"
                  : "Drop files here or click to browse"}
            </p>
            <p className="text-muted-foreground text-xs">
              Single file, multiple files, or a ZIP archive. Max 2 MB per file, 15 MB total.
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            multiple
            accept=".html,.css,.js,.jsx,.ts,.tsx,.json,.md,.svg,.png,.jpg,.jpeg,.webp,.gif,.sql,.txt,.yml,.yaml,.zip"
            onChange={handleFiles}
            disabled={pending || processing}
          />
        </label>
        {state.fieldErrors?.files && (
          <div className="text-destructive space-y-1 text-xs">
            {state.fieldErrors.files.map((message) => (
              <p key={message}>{message}</p>
            ))}
          </div>
        )}
        {fileTree && (
          <div className="rounded-xl border">
            <div className="text-muted-foreground flex items-center justify-between border-b px-3 py-2 text-xs font-medium">
              <span>
                {processedFiles.length} file{processedFiles.length !== 1 ? "s" : ""} ready to upload
              </span>
              <span>Stored with the template</span>
            </div>
            <FileTree
              root={fileTree}
              selectedPath={null}
              onSelect={() => {}}
              className="max-h-52 overflow-y-auto"
            />
          </div>
        )}
      </div>

      {progress && (
        <div className="bg-primary/5 text-primary flex items-center gap-2 rounded-xl px-3 py-2 text-xs">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {progress}
        </div>
      )}

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || processing || processedFiles.length === 0}>
          {pending ? "Creating…" : "Create item"}
        </Button>
      </div>
    </form>
  );
}
