import { describe, it, expect } from "vitest";
import { isEditableFilePath } from "@/lib/files/editable";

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
