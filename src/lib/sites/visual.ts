import { sanitizeVisualStyleRules } from "@/lib/visual-editor/css";
import { sanitizeVisualTextRules } from "@/lib/visual-editor/text";
import { sanitizeVisualLinkRules } from "@/lib/visual-editor/links";
import type { VisualOverrides } from "@/lib/visual-editor/types";

/**
 * Validate and normalize the visual style/text edits stored on a site section.
 * Returns `undefined` when there is nothing to store.
 */
export function sanitizeSiteVisualOverrides(
  input: unknown,
): { visual?: VisualOverrides } | { error: string } {
  if (input === undefined || input === null) return { visual: undefined };
  if (typeof input !== "object" || Array.isArray(input)) {
    return { error: "Invalid visual edit data." };
  }

  const raw = input as { styles?: unknown; texts?: unknown; links?: unknown };
  const stylesResult = sanitizeVisualStyleRules(raw.styles ?? []);
  if ("error" in stylesResult) return stylesResult;
  const textsResult = sanitizeVisualTextRules(raw.texts ?? []);
  if ("error" in textsResult) return textsResult;

  const linksResult = sanitizeVisualLinkRules(raw.links ?? []);
  if ("error" in linksResult) return linksResult;

  if (
    stylesResult.rules.length === 0 &&
    textsResult.rules.length === 0 &&
    linksResult.rules.length === 0
  ) {
    return { visual: undefined };
  }

  return {
    visual: {
      styles: stylesResult.rules,
      texts: textsResult.rules,
      ...(linksResult.rules.length > 0 ? { links: linksResult.rules } : {}),
    },
  };
}

/** Apply sanitization to a stored visual value, dropping invalid data. */
export function normalizeSiteVisualOverrides(input: unknown): VisualOverrides | undefined {
  const result = sanitizeSiteVisualOverrides(input);
  return "visual" in result ? result.visual : undefined;
}
