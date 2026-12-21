<div align="center">

<img src="docs/assets/banner.png" alt="Blocksmith — build websites from reusable blocks" width="100%" />

<br />
<br />

**Your reusable blocks, organized. Your next website, minutes away.**

Blocksmith is an open-source workspace for frontend builders. Keep a personal library of
sections and snippets, remix the community's best work, and assemble complete landing pages in a
visual builder — then export clean, production-ready HTML.

<p>
  <a href="#overview">Overview</a> ·
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#tech-stack">Tech stack</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="docs/CONTRIBUTING.md">Contributing</a>
</p>

<p>
  <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16" /></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white" alt="React 19" /></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" /></a>
  <a href="https://supabase.com"><img src="https://img.shields.io/badge/Supabase-Postgres-1F2937?style=for-the-badge&logo=supabase&logoColor=3FCF8E" alt="Supabase" /></a>
  <a href="https://vercel.com"><img src="https://img.shields.io/badge/Vercel-Deployed-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Deployed on Vercel" /></a>
</p>

<p>
  <a href="https://github.com/89Abdullah21/blocksmith/stargazers"><img src="https://img.shields.io/github/stars/89Abdullah21/blocksmith?style=for-the-badge&logo=github&color=6366F1&labelColor=0F172A" alt="GitHub stars" /></a>
  <a href="docs/CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-6366F1?style=for-the-badge&logo=github&logoColor=white" alt="PRs welcome" /></a>
  <img src="https://img.shields.io/badge/License-TBD-64748B?style=for-the-badge" alt="License to be decided" />
</p>

</div>

---

## Overview

Blocksmith is built around one loop:

> **Capture → Share → Compose → Ship**

| Step        | What happens                                                                                                                              |
| :---------- | :---------------------------------------------------------------------------------------------------------------------------------------- |
| **Capture** | Drop in an HTML section, a ZIP, or write it directly in the Monaco editor. Every save becomes a version you can preview and roll back.    |
| **Share**   | Publish blocks to the community feed with an open-source license. Save, like, and fork anything you find.                                 |
| **Compose** | Pick one block per section — header, hero, features, pricing, testimonials, CTA, footer — edit any element in the live editor, and preview at any device width. |
| **Ship**    | Export a self-contained ZIP with `index.html`, assets, and credits. Drop it on any static host and go.                                    |

No build pipeline to maintain, no lock-in, and no paywall. Previews run sandboxed, your library is
private by default, and the exported HTML is yours.

---

## Features

### 📚 Personal library

Your own component workshop — always one search away.

- Upload **HTML files or ZIP bundles**, or write blocks directly in the **Monaco editor**
- **Full version history** with changelogs, preview, and one-click restore
- Live, **sandboxed preview** at desktop, tablet, and mobile widths
- Rich metadata: title, description, category, tags, and Markdown docs
- Fast library search and filtering

### 🌍 Community feed

Stand on the shoulders of other builders.

- Browse public blocks with **save, like, and fork** actions
- Publish your own work with an **open-source license**
- Fork any block into your library and remix it
- Discover new sections by category and popularity

### 🧱 Visual site builder

From empty page to landing page in minutes.

- **Create your own site** from your private library blocks and public community templates
- Collapsible template sidebar with search, category groups, and one-click add
- Arrange the page order with drag handles, arrow controls, and hide/show toggles
- Seven section slots: **header, hero, features, pricing, testimonials, CTA, footer**
- **Drag-to-reorder** sections and swap blocks without touching code
- Live editor for the text, links, and styles of every element
- Responsive preview for desktop, tablet, and mobile
- **One-click ZIP export** with clean `index.html` and credits
- Curated starter blocks for every section

### 🔐 Built for trust

- **Google and GitHub OAuth**, plus email/password and magic links
- Sandboxed iframes and sanitized Markdown rendering
- Supabase **Row Level Security** on every table
- ZIP path-traversal protection and request rate limiting
- Service-role keys stay server-side, always

