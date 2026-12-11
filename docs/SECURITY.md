# Security

## Threat model

Blocksmith lets users run arbitrary HTML + JavaScript in previews. The primary threats are:

1. **Code execution escaping the sandbox** — malicious block reads the app's session/cookies
2. **Phishing via blocks** — block exfiltrates data or redirects to external sites
3. **Stored XSS** — malicious content in names, descriptions, or Markdown is rendered unsanitized
4. **Path traversal** — ZIP uploads containing `../` paths overwrite files outside intended directories
5. **Secret leakage** — users accidentally publish API keys or credentials inside block code
6. **Account takeover** — weak password handling or OAuth misconfiguration

---

## Controls

### 1. Row Level Security

Every Supabase table has RLS policies. No table is unprotected. The service role key is **only used in server-side code** and never shipped to the browser.

### 2. Sandboxed iframe

All block previews run inside:

```html
<iframe sandbox="allow-scripts">
```

**`allow-same-origin` is never added.** This gives the frame an opaque origin, preventing it from reading:
- `document.cookie`
- `localStorage` / `sessionStorage`
- Making credentialed requests to the app's origin

A strict CSP `<meta>` tag is injected into the preview document:
- `script-src 'unsafe-inline' https://cdn.jsdelivr.net`
- `connect-src 'none'` — no network requests from preview
- `frame-src 'none'`
- `form-action 'none'`

### 3. Upload validation

- Extension allowlist: `.html .css .js .jsx .ts .tsx .json .md .svg .png .jpg .jpeg .webp .gif .sql .txt .yml .yaml .env.example`
- MIME type checking
- Size limits: 2 MB per file, 15 MB per version, 200 files per version
- ZIP path traversal protection: reject paths containing `..`, absolute paths starting with `/`, and symlinks

### 4. Publish scan (`src/lib/blocks/scan.ts`)

Before a block can be published, it is scanned for:
- `eval`, `new Function`
- `document.cookie`, `localStorage`, `sessionStorage`
- `fetch`, `XMLHttpRequest`, `WebSocket`
- External `<script src="…">`
- `<iframe`
- Obfuscated code (very long lines, high-entropy strings, hex/unicode escape density)
- Crypto-miner keywords
- Strings that look like API keys or secrets (regex patterns)

Flagged items can be published as "View only" (no fork, no builder use) pending review.

### 5. Markdown sanitization

All user-supplied Markdown is processed with `rehype-sanitize` before rendering. The default schema allows basic formatting but strips scripts, event handlers, and dangerous URLs.

### 6. URL sanitization

`url` and `image.src` fields in block content are validated to allow only:
- `http:` and `https:` schemes (absolute)
- `mailto:` and `tel:`
- `#anchor` references
- Relative paths (not starting with `//`)

Anything else is rejected.

### 7. Rate limiting

Simple per-user, per-action hourly limits stored in the `rate_limits` table:
- Uploads: 20/hour
- Publishes: 10/hour
- Likes: 100/hour
- Reports: 20/hour

### 8. Security headers

Set via `next.config.ts`:
- `Content-Security-Policy` (app-level)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

---

## Optional hardening

### Separate preview domain

Serving previews from a separate domain (e.g., `preview.blocksmith.app`) completely eliminates same-origin risk even if `allow-same-origin` were added accidentally. To set this up:

1. Create a separate Vercel project for preview routes.
2. Route `/api/preview/[token]` to this domain.
3. Never set authentication cookies on this domain.

This is not implemented in v1 but is documented here for future hardening.

---

## Security tests

See `tests/unit/sandbox.test.ts` for tests proving that:
- The URL sanitizer rejects `javascript:`, `data:`, `vbscript:`, and protocol-relative `//` URLs
- The content scanner flags `eval`, `fetch`, `XMLHttpRequest`, `WebSocket`, `document.cookie`, external `<script src>`, inline event handlers, obfuscated code, and secret patterns
- The block validator rejects triple-brace Mustache `{{{ }}}` (XSS vector), inline event handlers, and blocks missing `data-block`
- Safe block content passes all checks without false positives
