import { describe, it, expect } from "vitest";
import { isEditableFilePath } from "@/lib/files/editable";
import { safeDownloadContentType, untrustedFileHeaders } from "@/lib/files/download";

describe("isEditableFilePath", () => {
  it("allows common text-based template files, including nested paths", () => {
    for (const path of [
      "index.html",
      "block.html",
      "styles/main.css",
      "scripts/app.js",
      "scripts/app.ts",
      "block.json",
      "README.md",
      "icons/logo.svg",
      "config.yml",
      "config.yaml",
      "schema.sql",
      ".env.example",
      "nested/.env.example",
      "UPPER/CSS/STYLE.CSS",
    ]) {
      expect(isEditableFilePath(path), path).toBe(true);
    }
  });

  it("rejects binary and unknown file types", () => {
    for (const path of [
      "hero.png",
      "bg.jpg",
      "photo.jpeg",
      "image.webp",
      "anim.gif",
      "archive.zip",
      "fonts/font.woff2",
      "no-extension",
    ]) {
      expect(isEditableFilePath(path), path).toBe(false);
    }
  });
});

describe("untrustedFileHeaders", () => {
  it("never serves HTML, SVG or scripts with a renderable type", () => {
    for (const path of ["block.html", "page.HTM", "icons/logo.svg", "app.js", "block.json"]) {
      expect(safeDownloadContentType(path), path).toBe("text/plain; charset=utf-8");
    }
  });

  it("keeps raster image types and falls back to a binary type", () => {
    expect(safeDownloadContentType("img/hero.PNG")).toBe("image/png");
    expect(safeDownloadContentType("photo.jpeg")).toBe("image/jpeg");
    expect(safeDownloadContentType("archive.bin")).toBe("application/octet-stream");
    expect(safeDownloadContentType("no-extension")).toBe("application/octet-stream");
  });

  it("forces a download inside a sandbox and forbids sniffing", () => {
    const headers = untrustedFileHeaders("pages/block.html");
    expect(headers["Content-Disposition"]).toBe(
      "attachment; filename=\"block.html\"; filename*=UTF-8''block.html",
    );
    expect(headers["Content-Security-Policy"]).toContain("sandbox");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
  });

  it("cannot be broken out of with a crafted file name", () => {
    const headers = untrustedFileHeaders('a"\r\nSet-Cookie: x=1/é".html');
    const value = headers["Content-Disposition"]!;
    expect(value).not.toMatch(/[\r\n]/);
    expect(value.startsWith('attachment; filename="é_.html"') || value.includes("filename*=")).toBe(
      true,
    );
    expect(value.match(/"/g)).toHaveLength(2);
  });
});
