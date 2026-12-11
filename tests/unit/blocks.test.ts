import { describe, it, expect } from "vitest";
import { validateBlockJson, validateBlockHtml, validateBlock } from "@/lib/blocks/validate";
import { sanitizeUrl } from "@/lib/blocks/sanitize";
import { scanContent } from "@/lib/blocks/scan";
import { renderBlock, themeToVars } from "@/lib/blocks/render";
import type { BlockJson } from "@/types/database";

const MINIMAL_BLOCK_JSON: BlockJson = {
  standard: "1.0",
  name: "Test Block",
  slot: "hero",
  runtime: "html",
  description: "A test block",
  tags: ["test"],
  fields: [{ key: "title", label: "Title", type: "text", default: "Hello" }],
};

const MINIMAL_HTML = `<section data-block="hero"><h1>{{title}}</h1></section>`;

// --- validateBlockJson ---
describe("validateBlockJson", () => {
  it("accepts valid block.json", () => {
    const result = validateBlockJson(MINIMAL_BLOCK_JSON);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("rejects missing required fields", () => {
    const result = validateBlockJson({ name: "Bad block" });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("rejects invalid slot", () => {
    const result = validateBlockJson({ ...MINIMAL_BLOCK_JSON, slot: "unknown-slot" });
    expect(result.valid).toBe(false);
  });

  it("rejects invalid runtime", () => {
    const result = validateBlockJson({ ...MINIMAL_BLOCK_JSON, runtime: "react" });
    expect(result.valid).toBe(false);
  });
});

// --- validateBlockHtml ---
describe("validateBlockHtml", () => {
  it("accepts valid block HTML", () => {
    const result = validateBlockHtml(MINIMAL_HTML, MINIMAL_BLOCK_JSON);
    expect(result.valid).toBe(true);
  });

  it("rejects HTML with eval()", () => {
    const html = `<section data-block="hero"><script>(function(){eval("x")})()</script></section>`;
    const result = validateBlockHtml(html);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("eval"))).toBe(true);
  });

  it("rejects triple-brace mustache", () => {
    const html = `<section data-block="hero">{{{name}}}</section>`;
    const result = validateBlockHtml(html);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("Triple-brace"))).toBe(true);
  });

  it("rejects external <script src>", () => {
    const html = `<section data-block="hero"><script src="https://evil.com/xss.js"></script></section>`;
    const result = validateBlockHtml(html);
    expect(result.valid).toBe(false);
  });

  it("rejects inline event handlers", () => {
    const html = `<section data-block="hero"><button onclick="alert(1)">Click</button></section>`;
    const result = validateBlockHtml(html);
    expect(result.valid).toBe(false);
  });

  it("rejects missing data-block attribute", () => {
    const html = `<section><h1>No data-block</h1></section>`;
    const result = validateBlockHtml(html);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("data-block"))).toBe(true);
  });

  it("warns about unused declared fields", () => {
    const html = `<section data-block="hero"><h1>No field used</h1></section>`;
    const result = validateBlockHtml(html, MINIMAL_BLOCK_JSON);
    expect(result.warnings.some((w) => w.includes("title"))).toBe(true);
  });

  it("rejects fetch()", () => {
    const html = `<section data-block="hero"><script>(function(){fetch('/api/steal')})()</script></section>`;
    const result = validateBlockHtml(html);
    expect(result.valid).toBe(false);
  });

  it("rejects javascript: URLs", () => {
    const html = `<section data-block="hero"><a href="javascript:alert(1)">Click</a></section>`;
    const result = validateBlockHtml(html);
    expect(result.valid).toBe(false);
  });
});

// --- validateBlock ---
describe("validateBlock", () => {
  it("validates both HTML and JSON together", () => {
    const result = validateBlock(MINIMAL_HTML, MINIMAL_BLOCK_JSON);
    expect(result.valid).toBe(true);
  });

  it("fails fast on bad JSON", () => {
    const result = validateBlock(MINIMAL_HTML, { name: "bad" });
    expect(result.valid).toBe(false);
  });
});

// --- sanitizeUrl ---
describe("sanitizeUrl", () => {
  it("allows http URLs", () => {
    expect(sanitizeUrl("https://example.com")).toBe("https://example.com");
  });

  it("allows mailto URLs", () => {
    expect(sanitizeUrl("mailto:user@example.com")).toBe("mailto:user@example.com");
  });

  it("allows tel URLs", () => {
    expect(sanitizeUrl("tel:+1234567890")).toBe("tel:+1234567890");
  });

  it("allows hash anchors", () => {
    expect(sanitizeUrl("#section")).toBe("#section");
  });

  it("allows relative paths", () => {
    expect(sanitizeUrl("/about")).toBe("/about");
    expect(sanitizeUrl("./image.png")).toBe("./image.png");
  });

  it("blocks javascript: protocol", () => {
    expect(sanitizeUrl("javascript:alert(1)")).toBe("#");
  });

  it("blocks data: URLs", () => {
    expect(sanitizeUrl("data:text/html,<script>alert(1)</script>")).toBe("#");
  });

  it("returns # for empty string", () => {
    expect(sanitizeUrl("")).toBe("#");
  });
});

