# Blocksmith

A free, open-source platform where developers keep a personal library of reusable code blocks, share them with a community, and assemble complete websites using a visual builder.

> **License:** To be decided before the repository is made public.

---

## Features

- **Personal library** — Upload and organize frontend blocks (HTML + Tailwind) and code snippets. Full version history, live sandboxed preview, Monaco editor, Markdown docs.
- **Community feed** — Browse, save, like, and fork public blocks. Publish with open-source licenses.
- **Visual site builder** — Pick blocks per section (header, hero, features, pricing, testimonials, CTA, footer), apply a theme, preview at desktop/tablet/mobile, and export a clean static ZIP.

## Stack

| Area        | Technology                             |
| ----------- | -------------------------------------- |
| Framework   | Next.js 16 (App Router)                |
| UI          | React 19 + shadcn/ui + Tailwind CSS v4 |
| Language    | TypeScript (strict)                    |
| Auth & DB   | Supabase (PostgreSQL + RLS + Storage)  |
| Code editor | Monaco Editor                          |
| Builder     | Mustache templates + sandboxed iframe  |
| Tests       | Vitest + Playwright                    |
| Hosting     | Vercel                                 |

---

## Local setup

### Prerequisites

- Node.js ≥ 22
- A free [Supabase](https://supabase.com) project
- (Optional) GitHub OAuth app and/or Google OAuth client for social login

### 1. Clone and install

```bash
git clone <your-repo-url> blocksmith
cd blocksmith
npm install
```

### 2. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) → New project.
2. In **Settings → API**, copy the **Project URL**, **anon key**, and **service_role key**.

### 3. Set environment variables

```bash
cp .env.example .env.local
# Edit .env.local and fill in your Supabase values
```

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 4. Run database migrations

In your Supabase project, go to **SQL Editor** and run each file in order:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_rls_policies.sql`
3. `supabase/migrations/003_storage.sql`
4. `supabase/migrations/004_rate_limits.sql`
5. `supabase/migrations/005_grants.sql`
6. `supabase/seed.sql` (default categories)

Or use the [Supabase CLI](https://supabase.com/docs/guides/cli):

```bash
supabase db push
```

### 5. Enable social login (optional)

The app supports **Google** and **GitHub** OAuth. Both providers redirect through Supabase, so the callback URL is always:

```
https://<project-ref>.supabase.co/auth/v1/callback
```

**Google**

1. Open [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → **Create credentials → OAuth client ID → Web application**.
2. Add the authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
3. In Supabase: **Authentication → Providers → Google** → enable, then paste the Client ID and Client Secret.

**GitHub**

1. Create a GitHub OAuth app at **GitHub → Settings → Developer Settings → OAuth Apps**.
2. Set the callback URL to `https://<project-ref>.supabase.co/auth/v1/callback`.
3. In Supabase: **Authentication → Providers → GitHub** → enable and add Client ID + Secret.

Also set **Authentication → URL Configuration → Site URL** to your deployed URL and add `https://your-domain/**` (plus `http://localhost:3000/**` for local development) to the allowed redirect URLs.

### 6. Run the dev server

```bash
npm run dev
# Open http://localhost:3000
```

---

## Available scripts

| Command             | Description                 |
| ------------------- | --------------------------- |
| `npm run dev`       | Start development server    |
| `npm run build`     | Production build            |
| `npm run lint`      | ESLint                      |
| `npm run typecheck` | TypeScript check (no emit)  |
| `npm run test`      | Vitest unit tests           |
| `npm run test:e2e`  | Playwright end-to-end tests |
| `npm run format`    | Prettier format             |

---

## Project structure

```
src/
  app/
    (marketing)/     Landing page
    (auth)/          Login, signup, reset-password, callback
    (app)/           Protected app pages (dashboard, library, sites…)
    api/             Route handlers
  components/
    ui/              shadcn/ui primitives
    layout/          Sidebar, topbar
    shared/          Theme provider, command palette
  lib/
    supabase/        Server and client helpers
    blocks/          Block schema, validator, renderer, sanitizer
    sites/           Site renderer and exporter
    utils/           Shared utilities
  types/             TypeScript types (mirrors DB schema)
supabase/
  migrations/        SQL migration files
  seed.sql           Default categories
docs/
  BLOCK_STANDARD.md  Block specification
  ARCHITECTURE.md    ER diagram, system design
  SECURITY.md        Threat model and controls
  CONTRIBUTING.md    How to contribute
tests/
  unit/              Vitest unit tests
  e2e/               Playwright end-to-end tests
```

---

## Block Standard

Blocks are HTML + Tailwind sections that pass the **Block Standard** checker. See [`docs/BLOCK_STANDARD.md`](docs/BLOCK_STANDARD.md) for the full specification.

---

## Deploying to Vercel

1. Push to GitHub.
2. Import the repo in [vercel.com](https://vercel.com).
3. Add **all** of these under **Project Settings → Environment Variables** for the **Production** (and Preview) environment:

   | Variable                        | Value                               |
   | ------------------------------- | ----------------------------------- |
   | `NEXT_PUBLIC_SUPABASE_URL`      | `https://<project-ref>.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable / anon key     |
   | `SUPABASE_SERVICE_ROLE_KEY`     | Supabase secret / service-role key  |

4. Deploy (or **Redeploy** from the Deployments tab if you changed variables).

> **Important:** `NEXT_PUBLIC_*` variables are inlined into the bundle during `next build`. Adding or changing them on Vercel does **not** affect an existing deployment — you must trigger a new build. If they are missing, the proxy (middleware) throws on every request and Vercel returns a site-wide **Internal Server Error**.

After deploying, check `https://<your-domain>/api/health`:

```json
{ "ok": true, "supabaseConfigured": true, "serviceRoleConfigured": true }
```

If `supabaseConfigured` is `false`, the variables were not present at build time.

### Database privileges

If pages render but queries fail with `permission denied for table ...` (SQLSTATE `42501`), run `supabase/migrations/005_grants.sql` in the SQL Editor. It grants the `anon`, `authenticated`, and `service_role` roles access while RLS policies still control row visibility.

---

## Roadmap (out of scope for v1)

- React/JSX blocks via Sandpack
- Multi-page sites
- GitHub push and one-click Vercel/Netlify deploy from builder
- Compiled Tailwind CSS at export time (currently CDN)
- Team libraries and collaboration
- AI-assisted block generation
- Import from GitHub
- Usage analytics

---

## Screenshots

_Coming soon_

---

## Contributing

See [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md).
