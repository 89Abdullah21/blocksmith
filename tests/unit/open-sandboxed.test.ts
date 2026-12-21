import { describe, it, expect, vi, afterEach } from "vitest";
import { buildSandboxedPreviewDocument, openSandboxedPreview } from "@/lib/preview/open-sandboxed";

const HOSTILE = `<script>alert(document.cookie)</script>"></iframe><script>top.x=1</script>&quot;`;

describe("buildSandboxedPreviewDocument", () => {
  it("keeps template HTML inside a scripts-only sandboxed iframe", () => {
    const doc = new DOMParser().parseFromString(buildSandboxedPreviewDocument(HOSTILE), "text/html");
    const frames = doc.querySelectorAll("iframe");
    expect(frames).toHaveLength(1);
    expect(frames[0]!.getAttribute("sandbox")).toBe("allow-scripts");
    // The template round-trips exactly, and none of it leaks into the wrapper.
    expect(frames[0]!.getAttribute("srcdoc")).toBe(HOSTILE);
    expect(doc.querySelectorAll("script")).toHaveLength(0);
  });
});

describe("openSandboxedPreview", () => {
  afterEach(() => vi.restoreAllMocks());

  it("opens the wrapper, not the template, and drops the opener", async () => {
    let opened: Blob | undefined;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      opened = blob;
      return "blob:test";
    });
    URL.revokeObjectURL = vi.fn();
    const win = { opener: window } as unknown as Window;
    vi.spyOn(window, "open").mockReturnValue(win);

    expect(openSandboxedPreview(HOSTILE)).toBe(true);
    expect(window.open).toHaveBeenCalledWith("blob:test", "_blank");
    expect(win.opener).toBeNull();
    expect(await opened!.text()).toBe(buildSandboxedPreviewDocument(HOSTILE));
  });

  it("reports a blocked pop-up and frees the URL", () => {
    URL.createObjectURL = vi.fn(() => "blob:test");
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(window, "open").mockReturnValue(null);

    expect(openSandboxedPreview("<p>hi</p>")).toBe(false);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
  });
});
