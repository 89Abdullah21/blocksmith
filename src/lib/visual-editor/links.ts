import { sanitizeUrl } from "@/lib/blocks/sanitize";
import { sanitizeVisualSelector } from "./css";
import { findElement, parseHtml } from "./text";
import type { VisualLinkRule } from "./types";

const MAX_LINK_RULES = 80;
const MAX_LINK_TEXT_LENGTH = 300;
const MAX_HREF_LENGTH = 2000;

/** Inline style of inserted links: Tailwind's reset would hide them otherwise. */
export const LINK_STYLE = "color:inherit;text-decoration:underline";

/** Elements whose text can never be wrapped in another link. */
export const LINK_BLOCKED_TAGS = [
  "a",
  "button",
  "svg",
  "script",
  "style",
  "textarea",
  "title",
  "noscript",
  "select",
];

/** Id a page section gets so links can jump to it. */
export function sectionAnchorId(sectionId: string): string {
  return `site-${sectionId}`;
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Turn what a person typed into a safe link target. Bare domains and email
 * addresses are completed. Returns null when the value is not a usable link.
 */
export function normalizeLinkHref(input: string): string | null {
  const value = input.trim();
  if (!value || value.length > MAX_HREF_LENGTH || /[\s\u0000-\u001f]/.test(value)) return null;
  if (/^[^@/:?#]+@[^@/:?#]+\.[a-z]{2,}$/i.test(value)) return `mailto:${value}`;
  if (/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#].*)?$/i.test(value)) return `https://${value}`;
  const safe = sanitizeUrl(value);
  return safe === "#" ? null : safe;
}

export function sanitizeVisualLinkRules(
  input: unknown,
): { rules: VisualLinkRule[] } | { error: string } {
  if (!Array.isArray(input)) return { error: "Invalid link data." };
  if (input.length > MAX_LINK_RULES) return { error: "Too many links in one section." };

  const rules: VisualLinkRule[] = [];
  for (const raw of input) {
    if (typeof raw !== "object" || raw === null) return { error: "Invalid link." };
    const { selector, text, occurrence, href, newTab } = raw as Record<string, unknown>;
    const selectorResult = sanitizeVisualSelector(selector);
    if ("error" in selectorResult) return selectorResult;
    if (typeof text !== "string" || text.length > MAX_LINK_TEXT_LENGTH) {
      return { error: "Invalid link text." };
    }
    const safeHref = typeof href === "string" ? normalizeLinkHref(href) : null;
    if (!safeHref) return { error: "Invalid link address." };
    rules.push({
      selector: selectorResult.selector,
      text: text.replace(/\s+/g, " ").trim(),
      occurrence:
        typeof occurrence === "number" && Number.isInteger(occurrence) && occurrence > 0
          ? occurrence
          : 0,
      href: safeHref,
      newTab: newTab === true,
    });
  }
  return { rules };
}

const NAMED_ENTITIES: Record<string, string> = {
  "&": "amp",
  "<": "lt",
  ">": "gt",
  '"': "quot",
  "'": "apos",
  "©": "copy",
  "®": "reg",
  "™": "trade",
  "–": "ndash",
  "—": "mdash",
  "‘": "lsquo",
  "’": "rsquo",
  "“": "ldquo",
  "”": "rdquo",
  "…": "hellip",
  "•": "bull",
  "→": "rarr",
};

/** Match visible text inside HTML source, where characters may be entities. */
function phrasePattern(text: string): RegExp {
  const source = Array.from(text)
    .map((char) => {
      if (char === " ") return "(?:\\s|&nbsp;|&#160;|&#xa0;)+";
      if (/[a-zA-Z0-9]/.test(char)) return char;
      const code = char.codePointAt(0)!;
      const named = NAMED_ENTITIES[char];
      const literal = char.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
      return `(?:&#0*${code};|&#[xX]0*${code
        .toString(16)
        .replace(/[a-f]/g, (digit) => `[${digit}${digit.toUpperCase()}]`)};${
        named ? `|&${named};` : ""
      }|${literal})`;
    })
    .join("");
  return new RegExp(source, "g");
}

/** Ranges of text inside `inner` that may be wrapped in a link. */
function linkableSegments(inner: string): Array<{ start: number; end: number }> {
  const segments: Array<{ start: number; end: number }> = [];
  const tokenRe =
    /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|[^<]+|</g;
  let blockedBy: string | null = null;
  let depth = 0;
  let token: RegExpExecArray | null;
  while ((token = tokenRe.exec(inner)) !== null) {
    const tag = token[2]?.toLowerCase();
    if (!tag) {
      if (!blockedBy && token[0][0] !== "<") {
        segments.push({ start: token.index, end: tokenRe.lastIndex });
      }
      continue;
    }
    if (/\/\s*$/.test(token[3] ?? "")) continue;
    if (blockedBy) {
      if (tag === blockedBy) depth += token[1] ? -1 : 1;
      if (depth === 0) blockedBy = null;
    } else if (!token[1] && LINK_BLOCKED_TAGS.includes(tag)) {
      blockedBy = tag;
      depth = 1;
    }
  }
  return segments;
}

function linkAttributes(rule: VisualLinkRule): string {
  const target = rule.newTab ? ' target="_blank" rel="noopener noreferrer"' : "";
  return ` href="${escapeAttribute(rule.href)}"${target}`;
}

function replaceAttributes(openTag: string, names: string[], added: string): string {
  const match = openTag.match(/^<([a-zA-Z][^\s/>]*)([\s\S]*?)(\/?)>$/)!;
  const kept = match[2]!.replace(
    /\s*([^\s=/>]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/g,
    (attribute, name: string) => (names.includes(name.toLowerCase()) ? "" : attribute),
  );
  return `<${match[1]}${kept.trimEnd()}${added}${match[3]}>`;
}

function wrapTextLinks(inner: string, rules: VisualLinkRule[]): string {
  const segments = linkableSegments(inner);
  const ranges: Array<{ start: number; end: number; rule: VisualLinkRule }> = [];

  const add = (start: number, end: number, rule: VisualLinkRule) => {
    if (!ranges.some((range) => start < range.end && end > range.start)) {
      ranges.push({ start, end, rule });
    }
  };

  // The newest rule wins where two links overlap.
  for (const rule of [...rules].reverse()) {
    if (!rule.text) {
      for (const { start, end } of segments) {
        const value = inner.slice(start, end);
        if (!value.trim()) continue;
        add(
          start + value.length - value.trimStart().length,
          end - (value.length - value.trimEnd().length),
          rule,
        );
      }
      continue;
    }
    const pattern = phrasePattern(rule.text);
    const matches = segments.flatMap(({ start, end }) =>
      [...inner.slice(start, end).matchAll(pattern)].map((match) => ({
        start: start + match.index,
        end: start + match.index + match[0].length,
      })),
    );
    const match = matches[rule.occurrence];
    if (match) add(match.start, match.end, rule);
  }

  let output = inner;
  for (const { start, end, rule } of ranges.sort((a, b) => b.start - a.start)) {
    // The custom element keeps `a:nth-of-type()` style selectors of sibling
    // links pointing at the same elements as before.
    output = `${output.slice(0, start)}<bs-link><a${linkAttributes(rule)} style="${LINK_STYLE}">${output.slice(start, end)}</a></bs-link>${output.slice(end)}`;
  }
  return output;
}

/** Write link edits into rendered section HTML. */
export function applyVisualLinkRules(html: string, rules: VisualLinkRule[]): string {
  let output = html;
  for (const selector of new Set(rules.map((rule) => rule.selector))) {
    const element = findElement(parseHtml(output), selector);
    if (!element || element.tag.startsWith("#")) continue;
    const own = rules.filter((rule) => rule.selector === selector);
    const last = own[own.length - 1]!;

    if (element.tag === "a" || element.tag === "button") {
      const openTag = output.slice(element.start, element.innerStart);
      const replaced =
        element.tag === "a"
          ? replaceAttributes(openTag, ["href", "target", "rel"], linkAttributes(last))
          : replaceAttributes(
              openTag,
              ["onclick"],
              ` onclick="${escapeAttribute(
                `event.preventDefault();window.open(${JSON.stringify(last.href)},${
                  last.newTab ? '"_blank","noopener"' : '"_self"'
                })`,
              )}"`,
            );
      output = output.slice(0, element.start) + replaced + output.slice(element.innerStart);
      continue;
    }

    let insideLink = false;
    for (let parent = element.parent; parent; parent = parent.parent) {
      if (parent.tag === "a" || parent.tag === "button") insideLink = true;
    }
    if (insideLink) continue;
    output =
      output.slice(0, element.innerStart) +
      wrapTextLinks(output.slice(element.innerStart, element.innerEnd), own) +
      output.slice(element.innerEnd);
  }
  return output;
}

/** Anchor ids of every section that some link on the page jumps to. */
export function linkedAnchorIds(
  sections: Array<{ visual?: { links?: VisualLinkRule[] } | null }>,
): Set<string> {
  return new Set(
    sections.flatMap((section) =>
      (section.visual?.links ?? [])
        .filter((link) => link.href.startsWith("#"))
        .map((link) => link.href.slice(1)),
    ),
  );
}

/** Invisible jump target placed before an exported section, when needed. */
export function sectionAnchorHtml(sectionId: string, linked: Set<string>): string {
  const id = sectionAnchorId(sectionId);
  return linked.has(id)
    ? `<bs-anchor id="${escapeAttribute(id)}" style="display:block"></bs-anchor>`
    : "";
}
