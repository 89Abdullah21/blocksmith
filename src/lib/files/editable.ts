const EDITABLE_EXTENSIONS = new Set([
  ".html",
  ".css",
  ".js",
  ".jsx",
  ".ts",
  ".tsx",
  ".json",
  ".md",
  ".svg",
  ".sql",
  ".txt",
  ".yml",
  ".yaml",
  ".env.example",
]);

function lowerExtension(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".env.example")) return ".env.example";
  const index = lower.lastIndexOf(".");
  return index >= 0 ? lower.slice(index) : "";
}

/** Whether a template file is text-based and safe to open in the code editor. */
export function isEditableFilePath(path: string): boolean {
  return EDITABLE_EXTENSIONS.has(lowerExtension(path));
}
