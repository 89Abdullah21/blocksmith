"use client";

import * as React from "react";
import { useActionState } from "react";
import { Upload, X, Plus } from "lucide-react";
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
import { BLOCK_SLOTS, TECHNOLOGIES } from "@/lib/constants";
import { processFileList, processZipFile, buildFileTree } from "@/lib/utils/upload";
import type { FileTreeNode, FileEntry } from "@/lib/utils/upload";
import { FileTree } from "@/components/library/file-tree";

export function NewItemForm() {
  const [state, action, pending] = useActionState(createItemAction, {});

  const [kind, setKind] = React.useState<"block" | "snippet">("block");
  const [slot, setSlot] = React.useState<string>("");
  const [visibility, setVisibility] = React.useState("private");
  const [tags, setTags] = React.useState<string[]>([]);
  const [tagInput, setTagInput] = React.useState("");
  const [technologies, setTechnologies] = React.useState<string[]>([]);
  const [fileTree, setFileTree] = React.useState<FileTreeNode | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [processedFiles, setProcessedFiles] = React.useState<FileEntry[]>([]);

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    setUploadError(null);
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const isZip = files.length === 1 && files[0]?.name.endsWith(".zip");
    try {
      let result: Awaited<ReturnType<typeof processFileList>>;
      if (isZip && files[0]) {
        result = await processZipFile(files[0]);
      } else {
        result = await processFileList(files);
      }
      setProcessedFiles(result.files);
      setFileTree(buildFileTree(result.files));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    }
  }

  function addTag() {
    const t = tagInput.trim().toLowerCase();
    if (t && !tags.includes(t) && tags.length < 10) {
      setTags([...tags, t]);
      setTagInput("");
    }
  }

  function removeTag(tag: string) {
    setTags(tags.filter((t) => t !== tag));
  }

  function toggleTech(tech: string) {
    setTechnologies((prev) =>
      prev.includes(tech) ? prev.filter((t) => t !== tech) : [...prev, tech],
    );
  }

  return (
    <form action={action} className="space-y-6">
      {state.error && (
        <div className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {state.error}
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
          <p id="name-error" className="text-xs text-destructive">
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
          <Select value={kind} onValueChange={(v) => setKind(v as "block" | "snippet")}>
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
            <Label>Slot</Label>
            <Select value={slot} onValueChange={setSlot}>
              <SelectTrigger>
                <SelectValue placeholder="Select slot…" />
              </SelectTrigger>
              <SelectContent>
                {BLOCK_SLOTS.map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">
                    {s}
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
        <Select value={visibility} onValueChange={setVisibility}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="private">Private</SelectItem>
            <SelectItem value="unlisted">Unlisted</SelectItem>
            <SelectItem value="public">Public</SelectItem>
          </SelectContent>
        </Select>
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
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                technologies.includes(tech)
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border hover:border-primary/50"
              }`}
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
            onChange={(e) => setTagInput(e.target.value)}
            placeholder="Add a tag…"
            maxLength={30}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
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
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 transition-colors hover:border-primary/50 hover:bg-muted/30">
          <Upload className="h-8 w-8 text-muted-foreground" />
          <div className="text-center">
            <p className="text-sm font-medium">Drop files or click to upload</p>
            <p className="text-xs text-muted-foreground">
              Single file, multiple files, or a ZIP archive. Max 2 MB per file.
            </p>
          </div>
          <input
            type="file"
            className="hidden"
            multiple
            accept=".html,.css,.js,.jsx,.ts,.tsx,.json,.md,.svg,.png,.jpg,.jpeg,.webp,.gif,.sql,.txt,.yml,.yaml,.zip"
            onChange={handleFiles}
          />
        </label>
        {uploadError && (
          <p className="text-xs text-destructive">{uploadError}</p>
        )}
        {fileTree && (
          <div className="rounded-md border">
            <div className="border-b px-3 py-2 text-xs font-medium text-muted-foreground">
              {processedFiles.length} file{processedFiles.length !== 1 ? "s" : ""} ready to upload
            </div>
            <FileTree
              root={fileTree}
              selectedPath={null}
              onSelect={() => {}}
              className="max-h-48 overflow-y-auto"
            />
          </div>
        )}
      </div>

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => history.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || processedFiles.length === 0}>
          {pending ? "Creating…" : "Create item"}
        </Button>
      </div>
    </form>
  );
}
