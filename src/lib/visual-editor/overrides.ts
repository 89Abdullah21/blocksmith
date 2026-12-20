import { scopeVisualSelector, sectionScopeSelector } from "./css";
import type {
  VisualLinkRule,
  VisualOverrides,
  VisualStyleRule,
  VisualTextRule,
} from "./types";

export interface VisualBridgePayload {
  styles: VisualStyleRule[];
  texts: VisualTextRule[];
  links: VisualLinkRule[];
}

/** Flatten per-section edits into page-level rules for the preview bridge. */
export function buildSectionBridgePayload(
  visuals: Record<string, VisualOverrides>,
): VisualBridgePayload {
  const styles: VisualStyleRule[] = [];
  const texts: VisualTextRule[] = [];
  const links: VisualLinkRule[] = [];
  for (const [sectionId, visual] of Object.entries(visuals)) {
    const scope = sectionScopeSelector(sectionId);
    for (const rule of visual.styles) {
      const selector = scopeVisualSelector(rule.selector, scope);
      if (selector) styles.push({ selector, styles: rule.styles });
    }
    for (const rule of visual.texts) {
      const selector = scopeVisualSelector(rule.selector, scope);
      if (selector) texts.push({ selector, text: rule.text });
    }
    for (const rule of visual.links ?? []) {
      const selector = scopeVisualSelector(rule.selector, scope);
      if (selector) links.push({ ...rule, selector });
    }
  }
  return { styles, texts, links };
}

/** Set one style property for a selector. An empty value removes the property. */
export function withStyleOverride(
  rules: VisualStyleRule[],
  selector: string,
  property: string,
  value: string | null,
): VisualStyleRule[] {
  const index = rules.findIndex((rule) => rule.selector === selector);
  const styles = index >= 0 ? { ...rules[index]!.styles } : {};
  if (value === null || value.trim() === "") delete styles[property];
  else styles[property] = value;

  const next = [...rules];
  if (Object.keys(styles).length === 0) {
    if (index >= 0) next.splice(index, 1);
  } else if (index >= 0) {
    next[index] = { selector, styles };
  } else {
    next.push({ selector, styles });
  }
  return next;
}

/** Number of separate edits, or 0 when there is nothing to store. */
export function countVisualEdits(visual: VisualOverrides | null | undefined): number {
  if (!visual) return 0;
  return visual.styles.length + visual.texts.length + (visual.links?.length ?? 0);
}

/** Remove every edit made to one element. */
export function withoutElementEdits(visual: VisualOverrides, selector: string): VisualOverrides {
  const keep = (rule: { selector: string }) => rule.selector !== selector;
  return {
    styles: visual.styles.filter(keep),
    texts: visual.texts.filter(keep),
    links: visual.links?.filter(keep),
  };
}

export function withoutLink(
  links: VisualLinkRule[] | undefined,
  link: VisualLinkRule,
): VisualLinkRule[] {
  return (links ?? []).filter(
    (rule) =>
      rule.selector !== link.selector ||
      rule.text !== link.text ||
      rule.occurrence !== link.occurrence,
  );
}

/** Add a link. A whole-element link and links on parts of it replace each other. */
export function withLink(
  links: VisualLinkRule[] | undefined,
  link: VisualLinkRule,
): VisualLinkRule[] {
  return [
    ...withoutLink(links, link).filter(
      (rule) => rule.selector !== link.selector || (!!rule.text && !!link.text),
    ),
    link,
  ];
}

/** Set the text for a selector, or remove the edit when `text` is null. */
export function withTextOverride(
  rules: VisualTextRule[],
  selector: string,
  text: string | null,
): VisualTextRule[] {
  const next = rules.filter((rule) => rule.selector !== selector);
  if (text !== null) next.push({ selector, text });
  return next;
}
