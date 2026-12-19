import { describe, it, expect } from "vitest";
import {
  applyVisualOverrides,
  buildVisualCss,
  extractVisualOverrides,
} from "@/lib/visual-editor/css";
import { getStyleGroups, isVisualEditableHtmlPath } from "@/lib/visual-editor/schema";
import {
  injectVisualEditorBridge,
  VISUAL_EDITOR_MESSAGE_SOURCE,
} from "@/lib/visual-editor/bridge-script";
import {
  applyStoredVisualTextOverrides,
  applyVisualTextOverrides,
  bakeVisualTextOverrides,
  extractVisualTextOverrides,
  hasVisualTextOverrides,
} from "@/lib/visual-editor/text";
import { renderResolvedSection } from "@/lib/sites/render-page";
import { extractHtmlFragment } from "@/lib/preview/item-fragment";

describe("visual editor style overrides", () => {
  const html = `<section class="hero">\n  <a href="#" class="btn">Get started</a>\n</section>`;

  it("writes an override block into the HTML and extracts it again", () => {
    const rules = [
      {
        selector: "body > section:nth-of-type(1) > a:nth-of-type(1)",
        styles: {
          "background-color": "#ff0000",
          "border-radius": "999px",
        },
      },
    ];
    const applied = applyVisualOverrides(html, rules);
    expect("html" in applied).toBe(true);
    if (!("html" in applied)) return;

    expect(applied.html).toContain('<style data-bs-visual="1">');
    expect(applied.html).toContain("background-color: #ff0000 !important;");
    expect(applied.html).toContain("border-radius: 999px !important;");
    expect(extractVisualOverrides(applied.html)).toEqual(rules);

    const replaced = applyVisualOverrides(applied.html, [
      { selector: "body", styles: { color: "#111111" } },
    ]);
    expect("html" in replaced).toBe(true);
    if (!("html" in replaced)) return;
    expect(replaced.html.match(/data-bs-visual/g)?.length).toBe(1);
    expect(replaced.html).toContain("color: #111111 !important;");
    expect(replaced.html).not.toContain("border-radius: 999px");
  });

  it("removes the override block when all changes are reset", () => {
    const applied = applyVisualOverrides(html, [
      { selector: "body", styles: { color: "#111111" } },
    ]);
    if (!("html" in applied)) throw new Error("unexpected error");
    const reset = applyVisualOverrides(applied.html, []);
    expect("html" in reset).toBe(true);
    if (!("html" in reset)) return;
    expect(reset.html).not.toContain("data-bs-visual");
    expect(reset.html).toContain(html);
  });

  it("leaves original HTML untouched when there is nothing to change", () => {
    expect(applyVisualOverrides(html, [])).toEqual({ html });
  });

  it("rejects unsafe selectors, unsupported properties and bad values", () => {
    expect(
      applyVisualOverrides(html, [{ selector: "body { color: red }", styles: { color: "#000" } }]),
    ).toEqual({ error: "Invalid element selector." });
    expect(
      applyVisualOverrides(html, [{ selector: "body", styles: { position: "fixed" } }]),
    ).toEqual({ error: "Unsupported style setting: position" });
    expect(
      applyVisualOverrides(html, [{ selector: "body", styles: { color: "red; background: blue" } }]),
    ).toEqual({ error: "Style value contains unsupported characters." });
    expect(
      applyVisualOverrides(html, [
        { selector: "body", styles: { "background-color": "url(https://evil.test/x)" } },
      ]),
    ).toEqual({ error: "Style value contains unsupported characters." });
  });

  it("ignores invalid rules found inside existing blocks", () => {
    const extracted = extractVisualOverrides(
      `<style data-bs-visual="1">body { position: fixed; color: #123456 !important; }</style>`,
    );
    expect(extracted).toEqual([{ selector: "body", styles: { color: "#123456" } }]);
  });
});

