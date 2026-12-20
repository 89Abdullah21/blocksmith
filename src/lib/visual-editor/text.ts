import { sanitizeVisualSelector } from "./css";
import type { VisualTextRule } from "./types";

export const MAX_VISUAL_TEXT_LENGTH = 2000;
const MAX_TEXT_RULES = 80;
const UNSAFE_TEXT_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/;
const UNSAFE_ATTRIBUTES_RE = /\bdata-bs-visual-text(?:[\s=/>]|$)/i;

function sanitizeTextRules(
  input: unknown,
): { rules: VisualTextRule[] } | { error: string } {
  if (!Array.isArray(input)) return { error: "Invalid text edit data." };
  if (input.length > MAX_TEXT_RULES) return { error: "Too many edited elements to save." };

  const rules: VisualTextRule[] = [];
  for (const rawRule of input) {
    if (typeof rawRule !== "object" || rawRule === null) {
      return { error: "Invalid text edit rule." };
    }
    const selectorResult = sanitizeVisualSelector(
      (rawRule as { selector?: unknown }).selector,
    );
    if ("error" in selectorResult) return selectorResult;
    const text = (rawRule as { text?: unknown }).text;
    if (typeof text !== "string") return { error: "Invalid text value." };
    if (text.length > MAX_VISUAL_TEXT_LENGTH) return { error: "Text value is too long." };
    if (UNSAFE_TEXT_RE.test(text)) return { error: "Text value contains unsupported characters." };
    rules.push({ selector: selectorResult.selector, text });
  }
  return { rules };
}

export function sanitizeVisualTextRules(
  input: unknown,
): { rules: VisualTextRule[] } | { error: string } {
  return sanitizeTextRules(input);
}

function isVisualTextAttributes(attrs: string): boolean {
  return /(?:^|\s)data-bs-visual-text(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?(?=\s|$)/i.test(attrs);
}

const SCRIPT_TAG_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;

function forEachVisualTextBlock(
  html: string,
  callback: (match: string, attrs: string, body: string) => string,
): string {
  return html.replace(SCRIPT_TAG_RE, (match, attrs: string, body: string) => {
    if (!isVisualTextAttributes(attrs)) return match;
    return callback(match, attrs, body);
  });
}

/**
 * Serialize rules inside a script tag so the data can never be parsed as
 * Mustache tags, HTML tags or a closing script tag once placed in a template.
 */
function serializeRules(rules: VisualTextRule[]): string {
  const json = JSON.stringify(rules);
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < json.length; i += 1) {
    const ch = json[i]!;
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === "\\") {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === "<" || ch === ">" || ch === "{" || ch === "}") {
        out += `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`;
      } else {
        out += ch;
      }
    } else {
      if (ch === '"') inString = true;
      out += ch;
    }
  }
  return out;
}

/** Extract the text overrides stored in a template HTML file. */
export function extractVisualTextOverrides(html: string): VisualTextRule[] {
  const collected: unknown[] = [];
  forEachVisualTextBlock(html, (match, _attrs, body) => {
    try {
      const parsed = JSON.parse(body) as unknown;
      const rules = Array.isArray(parsed)
        ? parsed
        : parsed &&
            typeof parsed === "object" &&
            Array.isArray((parsed as { rules?: unknown }).rules)
          ? ((parsed as { rules: unknown[] }).rules ?? [])
          : [];
      for (const rule of rules) collected.push(rule);
    } catch {
      // Ignore malformed override data.
    }
    return match;
  });
  const sanitized = sanitizeTextRules(collected);
  return "rules" in sanitized ? sanitized.rules : [];
}

/**
 * Replace the managed text override block in a template HTML file. An empty
 * rules array removes the block and restores the original markup.
 */
export function applyVisualTextOverrides(
  html: string,
  input: unknown,
): { html: string } | { error: string } {
  const sanitized = sanitizeTextRules(input);
  if ("error" in sanitized) return sanitized;

  let hadBlock = false;
  const stripped = forEachVisualTextBlock(html, (_match, _attrs, _body) => {
    hadBlock = true;
    return "";
  });

  if (sanitized.rules.length === 0) {
    if (!hadBlock) return { html };
    return { html: `${stripped.replace(/\s+$/, "")}\n` };
  }

  const base = stripped.replace(/\s+$/, "");
  const payload = serializeRules(sanitized.rules);
  return {
    html: `${base}\n<script type="application/json" data-bs-visual-text="1">\n${payload}\n</script>\n`,
  };
}

// ---------------------------------------------------------------------------
// Applying stored text rules to rendered HTML
// ---------------------------------------------------------------------------

const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const RAW_TEXT_TAGS = new Set(["script", "style", "textarea", "title"]);

