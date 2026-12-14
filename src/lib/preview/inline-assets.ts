type ManifestEntry = {
  path: string;
  size: number;
  mime: string;
};

const MAX_INLINE_SIZE = 512 * 1024;
const MAX_IMAGE_SIZE = 256 * 1024;

const INLINEABLE_SCRIPT_TYPES = new Set([
  "text/javascript",
  "application/javascript",
  "application/ecmascript",
  "module",
]);

function isExternalRef(ref: string): boolean {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref);
}

/** Resolve a relative reference against the folder of the entry file. */
function resolveRelative(baseFile: string, ref: string): string {
  const clean = ref.split("?")[0]!.split("#")[0]!;
  if (isExternalRef(clean)) return clean;

  const baseDir = baseFile.includes("/") ? baseFile.slice(0, baseFile.lastIndexOf("/")) : "";
  const segments = baseDir ? baseDir.split("/") : [];
  for (const part of clean.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") segments.pop();
    else segments.push(part);
  }
  return segments.join("/");
}

function attribute(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i"));
  return match?.[1] ?? null;
}

function escapeClosingTag(content: string, tag: "script" | "style"): string {
  return content.replace(new RegExp(`</${tag}`, "gi"), `<\\/${tag}`);
}

function toDataUri(content: Blob, mime: string): Promise<string> {
  return content.arrayBuffer().then((buffer) => {
    return `data:${mime};base64,${Buffer.from(buffer).toString("base64")}`;
  });
}

export interface InlineAssetsOptions {
  html: string;
  entryPath: string;
  manifest: ManifestEntry[];
  /** Loads a manifest-relative file from storage. */
  load: (path: string) => Promise<Blob | null>;
}

/**
 * Inlines stylesheets, scripts and images that live in the item version so
 * multi-file templates render correctly inside the sandboxed preview iframe.
 */
export async function inlineLocalAssets({
  html,
  entryPath,
  manifest,
  load,
}: InlineAssetsOptions): Promise<string> {
  const byPath = new Map(manifest.map((entry) => [entry.path, entry]));

  type Job =
    | { tag: string; kind: "css"; path: string }
    | { tag: string; kind: "script"; path: string; module: boolean }
    | { tag: string; kind: "image"; path: string; mime: string };

  const jobs: Job[] = [];

  // <link rel="stylesheet" href="styles.css">
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = attribute(tag, "rel")?.toLowerCase() ?? "";
    const href = attribute(tag, "href");
    if (!href || !rel.split(/\s+/).includes("stylesheet")) continue;

    const path = resolveRelative(entryPath, href);
    const entry = byPath.get(path);
    if (!entry || entry.mime !== "text/css" || entry.size > MAX_INLINE_SIZE) continue;
    jobs.push({ tag, kind: "css", path });
  }

  // <script src="app.js"></script>
  for (const [tag] of html.matchAll(
    /<script\b[^>]*\bsrc\s*=\s*["'][^"']+["'][^>]*>\s*<\/script>/gi,
  )) {
    const src = attribute(tag, "src");
    if (!src) continue;

    const path = resolveRelative(entryPath, src);
    const entry = byPath.get(path);
    if (!entry || entry.size > MAX_INLINE_SIZE) continue;

    const declaredType = (attribute(tag, "type") ?? "").toLowerCase();
    const isModule = declaredType === "module" || entry.mime === "module";
    if (!isModule && !INLINEABLE_SCRIPT_TYPES.has(entry.mime)) continue;
    jobs.push({ tag, kind: "script", path, module: isModule });
  }

  // <img src="logo.png">
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
    const src = attribute(tag, "src");
    if (!src) continue;

    const path = resolveRelative(entryPath, src);
    const entry = byPath.get(path);
    if (!entry || !entry.mime.startsWith("image/") || entry.size > MAX_IMAGE_SIZE) continue;
    jobs.push({ tag, kind: "image", path, mime: entry.mime });
  }

  if (jobs.length === 0) return html;

  // Fetch every referenced file once, in parallel.
  const uniquePaths = [...new Set(jobs.map((job) => job.path))];
  const loaded = new Map<string, Blob | null>();
  await Promise.all(
    uniquePaths.map(async (path) => {
      loaded.set(path, await load(path));
    }),
  );

  const replacements = new Map<string, string>();
  for (const job of jobs) {
    const blob = loaded.get(job.path);
    if (!blob) continue;

    if (job.kind === "css") {
      replacements.set(
        job.tag,
        `<style data-inlined="${job.path}">\n${escapeClosingTag(await blob.text(), "style")}\n</style>`,
      );
      continue;
    }

    if (job.kind === "script") {
      const moduleAttribute = job.module ? ' type="module"' : "";
      replacements.set(
        job.tag,
        `<script data-inlined="${job.path}"${moduleAttribute}>\n${escapeClosingTag(
          await blob.text(),
          "script",
        )}\n</script>`,
      );
      continue;
    }

    const src = attribute(job.tag, "src");
    if (!src) continue;
    replacements.set(job.tag, job.tag.replace(src, await toDataUri(blob, job.mime)));
  }

  let output = html;
  for (const [from, to] of replacements) {
    output = output.replace(from, to);
  }
  return output;
}
