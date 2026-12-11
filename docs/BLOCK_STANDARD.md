# Block Standard v1.0

A **block** is a self-contained, builder-ready frontend section. It must pass all rules below to receive the **Builder-ready** badge and be usable in the site builder.

---

## Files

| File | Required |
|---|---|
| `block.html` | Yes |
| `block.json` | Yes |
| `README.md` | Recommended |
| Assets (SVG, images) | Optional, referenced by relative path |

---

## Rules

### 1. Technology

**HTML + Tailwind CSS + optional small vanilla JS only.** No React, Vue, or other frameworks in v1.

### 2. Root element

Exactly **one root element** with `data-block="<slot>"`:

```html
<section data-block="hero">
  <!-- ... -->
</section>
```

Allowed slot values: `header`, `hero`, `features`, `pricing`, `testimonials`, `cta`, `footer`, `other`.

### 3. Theme tokens

**Never hard-code brand colors or fonts.** Use only these Tailwind utilities (generated from CSS variables):

| Utility | Maps to |
|---|---|
| `bg-primary` / `text-primary` | Primary brand color |
| `text-on-primary` | Text on primary background |
| `bg-surface` | Main page background |
| `bg-surface-alt` | Alternate section background |
| `text-ink` | Primary body text |
| `text-muted` | Secondary / muted text |
| `border-line` | Border color |
| `font-heading` | Heading font |
| `font-body` | Body font |
| `rounded-brand` | Corner radius |

Neutral utilities (spacing, layout, flex/grid, shadows, `white`, `black`, `transparent`) are always allowed.

### 4. Scoped styles and scripts

- No `<style>` targeting `html`, `body`, `*`, or other global selectors.
- Scripts must be **inside the root element**, wrapped in an IIFE, and only query within `document.currentScript.closest('[data-block]')`:

```html
<section data-block="header">
  <!-- markup -->
  <script>
    (function() {
      var root = document.currentScript.closest('[data-block]');
      // only touch elements inside root
    })();
  </script>
</section>
```

### 5. Mustache placeholders

Editable content uses Mustache `{{variable}}` syntax. Every placeholder **must** be declared in `block.json`; every declared field **must** be used in `block.html`.

Use only double-brace `{{ }}` (HTML-escaped). Triple-brace `{{{ }}}` is **rejected**.

Lists use:
```html
{{#links}}<a href="{{href}}">{{label}}</a>{{/links}}
```

### 6. Responsive

Must work at 375 px (mobile), 768 px (tablet), and 1280 px (desktop). Use Tailwind responsive prefixes (`sm:`, `md:`, `lg:`). Mobile navigation must work (use `<details>` toggle or a scoped script).

### 7. No external requests

Forbidden:
- External `<script src="…">` (CDN scripts)
- `<iframe>`
- `<form action="https://…">` to external URLs
- Tracking pixels
- `eval`, `new Function`
- Inline event handlers: `onclick=`, `onload=`, etc.
- `javascript:` URLs
- `fetch`, `XMLHttpRequest`, `WebSocket` in scripts

Google Fonts are handled by the **theme system**, not by the block.

### 8. Accessibility

- Use semantic HTML elements (`<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`, etc.)
- All images must have `alt` attributes (using an `alt` field in `block.json`)
- Visible focus states for interactive elements
- Sufficient color contrast with the default theme

---

## `block.json` Schema

```json
{
  "standard": "1.0",
  "name": "My Block Name",
  "slot": "hero",
  "runtime": "html",
  "description": "One-line description",
  "tags": ["saas", "dark"],
  "fields": [
    {
      "key": "headline",
      "label": "Headline",
      "type": "text",
      "default": "Build something great"
    },
    {
      "key": "links",
      "label": "Navigation links",
      "type": "list",
      "max": 6,
      "item": [
        { "key": "label", "label": "Label", "type": "text" },
        { "key": "href", "label": "URL", "type": "url" }
      ],
      "default": [{ "label": "Features", "href": "#features" }]
    }
  ]
}
```

### Field types

| Type | Description |
|---|---|
| `text` | Single-line text |
| `textarea` | Multi-line text |
| `url` | URL — only `http:`, `https:`, `mailto:`, `tel:`, `#anchor`, relative paths allowed |
| `image` | Object with `src` (URL) and `alt` (text) |
| `boolean` | Checkbox |
| `select` | Dropdown with `options: [{ value, label }]` |
| `color` | Hex color picker |
| `list` | Repeatable group of fields with `item` array and optional `max` |

---

## Rendering

Blocks are rendered server-side using Mustache with HTML escaping always enabled. Theme variables are injected via CSS custom properties and Tailwind's `@theme inline` directive, so theme changes update instantly without re-rendering the HTML.

See `src/lib/blocks/render.ts` for the implementation.
