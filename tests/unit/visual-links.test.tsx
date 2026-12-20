import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LinkEditor } from "@/components/preview/link-editor";
import { renderPage, renderResolvedSection } from "@/lib/sites/render-page";
import { buildSiteExport } from "@/lib/sites/export";
import { sanitizeSiteVisualOverrides } from "@/lib/sites/visual";
import { DEFAULT_THEME } from "@/lib/constants";
import { applyVisualLinkRules, normalizeLinkHref } from "@/lib/visual-editor/links";
import { withLink } from "@/lib/visual-editor/overrides";
import type { VisualLinkRule, VisualSelectedElement } from "@/lib/visual-editor/types";

const P = ":scope > section:nth-of-type(1) > p:nth-of-type(1)";

function link(overrides: Partial<VisualLinkRule>): VisualLinkRule {
  return {
    selector: P,
    text: "",
    occurrence: 0,
    href: "https://example.com",
    newTab: false,
    ...overrides,
  };
}

function parse(html: string) {
  const host = document.createElement("div");
  host.innerHTML = html;
  return host;
}

describe("link addresses", () => {
  it("completes and accepts external and internal addresses", () => {
    expect(normalizeLinkHref("example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(normalizeLinkHref("http://x.io")).toBe("http://x.io");
    expect(normalizeLinkHref("me@example.com")).toBe("mailto:me@example.com");
    expect(normalizeLinkHref("/about")).toBe("/about");
    expect(normalizeLinkHref("#contact")).toBe("#contact");
  });

  it("rejects script and malformed addresses", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.com", "", "#", "a b"]) {
      expect(normalizeLinkHref(bad)).toBeNull();
    }
    expect(
      sanitizeSiteVisualOverrides({ links: [link({ href: "javascript:alert(1)" })] }),
    ).toHaveProperty("error");
  });
});

