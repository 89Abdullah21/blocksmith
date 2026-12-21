/**
 * Open template HTML in a new tab without letting it run on the app's origin.
 *
 * Template HTML is untrusted (it can come from another user). A blob: URL
 * created by this page shares the app's origin, so opening the template
 * itself as a blob document would let its scripts read the session and reach
 * the app. Instead the new tab gets a small wrapper document that contains no
 * scripts and hosts the template in the same `sandbox="allow-scripts"` iframe
 * the in-app previews use, where it runs on an opaque origin.
 */

const REVOKE_DELAY_MS = 60_000;

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

/** The wrapper document. `html` only ever appears inside the srcdoc attribute. */
export function buildSandboxedPreviewDocument(html: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Preview</title>
<style>html,body{margin:0;height:100%;background:#fff}iframe{display:block;width:100%;height:100%;border:0}</style>
</head>
<body>
<iframe title="Preview" sandbox="allow-scripts" srcdoc="${escapeAttribute(html)}"></iframe>
</body>
</html>`;
}

/** Returns false when the browser blocked the new tab. */
export function openSandboxedPreview(html: string): boolean {
  const blob = new Blob([buildSandboxedPreviewDocument(html)], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank");
  if (!win) {
    URL.revokeObjectURL(url);
    return false;
  }
  try {
    win.opener = null;
  } catch {
    // Ignore: the wrapper has no scripts, this is only defence in depth.
  }
  // The document is loaded long before this fires; revoking only frees memory.
  window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  return true;
}