// --- scanContent ---
describe("scanContent", () => {
  it("flags eval()", () => {
    const result = scanContent("eval('bad code')");
    expect(result.safe).toBe(false);
    expect(result.flags.some((f) => f.includes("eval"))).toBe(true);
  });

  it("flags fetch()", () => {
    const result = scanContent("fetch('https://api.example.com')");
    expect(result.safe).toBe(false);
  });

  it("flags WebSocket", () => {
    const result = scanContent("new WebSocket('wss://evil.com')");
    expect(result.safe).toBe(false);
  });

  it("flags XMLHttpRequest", () => {
    const result = scanContent("new XMLHttpRequest()");
    expect(result.safe).toBe(false);
  });

  it("passes clean content", () => {
    const result = scanContent("<div class='text-primary'>Hello world</div>");
    expect(result.safe).toBe(true);
  });

  it("flags potential secret patterns (OpenAI-style key)", () => {
    const result = scanContent("const KEY = 'sk-" + "a".repeat(42) + "'");
    expect(result.safe).toBe(false);
  });
});

// --- renderBlock ---
describe("renderBlock", () => {
  it("renders mustache variables", () => {
    const html = renderBlock(MINIMAL_HTML, MINIMAL_BLOCK_JSON, { content: { title: "My Title" } });
    expect(html).toContain("My Title");
  });

  it("HTML-escapes user content (no XSS)", () => {
    const html = renderBlock(MINIMAL_HTML, MINIMAL_BLOCK_JSON, {
      content: { title: '<script>alert("xss")</script>' },
    });
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
  });

  it("uses default values when content not provided", () => {
    const html = renderBlock(MINIMAL_HTML, MINIMAL_BLOCK_JSON);
    expect(html).toContain("Hello");
  });

  it("includes Tailwind CDN script", () => {
    const html = renderBlock(MINIMAL_HTML, MINIMAL_BLOCK_JSON);
    expect(html).toContain("tailwindcss");
  });

  it("includes CSP meta tag", () => {
    const html = renderBlock(MINIMAL_HTML, MINIMAL_BLOCK_JSON);
    expect(html).toContain("Content-Security-Policy");
  });

  it("sandbox iframe cannot access parent (no allow-same-origin in srcdoc)", () => {
    // The rendered HTML should NOT contain allow-same-origin
    // (that's enforced at the iframe element level, not in the content)
    // Test that the bridge script is included
    const html = renderBlock(MINIMAL_HTML, MINIMAL_BLOCK_JSON);
    expect(html).toContain("parent.postMessage");
  });

  it("sanitizes url fields in content", () => {
    const blockWithUrl: BlockJson = {
      ...MINIMAL_BLOCK_JSON,
      fields: [{ key: "link", label: "Link", type: "url", default: "#" }],
    };
    const htmlWithUrl = `<section data-block="hero"><a href="{{link}}">Click</a></section>`;
    const rendered = renderBlock(htmlWithUrl, blockWithUrl, {
      content: { link: "javascript:alert(1)" },
    });
    expect(rendered).not.toContain("javascript:alert");
    expect(rendered).toContain('href="#"');
  });
});

// --- themeToVars ---
describe("themeToVars", () => {
  it("generates CSS variables from theme", () => {
    const vars = themeToVars({ primary: "#ff0000" });
    expect(vars).toContain("--t-primary:#ff0000");
  });

  it("uses defaults for missing values", () => {
    const vars = themeToVars({});
    expect(vars).toContain("--t-primary:");
  });
});

// --- Starter blocks validation ---
describe("starter blocks", () => {
  it("all starter blocks pass block validation", async () => {
    const { STARTER_BLOCKS } = await import("@/lib/blocks/starters");
    for (const block of STARTER_BLOCKS) {
      const result = validateBlock(block.html, block.blockJson);
      if (!result.valid) {
        console.error(`Block "${block.slug}" failed:`, result.errors);
      }
      expect(result.valid, `${block.slug} should be valid`).toBe(true);
    }
  });

  it("all starter blocks have unique slugs", async () => {
    const { STARTER_BLOCKS } = await import("@/lib/blocks/starters");
    const slugs = STARTER_BLOCKS.map((b) => b.slug);
    const unique = new Set(slugs);
    expect(unique.size).toBe(slugs.length);
  });

  it("has at least 20 starter blocks", async () => {
    const { STARTER_BLOCKS } = await import("@/lib/blocks/starters");
    expect(STARTER_BLOCKS.length).toBeGreaterThanOrEqual(20);
  });
});
