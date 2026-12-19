import { VISUAL_STYLE_PROPERTIES } from "./schema";
import type { VisualStyleRule } from "./types";

const MAX_RULES = 80;
const MAX_SELECTOR_LENGTH = 600;
const MAX_VALUE_LENGTH = 240;
const MAX_PROPERTIES_PER_RULE = 40;

const UNSAFE_SELECTOR_RE = /[\u0000-\u001f{};@<]/;
const UNSAFE_VALUE_RE = /[\u0000-\u001f;{}<>]/i;

export function sanitizeVisualSelector(input: unknown): { selector: string } | { error: string } {
  if (typeof input !== "string") return { error: "Invalid element selector." };
  const selector = input.trim();
  if (!selector || selector.length > MAX_SELECTOR_LENGTH || UNSAFE_SELECTOR_RE.test(selector)) {
    return { error: "Invalid element selector." };
  }
  if (selector.includes("/*")) return { error: "Invalid element selector." };
  return { selector };
}

function sanitizeRules(
  input: unknown,
): { rules: VisualStyleRule[] } | { error: string } {
  if (!Array.isArray(input)) return { error: "Invalid visual style data." };
  if (input.length > MAX_RULES) return { error: "Too many edited elements to save." };

  const rules: VisualStyleRule[] = [];
  for (const rawRule of input) {
    if (typeof rawRule !== "object" || rawRule === null) {
      return { error: "Invalid visual style rule." };
    }
    const selectorRaw = (rawRule as { selector?: unknown }).selector;
    const stylesRaw = (rawRule as { styles?: unknown }).styles;
    const selectorResult = sanitizeVisualSelector(selectorRaw);
    if ("error" in selectorResult) return selectorResult;
    const selector = selectorResult.selector;
    if (typeof stylesRaw !== "object" || stylesRaw === null || Array.isArray(stylesRaw)) {
      return { error: "Invalid visual style values." };
    }

    const styles: Record<string, string> = {};
    const entries = Object.entries(stylesRaw as Record<string, unknown>);
    if (entries.length > MAX_PROPERTIES_PER_RULE) {
      return { error: "Too many style settings on one element." };
    }
    for (const [rawProp, rawValue] of entries) {
      const property = rawProp.trim().toLowerCase();
      if (!VISUAL_STYLE_PROPERTIES.has(property)) {
        return { error: `Unsupported style setting: ${property}` };
      }
      if (typeof rawValue !== "string") return { error: "Invalid style value." };
      const value = rawValue.trim();
      if (value.length > MAX_VALUE_LENGTH) return { error: "Style value is too long." };
      if (UNSAFE_VALUE_RE.test(value) || /!important/i.test(value) || /url\s*\(/i.test(value)) {
        return { error: "Style value contains unsupported characters." };
      }
      if (value) styles[property] = value;
    }
    if (Object.keys(styles).length > 0) {
      rules.push({ selector, styles });
    }
  }
  return { rules };
}

export function sanitizeVisualStyleRules(
  input: unknown,
): { rules: VisualStyleRule[] } | { error: string } {
  return sanitizeRules(input);
}

/** Escape a value for use inside a double-quoted CSS attribute selector. */
export function escapeCssAttributeValue(value: string): string {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"');
}

/** Selector for the preview wrapper rendered around a site section. */
export function sectionScopeSelector(sectionId: string): string {
  return `[data-section-id="${escapeCssAttributeValue(sectionId)}"]`;
}

/** Selector for the marker attribute placed on a rendered section root. */
export function sectionRootSelector(sectionId: string): string {
  return `[data-bs-section="${escapeCssAttributeValue(sectionId)}"]`;
}

/** Prefix a selector produced by the visual editor so it only targets one section. */
export function scopeVisualSelector(selector: string, scopeSelector: string): string {
  const trimmed = selector.trim();
  if (trimmed === "body") return scopeSelector;
  if (trimmed === ":scope") return scopeSelector;
  if (trimmed.startsWith(":scope")) return `${scopeSelector}${trimmed.slice(":scope".length)}`;
  const bodyChild = trimmed.match(/^body\s*>\s*([\s\S]+)$/);
  if (bodyChild) return `${scopeSelector} > ${bodyChild[1]}`;
  if (/^body\b/.test(trimmed)) return trimmed.replace(/^body\b/, scopeSelector);
  return `${scopeSelector} ${trimmed}`;
}

/**
 * Scope a selector to a section root element that carries a unique marker
 * attribute. Handles both the scoped `:scope > ...` selectors produced inside
 * the composer/builder preview and the legacy `body > ...` selectors saved in
 * template HTML files.
 */
export function scopeSelectorToElement(selector: string, rootSelector: string): string {
  const trimmed = selector.trim();
  if (!trimmed) return "";
  if (trimmed === ":scope" || trimmed === "body" || trimmed === "html") return rootSelector;
  if (trimmed.startsWith(":scope > ")) {
    const rest = trimmed.slice(":scope > ".length);
    const next = rest.indexOf(" > ");
    return next === -1 ? rootSelector : `${rootSelector}${rest.slice(next)}`;
  }
  if (trimmed.startsWith(":scope ")) {
    return `${rootSelector} ${trimmed.slice(":scope ".length)}`;
  }
  if (trimmed.startsWith(":scope")) {
    return `${rootSelector}${trimmed.slice(":scope".length)}`;
  }
  const bodyMatch = trimmed.match(/^body(?:\s*>\s*[^>]+)?([\s\S]*)$/);
  if (bodyMatch) {
    const rest = bodyMatch[1] ?? "";
    return `${rootSelector}${rest}`;
  }
  return trimmed;
}

/** Build CSS for one site section, scoping every rule to that section's wrapper. */
export function buildScopedVisualCss(
  rules: VisualStyleRule[],
  scopeSelector: string,
): string {
  return buildVisualCss(
    rules.map((rule) => ({
      selector: scopeVisualSelector(rule.selector, scopeSelector),
      styles: rule.styles,
    })),
  );
}

export function buildVisualCss(rules: VisualStyleRule[]): string {
  return rules
    .map((rule) => {
      const declarations = Object.entries(rule.styles)
        .map(([property, value]) => `  ${property}: ${value} !important;`)
        .join("\n");
      return `${rule.selector} {\n${declarations}\n}`;
    })
    .join("\n");
}

function isVisualStyleAttributes(attrs: string): boolean {
  return /(?:^|\s)data-bs-visual(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?(?=\s|$)/i.test(attrs);
}

const STYLE_TAG_RE = /<style\b([^>]*)>([\s\S]*?)<\/style>/gi;

function forEachVisualStyleBlock(
  html: string,
  callback: (match: string, attrs: string, body: string) => string,
): string {
  return html.replace(STYLE_TAG_RE, (match, attrs: string, body: string) => {
    if (!isVisualStyleAttributes(attrs)) return match;
    return callback(match, attrs, body);
  });
}

/** Extract the rules stored in a template HTML file's visual override block. */
export function extractVisualOverrides(html: string): VisualStyleRule[] {
  const merged = new Map<string, Record<string, string>>();
  forEachVisualStyleBlock(html, (_match, _attrs, body) => {
    const cleaned = body.replace(/\/\*[\s\S]*?\*\//g, "");
    const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
    let match: RegExpExecArray | null;
    while ((match = ruleRe.exec(cleaned)) !== null) {
      const selector = match[1]?.trim() ?? "";
      if (!selector) continue;
      const styles = merged.get(selector) ?? {};
      for (const declaration of (match[2] ?? "").split(";")) {
        const colon = declaration.indexOf(":");
        if (colon < 0) continue;
        const property = declaration.slice(0, colon).trim().toLowerCase();
        const value = declaration
          .slice(colon + 1)
          .trim()
          .replace(/\s*!important\s*$/i, "");
        if (
          property &&
          value &&
          VISUAL_STYLE_PROPERTIES.has(property) &&
          !UNSAFE_VALUE_RE.test(value) &&
          !/!important/i.test(value) &&
          !/url\s*\(/i.test(value)
        ) {
          styles[property] = value;
        }
      }
      merged.set(selector, styles);
    }
    return _match;
  });

  const raw = Array.from(merged.entries()).map(([selector, styles]) => ({ selector, styles }));
  const sanitized = sanitizeRules(raw);
  return "rules" in sanitized ? sanitized.rules : [];
}

export function stripVisualStyleBlocks(html: string): string {
  return forEachVisualStyleBlock(html, () => "");
}

/**
 * Replace the managed visual override block in a template HTML file. An empty
 * rules array removes the block and restores the original markup.
 */
export function applyVisualOverrides(
  html: string,
  input: unknown,
): { html: string } | { error: string } {
  const sanitized = sanitizeRules(input);
  if ("error" in sanitized) return sanitized;

  let hadBlock = false;
  const stripped = forEachVisualStyleBlock(html, (_match, _attrs, _body) => {
    hadBlock = true;
    return "";
  });

  if (sanitized.rules.length === 0) {
    if (!hadBlock) return { html };
    return { html: `${stripped.replace(/\s+$/, "")}\n` };
  }

  const css = buildVisualCss(sanitized.rules);
  const base = stripped.replace(/\s+$/, "");
  return {
    html: `${base}\n<style data-bs-visual="1">\n${css}\n</style>\n`,
  };
}