const AUTO_CLOSE_PREV: Record<string, Set<string>> = {
  li: new Set(["li"]),
  dt: new Set(["dt", "dd"]),
  dd: new Set(["dt", "dd"]),
  option: new Set(["option"]),
  optgroup: new Set(["option", "optgroup"]),
  tr: new Set(["tr", "td", "th"]),
  td: new Set(["td", "th"]),
  th: new Set(["td", "th"]),
  thead: new Set(["tbody", "tfoot"]),
  tbody: new Set(["tbody", "tfoot"]),
  tfoot: new Set(["tbody"]),
};

const BLOCK_CLOSES_P = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "details",
  "div",
  "dl",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hgroup",
  "hr",
  "main",
  "menu",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "table",
  "ul",
]);

export interface ParsedElement {
  tag: string;
  /** Index of the opening `<`. */
  start: number;
  id: string;
  parent: ParsedElement | null;
  children: ParsedElement[];
  tagIndex: number;
  innerStart: number;
  innerEnd: number;
}

export interface ParsedDocument {
  root: ParsedElement;
  all: ParsedElement[];
}

function findTagEnd(html: string, start: number): number {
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
  return html.length - 1;
}

function extractId(attrs: string): string {
  const match = attrs.match(
    /\bid\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i,
  );
  if (!match) return "";
  return match[1] ?? match[2] ?? match[3] ?? "";
}

export function parseHtml(html: string): ParsedDocument {
  const root: ParsedElement = {
    tag: "#root",
    start: 0,
    id: "",
    parent: null,
    children: [],
    tagIndex: 0,
    innerStart: 0,
    innerEnd: html.length,
  };
  const all: ParsedElement[] = [];
  const stack: ParsedElement[] = [root];

  const append = (parent: ParsedElement, element: ParsedElement): void => {
    let tagIndex = 1;
    for (const sibling of parent.children) {
      if (sibling.tag === element.tag) tagIndex += 1;
    }
    element.tagIndex = tagIndex;
    element.parent = parent;
    parent.children.push(element);
    all.push(element);
  };

  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt === -1) break;
    i = lt;

    if (html.startsWith("<!--", i)) {
      const end = html.indexOf("-->", i + 4);
      i = end === -1 ? html.length : end + 3;
      continue;
    }
    if (html.startsWith("<!", i) || html.startsWith("<?", i)) {
      const end = html.indexOf(">", i + 2);
      i = end === -1 ? html.length : end + 1;
      continue;
    }

    const isClosing = html[i + 1] === "/";
    const nameMatch = html.slice(i + 1, i + 80).match(/^\s*(\/?)\s*([a-zA-Z][^\s/>]*)/);
    if (!nameMatch) {
      i += 1;
      continue;
    }
    const tag = nameMatch[2]!.toLowerCase();
    const tagEnd = findTagEnd(html, i);
    if (tagEnd < i) break;
    const nextIndex = tagEnd + 1;

    if (isClosing || nameMatch[1] === "/") {
      if (isClosing) {
        let matchIndex = -1;
        for (let s = stack.length - 1; s > 0; s -= 1) {
          if (stack[s]!.tag === tag) {
            matchIndex = s;
            break;
          }
        }
        if (matchIndex > 0) {
          while (stack.length > matchIndex) {
            const element = stack.pop()!;
            if (element.innerEnd === -1) element.innerEnd = i;
          }
        }
      }
      i = nextIndex;
      continue;
    }

    const rawAttrs = html.slice(i + 1 + nameMatch[0].length, tagEnd);
    const selfClosing = /\/\s*$/.test(rawAttrs);
    const attrs = selfClosing ? rawAttrs.replace(/\/\s*$/, "") : rawAttrs;
    const id = extractId(attrs);

    while (stack.length > 1) {
      const top = stack[stack.length - 1]!;
      const autoClose = AUTO_CLOSE_PREV[tag];
      if (autoClose?.has(top.tag)) {
        stack.pop();
        if (top.innerEnd === -1) top.innerEnd = i;
      } else if (tag !== "p" && top.tag === "p" && BLOCK_CLOSES_P.has(tag)) {
        stack.pop();
        if (top.innerEnd === -1) top.innerEnd = i;
      } else {
        break;
      }
    }

    const parent = stack[stack.length - 1]!;
    const innerStart = nextIndex;
    const element: ParsedElement = {
      tag,
      start: i,
      id,
      parent,
      children: [],
      tagIndex: 0,
      innerStart,
      innerEnd: -1,
    };
    append(parent, element);

    if (RAW_TEXT_TAGS.has(tag) && !selfClosing) {
      const closeRe = new RegExp(`</${tag}\\b`, "gi");
      closeRe.lastIndex = innerStart;
      const closeMatch = closeRe.exec(html);
      const closeStart = closeMatch ? closeMatch.index : html.length;
      element.innerEnd = closeStart;
      const closeEnd = closeMatch ? html.indexOf(">", closeStart) : -1;
      i = closeEnd === -1 ? html.length : closeEnd + 1;
      continue;
    }

    if (selfClosing || VOID_TAGS.has(tag)) {
      element.innerEnd = innerStart;
    } else {
      stack.push(element);
    }
    i = nextIndex;
  }

  while (stack.length > 1) {
    const element = stack.pop()!;
    if (element.innerEnd === -1) element.innerEnd = html.length;
  }

  return { root, all };
}