---

## Screenshots

<p align="center">
  <img src="docs/assets/screenshot-hero.png" alt="Blocksmith landing page with a glass navigation bar over a mountain backdrop" width="100%" />
</p>

<p align="center"><em>A calm, focused landing experience — glass surfaces, soft light, and a clear path in.</em></p>

<p align="center">
  <img src="docs/assets/screenshot-features.png" alt="Blocksmith feature cards: personal library, community feed, and visual site builder" width="100%" />
</p>

<p align="center"><em>One platform, three tools: your library, the community, and the builder.</em></p>

---

## Quick start

### Prerequisites

| Requirement                 | Notes                                   |
| :-------------------------- | :-------------------------------------- |
| **Node.js ≥ 22**            | Required by Next.js 16                  |
| **A Supabase project**      | Free tier is enough                     |
| **OAuth apps** _(optional)_ | Google and/or GitHub for social sign-in |

### 1 · Clone & install

```bash
git clone https://github.com/89Abdullah21/blocksmith.git
cd blocksmith
npm install
```

### 2 · Create a Supabase project

1. Go to [supabase.com](https://supabase.com) → **New project**.
2. Open **Project Settings → API**.
3. Copy the **Project URL**, **anon / publishable key**, and **service_role / secret key**.

### 3 · Configure environment

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

| Variable                            | Exposure        | Purpose                                                                                                            |
| :---------------------------------- | :-------------- | :----------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`          | Browser         | Supabase project endpoint                                                                                          |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`     | Browser         | Public API key, protected by RLS                                                                                   |
| `SUPABASE_SERVICE_ROLE_KEY`         | **Server only** | Privileged operations — never expose this                                                                          |
| `NEXT_PUBLIC_SITE_URL`              | Browser         | Canonical site URL used for redirects                                                                              |
| `REDIS_URL` _(optional)_            | **Server only** | Redis for rate limiting, caching and the export queue — see [Redis & background worker](#redis--background-worker) |
| `EXPORT_QUEUE_ENABLED` _(optional)_ | **Server only** | `true` to build site exports in the background worker (default `false`)                                            |

### 4 · Run database migrations

In the Supabase dashboard, open **SQL Editor** and run each file in order:

1. [`001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql)
2. [`002_rls_policies.sql`](supabase/migrations/002_rls_policies.sql)
3. [`003_storage.sql`](supabase/migrations/003_storage.sql)
4. [`004_rate_limits.sql`](supabase/migrations/004_rate_limits.sql)
5. [`005_grants.sql`](supabase/migrations/005_grants.sql)
6. [`006_notifications.sql`](supabase/migrations/006_notifications.sql)
7. [`007_rate_limit_fix.sql`](supabase/migrations/007_rate_limit_fix.sql) — rate limiter used when Redis is not configured
8. [`008_exports_bucket.sql`](supabase/migrations/008_exports_bucket.sql) — private bucket for queued site exports (only needed with `EXPORT_QUEUE_ENABLED=true`)
9. [`009_protect_admin_flag.sql`](supabase/migrations/009_protect_admin_flag.sql) — stops users from setting `is_admin` on their own profile (required)
10. [`seed.sql`](supabase/seed.sql) — default categories

Or use the [Supabase CLI](https://supabase.com/docs/guides/cli):

```bash
supabase db push
```

<details>
<summary><strong>5 · Enable Google & GitHub sign-in (optional)</strong></summary>

<br />

Both providers redirect through Supabase, so the callback URL is always:

```text
https://<project-ref>.supabase.co/auth/v1/callback
```

**Google**

1. Open the [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → **Create credentials → OAuth client ID → Web application**.
2. Add `https://<project-ref>.supabase.co/auth/v1/callback` as an authorized redirect URI.
3. In Supabase, go to **Authentication → Providers → Google**, enable it, and paste the **Client ID** and **Client Secret**.

**GitHub**

1. Create an OAuth app under **GitHub → Settings → Developer settings → OAuth Apps**.
2. Set the callback URL to `https://<project-ref>.supabase.co/auth/v1/callback`.
3. In Supabase, go to **Authentication → Providers → GitHub**, enable it, and add the **Client ID** and **Secret**.

Finally, set **Authentication → URL Configuration → Site URL** to your deployed domain and add both
`https://your-domain/**` and `http://localhost:3000/**` to the allowed redirect URLs.

</details>

### 6 · Start building

```bash
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** and create your first block.

---

## Tech stack

| Layer                  | Technology                                                                  |
| :--------------------- | :-------------------------------------------------------------------------- |
| **Framework**          | Next.js 16 (App Router, Turbopack, proxy middleware)                        |
| **UI**                 | React 19, [shadcn/ui](https://ui.shadcn.com), Tailwind CSS v4, Lucide icons |
| **Language**           | TypeScript (strict)                                                         |
| **Data & auth**        | Supabase — PostgreSQL, RLS, Storage, OAuth                                  |
| **Code editor**        | Monaco Editor                                                               |
| **Builder**            | Mustache templates + sandboxed iframes + JSZip                              |
| **Forms & validation** | React Hook Form + Zod                                                       |
| **Data fetching**      | TanStack Query                                                              |
| **Testing**            | Vitest + Testing Library + Playwright                                       |
| **Hosting**            | Vercel                                                                      |

---

## Project structure

```text
src/
├─ app/
│  ├─ (marketing)/      Landing page and public shell
│  ├─ (auth)/           Login, signup, reset password, OAuth callback
│  ├─ (app)/            Protected pages: dashboard, library, explore, sites, settings
│  ├─ actions/          Server actions
│  └─ api/              Route handlers (health, file streaming)
├─ components/
│  ├─ auth/             Shared OAuth buttons
│  ├─ layout/           Glass sidebar and topbar
│  ├─ marketing/        Site header, footer, marketing sections
│  ├─ shared/           Theme provider, command palette, atmosphere, icons
│  └─ ui/               shadcn/ui primitives
├─ lib/
│  ├─ supabase/         Browser and server clients
│  ├─ blocks/           Block schema, validator, renderer, sanitizer
│  ├─ sites/            Site renderer and ZIP exporter
│  └─ utils/            Shared helpers
└─ types/               TypeScript types mirroring the database schema

supabase/
├─ migrations/          Schema, RLS, storage, rate limits, grants, notifications
└─ seed.sql             Default categories

docs/
├─ assets/              README banner and screenshots
├─ ARCHITECTURE.md      ER diagram and system design
├─ BLOCK_STANDARD.md    Block specification
├─ SECURITY.md          Threat model and controls
└─ CONTRIBUTING.md      Contribution guide

tests/
├─ unit/                Vitest unit tests
└─ e2e/                 Playwright end-to-end tests
```

---

## Scripts

| Command              | Description                           |
| :------------------- | :------------------------------------ |
| `npm run dev`        | Start the development server          |
| `npm run build`      | Create a production build             |
| `npm run start`      | Serve the production build            |
| `npm run worker`     | Run the site-export background worker |
| `npm run worker:dev` | Run the worker and restart on changes |
| `npm run lint`       | Run ESLint (zero warnings allowed)    |
| `npm run typecheck`  | Type-check with `tsc --noEmit`        |
| `npm run test`       | Run Vitest unit tests                 |
| `npm run test:watch` | Run unit tests in watch mode          |
| `npm run test:e2e`   | Run Playwright end-to-end tests       |
| `npm run format`     | Format the repo with Prettier         |

---

## Architecture

| Document                                     | What's inside                                                        |
| :------------------------------------------- | :------------------------------------------------------------------- |
| [**Architecture**](docs/ARCHITECTURE.md)     | ER diagram, request flow, rendering pipeline, and design decisions   |
| [**Block Standard**](docs/BLOCK_STANDARD.md) | Required file layout, metadata schema, scoping rules, and validation |
| [**Security**](docs/SECURITY.md)             | Threat model, sandboxing model, RLS, and disclosure policy           |

Blocks are **HTML + Tailwind** sections that pass the Block Standard checker. On upload, Blocksmith
validates the bundle, sanitizes markup, stores files in Supabase Storage, and renders previews inside
a locked-down iframe. Site exports use the same renderer, so what you preview is what you ship.

---

## Deploying to Vercel

1. Push the repository to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new).
3. Add the environment variables under **Project Settings → Environment Variables** for **Production**
   and **Preview**:

   | Variable                            | Value                                         |
   | :---------------------------------- | :-------------------------------------------- |
   | `NEXT_PUBLIC_SUPABASE_URL`          | `https://<project-ref>.supabase.co`           |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY`     | Supabase publishable / anon key               |
   | `SUPABASE_SERVICE_ROLE_KEY`         | Supabase secret / service-role key            |
   | `NEXT_PUBLIC_SITE_URL`              | `https://your-domain.com`                     |
   | `REDIS_URL` _(optional)_            | Upstash `rediss://…` URL                      |
   | `EXPORT_QUEUE_ENABLED` _(optional)_ | `true` only once the export worker is running |

4. Deploy — or choose **Redeploy** if the variables were added after the last build.

> [!IMPORTANT]
> `NEXT_PUBLIC_*` values are inlined at build time. Changing them on Vercel does **not** update an
> existing deployment — you must trigger a new build. If they are missing, the proxy throws on every
> request and Vercel serves a site-wide **Internal Server Error**.

Verify the deployment:

```bash
curl https://your-domain.com/api/health
```

```json
{ "ok": true, "supabaseConfigured": true, "serviceRoleConfigured": true }
```

If `supabaseConfigured` is `false`, the Supabase variables were not present during the build.

### Troubleshooting

| Symptom                                                       | Fix                                                                                                             |
| :------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------- |
| Site-wide **Internal Server Error**                           | Add the Supabase variables, then **redeploy** (not just restart)                                                |
| `Failed to fetch` or DNS error for `your-project.supabase.co` | `.env.local` still has placeholders — add the real URL/key and restart `npm run dev`                            |
| Confirmation email opens `localhost:3000`                     | Set **URL Configuration → Site URL** to your deployed URL and add `https://your-domain/**` to the redirect URLs |
| Email confirmation says the link is invalid or expired        | Links are single-use and expire — resend the email; on shared mail hosts a link scanner can consume it first    |
| OAuth ends on a "provider is not enabled" page                | Enable Google/GitHub under **Authentication → Providers** and add the OAuth credentials                         |
| Signup succeeds but you cannot sign in                        | Confirm your email (check spam), or disable **Authentication → Providers → Email → Confirm email**              |
| `permission denied for table …` (`42501`)                     | Run [`005_grants.sql`](supabase/migrations/005_grants.sql) in the SQL Editor                                    |
| Notifications page asks for a database step                   | Run [`006_notifications.sql`](supabase/migrations/006_notifications.sql) in the SQL Editor                      |
| `redirect_uri_mismatch` on sign-in                            | Add the Supabase callback URL to the provider and the site URL to Supabase's allowed redirects                  |
| Queries return empty data                                     | Check RLS policies and confirm the user is authenticated                                                        |

---

## Redis & background worker

Redis is **optional**. Without `REDIS_URL` the app behaves exactly as before: rate limits use the
Postgres function from `007_rate_limit_fix.sql`, nothing is cached, and site exports are built inside
the request. With Redis:

- **Rate limiting** uses Redis counters (falls back to Postgres if Redis is unreachable).
- **Caching**: the Explore feed, public template pages and public profiles are cached for 1–2 minutes.
  Only data that is identical for every viewer is cached.
- **Background exports** (opt-in): with `EXPORT_QUEUE_ENABLED=true`, `POST /api/sites/[siteId]/export`
  queues a BullMQ job and the dialog polls until the ZIP is ready. Any Redis or queue error falls back
  to building the export inline.

### Local setup (macOS)

```bash
brew install redis
brew services start redis        # redis-cli ping  ->  PONG
```

Add to `.env.local`:

```dotenv
REDIS_URL=redis://localhost:6379
EXPORT_QUEUE_ENABLED=true        # optional: only if you want to try the export worker
```

Then run the app and, for background exports, the worker in a second terminal:

```bash
npm run dev
npm run worker:dev               # loads .env.local itself
```

### Production

- **Redis:** use a managed Redis such as [Upstash](https://upstash.com) and set `REDIS_URL` to its
  TLS URL (`rediss://default:<password>@<host>:6379`) on Vercel.
- **Worker:** `worker/export-worker.ts` is a long-lived process, which Vercel cannot host. Run it on
  Railway, Render, Fly.io or similar from this repository:
  - Install with `npm ci` (dev dependencies included: the worker runs through `tsx`).
  - Start command: `npm run worker`.
  - Environment: `REDIS_URL` (same Redis as the app), `NEXT_PUBLIC_SUPABASE_URL`,
    `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.
  - It shuts down gracefully on `SIGTERM`, finishing active jobs first.
- **Order:** apply `008_exports_bucket.sql`, deploy the worker, and only then set
  `EXPORT_QUEUE_ENABLED=true` on Vercel and redeploy. Until then exports keep running inline.

---

## Roadmap

- [ ] React / JSX blocks via Sandpack
- [ ] Multi-page sites
- [ ] GitHub push and one-click Vercel / Netlify deploy from the builder
- [ ] Compiled Tailwind CSS at export time (currently the CDN build)
- [ ] Team libraries and real-time collaboration
- [ ] AI-assisted block generation
- [ ] Import blocks from GitHub
- [ ] Usage analytics

Have an idea that belongs here? [Open an issue](https://github.com/89Abdullah21/blocksmith/issues)
or start a discussion.

---

## Contributing

Contributions of every size are welcome — new blocks, bug fixes, docs, and design polish.

1. Fork the repo and branch from `main`.
2. Make your change and add tests where it matters.
3. Run the full check suite:

   ```bash
   npm run lint && npm run typecheck && npm run test && npm run build
   ```

4. Open a pull request explaining **what** changed and **why**.

We follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat(builder): …`,
`fix(preview): …`, `docs(block-standard): …`). See [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md)
for conventions and the starter-block guide.

> [!TIP]
> Adding a starter block? [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) walks through the
> `block.html` + `block.json` + `README.md` layout for each slot.

---

## License

The license is **to be decided before the repository is made public**. Until then, all rights are
reserved by the author. This section will be updated with the final license and a `LICENSE` file.

---

## Acknowledgements

- [Next.js](https://nextjs.org), [React](https://react.dev), and [Tailwind CSS](https://tailwindcss.com)
- [shadcn/ui](https://ui.shadcn.com) for the component foundation
- [Supabase](https://supabase.com) for the database, auth, and storage layer
- [Monaco Editor](https://microsoft.github.io/monaco-editor/) and [JSZip](https://stuk.github.io/jszip/)
- [Unsplash](https://unsplash.com) for the atmospheric photography used in the UI
  ([attribution](public/images/ATTRIBUTION.md))
- Every contributor who shares a block with the community

---

<div align="center">

**Build once. Reuse everywhere.**

If Blocksmith saves you time, consider giving it a ⭐ — it helps other builders find it.

<sub>Built with Next.js, Tailwind CSS, and Supabase.</sub>

</div>
