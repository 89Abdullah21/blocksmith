import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

let pathname = "/dashboard";

vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
}));

import { Sidebar } from "@/components/layout/sidebar";

describe("Sidebar", () => {
  it("shows a Create block/template link for signed-in users", () => {
    pathname = "/dashboard";
    render(<Sidebar />);

    const link = screen.getByRole("link", { name: "Create block/template" });
    expect(link.getAttribute("href")).toBe("/library/new");
  });

  it("marks Create block/template active without activating My Library", () => {
    pathname = "/library/new";
    render(<Sidebar />);

    const createLink = screen.getByRole("link", { name: "Create block/template" });
    const libraryLink = screen.getByRole("link", { name: "My library" });
    expect(createLink.getAttribute("aria-current")).toBe("page");
    expect(libraryLink.getAttribute("aria-current")).toBeNull();
  });
});