describe("visual editor schema", () => {
  it("shows button settings such as background, text color and border radius", () => {
    const groups = getStyleGroups("button");
    const properties = groups.flatMap((group) =>
      group.controls.flatMap((control) =>
        control.kind === "spacing"
          ? [`${control.propertyPrefix}-top`]
          : [control.property],
      ),
    );
    expect(properties).toContain("background-color");
    expect(properties).toContain("color");
    expect(properties).toContain("border-radius");
    expect(properties).toContain("padding-top");
    expect(properties).toContain("font-size");
  });

  it("also provides settings for sections, headings, text and images", () => {
    for (const kind of ["section", "container", "heading", "text", "image"] as const) {
      const groups = getStyleGroups(kind);
      expect(groups.length, kind).toBeGreaterThan(0);
      expect(groups.some((group) => group.controls.length > 0), kind).toBe(true);
    }
  });

  it("only targets the preview HTML files for visual overrides", () => {
    expect(isVisualEditableHtmlPath("block.html")).toBe(true);
    expect(isVisualEditableHtmlPath("index.html")).toBe(true);
    expect(isVisualEditableHtmlPath("styles.css")).toBe(false);
    expect(isVisualEditableHtmlPath("partials/header.html")).toBe(false);
  });
});

describe("visual editor bridge injection", () => {
  it("injects the bridge before the closing body and produces valid JavaScript", () => {
    const doc = "<!doctype html><html><body><button>Go</button></body></html>";
    const withBridge = injectVisualEditorBridge(doc);
    expect(withBridge.indexOf("data-bs-visual-bridge")).toBeGreaterThan(-1);
    expect(withBridge.indexOf("data-bs-visual-bridge")).toBeLessThan(
      withBridge.lastIndexOf("</body>"),
    );
    const match = withBridge.match(/<script data-bs-visual-bridge>([\s\S]*?)<\/script>/);
    expect(match?.[1]).toBeTruthy();
    expect(() => new Function(match?.[1] ?? "")).not.toThrow();
    expect(match?.[1]).toContain(VISUAL_EDITOR_MESSAGE_SOURCE);
  });

  it("builds CSS rules with important overrides", () => {
    expect(buildVisualCss([{ selector: "body", styles: { color: "#fff" } }])).toBe(
      "body {\n  color: #fff !important;\n}",
    );
  });

  it("includes text override support in the generated bridge script", () => {
    const doc = "<!doctype html><html><body><h1>Hello</h1></body></html>";
    const withBridge = injectVisualEditorBridge(doc);
    const script = withBridge.match(/<script data-bs-visual-bridge>([\s\S]*?)<\/script>/)?.[1] ?? "";
    expect(script).toContain("set-text-overrides");
    expect(script).toContain("applyTextRules");
    expect(script).toContain("canEditText");
    expect(() => new Function(script)).not.toThrow();
  });
});

