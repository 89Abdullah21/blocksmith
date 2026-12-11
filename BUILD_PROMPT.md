# Build Prompt for Claude Code — Blocksmith (working name)

> How to use: put this file in an empty project folder, open the folder in your IDE, and tell Claude Code:
> **"Read BUILD_PROMPT.md and build the project exactly as described, phase by phase."**
>
> "Blocksmith" is a placeholder name. Find-and-replace it everywhere once the final name is chosen.

---

## 0. Your role and how to work

You are a senior full-stack engineer building a production-quality, open-source web application from scratch. I am a solo developer (two friends will join later). Build it **phase by phase** (Section 12). For every phase:

1. Briefly plan the phase before writing code.
2. Write clean, typed, well-structured code. No placeholder "TODO: implement" stubs for features in the current phase.
3. Run `npm run lint`, `npm run typecheck`, `npm run test` and `npm run build`. Fix every error before moving on.
4. Commit with a clear Conventional Commit message (e.g. `feat(builder): add section picker`) and **push to GitHub** (Section 13).
5. Give me a short summary: what was built, how to test it, anything I must do by hand (e.g. Supabase setup).
6. Continue to the next phase unless you are blocked by something only I can do.

**Ask me before:** anything that costs money, creating accounts, changing the tech stack, or deleting files you didn't create.
**Never:** commit secrets or `.env` files, use paid services for core features, or skip the security rules in Section 9.

---

## 1. What we are building

A free, open-source platform where developers:

1. **Keep a personal library** of reusable code: frontend blocks (headers, heroes, pricing, footers…) and other snippets (backend, SQL, configs), each with files, Markdown docs, an **interactive live preview** and **full version history**.
2. **Share blocks with a community feed**: publish blocks publicly; others browse, preview live, **save** (pinned to a version) or **fork** (own copy) into their library.
3. **Build a website from blocks** — the core differentiator. The user picks one block per section (header → hero → features → pricing → testimonials → CTA → footer) from their own blocks, saved blocks, or community blocks. They set one theme (colors, fonts, radius), edit the text in simple forms, preview the full page on desktop/tablet/mobile, and **export a working website** as a ZIP.

Core flow: **Upload → Organize → Document → Preview → Edit → Version → Share → Assemble → Export.**

The live preview is the most important UI element. Treat it as primary, never secondary.

---

## 2. Tech stack (use these exactly)

| Area | Technology |
|---|---|
| Framework | **Next.js 16** (App Router, Server Components, Server Actions, Route Handlers) |
| UI library | **React 19** |
| Language | **TypeScript** (`strict: true`, no `any` unless justified in a comment) |
| Styling (app) | **Tailwind CSS v4** (`@tailwindcss/postcss`) |
| UI components | **shadcn/ui** (Radix primitives) + **lucide-react** icons |
| Auth | **Supabase Auth** (email + password, magic link, GitHub OAuth) via `@supabase/ssr` |
| Database | **Supabase PostgreSQL** with **Row Level Security on every table** |
| File storage | **Supabase Storage** |
| Code editor | **Monaco Editor** (`@monaco-editor/react`), incl. Monaco **DiffEditor** for version compare |
| Block templating | **Mustache** (`mustache` package) |
| Validation | **Zod** (all inputs, `block.json`, Server Actions) |
| Forms | **React Hook Form** + Zod resolver |
| Drag & drop | **dnd-kit** |
| ZIP import/export | **JSZip** |
| Markdown | `react-markdown` + `remark-gfm` + `rehype-sanitize` |
| Data fetching (client) | **TanStack Query** where client-side caching is needed |
| Tests | **Vitest** (unit) + **Playwright** (one end-to-end smoke test per major flow) |
| Code quality | ESLint + Prettier |
| Hosting | **Vercel** (free tier) |
| Source control | **GitHub** (private repository for now) |

Use the latest stable versions of each package at install time. Pin exact versions in `package.json`.

**Block technology for this version: HTML + Tailwind CSS + optional small vanilla JS only.** React/JSX blocks (via Sandpack) are explicitly a later version. Design the code so a second block runtime can be added later (e.g. a `runtime: "html" | "react"` field), but do not build the React runtime now.

---

## 3. Project structure

