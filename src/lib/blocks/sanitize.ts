export function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "#";
  // Explicitly block protocol-relative URLs (//domain.com) — they can be
  // used to load attacker-controlled resources.
  if (trimmed.startsWith("//")) return "#";
  // Allow hash anchors and explicitly-relative paths
  if (trimmed.startsWith("#")) return trimmed;
  if (trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("../")) return trimmed;
  // Allow safe absolute schemes
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  // Reject everything else (data:, javascript:, vbscript:, bare words, etc.)
  return "#";
}

export function sanitizeBlockContent(
  content: Record<string, unknown>,
  fields: Array<{ key: string; type: string; item?: Array<{ key: string; type: string }> }>,
): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};

  for (const field of fields) {
    const value = content[field.key];
    if (value === undefined) continue;

    if (field.type === "url" && typeof value === "string") {
      sanitized[field.key] = sanitizeUrl(value);
    } else if (field.type === "image" && typeof value === "object" && value !== null) {
      const img = value as Record<string, unknown>;
      sanitized[field.key] = {
        src: typeof img["src"] === "string" ? sanitizeUrl(img["src"]) : "",
        alt: typeof img["alt"] === "string" ? img["alt"] : "",
      };
    } else if (field.type === "list" && Array.isArray(value) && field.item) {
      sanitized[field.key] = (value as Record<string, unknown>[]).map((item) => {
        const sanitizedItem: Record<string, unknown> = {};
        for (const subField of field.item!) {
          const subValue = item[subField.key];
          if (subField.type === "url" && typeof subValue === "string") {
            sanitizedItem[subField.key] = sanitizeUrl(subValue);
          } else {
            sanitizedItem[subField.key] = subValue;
          }
        }
        return sanitizedItem;
      });
    } else {
      sanitized[field.key] = value;
    }
  }

  return sanitized;
}
