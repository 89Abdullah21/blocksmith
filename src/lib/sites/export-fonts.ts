/**
 * Downloads the theme's Google Fonts at export time so the ZIP carries its own
 * font files (`assets/fonts/*.woff2` + `@font-face` rules) instead of linking
 * to fonts.googleapis.com. A family that cannot be fetched is reported back as
 * not hosted, and the export keeps a normal `@import` for it.
 */

export interface FontRequest {
  family: string;
  weights: number[];
}

export interface SelfHostedFonts {
  /** `@font-face` rules whose URLs point at the paths in `files`. */
  css: string;
  /** Export path (relative to the site root) to font bytes. */
  files: Map<string, Uint8Array>;
  /** Families that are fully covered by `css` and `files`. */
  hosted: string[];
}

export type FontLoader = (requests: FontRequest[]) => Promise<SelfHostedFonts>;

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

const CSS_HOST = "fonts.googleapis.com";
const FILE_HOST = "fonts.gstatic.com";
const FONT_DIR = "assets/fonts";
const REQUEST_TIMEOUT_MS = 8_000;
const MAX_CSS_BYTES = 512 * 1024;
const MAX_FONT_BYTES = 2 * 1024 * 1024;
const MAX_FILES_PER_FAMILY = 40;
const MAX_TOTAL_BYTES = 12 * 1024 * 1024;

// Google serves woff2 with unicode-range subsets only to modern browsers.
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const FONT_FACE_RE = /(?:\/\*\s*([^*]*?)\s*\*\/\s*)?@font-face\s*\{([^}]*)\}/g;
const FONT_URL_RE = /url\(\s*["']?([^"')]+)["']?\s*\)/g;

export function googleFontsUrl(requests: FontRequest[]): string {
  const families = requests
    .map(
      (request) =>
        `family=${encodeURIComponent(request.family)}:wght@${[...request.weights]
          .sort((a, b) => a - b)
          .join(";")}`,
    )
    .join("&");
  return `https://${CSS_HOST}/css2?${families}&display=swap`;
}

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "font"
  );
}

function isFontFileUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === FILE_HOST;
  } catch {
    return false;
  }
}

async function fetchBytes(
  fetchImpl: FetchLike,
  url: string,
  maxBytes: number,
): Promise<Uint8Array> {
  const response = await fetchImpl(url, {
    headers: { "User-Agent": BROWSER_UA },
    redirect: "error",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Font request failed (${response.status})`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) {
    throw new Error("Font response has an unexpected size");
  }
  return bytes;
}

async function loadFamily(
  fetchImpl: FetchLike,
  request: FontRequest,
  usedNames: Set<string>,
): Promise<{ css: string; files: Map<string, Uint8Array> }> {
  const cssBytes = await fetchBytes(fetchImpl, googleFontsUrl([request]), MAX_CSS_BYTES);
  const css = new TextDecoder().decode(cssBytes);
  const familySlug = slug(request.family);

  // Variable fonts reuse one file for every weight of a subset; static fonts
  // have one file per weight. Name files so both stay readable and unique.
  const names = new Map<string, string>();
  const blocks: string[] = [];

  for (const match of css.matchAll(FONT_FACE_RE)) {
    const subset = slug(match[1] ?? "");
    const body = match[2] ?? "";
    const weight = /font-weight:\s*([0-9]+)/.exec(body)?.[1] ?? "";

    let valid = true;
    const rewritten = body.replace(FONT_URL_RE, (_all, rawUrl: string) => {
      const url = rawUrl.trim();
      if (!isFontFileUrl(url)) {
        valid = false;
        return "url()";
      }
      let name = names.get(url);
      if (!name) {
        const extension = /\.(woff2|woff|ttf|otf)$/i.exec(new URL(url).pathname)?.[1] ?? "woff2";
        const base = `${familySlug}-${subset}`;
        name = `${base}.${extension}`;
        if (usedNames.has(name)) name = `${base}-${weight}.${extension}`;
        for (let n = 2; usedNames.has(name); n += 1) {
          name = `${base}-${weight}-${n}.${extension}`;
        }
        usedNames.add(name);
        names.set(url, name);
      }
      return `url("${FONT_DIR}/${name}")`;
    });
    if (!valid) throw new Error("Unexpected font file URL");
    blocks.push(`@font-face {${rewritten}}`);
  }

  if (blocks.length === 0 || names.size === 0) throw new Error("No font faces returned");
  if (names.size > MAX_FILES_PER_FAMILY) throw new Error("Font has too many files");

  const files = new Map<string, Uint8Array>();
  await Promise.all(
    [...names].map(async ([url, name]) => {
      files.set(`${FONT_DIR}/${name}`, await fetchBytes(fetchImpl, url, MAX_FONT_BYTES));
    }),
  );

  return { css: blocks.join("\n"), files };
}

export function createGoogleFontLoader(fetchImpl: FetchLike = fetch): FontLoader {
  return async (requests) => {
    const result: SelfHostedFonts = { css: "", files: new Map(), hosted: [] };
    const usedNames = new Set<string>();
    const chunks: string[] = [];
    let totalBytes = 0;

    // One family at a time: an unknown family makes Google reject the whole
    // request, so each one succeeds or falls back on its own.
    for (const request of requests) {
      try {
        const family = await loadFamily(fetchImpl, request, usedNames);
        const size = [...family.files.values()].reduce((sum, b) => sum + b.byteLength, 0);
        if (totalBytes + size > MAX_TOTAL_BYTES) continue;
        totalBytes += size;
        for (const [path, bytes] of family.files) result.files.set(path, bytes);
        chunks.push(`/* ${request.family.replace(/\*\//g, "")} (self-hosted) */\n${family.css}`);
        result.hosted.push(request.family);
      } catch (error) {
        console.warn(
          `[export] Could not self-host font "${request.family}"; linking to Google Fonts instead.`,
          error instanceof Error ? error.message : error,
        );
      }
    }

    result.css = chunks.join("\n");
    return result;
  };
}

export const loadGoogleFonts: FontLoader = createGoogleFontLoader();
