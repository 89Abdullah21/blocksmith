import { describe, it, expect } from "vitest";
import { extractHtmlFragment } from "@/lib/preview/item-fragment";
import { renderPage, resolveSiteSections } from "@/lib/sites/render-page";
import { DEFAULT_THEME } from "@/lib/constants";
import type { SiteSection, SiteTheme, BlockJson } from "@/types/database";

const FULL_DOCUMENT = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Hero</title>
  <link rel="stylesheet" href="styles.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <style>.hero { color: red; }</style>
  <script>window.heroReady = true;</script>
</head>
<body>
  <section class="hero"><h1>{{title}}</h1></section>
</body>
</html>`;

function section(overrides: Partial<SiteSection> = {}): SiteSection {
  return {
    id: "section-0",
    slot: "hero",
    itemId: "11111111-1111-4111-8111-111111111111",
    versionId: "22222222-2222-4222-8222-222222222222",
    hidden: false,
    content: {},
    ...overrides,
  };
}

const BLOCK_JSON: BlockJson = {
  standard: "1.0",
  name: "Hero",
  slot: "hero",
  runtime: "html",
  description: "Hero block",
  tags: [],
  fields: [{ key: "title", label: "Title", type: "text", default: "Hello" }],
};

describe("extractHtmlFragment", () => {
  it("keeps head styles and scripts but drops the document wrapper", () => {
    const fragment = extractHtmlFragment(FULL_DOCUMENT);
    expect(fragment).toContain("<style>.hero { color: red; }</style>");
    expect(fragment).toContain("<script>window.heroReady = true;</script>");
    expect(fragment).toContain('<section class="hero"><h1>{{title}}</h1></section>');
    expect(fragment).not.toContain("<html");
    expect(fragment).not.toContain("<title>");
  });

  it("keeps stylesheet links and ignores other head links", () => {
    const fragment = extractHtmlFragment(FULL_DOCUMENT);
    expect(fragment).toContain('href="styles.css"');
    expect(fragment).not.toContain("preconnect");
  });

  it("falls back to the whole input when there is no body", () => {
    const fragment = extractHtmlFragment('<section class="solo">Solo</section>');
    expect(fragment).toBe('<section class="solo">Solo</section>');
  });

  it("keeps visual editor style and text blocks appended after the document", () => {
    const saved = `${FULL_DOCUMENT}
<style data-bs-visual="1">
.hero { color: blue !important; }
</style>
<script type="application/json" data-bs-visual-text="1">
[{"selector":"body > section:nth-of-type(1) > h1:nth-of-type(1)","text":"Saved text"}]
</script>`;
    const fragment = extractHtmlFragment(saved);
    expect(fragment).toContain('data-bs-visual="1"');
    expect(fragment).toContain('data-bs-visual-text="1"');
    expect(fragment).toContain("Saved text");
    expect(fragment).not.toContain("<html");
  });
});

describe("resolveSiteSections with library fragments", () => {
  it("inserts raw fragments without Mustache rendering", () => {
    const fragments = {
      "22222222-2222-4222-8222-222222222222": {
        html: '<section class="hero"><h1>{{title}}</h1></section>',
        blockJson: null,
      },
    };
    const resolved = resolveSiteSections([section()], fragments);
    expect(resolved[0]?.raw).toBe(true);

    const html = renderPage(DEFAULT_THEME as SiteTheme, resolved, { mode: "preview" });
    expect(html).toContain('<section class="hero"><h1>{{title}}</h1></section>');
  });

  it("uses block fields when the template declares an editable schema", () => {
    const fragments = {
      "22222222-2222-4222-8222-222222222222": {
        html: "<h1>{{title}}</h1>",
        blockJson: BLOCK_JSON,
      },
    };
    const resolved = resolveSiteSections(
      [section({ content: { title: "From the composer" } })],
      fragments,
    );
    expect(resolved[0]?.raw).toBe(false);

    const html = renderPage(DEFAULT_THEME as SiteTheme, resolved, { mode: "preview" });
    expect(html).toContain("From the composer");
  });

  it("omits hidden sections from the rendered page", () => {
    const fragments = {
      "22222222-2222-4222-8222-222222222222": {
        html: '<section class="hidden-marker">Hidden</section>',
        blockJson: null,
      },
    };
    const resolved = resolveSiteSections([section({ hidden: true })], fragments);
    const html = renderPage(DEFAULT_THEME as SiteTheme, resolved, { mode: "preview" });
    expect(html).not.toContain("hidden-marker");
  });

  it("renders site-scoped visual style and text overrides in the preview", () => {
    const versionId = "22222222-2222-4222-8222-222222222222";
    const fragments = {
      [versionId]: {
        html: '<section class="hero"><h1>Original title</h1><a class="btn">Old CTA</a></section>',
        blockJson: null,
      },
    };
    const renderedSection = section({
      id: "section-0",
      visual: {
        styles: [
          {
            selector: ":scope > section:nth-of-type(1) > a:nth-of-type(1)",
            styles: { "background-color": "#123456" },
          },
        ],
        texts: [
          {
            selector: ":scope > section:nth-of-type(1) > a:nth-of-type(1)",
            text: "Preview CTA",
          },
        ],
      },
    });
    const resolved = resolveSiteSections([renderedSection], fragments);
    const html = renderPage(DEFAULT_THEME as SiteTheme, resolved, { mode: "preview" });

    expect(html).toContain('<div data-section-id="section-0">');
    expect(html).toContain('<section class="hero" data-bs-section="section-0">');
    expect(html).toContain('<a class="btn">Preview CTA</a>');
    expect(html).not.toContain("Old CTA");
    expect(html).toContain('[data-bs-section="section-0"] > a:nth-of-type(1)');
    expect(html).toContain("background-color: #123456 !important;");
  });
});
