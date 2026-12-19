import Mustache from "mustache";
import { sanitizeUrl } from "@/lib/blocks/sanitize";
import { themeToVars } from "@/lib/blocks/render";
import { applyStoredVisualTextOverrides } from "@/lib/visual-editor/text";
import type { SiteTheme, SiteSection, BlockField, BlockJson } from "@/types/database";
import { STARTER_BLOCKS } from "@/lib/blocks/starters";

const TAILWIND_CDN = "https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4/+esm";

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
          sanitized[subField.key] =
            subField.type === "url" && typeof sv === "string" ? sanitizeUrl(sv) : sv;
        }
        return sanitized;
      });
    } else {
      out[k] = v;
    }
  }
  return out;
}

export interface RenderPageOptions {
  mode: "preview" | "export";
}

export interface ResolvedSection {
  id: string;
  html: string;
  blockJson: { fields: BlockField[] } | null;
  content: Record<string, unknown>;
  hidden: boolean;
  /** Raw fragments are inserted verbatim instead of being Mustache-rendered. */
  raw?: boolean;
}

export interface SiteFragmentMap {
  [versionId: string]: { html: string; blockJson: BlockJson | null };
}

/** Render one resolved section with its defaults, field sanitization and Mustache data. */
export function renderResolvedSection(section: ResolvedSection): string {
  const fields = section.blockJson?.fields ?? [];
  const defaults: Record<string, unknown> = {};
  for (const field of fields) {
    if ("default" in field && field.default !== undefined) defaults[field.key] = field.default;
  }
  const data = sanitizeContent({ ...defaults, ...section.content }, fields);
  const rendered = section.raw ? section.html : Mustache.render(section.html, data);
  return applyStoredVisualTextOverrides(rendered);
}

const PREVIEW_BRIDGE = `
<script>
(function(){
  window.addEventListener('error', function(e){
    parent.postMessage({type:'runtime-error',message:e.message,filename:e.filename,lineno:e.lineno},'*');
  });
  document.addEventListener('click',function(e){
    var a=e.target.closest('a');
    if(a&&a.href&&!a.href.startsWith('#')){e.preventDefault();}
    var sec=e.target.closest('[data-section-id]');
    if(sec){parent.postMessage({type:'select-section',id:sec.dataset.sectionId},'*');}
  },true);
  document.addEventListener('mouseover',function(e){
    var sec=e.target.closest('[data-section-id]');
    if(sec){parent.postMessage({type:'hover-section',id:sec.dataset.sectionId},'*');}
  });
  parent.postMessage({type:'ready'},'*');
})();
</script>`;

export function renderPage(
  theme: SiteTheme,
  sections: ResolvedSection[],
  opts: RenderPageOptions = { mode: "preview" },
): string {
  const vars = themeToVars(theme);
  const googleFonts = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(
    theme.fontHeading,
  )}:wght@400;500;600;700&family=${encodeURIComponent(
    theme.fontBody,
  )}:wght@400;500;600&display=swap`;

  const visibleSections = sections.filter((s) => !s.hidden);

  const bodySections = visibleSections
    .map((s) => {
      const rendered = renderResolvedSection(s);

      if (opts.mode === "preview") {
        return `<div data-section-id="${s.id}">${rendered}</div>`;
      }
      return rendered;
    })
    .join("\n");

  const csp =
    opts.mode === "preview"
      ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data: blob: https:; connect-src 'none'; frame-src 'none'; form-action 'none';">`
      : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${csp}
<title>${theme.logoText}</title>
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
${opts.mode === "preview" ? PREVIEW_BRIDGE : ""}
</head>
<body>
${bodySections}
</body>
</html>`;
}

export function resolveSiteSections(
  sections: SiteSection[],
  fragments: SiteFragmentMap = {},
): ResolvedSection[] {
  return sections.map((s) => {
    // Try to resolve from starter blocks
    if (s.versionId.startsWith("starter:")) {
      const slug = s.versionId.replace("starter:", "");
      const starter = STARTER_BLOCKS.find((b) => b.slug === slug);
      if (starter) {
        return {
          id: s.id,
          html: starter.html,
          blockJson: starter.blockJson,
          content: s.content as Record<string, unknown>,
          hidden: s.hidden,
        };
      }
    }

    // Templates from the database are pre-loaded as inlined fragments.
    const fragment = fragments[s.versionId];
    if (fragment) {
      return {
        id: s.id,
        html: fragment.html,
        blockJson: fragment.blockJson,
        content: s.content as Record<string, unknown>,
        hidden: s.hidden,
        raw: !fragment.blockJson || fragment.blockJson.fields.length === 0,
      };
    }

    return {
      id: s.id,
      html: "",
      blockJson: null,
      content: s.content as Record<string, unknown>,
      hidden: s.hidden,
      raw: true,
    };
  });
}