```
/
├─ src/
│  ├─ app/
│  │  ├─ (marketing)/page.tsx            # Landing page
│  │  ├─ (auth)/login, signup, reset-password, auth/callback
│  │  ├─ (app)/dashboard/
│  │  ├─ (app)/library/                   # list + filters
│  │  ├─ (app)/library/new/               # upload / create item
│  │  ├─ (app)/library/[itemId]/          # item detail: preview, code, docs, versions
│  │  ├─ (app)/explore/                   # community feed
│  │  ├─ (app)/sites/                     # my sites
│  │  ├─ (app)/sites/[siteId]/builder/    # site builder
│  │  ├─ (app)/settings/
│  │  ├─ u/[username]/                    # public author profile
│  │  └─ api/                             # route handlers (export, uploads)
│  ├─ components/ (ui/, library/, preview/, builder/, feed/, editor/, docs/)
│  ├─ lib/
│  │  ├─ supabase/ (server.ts, client.ts, middleware.ts)
│  │  ├─ blocks/ (schema.ts, validate.ts, render.ts, sanitize.ts, theme.ts)
│  │  ├─ sites/ (render-page.ts, export.ts)
│  │  └─ utils/
│  ├─ blocks/starter/                     # official seed blocks (Section 8)
│  └─ types/
├─ supabase/migrations/                   # all SQL: tables, RLS, storage policies, functions
├─ docs/ (BLOCK_STANDARD.md, ARCHITECTURE.md, SECURITY.md, CONTRIBUTING.md)
├─ tests/ (unit/, e2e/)
├─ .env.example
└─ README.md
```

---

## 4. Feature requirements

### 4.1 Accounts
- Sign up, log in, log out, password reset, magic link, GitHub OAuth.
- Profile: unique `username`, display name, avatar, bio.
- Middleware protects all `(app)` routes.

### 4.2 Personal library
- Two item kinds:
  - **Block**: a builder-ready frontend section that passes the Block Standard (Section 5). Has a `slot` (header, hero, features, pricing, testimonials, cta, footer, other).
  - **Snippet**: anything else: backend code, SQL, configs, scripts, freeform frontend code. Stored with files, docs and versions; never used in the builder.
- Default categories: Frontend (Headers, Footers, Hero Sections, Carousels, Pricing, Testimonials, Cards, Forms, Buttons, Modals, Sidebars, Dashboards, Auth Pages, Landing Pages), Backend (Authentication, API Endpoints, Database Queries, Middleware, Validation, File Uploads, Error Handling, DB Connections, CRUD), Database (SQL Queries, Schemas, Stored Procedures, Relationships, Configs), Other (Utilities, Config Files, Scripts, Templates, Boilerplates). Users can create, rename and delete their own categories and subcategories.
- Create/edit item: name, description, kind, category, subcategory, tags, technologies (multi-select: HTML, CSS, JavaScript, Tailwind, React, Next.js, TypeScript, SQL, Node, Python, Other), optional thumbnail, visibility.
- Upload: single files, multiple files, or a ZIP (unzip client-side with JSZip, **preserve folder structure**). Show a file tree.
- Allowed file types: `.html .css .js .jsx .ts .tsx .json .md .svg .png .jpg .jpeg .webp .gif .sql .txt .yml .yaml .env.example`. Reject everything else.
- Limits (free-tier friendly, configurable in one constants file): 2 MB per file, 15 MB per version, 200 files per version.
- **Visibility per item:** Private (default), Unlisted (link only), Public (in the feed).
- Library view: grid/list toggle, cards with live mini-preview (blocks) or code excerpt (snippets).
- Search by name, description, tags, technology (Postgres full-text search). Filter by kind, category, subcategory, slot, technology, visibility, source (mine / saved / forked). Sort by recently updated, recently created, A–Z, most saved.
- Favorites (star an item).
- Delete with confirmation (soft delete for 30 days, then hard delete via a scheduled function, or document how to run cleanup manually).

### 4.3 Item detail page
Layout priority: **live preview first**.
- Header: name, description, category, tags, technologies, visibility badge, author (if saved/forked), version selector.
- **Live preview panel** (blocks and any item with an `index.html`): interactive, with Desktop (1280) / Tablet (768) / Mobile (375) toggles, refresh, fullscreen, open in new tab, and a visible error console showing runtime errors from the preview.
- **Code panel:** Monaco with a file tree, tabs for open files, syntax highlighting per extension.
- **Split view:** code and preview side by side (resizable); preview updates live while typing (debounced ~300 ms).
- **Docs tab:** renders any `.md` files (README.md first) with sanitized Markdown; editable in a Markdown editor with preview.
- **Versions tab** (Section 4.4).
- Actions: Save as new version, Duplicate, Fork (if not mine), Save to library (if public and not mine), Publish/Unpublish, Export ZIP, Delete.