/**
 * Add an attribute to a top-level element, addressed the same way the visual
 * editor does (`tag:nth-of-type(index)`). Returns null when there is no match.
 */
export function markTopLevelElement(
  html: string,
  tag: string,
  index: number,
  attribute: string,
): string | null {
  const element = parseHtml(html).root.children.find(
    (child) => child.tag === tag && child.tagIndex === index,
  );
  if (!element) return null;
  let insertAt = element.innerStart - 1;
  if (html[insertAt - 1] === "/") insertAt -= 1;
  return `${html.slice(0, insertAt)} ${attribute}${html.slice(insertAt)}`;
}

interface SelectorSegment {
  type: "scope" | "body" | "id" | "tag";
  id?: string;
  tag?: string;
  index?: number | null;
}

function decodeCssIdentifier(raw: string): string {
  return raw.replace(
    /\\([0-9a-fA-F]{1,6})(?:\r\n|[ \t\r\n\f])?|\\(.)/g,
    (_match, hex: string | undefined, ch: string | undefined) => {
      if (hex) {
        const code = Number.parseInt(hex, 16);
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : "";
      }
      return ch ?? "";
    },
  );
}

function parseSelector(selector: string): SelectorSegment[] | null {
  const parts = selector
    .split(">")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  const segments: SelectorSegment[] = [];
  for (const part of parts) {
    if (part === ":scope") {
      segments.push({ type: "scope" });
      continue;
    }
    if (part === "body") {
      segments.push({ type: "body" });
      continue;
    }
    if (part.startsWith("#")) {
      segments.push({ type: "id", id: decodeCssIdentifier(part.slice(1)) });
      continue;
    }
    const match = part.match(/^([a-zA-Z][a-zA-Z0-9-]*)(?::nth-of-type\((\d+)\))?$/);
    if (!match) return null;
    segments.push({
      type: "tag",
      tag: match[1]!.toLowerCase(),
      index: match[2] ? Number(match[2]) : null,
    });
  }
  return segments;
}

function matchesSegment(element: ParsedElement, segment: SelectorSegment): boolean {
  if (segment.type === "scope") return element.tag === "#root";
  if (segment.type === "id") return element.id === segment.id;
  if (segment.type === "tag") {
    if (element.tag !== segment.tag) return false;
    return segment.index == null || element.tagIndex === segment.index;
  }
  return element.tag === "body";
}

export function findElement(
  parsed: ParsedDocument,
  selector: string,
): ParsedElement | null {
  const segments = parseSelector(selector);
  if (!segments) return null;
  const first = segments[0]!;
  let current: ParsedElement[] = [];

  if (first.type === "scope") {
    current = [parsed.root];
  } else if (first.type === "body") {
    const body = parsed.all.find((element) => element.tag === "body");
    current = [body ?? parsed.root];
  } else if (first.type === "id") {
    current = parsed.all.filter((element) => element.id === first.id);
  } else {
    current = parsed.all.filter((element) => matchesSegment(element, first));
  }

  for (let i = 1; i < segments.length; i += 1) {
    const segment = segments[i]!;
    const next: ParsedElement[] = [];
    for (const parent of current) {
      for (const child of parent.children) {
        if (matchesSegment(child, segment)) next.push(child);
      }
    }
    current = next;
    if (current.length === 0) return null;
  }

  return current[0] ?? null;
}

interface TextSegment {
  start: number;
  end: number;
  depth: number;
}

