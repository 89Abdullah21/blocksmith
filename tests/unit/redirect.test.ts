import { describe, it, expect } from "vitest";
import { safeRedirectPath } from "@/lib/utils";

describe("safeRedirectPath", () => {
  it("allows same-origin paths", () => {
    expect(safeRedirectPath("/library")).toBe("/library");
    expect(safeRedirectPath("/settings/security?tab=1#top")).toBe("/settings/security?tab=1#top");
  });

  it("rejects protocol-relative URLs", () => {
    expect(safeRedirectPath("//evil.com")).toBe("/dashboard");
  });

  it("rejects userinfo-style hosts", () => {
    expect(safeRedirectPath("@evil.com")).toBe("/dashboard");
  });

  it("rejects absolute URLs", () => {
    expect(safeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(safeRedirectPath("javascript:alert(1)")).toBe("/dashboard");
  });

  it("rejects backslash tricks", () => {
    expect(safeRedirectPath("/\\evil.com")).toBe("/dashboard");
    expect(safeRedirectPath("/library\\..\\evil")).toBe("/dashboard");
  });

  it("rejects control characters", () => {
    expect(safeRedirectPath("/\t/evil.com")).toBe("/dashboard");
    expect(safeRedirectPath("/library\n")).toBe("/dashboard");
  });

  it("returns the fallback for null or empty values", () => {
    expect(safeRedirectPath(null)).toBe("/dashboard");
    expect(safeRedirectPath("")).toBe("/dashboard");
    expect(safeRedirectPath(null, "/explore")).toBe("/explore");
  });
});

describe("login redirectTo", () => {
  it("falls back to the dashboard for off-site or missing targets", () => {
    for (const value of ["https://evil.example", "javascript:alert(1)", "evil.example", null]) {
      expect(safeRedirectPath(value), String(value)).toBe("/dashboard");
    }
  });
});
