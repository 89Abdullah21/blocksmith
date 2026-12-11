"use client";

import * as React from "react";
import {
  Folder,
  FolderOpen,
  FileCode,
  FileText,
  FileImage,
  File,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { FileTreeNode } from "@/lib/utils/upload";

function getFileIcon(mime: string | undefined, _name: string) {
  if (!mime) return File;
  if (mime.startsWith("image/")) return FileImage;
  if (
    mime.includes("javascript") ||
    mime.includes("typescript") ||
    mime.includes("html") ||
    mime.includes("css") ||
    mime.includes("json") ||
    mime.includes("sql")
  )
    return FileCode;
  if (mime.includes("text")) return FileText;
  return File;
}

interface FileTreeItemProps {
  node: FileTreeNode;
  depth: number;
  selectedPath: string | null;
  onSelect: (path: string) => void;
}

function FileTreeItem({ node, depth, selectedPath, onSelect }: FileTreeItemProps) {
  const [expanded, setExpanded] = React.useState(depth < 2);

  if (node.type === "folder") {
    return (
      <div>
        <button
          className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-sm hover:bg-accent"
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
          onClick={() => setExpanded(!expanded)}
        >
          <ChevronRight
            className={cn("h-3 w-3 shrink-0 transition-transform text-muted-foreground", expanded && "rotate-90")}
          />
          {expanded ? (
            <FolderOpen className="h-4 w-4 shrink-0 text-yellow-500" />
          ) : (
            <Folder className="h-4 w-4 shrink-0 text-yellow-500" />
          )}
          <span className="truncate">{node.name}</span>
        </button>
        {expanded && node.children?.map((child) => (
          <FileTreeItem
            key={child.path}
            node={child}
            depth={depth + 1}
            selectedPath={selectedPath}
            onSelect={onSelect}
          />
        ))}
      </div>
    );
  }

  const Icon = getFileIcon(node.mime, node.name);
  const isSelected = selectedPath === node.path;

  return (
    <button
      className={cn(
        "flex w-full items-center gap-1.5 rounded px-2 py-1 text-sm hover:bg-accent",
        isSelected && "bg-primary/10 text-primary",
      )}
      style={{ paddingLeft: `${depth * 12 + 20}px` }}
      onClick={() => onSelect(node.path)}
    >
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="truncate">{node.name}</span>
      {node.size !== undefined && (
        <span className="ml-auto text-xs text-muted-foreground">
          {node.size < 1024 ? `${node.size}B` : `${(node.size / 1024).toFixed(1)}KB`}
        </span>
      )}
    </button>
  );
}

interface FileTreeProps {
  root: FileTreeNode;
  selectedPath: string | null;
  onSelect: (path: string) => void;
  className?: string;
}

export function FileTree({ root, selectedPath, onSelect, className }: FileTreeProps) {
  return (
    <div className={cn("py-1", className)}>
      {root.children?.map((node) => (
        <FileTreeItem
          key={node.path}
          node={node}
          depth={0}
          selectedPath={selectedPath}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
