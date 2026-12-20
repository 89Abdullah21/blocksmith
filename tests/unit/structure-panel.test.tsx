import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { StructurePanel } from "@/components/preview/structure-panel";
import {
  injectVisualEditorBridge,
  VISUAL_EDITOR_MESSAGE_SOURCE,
} from "@/lib/visual-editor/bridge-script";
import { renderResolvedSection } from "@/lib/sites/render-page";
import { withStyleOverride, withTextOverride } from "@/lib/visual-editor/overrides";
import type { VisualStructureNode } from "@/lib/visual-editor/types";

const button: VisualStructureNode = {
  selector: ":scope > section:nth-of-type(1) > div:nth-of-type(1) > a:nth-of-type(1)",
  sectionId: "s1",
  tag: "a",
  kind: "button",
  detail: "Get started",
  selectable: true,
  children: [],
};
const container: VisualStructureNode = {
  selector: ":scope > section:nth-of-type(1) > div:nth-of-type(1)",
  sectionId: "s1",
  tag: "div",
  kind: "container",
  detail: ".hero-inner",
  selectable: true,
  children: [button],
};
const tree: VisualStructureNode[] = [
  {
    selector: ":scope > section:nth-of-type(1)",
    sectionId: "s1",
    tag: "section",
    kind: "section",
    detail: ".hero",
    isSection: true,
    selectable: true,
    children: [container],
  },
];

describe("StructurePanel", () => {
  function setup(selected: VisualStructureNode | null = null) {
    const props = { onSelect: vi.fn(), onHover: vi.fn(), onClose: vi.fn() };
    const view = render(
      <StructurePanel nodes={tree} selected={selected} sectionNames={{ s1: "My hero" }} {...props} />,
    );
    return { ...props, ...view };
  }

  it("shows the section name and nested elements, and reports the clicked one", () => {
    const { onSelect } = setup();
    expect(screen.getByText("My hero")).toBeTruthy();
    expect(screen.queryByText("Get started")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Expand Container" }));
    fireEvent.click(screen.getByText("Get started"));
    expect(onSelect).toHaveBeenCalledWith(button);
  });

  it("reveals an element that was selected in the preview", () => {
    setup(button);
    expect(
      screen.getByText("Get started").closest("button")?.getAttribute("aria-current"),
    ).toBe("true");
  });

  it("expands and collapses everything, and closes", () => {
    const { onClose } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Expand all" }));
    expect(screen.getByText("Get started")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(screen.queryByText(".hero-inner")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close structure" }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("structure reported by the preview bridge", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("outlines real elements, skips style/script tags and groups multi-root sections", () => {
    document.body.innerHTML = `
      <div data-section-id="a"><style>.x{}</style><section class="hero"><h1>Hello</h1>
        <div class="row"><button>Buy</button></div></section></div>
      <div data-section-id="b"><header>Top</header><footer>End</footer><script></script></div>`;

    const posted: Array<{ type: string; nodes?: VisualStructureNode[] }> = [];
    vi.spyOn(window, "postMessage").mockImplementation(((message: never) => {
      posted.push(message);
    }) as never);

    const script = injectVisualEditorBridge("").match(/<script[^>]*>([\s\S]*)<\/script>/)![1]!;
    new Function(script)();
    const activate = new Event("message");
    Object.defineProperty(activate, "source", { value: window });
    Object.defineProperty(activate, "data", {
      value: { source: VISUAL_EDITOR_MESSAGE_SOURCE, type: "set-active", active: true },
    });
    window.dispatchEvent(activate);

    const nodes = posted.find((message) => message.type === "structure")!.nodes!;
    expect(nodes).toHaveLength(2);
    expect(nodes[0]).toMatchObject({ tag: "section", sectionId: "a", isSection: true });
    expect(nodes[0]!.children.map((node) => [node.kind, node.detail])).toEqual([
      ["heading", "Hello"],
      ["container", ".row"],
    ]);
    expect(nodes[0]!.children[1]!.children[0]).toMatchObject({
      kind: "button",
      detail: "Buy",
      selector:
        ":scope > section:nth-of-type(1) > div:nth-of-type(1) > button:nth-of-type(1)",
    });
    expect(nodes[1]).toMatchObject({ selectable: false, sectionId: "b" });
    expect(nodes[1]!.children.map((node) => node.tag)).toEqual(["header", "footer"]);
  });
});

describe("edits on templates with several top-level elements", () => {
  it("styles the edited element instead of the first one", () => {
    const html = renderResolvedSection({
      id: "s1",
      html: '<header>Top</header><footer class="f"><p>End</p></footer>',
      blockJson: null,
      content: {},
      hidden: false,
      raw: true,
      visual: {
        styles: [
          { selector: ":scope > header:nth-of-type(1)", styles: { color: "red" } },
          { selector: ":scope > footer:nth-of-type(1)", styles: { color: "blue" } },
          {
            selector: ":scope > footer:nth-of-type(1) > p:nth-of-type(1)",
            styles: { color: "green" },
          },
        ],
        texts: [],
      },
    });
    const host = document.createElement("div");
    host.innerHTML = html;
    const css = host.querySelector("style")!.textContent!;
    const colorOf = (selector: string) => {
      const element = host.querySelector(selector)!;
      return [...css.matchAll(/([^{}]+)\{\s*color: (\w+)/g)]
        .filter((match) => element.matches(match[1]!.trim()))
        .map((match) => match[2]);
    };
    expect(colorOf("header")).toEqual(["red"]);
    expect(colorOf("footer")).toEqual(["blue"]);
    expect(colorOf("p")).toEqual(["green"]);
  });
});

describe("override helpers", () => {
  it("adds, updates and removes rules without mutating the input", () => {
    const first = withStyleOverride([], "a", "color", "red");
    const second = withStyleOverride(first, "a", "width", "10px");
    expect(second).toEqual([{ selector: "a", styles: { color: "red", width: "10px" } }]);
    expect(first).toEqual([{ selector: "a", styles: { color: "red" } }]);
    expect(withStyleOverride(first, "a", "color", null)).toEqual([]);
    expect(withTextOverride([{ selector: "a", text: "x" }], "a", null)).toEqual([]);
  });
});
