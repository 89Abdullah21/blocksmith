/**
 * Response headers for serving a user-uploaded template file from the app's
 * own origin.
 *
 * Uploaded files are untrusted: an HTML or SVG file rendered inline would run
 * its scripts with the visitor's session. So every file is sent as a download,
 * the Content-Type comes from the file extension (never from the manifest,
 * which the uploader controls), only raster images keep a renderable type, and
 * a sandbox CSP neutralises the document if a browser renders it anyway.
 */

const RASTER_IMAGE_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

const TEXT_EXTENSIONS = new Set([
  ".html",
  ".htm",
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
  ".example",
]);

function extensionOf(path: string): string {
  const name = path.toLowerCase().split("/").pop() ?? "";
  const index = name.lastIndexOf(".");
  return index >= 0 ? name.slice(index) : "";
}

/** Content-Type that is safe to send for an uploaded file. */
export function safeDownloadContentType(path: string): string {
  const extension = extensionOf(path);
  const image = RASTER_IMAGE_TYPES[extension];
  if (image) return image;
  if (TEXT_EXTENSIONS.has(extension)) return "text/plain; charset=utf-8";
  return "application/octet-stream";
}

function downloadFilename(path: string): string {
  const name = path.split(/[/\\]/).pop() ?? "";
  return name.replace(/[\u0000-\u001f\u007f]/g, "").trim() || "download";
}

function contentDisposition(path: string): string {
  const filename = downloadFilename(path);
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

export function untrustedFileHeaders(path: string): Record<string, string> {
  return {
    "Content-Type": safeDownloadContentType(path),
    "Content-Disposition": contentDisposition(path),
    "Content-Security-Policy": "sandbox; default-src 'none'",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, max-age=300",
  };
}