describe("writing links into HTML", () => {
  it("links only the chosen occurrence of a phrase", () => {
    const html = applyVisualLinkRules("<section><p>one two one</p></section>", [
      link({ text: "one", occurrence: 1, newTab: true }),
    ]);
    const anchor = parse(html).querySelector("a")!;
    expect(anchor.textContent).toBe("one");
    expect(anchor.parentElement!.previousSibling!.textContent).toBe("one two ");
    expect(anchor.getAttribute("target")).toBe("_blank");
    expect(anchor.getAttribute("rel")).toContain("noopener");
  });

  it("matches entities and line breaks, and skips existing links and attributes", () => {
    const html = applyVisualLinkRules(
      '<section><p title="Fish & chips"><a href="/x">Fish &amp; chips</a> or Fish &amp;\n  chips</p></section>',
      [link({ text: "Fish & chips" })],
    );
    const anchors = parse(html).querySelectorAll("a");
    expect(anchors).toHaveLength(2);
    expect(anchors[0]!.getAttribute("href")).toBe("/x");
    expect(anchors[1]!.getAttribute("href")).toBe("https://example.com");
  });

  it("supports several links in one text and a link on the whole text", () => {
    const html = "<section><p>Read the docs or <b>call</b> us</p></section>";
    const two = parse(
      applyVisualLinkRules(html, [
        link({ text: "docs", href: "/docs" }),
        link({ text: "call", href: "tel:123" }),
      ]),
    );
    expect([...two.querySelectorAll("a")].map((a) => a.textContent)).toEqual(["docs", "call"]);
    const whole = parse(applyVisualLinkRules(html, [link({})]));
    expect([...whole.querySelectorAll("a")].map((a) => a.textContent).join("|")).toBe(
      "Read the docs or|call|us",
    );
    expect(whole.textContent).toBe("Read the docs or call us");
  });

  it("sets the address of existing links and buttons safely", () => {
    const html = '<section><a class="b" href="#" data-x="a href=q">Go</a><button>Buy</button></section>';
    const out = parse(
      applyVisualLinkRules(html, [
        link({ selector: ":scope > section:nth-of-type(1) > a:nth-of-type(1)", href: "/go" }),
        link({
          selector: ":scope > section:nth-of-type(1) > button:nth-of-type(1)",
          href: "https://x.io/?a='\"><b>",
        }),
      ]),
    );
    expect(out.querySelector("a")!.getAttribute("href")).toBe("/go");
    expect(out.querySelector("a")!.getAttribute("data-x")).toBe("a href=q");
    expect(out.querySelector("a")!.className).toBe("b");
    expect(out.querySelector("button")!.getAttribute("onclick")).toContain(
      JSON.stringify("https://x.io/?a='\"><b>"),
    );
    expect(out.querySelector("b")).toBeNull();
  });

  it("links edited text and leaves sibling link styles on the right element", () => {
    const html = renderResolvedSection({
      id: "s",
      html: '<section><p>Old text <a class="keep">x</a></p></section>',
      blockJson: null,
      content: {},
      hidden: false,
      raw: true,
      visual: {
        styles: [{ selector: `${P} > a:nth-of-type(1)`, styles: { color: "red" } }],
        texts: [{ selector: P, text: "New words" }],
        links: [link({ text: "words" })],
      },
    });
    const host = parse(html);
    expect(host.querySelector("bs-link a")!.textContent).toBe("words");
    const selector = host.querySelector("style")!.textContent!.split("{")[0]!.trim();
    expect([...host.querySelectorAll(selector)].map((el) => el.className)).toEqual(["keep"]);
  });

  it("gives linked sections a jump target in the page and in the ZIP export", async () => {
    const visual = { styles: [], texts: [], links: [link({ text: "jump", href: "#site-b" })] };
    const base = { blockJson: null, content: {}, hidden: false, raw: true };
    const page = renderPage(
      DEFAULT_THEME as never,
      [
        { ...base, id: "a", html: "<section><p>jump</p></section>", visual },
        { ...base, id: "b", html: "<section>B</section>" },
      ],
      { mode: "export" },
    );
    expect(page.match(/id="site-/g)).toHaveLength(1);
    expect(page).toContain('href="#site-b"');

    const template = (html: string) => ({
      entryPath: "index.html",
      files: new Map([["index.html", new TextEncoder().encode(html)]]),
      manifest: [{ path: "index.html", mime: "text/html", size: 1 }],
      blockJson: null,
    });
    const section = { slot: "other", itemId: "i", hidden: false, content: {} };
    const bundle = await buildSiteExport({
      name: "T",
      theme: DEFAULT_THEME,
      sections: [
        { ...section, id: "a", versionId: "v1", visual },
        { ...section, id: "b", versionId: "v2" },
      ],
      templates: {
        v1: template("<section><p>jump</p></section>"),
        v2: template("<section>B</section>"),
      },
    } as never);
    const index = String(bundle.files.get("index.html"));
    expect(index).toContain('href="#site-b"');
    expect(index).toContain('<bs-anchor id="site-b"');
  });
});

describe("withLink", () => {
  it("lets whole-element and partial links replace each other", () => {
    const partial = withLink(withLink([], link({ text: "a" })), link({ text: "b" }));
    expect(partial).toHaveLength(2);
    const whole = withLink(partial, link({}));
    expect(whole).toEqual([link({})]);
    expect(withLink(whole, link({ text: "a" }))).toEqual([link({ text: "a" })]);
  });
});

describe("LinkEditor", () => {
  const selected: VisualSelectedElement = {
    selector: P,
    sectionId: "a",
    tag: "p",
    kind: "text",
    label: "p",
    text: "Read our docs today",
    canEditText: true,
    classes: "",
    ancestors: [],
    computed: {},
    linkMode: "text",
    linkText: "docs",
    linkOccurrence: 0,
  };
  const sections = [
    { id: "a", name: "Hero" },
    { id: "b", name: "Pricing" },
  ];

  it("links the highlighted words to a web address or a page section", () => {
    const onSave = vi.fn();
    render(
      <LinkEditor selected={selected} links={[]} sections={sections} onSave={onSave} onRemove={vi.fn()} />,
    );
    expect((screen.getByLabelText("Text to link") as HTMLInputElement).value).toBe("docs");
    fireEvent.click(screen.getByRole("button", { name: "Add link" }));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Link address"), { target: { value: "example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Add link" }));
    expect(onSave).toHaveBeenLastCalledWith(link({ text: "docs", href: "https://example.com" }));

    fireEvent.click(screen.getByRole("button", { name: "Page section" }));
    fireEvent.change(screen.getByLabelText("Section to link to"), { target: { value: "b" } });
    fireEvent.click(screen.getByRole("button", { name: "Add link" }));
    expect(onSave).toHaveBeenLastCalledWith(link({ text: "docs", href: "#site-b" }));
  });

  it("refuses text that is not in the element", () => {
    const onSave = vi.fn();
    render(
      <LinkEditor selected={selected} links={[]} sections={sections} onSave={onSave} onRemove={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText("Text to link"), { target: { value: "nope" } });
    fireEvent.change(screen.getByLabelText("Link address"), { target: { value: "/x" } });
    fireEvent.click(screen.getByRole("button", { name: "Add link" }));
    expect(onSave).not.toHaveBeenCalled();
  });
});
