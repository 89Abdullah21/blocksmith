import Mustache from "mustache";
import { sanitizeUrl } from "@/lib/blocks/sanitize";
import { themeToVars } from "@/lib/blocks/render";
import {
  buildVisualCss,
  escapeCssAttributeValue,
  extractVisualOverrides,
  sanitizeVisualStyleRules,
  scopeSelectorToElement,
  sectionRootSelector,
  stripVisualStyleBlocks,
} from "@/lib/visual-editor/css";
import {
  applyStoredVisualTextOverrides,
  applyVisualTextRules,
  markTopLevelElement,
  sanitizeVisualTextRules,
} from "@/lib/visual-editor/text";
import {
  applyVisualLinkRules,
  linkedAnchorIds,
  sanitizeVisualLinkRules,
  sectionAnchorHtml,
  sectionAnchorId,
} from "@/lib/visual-editor/links";
import type { VisualStyleRule } from "@/lib/visual-editor/types";
import { normalizeSiteVisualOverrides } from "@/lib/sites/visual";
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
  /** Site-scoped visual style and text edits for this section. */
  visual?: SiteSection["visual"];
}

const NON_CONTENT_ROOT_TAGS = new Set([
  "style",
  "script",
  "noscript",
  "template",
  "link",
  "meta",
  "base",
  "title",
  "html",
  "head",
  "body",
]);

function findHtmlTagEnd(html: string, start: number): number {
  let quote: string | null = null;
  for (let i = start + 1; i < html.length; i += 1) {
    const ch = html[i]!;
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === ">") {
      return i;
    }
  }
  return -1;
}

/**
 * Find the first real content element of a rendered section and add a unique
 * marker attribute so visual style rules can be scoped to this section in both
 * previews and exports.
 */
function markSectionRoot(
  html: string,
  sectionId: string,
): { html: string; found: boolean; rootId?: string; rootTag?: string } {
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt === -1) break;

    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4);
      i = end === -1 ? html.length : end + 3;
      continue;
    }
    if (html.startsWith("<!", lt) || html.startsWith("<?", lt)) {
      const end = html.indexOf(">", lt + 2);
      i = end === -1 ? html.length : end + 1;
      continue;
    }

    const isClosing = html[lt + 1] === "/";
    const tagStart = lt + (isClosing ? 2 : 1);
    const nameMatch = html.slice(tagStart, tagStart + 80).match(/^\s*([a-zA-Z][^\s/>]*)/);
    if (!nameMatch) {
      i = lt + 1;
      continue;
    }
    const tag = nameMatch[1]!.toLowerCase();
    const tagEnd = findHtmlTagEnd(html, lt);
    if (tagEnd < 0) break;
    const nextIndex = tagEnd + 1;

    if (isClosing) {
      i = nextIndex;
      continue;
    }

    const rawAttrs = html.slice(tagStart + nameMatch[0].length, tagEnd);
    const selfClosing = /\/\s*$/.test(rawAttrs);

    if (NON_CONTENT_ROOT_TAGS.has(tag)) {
      if (selfClosing || !["style", "script", "noscript", "template"].includes(tag)) {
        i = nextIndex;
        continue;
      }
      const closeRe = new RegExp(`</${tag}\\b`, "gi");
      closeRe.lastIndex = nextIndex;
      const closeMatch = closeRe.exec(html);
      if (!closeMatch) return { html, found: false };
      const closeEnd = html.indexOf(">", closeMatch.index);
      i = closeEnd === -1 ? html.length : closeEnd + 1;
      continue;
    }

    const attrs = selfClosing ? rawAttrs.replace(/\/\s*$/, "") : rawAttrs;
    const idMatch = attrs.match(
      /\bid\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i,
    );
    const rootId = idMatch?.[1] ?? idMatch?.[2] ?? idMatch?.[3] ?? "";
    if (/(?:^|\s)data-bs-section(?=\s|=|$)/i.test(rawAttrs)) {
      return { html, found: true, rootId, rootTag: tag };
    }

    const escapedId = sectionId
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;");
    const attrChunk = ` data-bs-section="${escapedId}"`;
    const markedAttrs = selfClosing
      ? rawAttrs.replace(/\/\s*$/, `${attrChunk} />`)
      : `${rawAttrs}${attrChunk}`;
    return {
      html: `${html.slice(0, tagStart + nameMatch[0].length)}${markedAttrs}${html.slice(tagEnd)}`,
      found: true,
      rootId,
      rootTag: tag,
    };
  }
  return { html, found: false };
}

