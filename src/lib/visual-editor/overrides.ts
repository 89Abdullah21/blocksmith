import { scopeVisualSelector, sectionScopeSelector } from "./css";
import type { VisualOverrides, VisualStyleRule, VisualTextRule } from "./types";

export interface VisualBridgePayload {
  styles: VisualStyleRule[];
  texts: VisualTextRule[];
}

/** Flatten per-section edits into page-level rules for the preview bridge. */
export function buildSectionBridgePayload(
  visuals: Record<string, VisualOverrides>,
): VisualBridgePayload {
  const styles: VisualStyleRule[] = [];
  const texts: VisualTextRule[] = [];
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
  }
  return { styles, texts };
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
