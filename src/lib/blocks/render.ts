import Mustache from "mustache";
import { sanitizeUrl } from "./sanitize";
import type { BlockJson, BlockField, SiteTheme } from "@/types/database";

export interface RenderOptions {
  content?: Record<string, unknown>;
  theme?: Partial<SiteTheme>;
}

function applyDefaults(blockJson: BlockJson, content: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...content };
  for (const field of blockJson.fields) {
    if (!(field.key in result) && "default" in field && field.default !== undefined) {
      result[field.key] = field.default;
    }
  }
  return result;
}

function sanitizeContent(
  data: Record<string, unknown>,
  fields: BlockField[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    const field = fields.find((f) => f.key === k);
    if (!field) {
      out[k] = v;
      continue;
    }
    if (field.type === "url") {
      out[k] = typeof v === "string" ? sanitizeUrl(v) : "#";
    } else if (field.type === "list" && Array.isArray(v)) {
      out[k] = v.map((item) => {
        if (typeof item !== "object" || item === null) return item;
        const row = item as Record<string, unknown>;
        const sanitized: Record<string, unknown> = {};
        for (const subField of field.item) {
          const sv = row[subField.key];
          if (subField.type === "url") {
            sanitized[subField.key] = typeof sv === "string" ? sanitizeUrl(sv) : "#";
          } else {
            sanitized[subField.key] = sv;
          }
        }
        return sanitized;
      });
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function themeToVars(theme: Partial<SiteTheme>): string {
  const t = {
    primary: "#4f46e5",
    onPrimary: "#ffffff",
    surface: "#ffffff",
    surfaceAlt: "#f6f7f9",
    ink: "#0f172a",
    muted: "#64748b",
    line: "#e2e8f0",
    fontHeading: "Inter",
    fontBody: "Inter",
    radius: "12px",
    logoText: "My Site",
    ...theme,
  };
  return [
    `--t-primary:${t.primary}`,
    `--t-on-primary:${t.onPrimary}`,
    `--t-surface:${t.surface}`,
    `--t-surface-alt:${t.surfaceAlt}`,
    `--t-ink:${t.ink}`,
    `--t-muted:${t.muted}`,
    `--t-line:${t.line}`,
    `--t-font-heading:'${t.fontHeading}'`,
    `--t-font-body:'${t.fontBody}'`,
    `--t-radius:${t.radius}`,
  ].join(";");
}

const TAILWIND_CDN = "https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4/+esm";
const CSP = [
  "default-src 'none'",
  `script-src 'unsafe-inline' https://cdn.jsdelivr.net`,
  `style-src 'unsafe-inline' https://fonts.googleapis.com`,
  `font-src https://fonts.gstatic.com`,
  `img-src data: blob: https:`,
  "connect-src 'none'",
  "frame-src 'none'",
  "form-action 'none'",
].join("; ");

const BRIDGE_SCRIPT = `
<script>
(function(){
  window.addEventListener('error', function(e){
    parent.postMessage({type:'runtime-error',message:e.message,filename:e.filename,lineno:e.lineno},'*');
  });
  window.addEventListener('unhandledrejection', function(e){
    parent.postMessage({type:'runtime-error',message:String(e.reason)},'*');
  });
  // Intercept navigation
  document.addEventListener('click', function(e){
    var a = e.target.closest('a');
    if(a && a.href && !a.href.startsWith('#') && !a.href.startsWith('javascript')){
      e.preventDefault();
    }
  }, true);
  parent.postMessage({type:'ready'},'*');
})();
</script>`;

export function renderBlock(
  html: string,
  blockJson: BlockJson,
  options: RenderOptions = {},
): string {
  const rawData = applyDefaults(blockJson, options.content ?? {});
  const data = sanitizeContent(rawData, blockJson.fields);

  // Mustache render (HTML-escaped by default — never triple-brace)
  const rendered = Mustache.render(html, data);
  const vars = themeToVars(options.theme ?? {});
  const googleFonts = options.theme?.fontHeading
    ? `https://fonts.googleapis.com/css2?family=${encodeURIComponent(options.theme.fontHeading)}:wght@400;500;600;700&display=swap`
    : `https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="">
<link rel="stylesheet" href="${googleFonts}">
<script type="module" src="${TAILWIND_CDN}"></script>
<style>:root{${vars}}</style>
<style type="text/tailwindcss">
@theme inline {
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
}
body { font-family: var(--t-font-body), system-ui, sans-serif; margin: 0; }
</style>
${BRIDGE_SCRIPT}
</head>
<body>
${rendered}
</body>
</html>`;
}
