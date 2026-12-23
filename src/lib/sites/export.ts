import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { compile } from "tailwindcss";
import { themeToVars } from "@/lib/blocks/render";
import { STARTER_BLOCKS } from "@/lib/blocks/starters";
import { extractHtmlFragment } from "@/lib/preview/item-fragment";
import { renderResolvedSection } from "@/lib/sites/render-page";
import { linkedAnchorIds, sectionAnchorHtml } from "@/lib/visual-editor/links";
import { googleFontsUrl } from "@/lib/sites/export-fonts";
import type { FontLoader, FontRequest } from "@/lib/sites/export-fonts";
import type { BlockJson, FileManifestEntry, SiteSection, SiteTheme } from "@/types/database";

const JS_SCRIPT_TYPES = new Set([
  "",
  "text/javascript",
  "application/javascript",
  "application/ecmascript",
  "text/ecmascript",
  "module",
  "application/x-javascript",
]);

const JS_STRING_RE = /(["'`])([^"'`\r\n]+?)\1/g;
const CSS_URL_RE = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]*?))\s*\)/gi;
const CSS_IMPORT_RE =
  /@import\s+(?:url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)|"([^"]*)"|'([^']*)')\s*([^;]*);/gi;

export interface ExportTemplateVersion {
  entryPath: string | null;
  files: Map<string, Uint8Array>;
  manifest: FileManifestEntry[];
  blockJson: BlockJson | null;
}

export interface SiteExportInput {
  name: string;
  theme: SiteTheme;
  sections: SiteSection[];
  templates: Record<string, ExportTemplateVersion>;
  /**
   * Downloads the theme fonts so they ship inside the export. Without it (or
   * for any family it cannot fetch) the stylesheet links to Google Fonts.
   */
  fontLoader?: FontLoader;
}

export interface SiteExportBundle {
  files: Map<string, string | Uint8Array>;
}

interface ExportState {
  cssChunks: string[];
  cssSeen: Set<string>;
  externalImports: Set<string>;
  jsChunks: string[];
  jsSeen: Set<string>;
  assets: Map<string, Uint8Array>;
  assetOwners: Map<string, string>;
  hasModuleScript: boolean;
}

interface VersionContext {
  key: string;
  entryPath: string | null;
  files: Map<string, Uint8Array>;
  manifest: FileManifestEntry[];
  assetPaths: Map<string, string>;
}

const decoder = new TextDecoder();

function decode(bytes: Uint8Array): string {
  return decoder.decode(bytes);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isExternalRef(ref: string): boolean {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref);
}

function isHttpRef(ref: string): boolean {
  return /^(?:https?:)?\/\//i.test(ref);
}