### 4.4 Version history
- Every save creates a new **immutable** version: auto-numbered (v1, v2, v3…), with a required short changelog message.
- Each version stores its own complete file set (source, assets, docs) under its own storage path.
- View, preview and open any previous version read-only.
- **Compare** any two versions with the Monaco DiffEditor (per file, with a list of added/removed/changed files).
- **Restore** sets an older version as current **without deleting newer versions** (implement as: create a new version copied from the old one, changelog "Restored from vX"). Previous versions must never be overwritten.

### 4.5 Community feed (`/explore`)
- Shows public blocks and snippets. Filter by slot, technology, tags; sort by Trending (saves + likes in last 7 days), Newest, Most saved.
- Card: live thumbnail preview, name, author, saves, likes.
- Detail view: full interactive preview, code (read-only), docs, license, version list.
- **Save**: adds to my library as a reference **pinned to the current version**. When the author publishes a newer version, show an "Update available" badge; I choose to update.
- **Fork**: creates my own editable copy (new item, version 1), with "Forked from @author/item vX" credit preserved forever.
- Like button, save count, author profile at `/u/[username]` listing their public items.
- **Publishing requires choosing a license** (default MIT; options: MIT, Apache-2.0, CC-BY-4.0, "All rights reserved — view only"). "View only" items cannot be forked or used in the builder by others.
- Publishing checklist: blocks must pass the Block Standard validator; all items pass the security scan (Section 9).
- **Report** button (reasons: malicious code, stolen code, spam, inappropriate). Reports go to a `reports` table; admins (a role flag on `profiles`) see a moderation page at `/admin/reports` and can unpublish.

### 4.6 Site builder (`/sites/[siteId]/builder`) — core feature
**Sites list (`/sites`):** create, rename, duplicate, delete sites. New site wizard: name + starting layout (Blank, Landing Page, SaaS, Portfolio, Agency/Business). Each starting layout is a predefined ordered list of slots pre-filled with starter blocks.

**Builder layout (desktop app feel):**
- **Top bar:** site name (inline rename), undo/redo, device toggle (desktop/tablet/mobile), save status ("Saved" / "Saving…"), Versions, Preview full screen, **Export**.
- **Left panel — tabs "Sections" and "Theme":**
  - *Sections:* ordered list of the page's sections with drag-to-reorder (dnd-kit), duplicate, hide/show, delete, and "+ Add section" (choose slot, then block).
  - *Theme:* color pickers for `primary`, `on-primary`, `surface`, `surface-alt`, `ink`, `muted`, `line`; heading font and body font (curated list of ~15 Google Fonts); corner radius (none / small / medium / large / full); logo text; 6 one-click theme presets.
- **Center — live preview** of the full page inside the sandboxed iframe at the selected device width. Hovering a section outlines it; **clicking a section selects it** in the side panels (postMessage from iframe → parent). In-preview links must not navigate.
- **Right panel — for the selected section, tabs "Block" and "Content":**
  - *Block:* picker grid of compatible blocks for that slot, grouped by source tabs **My blocks / Saved / Starter / Community**, each with a live scaled thumbnail. Clicking swaps the block; **content is preserved for fields with matching keys**.
  - *Content:* a form auto-generated from the block's `block.json` fields (text, textarea, url, image URL, boolean, select, color, and repeatable lists such as nav links, features, pricing plans). Validated with Zod.
- Autosave (debounced) to Supabase; full undo/redo history in memory for the session.
- Each section stores the **exact block version id** it uses, so a site never changes when a block author edits their block. Show "Newer block version available" with an Update button.
- **Site versions:** "Save version" snapshots the site; list, preview, restore (same non-destructive rule as items).
- **Export:** generates a ZIP in the browser containing:
  - `index.html`: the full assembled page (clean, no builder scripts, no section wrappers).
  - `site.json`: the site definition (theme, sections, block ids + versions, content).
  - `CREDITS.md`: every block used, its author, version and license.
  - `README.md`: how to open locally and deploy free to Vercel/Netlify/GitHub Pages.
  - For this version, Tailwind is loaded in the exported page via the pinned `@tailwindcss/browser` CDN build. Document in `docs/ARCHITECTURE.md` that a later version will compile Tailwind to a static CSS file at export time.
