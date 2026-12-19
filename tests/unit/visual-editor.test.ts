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
});
