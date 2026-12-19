const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

/**
 * Returns `value` only when it is a same-origin relative path such as
 * "/library?tab=saved". Anything that could make the browser leave the site
 * ("//evil.com", "/\\evil.com", "@evil.com", "https://evil.com", values with
 * control characters) is replaced by `fallback`.
 */
export function safeRedirectPath(
  value: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!value) return fallback;
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (value.includes("\\") || CONTROL_CHARS.test(value)) return fallback;

  // Belt and braces: the path must resolve to the same origin it started on.
  try {
    const base = "http://localhost";
    if (new URL(value, base).origin !== base) return fallback;
  } catch {
    return fallback;
  }

  return value;
}
