import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { VISUAL_EDITOR_MESSAGE_SOURCE } from "@/lib/visual-editor/bridge-script";
import type { VisualSelectedElement } from "@/lib/visual-editor/types";
import type { ComposerTemplate } from "@/components/builder/site-composer";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("@/app/actions/sites", () => ({
  createSiteFromTemplatesAction: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { SiteComposer } from "@/components/builder/site-composer";

const TEMPLATE: ComposerTemplate = {
  id: "11111111-1111-4111-8111-111111111111",
  versionId: "22222222-2222-4222-8222-222222222222",
  name: "Hero block",
  description: "A hero section",
  kind: "block",
  slot: "hero",
  visibility: "public",
  ownerId: "33333333-3333-4333-8333-333333333333",
  ownerName: "You",
  isOwn: true,
  isSaved: false,
  tags: ["hero"],
};

const FRAGMENT_HTML = `<section class="hero">
  <h1>Original title</h1>
  <a class="btn" href="#">Old CTA</a>
  <img src="hero.png" alt="Hero image" />
</section>`;

function selectedElement(
  sectionId: string,
  overrides: Partial<VisualSelectedElement>,
): VisualSelectedElement {
  const selector = ":scope > section:nth-of-type(1) > a:nth-of-type(1)";
  return {
    selector,
    sectionId,
    tag: "a",
    kind: "button",
    label: "a · Old CTA",
    text: "Old CTA",
    canEditText: true,
    classes: "btn",
    ancestors: [],
    computed: {
      "background-color": "#111111",
      color: "#ffffff",
      "font-size": "16px",
      "border-radius": "8px",
    },
    ...overrides,
  };
}

function sendFromPreview(frame: HTMLIFrameElement, fakeWindow: Window, data: unknown) {
  const event = new Event("message") as MessageEvent;
  Object.defineProperty(event, "data", { value: data });
  Object.defineProperty(event, "source", { value: fakeWindow });
  act(() => {
    window.dispatchEvent(event);
  });
}

describe("SiteComposer live editor", () => {
  beforeEach(() => {
    push.mockReset();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ html: FRAGMENT_HTML, blockJson: null }),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens on the live style and text editor by default", () => {
    render(<SiteComposer templates={[TEMPLATE]} defaultName="My site" />);

    const styleTab = screen.getByRole("button", { name: /style & text/i });
    expect(styleTab.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/add a template to start live editing/i)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /live editor/i }).length).toBeGreaterThan(0);
  });

  it("adds a template from the plus button and toggles the templates sidebar", async () => {
    render(<SiteComposer templates={[TEMPLATE]} defaultName="My site" />);

    const plusButton = screen.getByRole("button", { name: /^Add Hero block$/ });
    fireEvent.click(plusButton);

    expect(await screen.findByTitle("Your site preview")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Add Hero block$/ }).textContent).toBe("1");

    const hideSidebar = screen.getByRole("button", { name: /hide templates sidebar/i });
    expect(hideSidebar.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByLabelText("Available templates").className).toContain("md:flex");

    fireEvent.click(hideSidebar);
    const showSidebar = screen.getByRole("button", { name: /show templates sidebar/i });
    expect(showSidebar.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByLabelText("Available templates").className).toContain("md:hidden");

    fireEvent.click(showSidebar);
    expect(
      screen.getByRole("button", { name: /hide templates sidebar/i }).getAttribute("aria-expanded"),
    ).toBe("true");
    expect(screen.getByLabelText("Available templates").className).toContain("md:flex");
  });

  it("removes the right sidebar when the live editor is paused", async () => {
    render(<SiteComposer templates={[TEMPLATE]} defaultName="My site" />);

    fireEvent.click(screen.getByRole("button", { name: /^Add Hero block$/ }));
    expect(await screen.findByTitle("Your site preview")).toBeTruthy();
    expect(screen.getByLabelText("Visual style and text editor")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Editing preview$/ }));
    expect(screen.queryByLabelText("Visual style and text editor")).toBeNull();
    expect(screen.getByRole("button", { name: /^Edit in preview$/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Edit in preview$/ }));
    expect(screen.getByLabelText("Visual style and text editor")).toBeTruthy();
  });

  it("shows tag-specific style and text controls after selecting an element in the preview", async () => {
    const { container } = render(
      <SiteComposer templates={[TEMPLATE]} defaultName="My site" />,
    );

    fireEvent.click(screen.getByRole("button", { name: /add hero block to page/i }));

    const frame = (await screen.findByTitle("Your site preview")) as HTMLIFrameElement;
    await waitFor(() => {
      expect(frame.getAttribute("srcdoc")).toContain("data-section-id=");
    });

    const srcDoc = frame.getAttribute("srcdoc") ?? "";
    const sectionId = srcDoc.match(/data-section-id="([^"]+)"/)?.[1];
    expect(sectionId).toBeTruthy();

    const posted: unknown[] = [];
    const fakeWindow = {
      postMessage: vi.fn((message: unknown) => posted.push(message)),
    } as unknown as Window;
    Object.defineProperty(frame, "contentWindow", {
      configurable: true,
      value: fakeWindow,
    });

    sendFromPreview(frame, fakeWindow, {
      source: VISUAL_EDITOR_MESSAGE_SOURCE,
      type: "selected",
      element: selectedElement(sectionId!, {}),
    });

    expect(screen.getByText("Button / Link")).toBeTruthy();
    expect(screen.getByText("Background color")).toBeTruthy();
    expect(screen.getByText("Text color")).toBeTruthy();
    expect(screen.getByText("Font weight")).toBeTruthy();
    expect(screen.getByText("Padding")).toBeTruthy();

    const textInput = screen.getByLabelText("Text") as HTMLInputElement;
    expect(textInput.value).toBe("Old CTA");
    fireEvent.change(textInput, { target: { value: "Start building" } });

    expect(fakeWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        source: VISUAL_EDITOR_MESSAGE_SOURCE,
        type: "set-text-overrides",
        texts: [
          expect.objectContaining({
            selector: `[data-section-id="${sectionId}"] > section:nth-of-type(1) > a:nth-of-type(1)`,
            text: "Start building",
          }),
        ],
      }),
      "*",
    );
    expect(
      posted.some(
        (message) =>
          typeof message === "object" &&
          message !== null &&
          (message as { type?: string }).type === "set-overrides",
      ),
    ).toBe(true);

    // Selecting an image swaps to image-specific controls and hides text editing.
    sendFromPreview(frame, fakeWindow, {
      source: VISUAL_EDITOR_MESSAGE_SOURCE,
      type: "selected",
      element: selectedElement(sectionId!, {
        selector: ":scope > section:nth-of-type(1) > img:nth-of-type(1)",
        tag: "img",
        kind: "image",
        label: "img · Hero image",
        text: "",
        canEditText: false,
        classes: "",
      }),
    });

    expect(screen.getByText("Image", { selector: "p" })).toBeTruthy();
    expect(screen.getByText("Object fit")).toBeTruthy();
    expect(screen.queryByLabelText("Text")).toBeNull();
    expect(container.textContent).toContain("Live editor");
  });
});