const TOP_LEVEL_STEP_RE = /^(?::scope|body)\s*>\s*([a-z][a-z0-9-]*):nth-of-type\((\d+)\)([\s\S]*)$/i;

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
  let html = applyStoredVisualTextOverrides(rendered);

  // Site-scoped text edits are applied on top of any edits saved in the template.
  const siteTexts = sanitizeVisualTextRules(section.visual?.texts ?? []);
  if ("rules" in siteTexts && siteTexts.rules.length > 0) {
    html = applyVisualTextRules(html, siteTexts.rules);
  }

  // Links go last: they match the final text of each element.
  const siteLinks = sanitizeVisualLinkRules(section.visual?.links ?? []);
  if ("rules" in siteLinks && siteLinks.rules.length > 0) {
    html = applyVisualLinkRules(html, siteLinks.rules);
  }

  // Scope both the template's saved visual styles and the site section edits to
  // a marker on the section root so they match when composed into a site.
  const templateStyles = extractVisualOverrides(html);
  const siteStylesResult = sanitizeVisualStyleRules(section.visual?.styles ?? []);
  const siteStyles = "rules" in siteStylesResult ? siteStylesResult.rules : [];
  if (templateStyles.length > 0 || siteStyles.length > 0) {
    const marked = markSectionRoot(html, section.id);
    if (marked.found) {
      let base = templateStyles.length > 0 ? stripVisualStyleBlocks(marked.html) : marked.html;
      const rootSelector = sectionRootSelector(section.id);
      const scopedRules: VisualStyleRule[] = [];
      const partSelectors = new Map<string, string>();

      // A template can have several top-level elements (header + main + footer).
      // Only the first carries the section marker, so the others get their own.
      const scopeRule = (ruleSelector: string): string => {
        const step = ruleSelector.trim().match(TOP_LEVEL_STEP_RE);
        const tag = step?.[1]?.toLowerCase();
        const index = Number(step?.[2]);
        if (!step || !tag || (tag === marked.rootTag && index === 1)) {
          return scopeSelectorToElement(ruleSelector, rootSelector);
        }
        const part = `${section.id}:${tag}-${index}`;
        let partSelector = partSelectors.get(part);
        if (!partSelector) {
          const attribute = `data-bs-section-part="${part.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}"`;
          const next = markTopLevelElement(base, tag, index, attribute);
          if (next === null) return scopeSelectorToElement(ruleSelector, rootSelector);
          base = next;
          partSelector = `[data-bs-section-part="${escapeCssAttributeValue(part)}"]`;
          partSelectors.set(part, partSelector);
        }
        return `${partSelector}${step[3] ?? ""}`;
      };

      for (const rule of [...templateStyles, ...siteStyles]) {
        const selector = scopeRule(rule.selector);
        if (!selector) continue;
        const existing = scopedRules.find((item) => item.selector === selector);
        if (existing) existing.styles = { ...existing.styles, ...rule.styles };
        else scopedRules.push({ selector, styles: { ...rule.styles } });
      }
      const css = buildVisualCss(scopedRules);
      if (css) {
        html = `${base}\n<style data-bs-site-visual="1">\n${css}\n</style>`;
      } else if (templateStyles.length > 0) {
        html = base;
      }
    }
  }

  return html;
}

const PREVIEW_BRIDGE = `
<script>
(function(){
  window.addEventListener('error', function(e){
    parent.postMessage({type:'runtime-error',message:e.message,filename:e.filename,lineno:e.lineno},'*');
  });
  document.addEventListener('click',function(e){
    var a=e.target.closest('a');
    if(a&&a.href){
      e.preventDefault();
      var hash=a.getAttribute('href')||'';
      var jump=hash.length>1&&hash[0]==='#'&&(document.getElementById(hash.slice(1))||
        Array.from(document.querySelectorAll('[data-section-id]')).find(function(s){return hash==='#${sectionAnchorId("")}'+s.dataset.sectionId;}));
      if(jump){jump.scrollIntoView({behavior:'smooth'});}
    }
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

  const linkedAnchors = linkedAnchorIds(visibleSections);

  const bodySections = visibleSections
    .map((s) => {
      const rendered = renderResolvedSection(s);

      if (opts.mode === "preview") {
        return `<div data-section-id="${s.id}">${rendered}</div>`;
      }
      return `${sectionAnchorHtml(s.id, linkedAnchors)}${rendered}`;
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
    const visual = normalizeSiteVisualOverrides(s.visual);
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
          visual,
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
        visual,
      };
    }

    return {
      id: s.id,
      html: "",
      blockJson: null,
      content: s.content as Record<string, unknown>,
      hidden: s.hidden,
      raw: true,
      visual,
    };
  });
}