describe("visual editor text overrides", () => {
  it("stores and extracts selector-based text edits", () => {
    const rules = [
      {
        selector: "body > section:nth-of-type(1) > h1:nth-of-type(1)",
        text: "Welcome to my shop",
      },
      { selector: "#cta", text: "Buy now" },
    ];
    const applied = applyVisualTextOverrides("<section><h1>{{title}}</h1></section>", rules);
    expect("html" in applied).toBe(true);
    if (!("html" in applied)) return;

    expect(applied.html).toContain('data-bs-visual-text="1"');
    expect(extractVisualTextOverrides(applied.html)).toEqual(rules);
    expect(hasVisualTextOverrides(applied.html)).toBe(true);
  });

  it("escapes script-breaking and Mustache-like text in saved data", () => {
    const rules = [
      {
        selector: "body > h1:nth-of-type(1)",
        text: 'Use {{name}} & </script><b>bold</b> "quoted"',
      },
    ];
    const applied = applyVisualTextOverrides("<h1>Original</h1>", rules);
    if (!("html" in applied)) throw new Error("unexpected error");

    // Mustache must not see tags in the serialized override block.
    expect(applied.html).not.toContain("{{name}}");
    expect(applied.html).not.toContain("</script><b>");
    expect(extractVisualTextOverrides(applied.html)).toEqual(rules);
  });

  it("removes the text override block when all text edits are reset", () => {
    const applied = applyVisualTextOverrides("<h1>Original</h1>", [
      { selector: "body > h1:nth-of-type(1)", text: "Changed" },
    ]);
    if (!("html" in applied)) throw new Error("unexpected error");
    const reset = applyVisualTextOverrides(applied.html, []);
    expect("html" in reset).toBe(true);
    if (!("html" in reset)) return;
    expect(reset.html).not.toContain("data-bs-visual-text");
    expect(reset.html).toContain("<h1>Original</h1>");
  });

  it("ignores invalid text rules embedded in the template", () => {
    const html =
      '<h1>Original</h1><script type="application/json" data-bs-visual-text="1">' +
      JSON.stringify([{ selector: "body { color: red }", text: "Bad" }, { selector: "#ok", text: 5 }]) +
      "</script>";
    expect(extractVisualTextOverrides(html)).toEqual([]);
  });

  it("applies saved text edits to the rendered document", () => {
    const rules = [
      {
        selector: "body > section:nth-of-type(1) > a:nth-of-type(1)",
        text: "Start free trial",
      },
    ];
    const template = `<body><section><a href="#"><svg><path d="M0 0"></path></svg><span>Get started</span></a></section></body>`;
    const withRules = applyVisualTextOverrides(template, rules);
    if (!("html" in withRules)) throw new Error("unexpected error");

    const rendered = applyStoredVisualTextOverrides(withRules.html);
    expect(rendered).toContain("<span>Start free trial</span>");
    expect(rendered).toContain("<svg><path");
    expect(rendered).not.toContain("Get started");
  });

  it("replaces all visible text inside an element while keeping markup", () => {
    const template = "<body><h1>Hello <em>world</em>!</h1></body>";
    const rules = [{ selector: "body > h1:nth-of-type(1)", text: "A brand new heading" }];
    const withRules = applyVisualTextOverrides(template, rules);
    if (!("html" in withRules)) throw new Error("unexpected error");
    const rendered = applyStoredVisualTextOverrides(withRules.html);
    expect(rendered).toContain("A brand new heading");
    expect(rendered).toContain("<em></em>");
    expect(rendered).not.toContain("world");
    expect(rendered).not.toContain("Hello");
  });

  it("supports fragments without a body tag and id-based selectors", () => {
    const fragmentRules = [
      { selector: "body > section:nth-of-type(1) > h2:nth-of-type(1)", text: "New title" },
    ];
    const fragment = applyVisualTextOverrides("<section><h2>Old title</h2></section>", fragmentRules);
    if (!("html" in fragment)) throw new Error("unexpected error");
    expect(applyStoredVisualTextOverrides(fragment.html)).toContain("<h2>New title</h2>");

    const idRules = [{ selector: "#hero-title", text: "Hello there" }];
    const withId = applyVisualTextOverrides(
      '<body><h1 id="hero-title">Old heading</h1></body>',
      idRules,
    );
    if (!("html" in withId)) throw new Error("unexpected error");
    expect(applyStoredVisualTextOverrides(withId.html)).toContain(">Hello there</h1>");
  });

  it("bakes text edits into downloaded HTML and removes the rule block", () => {
    const saved = `<!doctype html><html><body>
<section><h1>Old heading</h1><p>Old paragraph</p></section>
</body></html>
<script type="application/json" data-bs-visual-text="1">
[{"selector":"body > section:nth-of-type(1) > h1:nth-of-type(1)","text":"New & improved heading"}]
</script>`;
    const baked = bakeVisualTextOverrides(saved);
    expect(baked).toContain("<h1>New &amp; improved heading</h1>");
    expect(baked).not.toContain("Old heading");
    expect(baked).not.toContain("data-bs-visual-text");
  });

  it("leaves HTML without visual text edits untouched", () => {
    const html = "<!doctype html><html><body><h1>Plain</h1></body></html>";
    expect(bakeVisualTextOverrides(html)).toBe(html);
  });

  it("applies text edits when sections are rendered for a site", () => {
    const rules = [
      {
        selector: "body > section:nth-of-type(1) > h2:nth-of-type(1)",
        text: "Edited section title",
      },
    ];
    const template = applyVisualTextOverrides(
      '<section><h2>{{title}}</h2></section>',
      rules,
    );
    if (!("html" in template)) throw new Error("unexpected error");

    const rendered = renderResolvedSection({
      id: "hero",
      html: template.html,
      blockJson: {
        fields: [{ key: "title", label: "Title", type: "text", default: "Original title" }],
      } as never,
      content: {},
      hidden: false,
    });
    expect(rendered).toContain("<h2>Edited section title</h2>");
    expect(rendered).not.toContain("Original title");
  });

  it("keeps saved text edits when a full template becomes a site section", () => {
    const savedDoc = `<!doctype html>
<html>
<head><title>Hero</title></head>
<body><section><h2>{{title}}</h2></section></body>
</html>`;
    const withRule = applyVisualTextOverrides(savedDoc, [
      {
        selector: "body > section:nth-of-type(1) > h2:nth-of-type(1)",
        text: "Edited in site export",
      },
    ]);
    if (!("html" in withRule)) throw new Error("unexpected error");

    const fragment = extractHtmlFragment(withRule.html);
    const rendered = renderResolvedSection({
      id: "hero",
      html: fragment,
      blockJson: {
        fields: [{ key: "title", label: "Title", type: "text", default: "Original title" }],
      } as never,
      content: {},
      hidden: false,
    });
    expect(rendered).toContain("<h2>Edited in site export</h2>");
    expect(rendered).not.toContain("Original title");
  });
});

