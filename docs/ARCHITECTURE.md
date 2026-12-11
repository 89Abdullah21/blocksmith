# Architecture

## ER Diagram

```mermaid
erDiagram
    profiles {
        uuid id PK
        text username UK
        text display_name
        text avatar_url
        text bio
        bool is_admin
    }

    categories {
        uuid id PK
        uuid owner_id FK
        uuid parent_id FK
        text name
        text kind_hint
        int position
    }

    items {
        uuid id PK
        uuid owner_id FK
        text kind
        text slot
        text name
        text description
        uuid category_id FK
        text[] tags
        text[] technologies
        text visibility
        text license
        uuid current_version_id FK
        uuid forked_from_item_id FK
        bool is_starter
        bool is_builder_ready
        int save_count
        int like_count
        tsvector search_vec
        timestamptz deleted_at
    }

    item_versions {
        uuid id PK
        uuid item_id FK
        int number
        text changelog
        text storage_prefix
        jsonb file_manifest
        jsonb block_json
        uuid created_by FK
    }

    saves {
        uuid user_id FK
        uuid item_id FK
        uuid pinned_version_id FK
    }

    likes {
        uuid user_id FK
        uuid item_id FK
    }

    favorites {
        uuid user_id FK
        uuid item_id FK
    }

    sites {
        uuid id PK
        uuid owner_id FK
        text name
        jsonb theme
        jsonb sections
        uuid current_version_id FK
        timestamptz deleted_at
    }

    site_versions {
        uuid id PK
        uuid site_id FK
        int number
        text changelog
        jsonb theme
        jsonb sections
        uuid created_by FK
    }

    reports {
        uuid id PK
        uuid item_id FK
        uuid reporter_id FK
        text reason
        text status
        uuid handled_by FK
    }

    recent_views {
        uuid user_id FK
        uuid item_id FK
        timestamptz viewed_at
    }

    rate_limits {
        uuid id PK
        uuid user_id FK
        text action
        timestamptz created_at
    }

    profiles ||--o{ items : "owns"
    profiles ||--o{ categories : "owns"
    profiles ||--o{ sites : "owns"
    profiles ||--o{ saves : "saves"
    profiles ||--o{ likes : "likes"
    profiles ||--o{ favorites : "favorites"
    profiles ||--o{ reports : "reports"
    profiles ||--o{ recent_views : "views"

    items ||--o{ item_versions : "has"
    items ||--o| item_versions : "current_version"
    items ||--o{ saves : "saved_by"
    items ||--o{ likes : "liked_by"
    items ||--o{ favorites : "favorited_by"
    items ||--o{ reports : "reported"
    items ||--o{ recent_views : "viewed"
    items ||--o| categories : "belongs_to"
    items ||--o| items : "forked_from"

    sites ||--o{ site_versions : "has"
    sites ||--o| site_versions : "current_version"
```

---

## Storage

**Bucket:** `item-files` (private)

**Path pattern:** `{owner_id}/{item_id}/{version_number}/{relative_path}`

Files are served via signed URLs (60-minute expiry) or read server-side for previews. The bucket is never public. Access control is enforced by RLS policies that check the item's visibility.

---

## Preview architecture

Each block preview runs in a sandboxed `<iframe sandbox="allow-scripts">`. The key security property is that `allow-same-origin` is **never added** — the iframe gets an opaque origin and cannot read the app's cookies, localStorage, or Supabase session.

Content is loaded via `srcdoc` or a `blob:` URL. A strict CSP `<meta>` tag is injected into the preview document.

For the site builder, one persistent iframe is kept alive. Updates are sent via `postMessage` so Tailwind doesn't need to reload on every keystroke.

---

## Tailwind CDN note

The exported `index.html` loads Tailwind via the pinned `@tailwindcss/browser` CDN build. This is fast to implement and works in all browsers without a build step.

**Future improvement:** compile Tailwind to a static CSS file at export time (remove CDN dependency, reduce bundle size, improve load performance). This requires running a Tailwind build inside a web worker or Edge Function.

---

## Block rendering pipeline

1. `validate.ts` — checks `block.json` schema (Zod) and all Block Standard rules
2. `sanitize.ts` — URL sanitization for `url` and `image` fields
3. `render.ts` — Mustache template rendering with HTML escaping
4. `scan.ts` — security scan: reject `eval`, external fetches, obfuscated code, etc.

---

## Site builder data flow

```
User action
  → React state update (undo/redo stack)
  → Debounced autosave (Supabase)
  → postMessage to builder iframe
  → iframe bridge updates section HTML + CSS variables
```

Each section in `sites.sections` stores the exact `versionId` so the site never changes when a block author updates their block.
