import JSZip from "jszip";
import { LIMITS, ALLOWED_EXTENSIONS } from "@/lib/constants";

export interface FileEntry {
  path: string;
  content: Uint8Array;
  mime: string;
  size: number;
  sha256: string;
}

async function sha256Hex(content: Uint8Array): Promise<string> {
  const source = content.buffer.slice(
    content.byteOffset,
    content.byteOffset + content.byteLength,
  ) as ArrayBuffer;
  const digest = await crypto.subtle.digest("SHA-256", source);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export interface UploadError {
  path: string;
  reason: string;
}

export interface ProcessedFiles {
  files: FileEntry[];
  errors: UploadError[];
}

function getExtension(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".env.example")) return ".env.example";
  const idx = lower.lastIndexOf(".");
  return idx >= 0 ? lower.slice(idx) : "";
}

function mimeFromExtension(ext: string): string {
  const map: Record<string, string> = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "text/javascript",
    ".jsx": "text/javascript",
    ".ts": "text/typescript",
    ".tsx": "text/typescript",
    ".json": "application/json",
    ".md": "text/markdown",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".sql": "application/sql",
    ".txt": "text/plain",
    ".yml": "text/yaml",
    ".yaml": "text/yaml",
    ".env.example": "text/plain",
  };
  return map[ext] ?? "application/octet-stream";
}

function isPathSafe(path: string): boolean {
  // Block path traversal and absolute paths
  if (path.startsWith("/") || path.startsWith("\\")) return false;
  const parts = path.split(/[/\\]/);
  for (const part of parts) {
    if (part === ".." || part === ".") continue;
    // Windows drive letters
    if (/^[a-zA-Z]:$/.test(part)) return false;
  }
  // No null bytes
  if (path.includes("\0")) return false;
  return true;
}

export async function processFileList(fileList: FileList | readonly File[]): Promise<ProcessedFiles> {
  const files: FileEntry[] = [];
  const errors: UploadError[] = [];

  for (const file of Array.from(fileList)) {
    const ext = getExtension(file.name);

    if (!ALLOWED_EXTENSIONS.has(ext)) {
      errors.push({ path: file.name, reason: `File type ${ext} is not allowed` });
      continue;
    }

    if (file.size > LIMITS.MAX_FILE_SIZE_BYTES) {
      errors.push({ path: file.name, reason: `File exceeds 2 MB limit` });
      continue;
    }

    const buffer = await file.arrayBuffer();
    files.push({
      path: file.name,
      content: new Uint8Array(buffer),
      mime: mimeFromExtension(ext),
      size: file.size,
      sha256: await sha256Hex(new Uint8Array(buffer)),
    });
  }

  return { files, errors };
}

export async function processZipFile(file: File): Promise<ProcessedFiles> {
  const files: FileEntry[] = [];
  const errors: UploadError[] = [];

  if (file.size > LIMITS.MAX_VERSION_SIZE_BYTES) {
    return {
      files: [],
      errors: [{ path: file.name, reason: "ZIP exceeds 15 MB limit" }],
    };
  }

  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  let totalSize = 0;

  for (const [rawPath, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue;

    // Strip leading slash or top-level folder
    const cleanPath = rawPath.replace(/^[^/]+\//, "");
    if (!cleanPath) continue;

    if (!isPathSafe(cleanPath)) {
      errors.push({ path: rawPath, reason: "Path traversal detected — skipped" });
      continue;
    }

    const ext = getExtension(cleanPath);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      errors.push({ path: cleanPath, reason: `File type ${ext} not allowed` });
      continue;
    }

    const content = await entry.async("uint8array");

    if (content.byteLength > LIMITS.MAX_FILE_SIZE_BYTES) {
      errors.push({ path: cleanPath, reason: "File exceeds 2 MB limit" });
      continue;
    }

    totalSize += content.byteLength;
    if (totalSize > LIMITS.MAX_VERSION_SIZE_BYTES) {
      errors.push({ path: cleanPath, reason: "Total size exceeds 15 MB limit" });
      break;
    }

    if (files.length >= LIMITS.MAX_FILES_PER_VERSION) {
      errors.push({ path: cleanPath, reason: "Exceeded 200 file limit" });
      break;
    }

    files.push({
      path: cleanPath,
      content,
      mime: mimeFromExtension(ext),
      size: content.byteLength,
      sha256: await sha256Hex(content),
    });
  }

  return { files, errors };
}

export function buildFileTree(files: FileEntry[]): FileTreeNode {
  const root: FileTreeNode = { name: "", path: "", type: "folder", children: [] };

  for (const file of files) {
    const parts = file.path.split("/");
    let current = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!part) continue;
      let child = current.children?.find((c) => c.name === part && c.type === "folder");
      if (!child) {
        child = {
          name: part,
          path: parts.slice(0, i + 1).join("/"),
          type: "folder",
          children: [],
        };
        current.children ??= [];
        current.children.push(child);
      }
      current = child;
    }
    const fileName = parts[parts.length - 1];
    if (fileName) {
      current.children ??= [];
      current.children.push({
        name: fileName,
        path: file.path,
        type: "file",
        size: file.size,
        mime: file.mime,
      });
    }
  }

  sortTree(root);
  return root;
}

function sortTree(node: FileTreeNode) {
  if (!node.children) return;
  node.children.sort((a, b) => {
    if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  for (const child of node.children) sortTree(child);
}

export interface FileTreeNode {
  name: string;
  path: string;
  type: "file" | "folder";
  size?: number;
  mime?: string;
  children?: FileTreeNode[];
}