function splitSuffix(ref: string): { pathPart: string; suffix: string } {
  const index = ref.search(/[?#]/);
  if (index < 0) return { pathPart: ref, suffix: "" };
  return { pathPart: ref.slice(0, index), suffix: ref.slice(index) };
}

function resolveRelative(baseFile: string, ref: string): string {
  const { pathPart } = splitSuffix(ref);
  if (isExternalRef(pathPart)) return pathPart;

  const clean = pathPart.trim();
  const segments = clean.startsWith("/")
    ? []
    : baseFile.includes("/")
      ? baseFile.slice(0, baseFile.lastIndexOf("/")).split("/")
      : [];

  for (const part of clean.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") segments.pop();
    else segments.push(part);
  }
  return segments.join("/");
}

function findFileKey(files: Map<string, Uint8Array>, resolved: string): string | null {
  if (!resolved) return null;
  if (files.has(resolved)) return resolved;
  try {
    const decoded = decodeURIComponent(resolved);
    if (files.has(decoded)) return decoded;
  } catch {
    // Ignore malformed percent-encoding.
  }
  return null;
}

function safeSegment(segment: string): string {
  // Exported names must survive unquoted url(), srcset lists and plain URLs,
  // so whitespace, quotes, parentheses, commas and URL syntax become "_".
  const cleaned = segment
    .replace(/[\x00-\x1f<>:"|?*\\\s'()#%,]/g, "_")
    .replace(/[. ]+$/g, "");
  return cleaned || "_";
}

function safeAssetPath(key: string, originalPath: string): string {
  const parts: string[] = [];
  for (const part of originalPath.replace(/\\/g, "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      parts.pop();
      continue;
    }
    parts.push(safeSegment(part));
  }
  return ["assets", safeSegment(key), ...parts].join("/");
}

function getAttribute(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"));
  if (!match) return null;
  return match[1] ?? match[2] ?? "";
}

function isCssPath(filePath: string, manifest: FileManifestEntry[]): boolean {
  if (/\.css$/i.test(filePath)) return true;
  return manifest.some((entry) => entry.path === filePath && entry.mime === "text/css");
}

function isJsPath(filePath: string, manifest: FileManifestEntry[]): boolean {
  if (/\.(?:js|jsx)$/i.test(filePath)) return true;
  return manifest.some(
    (entry) =>
      entry.path === filePath &&
      (entry.mime === "text/javascript" ||
        entry.mime === "application/javascript" ||
        entry.mime === "module"),
  );
}

function materializeAsset(
  ctx: VersionContext,
  originalPath: string,
  state: ExportState,
): string | null {
  const existing = ctx.assetPaths.get(originalPath);
  if (existing) return existing;

  const bytes = ctx.files.get(originalPath);
  if (!bytes) return null;

  const basePath = safeAssetPath(ctx.key, originalPath);
  const owner = `${ctx.key}:${originalPath}`;
  let exportPath = basePath;
  let counter = 2;
  while (state.assetOwners.has(exportPath) && state.assetOwners.get(exportPath) !== owner) {
    const dot = basePath.lastIndexOf(".");
    const slash = basePath.lastIndexOf("/");
    exportPath =
      dot > slash
        ? `${basePath.slice(0, dot)}-${counter}${basePath.slice(dot)}`
        : `${basePath}-${counter}`;
    counter += 1;
  }

  state.assetOwners.set(exportPath, owner);
  state.assets.set(exportPath, bytes);
  ctx.assetPaths.set(originalPath, exportPath);
  return exportPath;
}

function exportAssetRef(
  rawRef: string,
  basePath: string,
  ctx: VersionContext,
  state: ExportState,
): string | null {
  const trimmed = rawRef.trim();
  if (!trimmed || isExternalRef(trimmed)) return null;

  const { pathPart, suffix } = splitSuffix(trimmed);
  if (!pathPart) return null;

  const resolved = resolveRelative(basePath, pathPart);
  const key = findFileKey(ctx.files, resolved);
  if (!key) return null;

  const exportPath = materializeAsset(ctx, key, state);
  if (!exportPath) return null;
  return `${exportPath}${suffix}`;
}

function rewriteCssUrls(
  text: string,
  basePath: string,
  ctx: VersionContext,
  state: ExportState,
  quote: '"' | "'" = '"',
): string {
  return text.replace(CSS_URL_RE, (match, p1, p2, p3) => {
    const rawRef = String(p1 ?? p2 ?? p3 ?? "").trim();
    if (!rawRef) return match;
    const rewritten = exportAssetRef(rawRef, basePath, ctx, state);
    if (!rewritten) return match;
    const safe = rewritten.replace(/"/g, "%22").replace(/'/g, "%27");
    return `url(${quote}${safe}${quote})`;
  });
}

function rewriteCss(
  css: string,
  basePath: string,
  ctx: VersionContext,
  state: ExportState,
): string {
  const withoutLocalImports = css.replace(CSS_IMPORT_RE, (match, p1, p2, p3, p4, p5, rest) => {
    const rawRef = String(p1 ?? p2 ?? p3 ?? p4 ?? p5 ?? "").trim();
    const qualifier = String(rest ?? "").trim();
    if (!rawRef) return match;

    if (isHttpRef(rawRef)) {
      state.externalImports.add(
        `@import url("${rawRef}")${qualifier ? ` ${qualifier}` : ""};`,
      );
      return "";
    }
    if (isExternalRef(rawRef)) return match;

    const resolved = resolveRelative(basePath, rawRef);
    const key = findFileKey(ctx.files, resolved);
    if (key && isCssPath(key, ctx.manifest)) {
      processCssFile(ctx, key, state);
      return "";
    }
    return match;
  });

  return rewriteCssUrls(withoutLocalImports, basePath, ctx, state);
}

function processCssFile(ctx: VersionContext, filePath: string, state: ExportState): void {
  const key = `${ctx.key}:${filePath}`;
  if (state.cssSeen.has(key)) return;
  state.cssSeen.add(key);

  const bytes = ctx.files.get(filePath);
  if (!bytes) return;

  const css = decode(bytes).replace(/^\uFEFF/, "");
  const processed = rewriteCss(css, filePath, ctx, state).trim();
  if (!processed) return;
  state.cssChunks.push(`/* ${ctx.key}/${filePath} */\n${processed}`);
}

function processInlineCss(
  css: string,
  basePath: string,
  ctx: VersionContext,
  state: ExportState,
): void {
  const processed = rewriteCss(css, basePath, ctx, state).trim();
  if (!processed) return;

  const key = `inline:${processed}`;
  if (state.cssSeen.has(key)) return;
  state.cssSeen.add(key);
  state.cssChunks.push(processed);
}

/**
 * Rewrite relative paths inside string literals that point at real template
 * files (for example `img.src = "images/logo.png"` or `fetch("data/items.json")`).
 * The script is bundled at the site root, so relative paths would otherwise
 * point at files that were copied into `assets/`.
 */
function rewriteJsAssetRefs(
  code: string,
  basePath: string,
  ctx: VersionContext,
  state: ExportState,
): string {
  return code.replace(JS_STRING_RE, (match, quote: string, value: string) => {
    const trimmed = value.trim();
    if (!trimmed || trimmed !== value) return match;
    if (isExternalRef(trimmed) || trimmed.includes("${")) return match;

    const { pathPart, suffix } = splitSuffix(trimmed);
    if (!pathPart || /\s/.test(pathPart)) return match;

    const resolved = resolveRelative(basePath, pathPart);
    const key = findFileKey(ctx.files, resolved);
    if (!key) return match;

    const exportPath = materializeAsset(ctx, key, state);
    if (!exportPath) return match;
    return `${quote}${exportPath}${suffix}${quote}`;
  });
}

function appendLinkedJs(ctx: VersionContext, filePath: string, state: ExportState): void {
  const key = `${ctx.key}:${filePath}`;
  if (state.jsSeen.has(key)) return;
  state.jsSeen.add(key);

  const bytes = ctx.files.get(filePath);
  if (!bytes) return;

  const raw = decode(bytes).replace(/^\uFEFF/, "").trim();
  if (!raw) return;
  const code = rewriteJsAssetRefs(raw, filePath, ctx, state);
  state.jsChunks.push(`/* ${ctx.key}/${filePath} */\n${code}`);
}

function appendInlineJs(
  code: string,
  sectionIndex: number,
  basePath: string,
  ctx: VersionContext,
  state: ExportState,
): void {
  const trimmed = code.trim();
  if (!trimmed) return;

  let transformed = rewriteJsAssetRefs(trimmed, basePath, ctx, state);
  if (transformed.includes("document.currentScript")) {
    const selector = `[data-export-block="section-${sectionIndex}"]`;
    const rootExpression = `(document.querySelector('${selector}') || document)`;
    transformed = transformed.replace(
      /document\.currentScript\s*\.closest\(\s*['"]\[data-block\]['"]\s*\)/g,
      rootExpression,
    );
    transformed = transformed.replace(/\bdocument\.currentScript\b/g, rootExpression);
  }

  state.jsChunks.push(
    `/* inline script (section ${sectionIndex + 1}) */\n;(function(){\n${transformed}\n})();`,
  );
}

function injectBlockMarker(html: string, marker: string): string {
  let marked = false;
  const withDataBlock = html.replace(
    /<([a-zA-Z][a-zA-Z0-9:-]*)\b([^>]*\bdata-block\b[^>]*)>/i,
    (match, tagName: string, attrs: string) => {
      if (marked) return match;
      marked = true;
      return `<${tagName}${attrs} data-export-block="${marker}">`;
    },
  );
  if (marked) return withDataBlock;

  return html.replace(
    /<([a-zA-Z][a-zA-Z0-9:-]*)(\s[^>]*)?>/i,
    (_match, tagName: string, attrs: string | undefined) =>
      `<${tagName}${attrs ?? ""} data-export-block="${marker}">`,
  );
}

function rewriteHtmlAssetAttributes(
  html: string,
  ctx: VersionContext,
  state: ExportState,
  basePath: string,
): string {
  return html.replace(
    /<([a-zA-Z][a-zA-Z0-9:-]*)\b([^>]*)>/g,
    (match, tagName: string, attrs: string) => {
      let nextAttrs = attrs;

      nextAttrs = nextAttrs.replace(
        /\b(src|poster)\s*=\s*(?:(["'])(.*?)\2|([^\s"'=<>`]+))/gi,
        (attrMatch, attrName: string, quote: string | undefined, value: string | undefined, bare: string | undefined) => {
          const rewritten = exportAssetRef(value ?? bare ?? "", basePath, ctx, state);
          const q = quote ?? '"';
          return rewritten ? `${attrName}=${q}${rewritten}${q}` : attrMatch;
        },
      );

      nextAttrs = nextAttrs.replace(
        /\bhref\s*=\s*(?:(["'])(.*?)\1|([^\s"'=<>`]+))/gi,
        (attrMatch, quote: string | undefined, value: string | undefined, bare: string | undefined) => {
          const rewritten = exportAssetRef(value ?? bare ?? "", basePath, ctx, state);
          const q = quote ?? '"';
          return rewritten ? `href=${q}${rewritten}${q}` : attrMatch;
        },
      );

      nextAttrs = nextAttrs.replace(
        /\bsrcset\s*=\s*(["'])(.*?)\1/gi,
        (attrMatch, quote: string, value: string) => {
          if (value.includes("data:")) return attrMatch;
          const rewritten = value
            .split(",")
            .map((part) => {
              const trimmed = part.trim();
              if (!trimmed) return "";
              const [url, ...descriptor] = trimmed.split(/\s+/);
              const rewrittenUrl = url ? exportAssetRef(url, basePath, ctx, state) : null;
              return [rewrittenUrl ?? url ?? "", ...descriptor].join(" ");
            })
            .join(", ");
          return `srcset=${quote}${rewritten}${quote}`;
        },
      );

      nextAttrs = nextAttrs.replace(
        /\bstyle\s*=\s*(["'])(.*?)\1/gi,
        (attrMatch, quote: string, value: string) => {
          // url() must not reuse the attribute's own quote character.
          const rewritten = rewriteCssUrls(
            value,
            basePath,
            ctx,
            state,
            quote === '"' ? "'" : '"',
          );
          return rewritten === value ? attrMatch : `style=${quote}${rewritten}${quote}`;
        },
      );

      return nextAttrs === attrs ? match : `<${tagName}${nextAttrs}>`;
    },
  );
}

function processSectionHtml(
  html: string,
  ctx: VersionContext,
  sectionIndex: number,
  state: ExportState,
): string {
  let output = html;
  let needsBlockMarker = false;
  const basePath = ctx.entryPath ?? "";

  // Inline <style> blocks move into the combined stylesheet.
  output = output.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_match, css: string) => {
    processInlineCss(css, basePath, ctx, state);
    return "";
  });

  // Local stylesheet links are merged; external ones are hoisted to @import.
  output = output.replace(/<link\b[^>]*>/gi, (tag) => {
    const rel = (getAttribute(tag, "rel") ?? "").toLowerCase();
    if (!rel.split(/\s+/).includes("stylesheet")) return tag;

    const href = getAttribute(tag, "href");
    if (!href) return tag;

    const trimmed = href.trim();
    if (isHttpRef(trimmed)) {
      state.externalImports.add(`@import url("${trimmed}");`);
      return "";
    }
    if (isExternalRef(trimmed)) return tag;

    const resolved = resolveRelative(basePath, trimmed);
    const key = findFileKey(ctx.files, resolved);
    if (key && isCssPath(key, ctx.manifest)) {
      processCssFile(ctx, key, state);
      return "";
    }
    return tag;
  });

  // Inline and local scripts move into the combined script file.
  output = output.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (tag) => {
    const src = getAttribute(tag, "src");
    const type = (getAttribute(tag, "type") ?? "").trim().toLowerCase();

    if (src) {
      const trimmed = src.trim();
      if (isExternalRef(trimmed)) return tag;

      const resolved = resolveRelative(basePath, trimmed);
      const key = findFileKey(ctx.files, resolved);
      if (key && isJsPath(key, ctx.manifest)) {
        appendLinkedJs(ctx, key, state);
        if (type === "module") state.hasModuleScript = true;
        return "";
      }
      return tag;
    }

    if (!JS_SCRIPT_TYPES.has(type)) return tag;

    const inner = tag.match(/^<script\b[^>]*>([\s\S]*?)<\/script>$/i)?.[1] ?? "";
    if (type === "module") state.hasModuleScript = true;
    if (inner.includes("document.currentScript")) needsBlockMarker = true;
    appendInlineJs(inner, sectionIndex, basePath, ctx, state);
    return "";
  });

  output = rewriteHtmlAssetAttributes(output, ctx, state, basePath);

  if (needsBlockMarker) {
    output = injectBlockMarker(output, `section-${sectionIndex}`);
  }
  return output;
}

const JS_CANDIDATE_RE = /^[!@*a-z0-9-][a-z0-9_\-:[\]/.%#!@*&+]*$/i;

function extractTailwindCandidates(html: string, js: string): string[] {
  const candidates = new Set<string>();

  for (const match of html.matchAll(
    /\bclass(?:Name)?\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi,
  )) {
    const value = match[1] ?? match[2] ?? match[3] ?? "";
    for (const token of value.split(/\s+/)) {
      if (token && !token.includes("{{") && !token.includes("}}")) candidates.add(token);
    }
  }

  for (const match of js.matchAll(/classList\.(?:add|remove|toggle|replace)\(([^)]*)\)/g)) {
    const args = match[1] ?? "";
    for (const stringMatch of args.matchAll(/["'`]([^"'`]+)["'`]/g)) {
      for (const token of (stringMatch[1] ?? "").split(/\s+/)) {
        if (token && /^[a-zA-Z0-9_\-:[\]/.%#!]+$/.test(token)) candidates.add(token);
      }
    }
  }

  // Scripts also set classes through className, setAttribute and HTML strings
  // (`el.innerHTML = '<div class="md:flex">'`). The preview compiles Tailwind
  // in the browser and sees those; scan every token so the export matches.
  // Tokens that are not real utilities are ignored by the compiler.
  for (const token of js.split(/[\s"'`<>=;{}(),]+/)) {
    if (token.length > 1 && token.length <= 120 && JS_CANDIDATE_RE.test(token)) {
      candidates.add(token);
    }
  }

  return [...candidates];
}

let cachedTailwindDir: string | null | undefined;
let cachedTailwindCss: string | null = null;

function findTailwindDir(): string | null {
  if (cachedTailwindDir !== undefined) return cachedTailwindDir;

  const candidates: string[] = [path.join(process.cwd(), "node_modules", "tailwindcss")];
  try {
    const req = createRequire(path.join(process.cwd(), "package.json"));
    const resolved = req.resolve("tailwindcss");
    candidates.push(path.resolve(path.dirname(resolved), ".."));
  } catch {
    // Fall back to the direct node_modules lookup below.
  }

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "index.css"))) {
      cachedTailwindDir = dir;
      return dir;
    }
  }

  cachedTailwindDir = null;
  return null;
}

function getTailwindIndex(): { file: string; content: string } {
  const dir = findTailwindDir();
  if (!dir) throw new Error("Tailwind CSS package was not found.");
  if (cachedTailwindCss === null) {
    cachedTailwindCss = fs.readFileSync(path.join(dir, "index.css"), "utf8");
  }
  return { file: path.join(dir, "index.css"), content: cachedTailwindCss };
}

async function compileTailwindCss(source: string, candidates: string[]): Promise<string> {
  const instance = await compile(source, {
    base: process.cwd(),
    loadStylesheet: async (id: string) => {
      const normalized = id.replace(/^["']|["']$/g, "");
      if (normalized === "tailwindcss" || normalized.endsWith("/tailwindcss")) {
        const index = getTailwindIndex();
        return {
          path: index.file,
          base: path.dirname(index.file),
          content: index.content,
        };
      }

      const dir = findTailwindDir();
      const relative = normalized.replace(/^tailwindcss\//, "");
      const candidate = dir ? path.join(dir, `${relative}.css`) : null;
      if (candidate && fs.existsSync(candidate)) {
        return {
          path: candidate,
          base: path.dirname(candidate),
          content: fs.readFileSync(candidate, "utf8"),
        };
      }
      throw new Error(`Unable to load stylesheet: ${id}`);
    },
  });
  return instance.build(candidates);
}

function buildThemeStyles(theme: SiteTheme): string {
  const vars = themeToVars(theme);
  return `:root{${vars}}
body { font-family: var(--t-font-body), system-ui, sans-serif; margin: 0; }`;
}

function buildTailwindThemeBlock(): string {
  return `@theme inline {
  --color-primary: var(--t-primary);
  --color-on-primary: var(--t-on-primary);
  --color-surface: var(--t-surface);
  --color-surface-alt: var(--t-surface-alt);
  --color-ink: var(--t-ink);
  --color-muted: var(--t-muted);
  --color-line: var(--t-line);
  --font-heading: var(--t-font-heading), system-ui, sans-serif;
  --font-body: var(--t-font-body), system-ui, sans-serif;
  --radius-brand: var(--t-radius);
}`;
}

function buildFontRequests(theme: SiteTheme): FontRequest[] {
  const weights = new Map<string, Set<number>>();
  const add = (family: unknown, list: number[]) => {
    const name = typeof family === "string" ? family.trim() : "";
    if (!name) return;
    const set = weights.get(name) ?? new Set<number>();
    for (const weight of list) set.add(weight);
    weights.set(name, set);
  };
  add(theme.fontHeading, [400, 500, 600, 700]);
  add(theme.fontBody, [400, 500, 600]);
  return [...weights].map(([family, set]) => ({ family, weights: [...set] }));
}

function buildCredits(siteName: string, sections: SiteSection[]): string {
  const lines = [`# Credits for ${siteName}`, ""];
  lines.push(
    "This site was built with [Blocksmith](https://github.com/blocksmith-dev/blocksmith).",
    "",
  );
  lines.push("## Blocks used", "");

  const seen = new Set<string>();
  for (const section of sections) {
    if (!section.versionId.startsWith("starter:")) continue;
    const slug = section.versionId.replace("starter:", "");
    if (seen.has(slug)) continue;
    seen.add(slug);
    const block = STARTER_BLOCKS.find((b) => b.slug === slug);
    if (block) {
      lines.push(
        `- **${block.blockJson.name}** (starter block, slot: ${block.blockJson.slot}) — MIT License`,
      );
    }
  }

  if (seen.size === 0) {
    lines.push("This site uses templates from the Blocksmith library.");
  }

  lines.push(
    "",
    "All starter blocks are MIT licensed. See https://github.com/blocksmith-dev/blocksmith for details.",
  );
  return lines.join("\n");
}

function buildReadme(siteName: string): string {
  return `# ${siteName}

Built with [Blocksmith](https://github.com/blocksmith-dev/blocksmith).

## What's included

- \`index.html\` — the complete page.
- \`styles.css\` — compiled Tailwind CSS with every template's styles combined.
- \`scripts.js\` — every template's scripts combined (when the site uses scripts).
- \`assets/\` — images, fonts, and other files used by the templates.
- \`assets/fonts/\` — the theme fonts, downloaded from Google Fonts so the site
  does not depend on a font CDN. If a font could not be downloaded at export
  time, \`styles.css\` starts with an \`@import\` from Google Fonts instead.
- \`site.json\` — theme and section definitions.
- \`CREDITS.md\` — block attributions.

## Open locally

Open \`index.html\` in your browser. Nothing here needs Blocksmith, a build
step or a server: the Tailwind classes (including the \`sm:\` / \`md:\` / \`lg:\`
breakpoints) are already compiled into \`styles.css\`.

Images you added by URL, and any CDN links inside your own templates, still
load from those addresses.

## Deploy for free

- **Vercel / Netlify**: drag the folder into the dashboard.
- **GitHub Pages**: push to a repo and enable Pages.

## Roadmap

- [ ] Multi-page support.
- [ ] One-click deploy to Vercel/Netlify from the builder.
`;
}

export async function buildSiteExport(input: SiteExportInput): Promise<SiteExportBundle> {
  const state: ExportState = {
    cssChunks: [],
    cssSeen: new Set(),
    externalImports: new Set(),
    jsChunks: [],
    jsSeen: new Set(),
    assets: new Map(),
    assetOwners: new Map(),
    hasModuleScript: false,
  };

  const contexts = new Map<string, VersionContext>();

  function getStarterContext(slug: string): VersionContext {
    const id = `starter:${slug}`;
    const existing = contexts.get(id);
    if (existing) return existing;
    const ctx: VersionContext = {
      key: `starter-${slug}`,
      entryPath: "",
      files: new Map(),
      manifest: [],
      assetPaths: new Map(),
    };
    contexts.set(id, ctx);
    return ctx;
  }

  function getTemplateContext(
    versionId: string,
    template: ExportTemplateVersion,
  ): VersionContext {
    const existing = contexts.get(versionId);
    if (existing) return existing;
    const ctx: VersionContext = {
      key: `v-${versionId.replace(/[^a-z0-9]/gi, "").slice(0, 12)}`,
      entryPath: template.entryPath,
      files: template.files,
      manifest: template.manifest,
      assetPaths: new Map(),
    };
    contexts.set(versionId, ctx);
    return ctx;
  }

  const bodyParts: string[] = [];
  let visibleIndex = 0;
  const linkedAnchors = linkedAnchorIds(input.sections.filter((section) => !section.hidden));

  for (const section of input.sections) {
    if (section.hidden) continue;
    const sectionIndex = visibleIndex;
    visibleIndex += 1;

    let html: string;
    let ctx: VersionContext;

    if (section.versionId.startsWith("starter:")) {
      const slug = section.versionId.slice("starter:".length);
      const starter = STARTER_BLOCKS.find((block) => block.slug === slug);
      if (!starter) continue;
      ctx = getStarterContext(slug);
      html = renderResolvedSection({
        id: section.id,
        html: starter.html,
        blockJson: starter.blockJson,
        content: section.content,
        hidden: false,
        visual: section.visual,
      });
    } else {
      const template = input.templates[section.versionId];
      if (!template || !template.entryPath) continue;
      const entryBytes = template.files.get(template.entryPath);
      if (!entryBytes) continue;

      const entryHtml = decode(entryBytes);
      if (!entryHtml.trim()) continue;

      ctx = getTemplateContext(section.versionId, template);
      const blockJson = template.blockJson;
      const raw = !blockJson || blockJson.fields.length === 0;
      html = renderResolvedSection({
        id: section.id,
        html: extractHtmlFragment(entryHtml),
        blockJson,
        content: section.content,
        hidden: false,
        raw,
        visual: section.visual,
      });
    }

    bodyParts.push(
      sectionAnchorHtml(section.id, linkedAnchors) +
        processSectionHtml(html, ctx, sectionIndex, state),
    );
  }

  // Include every remaining file from the templates that were used: stray CSS
  // and JS are merged into the bundles, everything else is copied as an asset.
  for (const ctx of contexts.values()) {
    if (ctx.manifest.length === 0) continue;
    for (const entry of ctx.manifest) {
      if (entry.path === ctx.entryPath) continue;
      if (isCssPath(entry.path, ctx.manifest)) {
        processCssFile(ctx, entry.path, state);
      } else if (isJsPath(entry.path, ctx.manifest)) {
        appendLinkedJs(ctx, entry.path, state);
      } else if (ctx.files.has(entry.path)) {
        materializeAsset(ctx, entry.path, state);
      }
    }
  }

  const bodyHtml = bodyParts.join("\n");
  const jsBody = state.jsChunks.join("\n\n").trim();
  const hasScripts = jsBody.length > 0;

  const themeStyles = buildThemeStyles(input.theme);
  const tailwindTheme = buildTailwindThemeBlock();
  const tailwindSource = `@import "tailwindcss";\n${tailwindTheme}\n${themeStyles}\n`;

  let tailwindFallback = false;
  let compiledTailwind = "";
  try {
    compiledTailwind = await compileTailwindCss(
      tailwindSource,
      extractTailwindCandidates(bodyHtml, jsBody),
    );
  } catch (error) {
    console.error("Failed to compile Tailwind CSS for export:", error);
    tailwindFallback = true;
    compiledTailwind = themeStyles;
  }

  // Theme fonts: shipped inside the ZIP when a loader is available, otherwise
  // (or for any family that could not be downloaded) linked from Google Fonts.
  const fontRequests = buildFontRequests(input.theme);
  let fontCss = "";
  const fontFiles = new Map<string, Uint8Array>();
  let linkedFonts = fontRequests;
  if (input.fontLoader && fontRequests.length > 0) {
    try {
      const loaded = await input.fontLoader(fontRequests);
      const hosted = new Set(loaded.hosted);
      fontCss = loaded.css;
      for (const [fontPath, bytes] of loaded.files) fontFiles.set(fontPath, bytes);
      linkedFonts = fontRequests.filter((request) => !hosted.has(request.family));
    } catch (error) {
      console.error("Failed to self-host fonts for export:", error);
    }
  }

  const importLines = [
    ...(linkedFonts.length > 0 ? [`@import url("${googleFontsUrl(linkedFonts)}");`] : []),
    ...state.externalImports,
  ];
  const usesGoogleFonts = importLines.some((line) => line.includes("fonts.googleapis.com"));
  const cssText = `${importLines.join("\n")}\n${fontCss}\n${compiledTailwind}\n${state.cssChunks.join(
    "\n\n",
  )}\n`.trimStart();

  // Browsers refuse to load module scripts from file://, which breaks "just
  // open index.html". Keep type="module" only when the bundle really uses
  // import/export; otherwise a classic script at the end of <body> is enough.
  const useModuleScript = state.hasModuleScript && /^\s*(?:import\b|export\s)/m.test(jsBody);

  const title = input.theme.logoText || input.name || "Site";
  const fallbackHead = tailwindFallback
    ? `<script type="module" src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4/+esm"></script>
<style>${themeStyles}</style>
<style type="text/tailwindcss">
${tailwindTheme}
${themeStyles}
</style>`
    : "";

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
${
  usesGoogleFonts
    ? `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
`
    : ""
}<link rel="stylesheet" href="styles.css">
${fallbackHead}
</head>
<body>
${bodyHtml}
${hasScripts ? `<script${useModuleScript ? ' type="module"' : ""} src="scripts.js"></script>` : ""}
</body>
</html>
`;

  const files = new Map<string, string | Uint8Array>();
  files.set("index.html", html);
  files.set("styles.css", cssText);
  if (hasScripts) files.set("scripts.js", `${jsBody}\n`);
  for (const [assetPath, bytes] of state.assets) files.set(assetPath, bytes);
  for (const [fontPath, bytes] of fontFiles) files.set(fontPath, bytes);
  files.set(
    "site.json",
    JSON.stringify({ name: input.name, theme: input.theme, sections: input.sections }, null, 2),
  );
  files.set("CREDITS.md", buildCredits(input.name, input.sections));
  files.set("README.md", buildReadme(input.name));

  return { files };
}