- Also offer "Copy HTML" in the export dialog.
- Do **not** build multi-page sites, GitHub push or one-click deploy yet. Leave clear extension points and list them in the README roadmap.

### 4.7 Dashboard
Totals (items, blocks, snippets, sites, categories, total saves of my public items), recently updated, recently created, recently opened, favorites, quick links to categories, "Create block", "New site".

### 4.8 Landing page
A polished public homepage explaining the three pillars (Library, Community, Builder) with a live embedded demo of the builder preview using starter blocks, and sign-up CTAs. Must look like a real product.

---

## 5. The Block Standard (critical for the builder)

Write this in `docs/BLOCK_STANDARD.md` and enforce it with `src/lib/blocks/validate.ts`. A block is **Builder-ready** only if it passes. Show a "Builder-ready" badge on passing blocks; failing blocks show a checklist of what to fix and can still be saved as snippets.

A block version consists of:
- `block.html` (required): the markup.
- `block.json` (required): metadata and editable fields.
- `README.md` (recommended).
- Optional assets (SVG, images) referenced by relative path.

**Rules:**
1. **HTML + Tailwind CSS + optional vanilla JS only.**
2. Exactly **one root element** with `data-block="<slot>"` (e.g. `data-block="header"`).
3. **Use theme tokens, never hard-coded brand colors or fonts.** Allowed theme utilities: `bg-primary text-on-primary bg-surface bg-surface-alt text-ink text-muted border-line font-heading font-body rounded-brand` (plus opacity variants). Neutral utilities (spacing, layout, flex/grid, sizing, shadows, white/black/transparent) are fine.
4. **Scoped styles and scripts:** no `<style>` targeting `html`, `body`, `*` or global selectors; scripts must be inside the root, wrapped in an IIFE, and only query within `document.currentScript.closest('[data-block]')`.
5. **Editable content uses Mustache placeholders** declared in `block.json`: `{{title}}`, lists with `{{#links}}…{{/links}}`. Every placeholder must be declared; every declared field must be used.
6. **Responsive:** must work at 375, 768 and 1280 px (use Tailwind responsive prefixes; mobile nav must work, e.g. `<details>` or a scoped script).
7. **No external network requests** except Google Fonts (handled by the theme, not the block). No `<iframe>`, `<form action>` to external URLs, tracking pixels, `eval`, `new Function`, inline event handler attributes (`onclick=` etc.), or `javascript:` URLs.
8. Accessible: semantic elements, alt text fields for images, visible focus states, sufficient contrast with default theme.

**`block.json` schema (validate with Zod):**
```json
{
  "standard": "1.0",
  "name": "Glass Header",
  "slot": "header",
  "runtime": "html",
  "description": "Translucent sticky header with mobile menu.",
  "tags": ["glassmorphism", "sticky"],
  "fields": [
    { "key": "logoText", "label": "Logo text", "type": "text", "default": "Acme" },
    { "key": "links", "label": "Navigation links", "type": "list", "max": 6,
      "item": [
        { "key": "label", "label": "Label", "type": "text" },
        { "key": "href", "label": "URL", "type": "url" }
      ],
      "default": [{ "label": "Features", "href": "#features" }] },
    { "key": "ctaLabel", "label": "Button text", "type": "text", "default": "Get started" },
    { "key": "ctaHref", "label": "Button URL", "type": "url", "default": "#" }
  ]
}
```
Field types: `text`, `textarea`, `url`, `image` (URL + alt), `boolean`, `select` (with `options`), `color`, `list` (with `item` fields and `max`).

