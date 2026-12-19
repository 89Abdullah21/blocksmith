import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, back: vi.fn() }),
}));

vi.mock("@/app/actions/items", () => ({
  createItemAction: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({}),
}));

import { NewItemForm } from "@/components/library/new-item-form";

function htmlFile(name = "index.html") {
  return new File(["<section>Hello</section>"], name, { type: "text/html" });
}

describe("NewItemForm file attachment", () => {
  beforeEach(() => {
    push.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("attaches templates dropped onto the upload area without clicking", async () => {
    render(<NewItemForm userId="user-1" />);

    const dropzone = screen.getByText("Drop files here or click to browse").closest("label");
    expect(dropzone).toBeTruthy();

    fireEvent.dragEnter(dropzone!);
    expect(screen.getByText("Drop files to attach them")).toBeTruthy();

    fireEvent.drop(dropzone!, {
      dataTransfer: { files: [htmlFile()] },
    });

    await waitFor(() => {
      expect(screen.getByText("1 file ready to upload")).toBeTruthy();
    });
    expect(screen.getByText("index.html")).toBeTruthy();
    expect((screen.getByRole("button", { name: /create item/i }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it("attaches files as soon as they are browsed", async () => {
    const { container } = render(<NewItemForm userId="user-1" />);

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).toBeTruthy();

    Object.defineProperty(input, "files", {
      configurable: true,
      value: [htmlFile("hero.html")],
    });
    fireEvent.change(input);

    await waitFor(() => {
      expect(screen.getByText("1 file ready to upload")).toBeTruthy();
    });
    expect(screen.getByText("hero.html")).toBeTruthy();
  });
});
