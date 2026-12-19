import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/app/actions/item-files", () => ({
  saveVisualEditsAction: vi.fn(),
  saveVisualEditsAsCopyAction: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { VisualPreviewEditor } from "@/components/preview/visual-preview-editor";

describe("VisualPreviewEditor", () => {
  const editor = {
    itemId: "11111111-1111-4111-8111-111111111111",
    itemName: "Hero block",
    versionId: "22222222-2222-4222-8222-222222222222",
    versionNumber: 1,
    htmlPath: "index.html",
    isOwner: true,
    initialOverrides: [],
    initialTextOverrides: [],
  };

  it("starts with live editing unchecked instead of pre-selected", () => {
    render(
      <VisualPreviewEditor
        srcDoc="<section><h1>Hello</h1></section>"
        editor={editor}
      />,
    );

    const toggle = screen.getByRole("button", { name: /^Edit in preview$/ });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByText("Visual editing is paused")).toBeNull();
    expect(screen.queryByText("Click any element to edit it")).toBeNull();

    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: /^Editing preview$/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByText("Click any element to edit it")).toBeTruthy();
  });
});