**Rendering (`src/lib/blocks/render.ts`):**
- Mustache with HTML escaping always on (never triple-brace `{{{ }}}`; reject blocks using it).
- Sanitize `url` fields: allow only `http:`, `https:`, `mailto:`, `tel:`, `#anchors` and relative paths.
- Theme is applied through CSS variables plus Tailwind `@theme inline`, so theme changes update instantly without re-rendering blocks:
```html
<style>:root{--t-primary:#4f46e5;--t-on-primary:#fff;--t-surface:#fff;--t-surface-alt:#f6f7f9;--t-ink:#0f172a;--t-muted:#64748b;--t-line:#e2e8f0;--t-font-heading:'Inter';--t-font-body:'Inter';--t-radius:12px}</style>
<style type="text/tailwindcss">
@theme inline {
  --color-primary: var(--t-primary); --color-on-primary: var(--t-on-primary);
  --color-surface: var(--t-surface); --color-surface-alt: var(--t-surface-alt);
  --color-ink: var(--t-ink); --color-muted: var(--t-muted); --color-line: var(--t-line);
  --font-heading: var(--t-font-heading), system-ui, sans-serif;
  --font-body: var(--t-font-body), system-ui, sans-serif;
  --radius-brand: var(--t-radius);
}
</style>
```
- `renderPage(site, { mode: "preview" | "export" })` assembles: doctype, meta, Google Fonts link, pinned `@tailwindcss/browser` script, theme styles, then each visible section in order. Preview mode wraps each section in `<div data-section-id="…">` and injects the preview bridge script; export mode emits clean output only.
- Unit-test the renderer, validator and URL sanitizer thoroughly with Vitest.

---

## 6. Live preview architecture (security-critical)