describe("site-scoped visual overrides", () => {
  const sectionSelector = ":scope > section:nth-of-type(1) > a:nth-of-type(1)";

  it("applies style and text edits scoped to one site section", () => {
    const rendered = renderResolvedSection({
      id: "section-0",
      html: '<section class="hero"><h1>Original title</h1><a class="btn">Old CTA</a></section>',
      blockJson: null,
      content: {},
      hidden: false,
      visual: {
        styles: [
          {
            selector: sectionSelector,
            styles: {
              "background-color": "#123456",
              "border-radius": "8px",
            },
          },
        ],
        texts: [{ selector: sectionSelector, text: "Start now" }],
      },
    });

    expect(rendered).toContain('<section class="hero" data-bs-section="section-0">');
    expect(rendered).toContain('<a class="btn">Start now</a>');
    expect(rendered).not.toContain("Old CTA");
    expect(rendered).toContain('<style data-bs-site-visual="1">');
    expect(rendered).toContain('[data-bs-section="section-0"] > a:nth-of-type(1)');
    expect(rendered).toContain("background-color: #123456 !important;");
    expect(rendered).toContain("border-radius: 8px !important;");
    expect(rendered).not.toContain(":scope");
  });

  it("scopes template-saved visual overrides alongside site edits", () => {
    const templateWithStyles = applyVisualOverrides(
      '<section class="hero"><a class="btn">Old CTA</a></section>',
      [
        {
          selector: "body > section:nth-of-type(1) > a:nth-of-type(1)",
          styles: {
            color: "#111111",
            "background-color": "#aaaaaa",
          },
        },
      ],
    );
    if (!("html" in templateWithStyles)) throw new Error("unexpected error");

    const rendered = renderResolvedSection({
      id: "section-0",
      html: templateWithStyles.html,
      blockJson: null,
      content: {},
      hidden: false,
      visual: {
        styles: [
          {
            selector: sectionSelector,
            styles: { "background-color": "#bbbbbb" },
          },
        ],
        texts: [{ selector: sectionSelector, text: "Site CTA" }],
      },
    });

    const css = rendered.match(/<style data-bs-site-visual="1">([\s\S]*?)<\/style>/)?.[1] ?? "";
    expect(css).not.toContain("body >");
    expect(css).toContain('[data-bs-section="section-0"]');
    expect(css).toContain("color: #111111 !important;");
    expect(css.indexOf("#bbbbbb")).toBeGreaterThan(css.indexOf("#aaaaaa"));
    expect(rendered).toContain('<a class="btn">Site CTA</a>');
    expect(rendered).not.toContain('data-bs-visual="1"');
  });

  it("does not alter a section that has no site visuals", () => {
    const input = '<section class="hero"><a class="btn">Old CTA</a></section>';
    const rendered = renderResolvedSection({
      id: "section-0",
      html: input,
      blockJson: null,
      content: {},
      hidden: false,
    });
    expect(rendered).toBe(input);
    expect(rendered).not.toContain("data-bs-section");
  });
});