function findEditableTextSegments(inner: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let i = 0;
  let svgDepth = 0;
  let depth = 0;

  while (i < inner.length) {
    const lt = inner.indexOf("<", i);
    if (lt === -1) {
      if (i < inner.length && svgDepth === 0) {
        segments.push({ start: i, end: inner.length, depth });
      }
      break;
    }
    if (lt > i && svgDepth === 0) {
      segments.push({ start: i, end: lt, depth });
    }

    if (inner.startsWith("<!--", lt)) {
      const end = inner.indexOf("-->", lt + 4);
      i = end === -1 ? inner.length : end + 3;
      continue;
    }
    if (inner.startsWith("<!", lt) || inner.startsWith("<?", lt)) {
      const end = findTagEnd(inner, lt);
      i = end + 1;
      continue;
    }

    const isClosing = inner[lt + 1] === "/";
    const tagEnd = findTagEnd(inner, lt);
    const tagMatch = inner
      .slice(lt + 1, Math.min(tagEnd, lt + 80))
      .match(/^\s*(\/?)\s*([a-zA-Z][^\s/>]*)/);
    const tag = tagMatch?.[2]?.toLowerCase() ?? "";

    if (!isClosing && tag && RAW_TEXT_TAGS.has(tag) && !/\/\s*>$/.test(inner.slice(lt, tagEnd + 1))) {
      const closeRe = new RegExp(`</${tag}\\b`, "gi");
      closeRe.lastIndex = tagEnd + 1;
      const closeMatch = closeRe.exec(inner);
      if (!closeMatch) {
        i = inner.length;
        break;
      }
      const closeEnd = inner.indexOf(">", closeMatch.index);
      i = closeEnd === -1 ? inner.length : closeEnd + 1;
      continue;
    }

    const selfClosing = /\/\s*>$/.test(inner.slice(lt, tagEnd + 1)) || VOID_TAGS.has(tag);
    if (tag === "svg") {
      if (isClosing) {
        svgDepth = Math.max(0, svgDepth - 1);
      } else if (!selfClosing) {
        svgDepth += 1;
      }
    }
    if (tag && !selfClosing) {
      if (isClosing) depth = Math.max(0, depth - 1);
      else depth += 1;
    }
    i = tagEnd + 1;
  }

  return segments;
}

function escapeHtmlText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function rewriteInnerText(inner: string, newText: string): string {
  const segments = findEditableTextSegments(inner);
  const nonEmpty = segments.filter((segment) => inner.slice(segment.start, segment.end).trim());

  if (nonEmpty.length === 0) {
    return `${inner}${escapeHtmlText(newText)}`;
  }

  const direct = nonEmpty.find((segment) => segment.depth === 0);
  let target = direct;
  if (!target) {
    for (const segment of nonEmpty) {
      if (
        !target ||
        inner.slice(segment.start, segment.end).trim().length >
          inner.slice(target.start, target.end).trim().length
      ) {
        target = segment;
      }
    }
  }

  let result = inner;
  for (let index = nonEmpty.length - 1; index >= 0; index -= 1) {
    const segment = nonEmpty[index]!;
    const value = result.slice(segment.start, segment.end);
    const leading = value.match(/^\s*/)?.[0] ?? "";
    const trailing = value.match(/\s*$/)?.[0] ?? "";
    const replacement =
      segment === target
        ? `${leading}${escapeHtmlText(newText)}${trailing}`
        : `${leading}${trailing}`;
    result = result.slice(0, segment.start) + replacement + result.slice(segment.end);
  }
  return result;
}

/**
 * Apply selector-based text overrides to rendered HTML. Selectors are the
 * stable DOM paths produced by the visual editor bridge. The transformation is
 * string-based and does not run scripts, so it is safe on server or client.
 */
export function applyVisualTextRules(
  html: string,
  rules: VisualTextRule[],
): string {
  let output = html;
  for (const rule of rules) {
    const parsed = parseHtml(output);
    const element = findElement(parsed, rule.selector);
    if (!element) continue;
    if (element.tag === "#root" || element.tag === "body" || element.tag === "html") continue;
    if (VOID_TAGS.has(element.tag)) continue;
    const inner = output.slice(element.innerStart, element.innerEnd);
    const rewritten = rewriteInnerText(inner, rule.text);
    if (rewritten === inner) continue;
    output =
      output.slice(0, element.innerStart) + rewritten + output.slice(element.innerEnd);
  }
  return output;
}

/** Extract text edits embedded in the HTML and apply them to the rendered page. */
export function applyStoredVisualTextOverrides(html: string): string {
  const rules = extractVisualTextOverrides(html);
  if (rules.length === 0) return html;
  return applyVisualTextRules(html, rules);
}

/**
 * Apply stored text edits directly to the markup and remove the managed rule
 * block. Used for downloaded/exported template files so they show the edited
 * text without needing the editor runtime.
 */
export function bakeVisualTextOverrides(html: string): string {
  if (!hasVisualTextOverrides(html)) return html;
  const applied = applyStoredVisualTextOverrides(html);
  const stripped = applyVisualTextOverrides(applied, []);
  return "html" in stripped ? stripped.html : applied;
}

export function hasVisualTextOverrides(html: string): boolean {
  return UNSAFE_ATTRIBUTES_RE.test(html);
}