- All user code renders inside an `<iframe sandbox="allow-scripts">`. **Never add `allow-same-origin`** (the frame gets an opaque origin and cannot read the app's cookies, localStorage or Supabase session).
- Load content via a `blob:` URL or `srcdoc`. Inject a strict CSP `<meta http-equiv="Content-Security-Policy">` in the preview document: allow scripts only inline + `https://cdn.jsdelivr.net`, styles inline + `https://fonts.googleapis.com`, fonts from `https://fonts.gstatic.com`, images `data: blob: https:`, `connect-src 'none'`, `frame-src 'none'`, `form-action 'none'`.
- Keep one persistent iframe for the builder. Send updates with `postMessage` (`{ type: "render", html, themeVars }`) so Tailwind isn't reloaded on every keystroke; the bridge script replaces section HTML, re-runs block scripts and updates CSS variables.
- Bridge messages from iframe to parent: `ready`, `select-section`, `hover-section`, `runtime-error`, `height`. The parent must validate `event.source === iframe.contentWindow` and the message shape (Zod) before acting.
- Show runtime errors in a small console panel under the preview.
- Mini thumbnails in pickers and cards: same sandboxed renderer, scaled with CSS transform, lazy-loaded with IntersectionObserver.
- Document an optional hardening step in `docs/SECURITY.md`: serving previews from a separate domain.

---

## 7. Database schema (Supabase, in `supabase/migrations/`)

Create these tables (UUID primary keys, `created_at`/`updated_at` timestamps, indexes on foreign keys and filter columns):

- `profiles` (id = auth.users.id, username unique, display_name, avatar_url, bio, is_admin default false)
- `categories` (id, owner_id nullable for defaults, parent_id nullable, name, kind_hint, position)
- `items` (id, owner_id, kind `block|snippet`, slot nullable, name, description, category_id, tags text[], technologies text[], visibility `private|unlisted|public`, license, current_version_id, forked_from_item_id, forked_from_version_id, is_starter bool, is_builder_ready bool, save_count, like_count, search tsvector generated column, deleted_at)
- `item_versions` (id, item_id, number, changelog, storage_prefix, file_manifest jsonb [path, size, sha256, mime], block_json jsonb nullable, created_by) — no UPDATE allowed after insert.
- `saves` (user_id, item_id, pinned_version_id, created_at) PK(user_id, item_id)
- `likes` (user_id, item_id) PK
- `favorites` (user_id, item_id) PK
- `sites` (id, owner_id, name, theme jsonb, sections jsonb, current_version_id, deleted_at)
- `site_versions` (id, site_id, number, changelog, theme jsonb, sections jsonb, created_by)
- `reports` (id, item_id, reporter_id, reason, details, status `open|actioned|dismissed`, handled_by)
- `recent_views` (user_id, item_id, viewed_at)

`sites.sections` shape: `[{ id, slot, itemId, versionId, hidden, content: {…} }]`.

**RLS (write and test every policy):**
- Private items/versions/files: owner only.
- Public and unlisted items and their versions: readable by anyone (unlisted not listed in feed queries).
- All writes: owner only. `item_versions` and `site_versions`: insert only, no update/delete except by owner deleting the whole item.
- Saves/likes/favorites/recent_views: user manages only their own rows.
- Reports: any authenticated user inserts; only admins read/update.
- Counters (save_count, like_count) updated by `security definer` triggers.

**Storage:** bucket `item-files` (private). Path: `{owner_id}/{item_id}/{version_number}/{relative_path}`. Storage policies mirror item visibility (use a SQL function that checks the item's visibility). Serve files to previews through signed URLs or by reading them server-side, never by making the bucket public.

Provide `supabase/seed.sql` for default categories. Write `docs/ARCHITECTURE.md` with an ER diagram in Mermaid.

---

## 8. Starter blocks (seed content)

Create **at least 24 high-quality starter blocks** in `src/blocks/starter/<slot>/<block-id>/` (each with `block.html`, `block.json`, `README.md`), all passing the Block Standard and looking like modern, professional SaaS sections:

- Headers ×4 (simple, centered logo, glassmorphism sticky, with announcement bar)
- Heroes ×4 (centered, split with mock UI made of divs, with email capture UI, dark gradient)
- Features ×4 (3-column grid, alternating rows, bento grid, icon list)
- Pricing ×3 (3 tiers, with monthly/yearly toggle via scoped script, comparison table)
- Testimonials ×3 (grid, single large quote, logo strip + quotes) — use obviously sample names/text
- CTA ×3 (banner, split, card)
- Footers ×3 (simple, multi-column, newsletter)

Use inline SVG for icons and illustrations (no external images). Starter blocks are read-only, owned by the system (`is_starter = true`), appear in the builder's "Starter" tab and in the feed, and can be forked.

Also create the 5 starting site layouts (Section 4.6) using these blocks.

---

## 9. Security requirements (non-negotiable)

1. RLS on every table; no table without policies. Service role key used **only** in server code, never shipped to the browser.
2. Sandboxed preview exactly as in Section 6.
3. Validate every upload: extension allow-list, MIME sniffing, size limits, path traversal protection in ZIPs (reject `..`, absolute paths, symlinks).
4. **Publish scan** (`src/lib/blocks/scan.ts`): reject or flag `eval`, `new Function`, `document.cookie`, `localStorage`, `fetch`/`XMLHttpRequest`/`WebSocket`, `<iframe`, external `<script src>`, obfuscated code heuristics (very long lines, high-entropy strings, hex/unicode escape density), crypto-miner keywords, and strings that look like API keys or secrets.
5. Sanitize all Markdown (rehype-sanitize) and all user-supplied text rendered in the app.
6. Rate-limit uploads, publishes, likes, reports (simple per-user limits in Postgres or an in-memory/edge approach that works on Vercel free tier).
7. Security headers in `next.config` (CSP for the app, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors`).
8. Before export, show a list of all community blocks in the site and whether they contain JavaScript.
9. Write `docs/SECURITY.md` explaining the threat model and these controls. Add tests that prove a malicious block cannot read the parent's cookies or call the network from the preview.

---

## 10. UI and design quality

- Clean, modern, developer-friendly. Think Linear / Vercel dashboard quality: crisp type (Inter or Geist), generous spacing, subtle borders, one strong accent color.
- **Light and dark mode** with a toggle (respect system preference).
- App shell: collapsible left sidebar (Dashboard, My Library, Frontend, Backend, Database, Other, Favorites, Explore, My Sites, Settings), top bar with global search (⌘K command palette).
- Every list has empty states, loading skeletons and error states. Toasts for actions.
- Fully responsive app UI (the builder may show a "best on desktop" notice under 1024 px but must still work on tablets).
- Accessible: keyboard navigation, focus rings, ARIA labels, WCAG AA contrast.
- Keyboard shortcuts in builder and editor: ⌘S save version, ⌘Z / ⇧⌘Z undo/redo, ⌘K command palette.

---

## 11. Environment and setup

- `.env.example` with: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`.
- README must include: project description, screenshots placeholder section, features, stack, **step-by-step local setup** (create free Supabase project, run migrations via Supabase CLI or SQL editor, set env vars, enable GitHub OAuth, `npm install`, `npm run dev`), deploying to Vercel, project structure, Block Standard summary, roadmap, contributing.
- If Supabase credentials are not available yet, still build everything; I will add credentials and run the migrations. Tell me exactly what to do.
- License: leave a `LICENSE` placeholder note in the README ("License to be decided before the repository is made public"). Do not add a license file yet.

---

## 12. Build phases (do them in this order)

**Phase 1 — Foundation**
Next.js 16 + TypeScript strict + Tailwind v4 + shadcn/ui + ESLint/Prettier/Vitest/Playwright setup. Supabase clients and middleware. All migrations, RLS and storage policies. Auth pages and flows. Profile and settings. App shell with sidebar, theme toggle, command palette skeleton. Landing page v1.
*Done when:* I can sign up, log in, edit my profile, and see an empty dashboard.

**Phase 2 — Library and items**
Categories (default + custom). Create item, uploads (files + ZIP with folder structure), file tree, Monaco code viewer, Markdown docs viewer/editor, tags, technologies, visibility, favorites, library list with search/filter/sort, dashboard stats.
*Done when:* I can upload a ZIP, see its file tree and docs, find it via search.

**Phase 3 — Live preview and Block Standard**
Sandboxed preview with device modes, refresh, fullscreen, error console. Split code/preview with live updates. Block schema, validator, renderer, sanitizer, scan, "Builder-ready" badge and fix-list. All 24+ starter blocks. Unit tests.
*Done when:* every starter block previews correctly at all three widths and passes validation; a malicious test block is contained.

**Phase 4 — Version history**
Immutable versions with changelog, version selector, read-only view of old versions, Monaco diff compare, non-destructive restore, duplicate.
*Done when:* I can edit a block, save v2, compare with v1, restore v1 as v3.

**Phase 5 — Site builder (core)**
Sites list, new-site wizard with 5 starting layouts, full builder UI (sections, theme, block picker with sources, auto-generated content forms, persistent preview with click-to-select, drag reorder, undo/redo, autosave, device modes), site versions, export ZIP + Copy HTML with CREDITS.md.
*Done when:* I can build a complete landing page from starter blocks in under 5 minutes, change the theme, and open the exported `index.html` in a browser and see the same page.

**Phase 6 — Community**
Publish flow with license and checks, explore feed with filters/sorting, item public view, save (pinned) with update badge, fork with credit, likes, author profiles, reports and admin moderation page, builder "Saved" and "Community" tabs.
*Done when:* user B can find user A's public block, save it, use it in a site, and export with correct credits.

**Phase 7 — Polish and hardening**
Security headers, rate limits, security tests, empty/loading/error states everywhere, accessibility pass, performance (lazy thumbnails, code-splitting Monaco), Playwright e2e for: sign up → upload block → build site → export. Final README and docs.
*Done when:* all checks pass and the app builds cleanly for Vercel.

---

## 13. Git and GitHub

1. Run `git init` if needed; create a proper `.gitignore` (node_modules, .next, .env*, except .env.example, coverage, playwright reports, .vercel, .DS_Store).
2. Check GitHub access with `gh auth status`.
   - If `gh` is authenticated: create a **private** repository named `blocksmith` under my account with `gh repo create blocksmith --private --source=. --remote=origin` (ask me first if a repo with that name already exists).
   - If not: stop and tell me to run `gh auth login`, or to create an empty private repo and give you its URL to add as `origin`.
3. Default branch `main`. Commit at least once per phase (smaller commits are better), using Conventional Commits.
4. Push after every phase: `git push -u origin main`.
5. Before every commit, verify no secrets are staged (`git diff --cached` for keys/tokens; `.env` must never be committed).
6. Add a GitHub Actions workflow `.github/workflows/ci.yml` running lint, typecheck, unit tests and build on every push and pull request.

---

## 14. Final deliverable checklist

- [ ] All 7 phases complete, each committed and pushed to the private GitHub repo.
- [ ] `npm run lint`, `typecheck`, `test`, `build` all pass; CI is green.
- [ ] 24+ starter blocks, all Builder-ready.
- [ ] Site builder exports a working static `index.html` with correct credits.
- [ ] RLS verified: one user cannot read another user's private items, files or sites.
- [ ] Preview sandbox verified: user code cannot access app cookies, session or network.
- [ ] README, BLOCK_STANDARD.md, ARCHITECTURE.md, SECURITY.md, CONTRIBUTING.md written.
- [ ] A final summary for me listing what I must do by hand (Supabase project, env vars, OAuth app, Vercel deploy).

**Out of scope for now (list in the README roadmap only):** React/JSX blocks via Sandpack, multi-page sites, GitHub push and one-click Vercel/Netlify deploy from the builder, compiled Tailwind export, team libraries, collaboration, AI features, import from GitHub, usage analytics.
