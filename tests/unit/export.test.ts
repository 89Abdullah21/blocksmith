import { describe, it, expect } from "vitest";
import { buildSiteExport } from "@/lib/sites/export";
import type { ExportTemplateVersion, SiteExportBundle } from "@/lib/sites/export";
import { createGoogleFontLoader } from "@/lib/sites/export-fonts";
import { DEFAULT_THEME } from "@/lib/constants";
import type { BlockJson, FileManifestEntry, SiteSection, SiteTheme } from "@/types/database";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytes(text: string): Uint8Array {
  return encoder.encode(text);
}

function mimeFor(path: string): string {
  if (path.endsWith(".css")) return "text/css";
  if (path.endsWith(".js")) return "text/javascript";
  if (path.endsWith(".html")) return "text/html";
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".json")) return "application/json";
  return "text/plain";
}

function makeTemplate(
  files: Record<string, string | Uint8Array>,
  entryPath: string | null,
  blockJson: BlockJson | null = null,
): ExportTemplateVersion {
  const manifest: FileManifestEntry[] = Object.entries(files).map(([path, content]) => ({
    path,
    size: typeof content === "string" ? bytes(content).byteLength : content.byteLength,
    sha256: "a".repeat(64),
    mime: mimeFor(path),
  }));
  const fileMap = new Map<string, Uint8Array>();
  for (const [path, content] of Object.entries(files)) {
    fileMap.set(path, typeof content === "string" ? bytes(content) : content);
  }
  return { entryPath, files: fileMap, manifest, blockJson };
}

function section(overrides: Partial<SiteSection>): SiteSection {
  return {
    id: "section-0",
    slot: "hero",
    itemId: "11111111-1111-4111-8111-111111111111",
    versionId: "22222222-2222-4222-8222-222222222222",
    hidden: false,
    content: {},
    ...overrides,
  };
}

function textFile(bundle: SiteExportBundle, path: string): string {
  const value = bundle.files.get(path);
  if (value === undefined) throw new Error(`Missing file: ${path}`);
  return typeof value === "string" ? value : decoder.decode(value);
}

function assetPathEndingWith(bundle: SiteExportBundle, suffix: string): string {
  const match = [...bundle.files.keys()].find((path) => path.startsWith("assets/") && path.endsWith(suffix));
  if (!match) throw new Error(`Missing asset ending with ${suffix}`);
  return match;
}

const BLOCK_JSON: BlockJson = {
  standard: "1.0",
  name: "Hero",
  slot: "hero",
  runtime: "html",
  description: "Hero",
  tags: [],
  fields: [{ key: "title", label: "Title", type: "text", default: "Default" }],
};

describe("buildSiteExport", () => {
  it("combines template CSS and JS, rewrites asset URLs, and copies other files", async () => {
    const versionA = "22222222-2222-4222-8222-222222222222";
    const versionB = "33333333-3333-4333-8333-333333333333";
    const itemA = "11111111-1111-4111-8111-111111111111";
    const itemB = "44444444-4444-4444-8444-444444444444";

    const logoBytes = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
    const bgBytes = new Uint8Array([137, 80, 78, 71, 4, 5, 6]);
    const photoBytes = new Uint8Array([137, 80, 78, 71, 7, 8, 9]);

    const templateA = makeTemplate(
      {
        "block.html": `<!doctype html>
<html>
<head>
  <title>Template A</title>
  <link rel="stylesheet" href="css/styles.css">
  <script src="js/app.js"></script>
</head>
<body>
  <section data-block="hero" class="bg-surface p-8">
    <h1>{{title}}</h1>
    <img src="images/logo.png" alt="Logo">
  </section>
</body>
</html>`,
        "css/styles.css": `.hero { background-image: url("../images/bg.png"); }`,
        "js/app.js":
          'window.heroLoaded = true; const logo = "../images/logo.png"; const remote = "https://example.com/a.png";',
        "images/logo.png": logoBytes,
        "images/bg.png": bgBytes,
        "docs/notes.txt": "template notes",
      },
      "block.html",
      BLOCK_JSON,
    );

    const templateB = makeTemplate(
      {
        "index.html": `<!doctype html>
<html>
<head>
  <link rel="stylesheet" href="https://fonts.example/css.css">
  <style>.inline-style { color: red; }</style>
</head>
<body>
  <section data-block="features">
    <p>Static template</p>
    <img src="./images/photo.png" alt="Photo">
    <script>window.staticReady = true;</script>
  </section>
</body>
</html>`,
        "images/photo.png": photoBytes,
      },
      "index.html",
    );

    const sections = [
      section({
        id: "section-a",
        itemId: itemA,
        versionId: versionA,
        content: { title: "Hello Export" },
      }),
      section({
        id: "section-a-duplicate",
        itemId: itemA,
        versionId: versionA,
        content: { title: "Second Instance" },
      }),
      section({
        id: "section-b",
        itemId: itemB,
        versionId: versionB,
        slot: "features",
      }),
      section({
        id: "section-hidden",
        itemId: itemB,
        versionId: versionB,
        hidden: true,
        content: { title: "This should not appear" },
      }),
    ];

    const bundle = await buildSiteExport({
      name: "Test Site",
      theme: DEFAULT_THEME as SiteTheme,
      sections,
      templates: { [versionA]: templateA, [versionB]: templateB },
    });

    const html = textFile(bundle, "index.html");
    expect(html).toContain('<link rel="stylesheet" href="styles.css">');
    expect(html).toContain('<script src="scripts.js"></script>');
    expect(html).not.toContain("<style");
    expect(html).not.toContain("css/styles.css");
    expect(html).not.toContain("window.heroLoaded");
    expect(html).not.toContain("window.staticReady");
    expect(html).not.toContain("fonts.example");
    expect(html).toContain("Hello Export");
    expect(html).toContain("Second Instance");

    const logoPath = assetPathEndingWith(bundle, "/images/logo.png");
    const bgPath = assetPathEndingWith(bundle, "/images/bg.png");
    const photoPath = assetPathEndingWith(bundle, "/images/photo.png");
    expect(logoPath.startsWith("assets/")).toBe(true);
    expect(bgPath.startsWith("assets/")).toBe(true);
    expect(photoPath.startsWith("assets/")).toBe(true);
    expect(html).toContain(`src="${logoPath}"`);
    expect(html).toContain(`src="${photoPath}"`);
    expect(bundle.files.get(logoPath)).toEqual(logoBytes);
    expect(bundle.files.get(bgPath)).toEqual(bgBytes);
    expect(bundle.files.get(photoPath)).toEqual(photoBytes);

    const styles = textFile(bundle, "styles.css");
    expect(styles).toContain("@import url(\"https://fonts.googleapis.com");
    expect(styles).toContain("@import url(\"https://fonts.example/css.css\");");
    expect(styles).toContain(`.hero { background-image: url("${bgPath}"); }`);
    expect(styles).toContain(".inline-style { color: red; }");
    expect(styles).toContain(".bg-surface");
    // Duplicate instances share the same template stylesheet.
    expect(styles.split(".hero { background-image")).toHaveLength(2);

    const scripts = textFile(bundle, "scripts.js");
    expect(scripts).toContain("window.heroLoaded = true;");
    expect(scripts).toContain(`const logo = "${logoPath}";`);
    expect(scripts).toContain('const remote = "https://example.com/a.png";');
    expect(scripts).not.toContain("../images/logo.png");
    expect(scripts).toContain("window.staticReady = true;");
    // Linked scripts are including once even when a template is repeated.
    expect(scripts.split("window.heroLoaded = true;")).toHaveLength(2);

    expect(textFile(bundle, "site.json")).toContain("Test Site");
    expect(textFile(bundle, "CREDITS.md")).toContain("Credits for Test Site");
    expect(textFile(bundle, "README.md")).toContain("styles.css");
    expect(textFile(bundle, "README.md")).toContain("scripts.js");

    const copiedNotes = assetPathEndingWith(bundle, "/docs/notes.txt");
    expect(textFile(bundle, copiedNotes)).toBe("template notes");
  });

  it("moves starter styles and scripts into the combined files and scopes currentScript", async () => {
    const bundle = await buildSiteExport({
      name: "Starter Site",
      theme: DEFAULT_THEME as SiteTheme,
      sections: [
        section({
          id: "section-0",
          itemId: "starter:hero-typewriter",
          versionId: "starter:hero-typewriter",
          content: {
            prefix: "Build",
            word1: "faster",
            word2: "smarter",
            word3: "better",
            subtext: "Sub",
            ctaLabel: "Go",
            ctaHref: "#",
          },
        }),
        section({
          id: "section-1",
          itemId: "starter:testimonials-marquee",
          versionId: "starter:testimonials-marquee",
          slot: "testimonials",
          content: {
            headline: "Loved by teams",
            items: [{ quote: "Great", name: "A", role: "B" }],
          },
        }),
      ],
      templates: {},
    });

    const html = textFile(bundle, "index.html");
    expect(html).not.toContain("<style");
    expect(html).not.toContain("document.currentScript");
    expect(html).toContain('data-export-block="section-0"');
    expect(html).toContain('<script src="scripts.js"></script>');

    const styles = textFile(bundle, "styles.css");
    expect(styles).toContain("@keyframes marquee");

    const scripts = textFile(bundle, "scripts.js");
    expect(scripts).not.toContain("document.currentScript");
    expect(scripts).toContain(`document.querySelector('[data-export-block="section-0"]')`);
  });

  it("omits scripts.js when no template adds scripts", async () => {
    const bundle = await buildSiteExport({
      name: "Quiet Site",
      theme: DEFAULT_THEME as SiteTheme,
      sections: [
        section({
          id: "section-0",
          itemId: "starter:hero-centered",
          versionId: "starter:hero-centered",
          content: {
            headline: "Quiet",
            subtext: "No scripts here",
            ctaLabel: "Go",
            ctaHref: "#",
          },
        }),
      ],
      templates: {},
    });

    const html = textFile(bundle, "index.html");
    expect(bundle.files.has("scripts.js")).toBe(false);
    expect(html).not.toContain("scripts.js");
    expect(html).toContain("Quiet");
  });

  it("applies site-scoped visual style and text edits to the exported site", async () => {
    const versionId = "22222222-2222-4222-8222-222222222222";
    const template = makeTemplate(
      {
        "block.html": `<!doctype html>
<html>
<head>
  <style>.hero { color: red; }</style>
</head>
<body>
  <section class="hero">
    <h1>Original title</h1>
    <a class="btn" href="#">Old CTA</a>
  </section>
</body>
</html>`,
      },
      "block.html",
    );
    const selector = ":scope > section:nth-of-type(1) > a:nth-of-type(1)";

    const bundle = await buildSiteExport({
      name: "Visual Site",
      theme: DEFAULT_THEME as SiteTheme,
      sections: [
        section({
          id: "section-0",
          visual: {
            styles: [
              {
                selector,
                styles: { "background-color": "#0f172a", "border-radius": "8px" },
              },
            ],
            texts: [{ selector, text: "Get started" }],
          },
        }),
      ],
      templates: { [versionId]: template },
    });

    const html = textFile(bundle, "index.html");
    const styles = textFile(bundle, "styles.css");

    expect(html).toContain('<a class="btn" href="#">Get started</a>');
    expect(html).not.toContain("Old CTA");
    expect(html).not.toContain("<style");
    expect(html).toContain('data-bs-section="section-0"');
    expect(styles).toContain(".hero { color: red; }");
    expect(styles).toContain('[data-bs-section="section-0"] > a:nth-of-type(1)');
    expect(styles).toContain("background-color: #0f172a !important;");
    expect(styles).toContain("border-radius: 8px !important;");
  });
  it("keeps images working for inline styles, unquoted attributes and awkward file names", async () => {
    const versionId = "22222222-2222-4222-8222-222222222222";
    const template = makeTemplate(
      {
        "index.html": `<!doctype html><html><body>
<section>
  <div class="bg" style="background-image:url('img/bg.png')"></div>
  <img src=img/plain.png alt="">
  <img src="img/my photo (1).png" srcset="img/my%20photo%20(1).png 480w, img/plain.png 960w" alt="">
</section>
</body></html>`,
        "img/bg.png": new Uint8Array([1]),
        "img/plain.png": new Uint8Array([2]),
        "img/my photo (1).png": new Uint8Array([3]),
      },
      "index.html",
    );

    const bundle = await buildSiteExport({
      name: "Images",
      theme: DEFAULT_THEME as SiteTheme,
      sections: [section({ id: "section-0" })],
      templates: { [versionId]: template },
    });

    const html = textFile(bundle, "index.html");
    const bg = assetPathEndingWith(bundle, "/img/bg.png");
    const plain = assetPathEndingWith(bundle, "/img/plain.png");
    const photo = assetPathEndingWith(bundle, "/img/my_photo__1_.png");

    // The url() quotes must not close the surrounding style="..." attribute.
    expect(html).toContain(`style="background-image:url('${bg}')"`);
    expect(html).toContain(`<img src="${plain}" alt="">`);
    expect(html).toContain(`src="${photo}" srcset="${photo} 480w, ${plain} 960w"`);
    expect(bundle.files.get(photo)).toEqual(new Uint8Array([3]));
    for (const assetPath of bundle.files.keys()) expect(assetPath).not.toMatch(/[\s'()#%,]/);
  });

  it("compiles breakpoint classes that only scripts apply and stays openable from file://", async () => {
    const versionId = "22222222-2222-4222-8222-222222222222";
    const template = makeTemplate(
      {
        "index.html": `<!doctype html><html><body>
<section class="card md:flex"></section>
<script type="module">
const el = document.querySelector(".card");
el.className = "lg:grid lg:grid-cols-4 xl:hidden";
el.innerHTML = '<div class="sm:p-10 2xl:underline"></div>';
</script>
</body></html>`,
      },
      "index.html",
    );

    const bundle = await buildSiteExport({
      name: "Responsive",
      theme: DEFAULT_THEME as SiteTheme,
      sections: [section({ id: "section-0" })],
      templates: { [versionId]: template },
    });

    const html = textFile(bundle, "index.html");
    const styles = textFile(bundle, "styles.css");
    expect(html).toContain('<meta name="viewport" content="width=device-width,initial-scale=1">');
    for (const cls of ["md\\:flex", "lg\\:grid-cols-4", "xl\\:hidden", "sm\\:p-10", "2xl\\:underline"]) {
      expect(styles).toContain(`.${cls.replace(/^2/, "\\32 ")}`);
    }
    expect(styles).toContain("@media (width >= 40rem)");
    expect(styles).toContain("@media (width >= 96rem)");
    // No import/export in the bundle, so it must not be a module script.
    expect(html).toContain('<script src="scripts.js"></script>');
  });

  it("ships theme fonts inside the export and falls back per family", async () => {
    const calls: string[] = [];
    const fakeFetch = async (url: string): Promise<Response> => {
      calls.push(url);
      if (url.startsWith("https://fonts.googleapis.com/css2?family=Inter")) {
        return new Response(`/* latin-ext */
@font-face {
  font-family: 'Inter';
  font-weight: 400;
  src: url(https://fonts.gstatic.com/s/inter/v1/ext.woff2) format('woff2');
  unicode-range: U+0100-02BA;
}
/* latin */
@font-face {
  font-family: 'Inter';
  font-weight: 400;
  src: url(https://fonts.gstatic.com/s/inter/v1/latin.woff2) format('woff2');
  unicode-range: U+0000-00FF;
}
/* latin */
@font-face {
  font-family: 'Inter';
  font-weight: 700;
  src: url(https://fonts.gstatic.com/s/inter/v1/latin.woff2) format('woff2');
  unicode-range: U+0000-00FF;
}`);
      }
      if (url.startsWith("https://fonts.gstatic.com/")) {
        return new Response(new Uint8Array([9, 9, 9]));
      }
      return new Response("nope", { status: 400 });
    };

    const bundle = await buildSiteExport({
      name: "Fonts",
      theme: { ...(DEFAULT_THEME as SiteTheme), fontHeading: "Inter", fontBody: "My Local Font" },
      sections: [
        section({
          id: "section-0",
          itemId: "starter:hero-centered",
          versionId: "starter:hero-centered",
        }),
      ],
      templates: {},
      fontLoader: createGoogleFontLoader(fakeFetch),
    });

    const styles = textFile(bundle, "styles.css");
    expect(bundle.files.get("assets/fonts/inter-latin.woff2")).toEqual(new Uint8Array([9, 9, 9]));
    expect(bundle.files.has("assets/fonts/inter-latin-ext.woff2")).toBe(true);
    expect(styles).toContain('url("assets/fonts/inter-latin.woff2") format(\'woff2\')');
    expect(styles).toContain("unicode-range: U+0000-00FF;");
    expect(styles).not.toContain("fonts.gstatic.com");
    // The family Google does not know keeps a normal link, and only that one.
    expect(styles).toContain(
      '@import url("https://fonts.googleapis.com/css2?family=My%20Local%20Font:wght@400;500;600&display=swap");',
    );
    expect(styles).not.toContain("family=Inter");
    expect(styles.indexOf("@import")).toBeLessThan(styles.indexOf("@font-face"));
    // The shared latin file is downloaded once.
    expect(calls.filter((url) => url.endsWith("/latin.woff2"))).toHaveLength(1);
  });

  it("drops every Google Fonts reference when all theme fonts are self-hosted", async () => {
    const bundle = await buildSiteExport({
      name: "Offline",
      theme: DEFAULT_THEME as SiteTheme,
      sections: [
        section({
          id: "section-0",
          itemId: "starter:hero-centered",
          versionId: "starter:hero-centered",
        }),
      ],
      templates: {},
      fontLoader: async (requests) => ({
        css: "@font-face { font-family: 'Inter'; src: url(\"assets/fonts/inter-latin.woff2\"); }",
        files: new Map([["assets/fonts/inter-latin.woff2", new Uint8Array([1])]]),
        hosted: requests.map((request) => request.family),
      }),
    });

    expect(textFile(bundle, "index.html")).not.toContain("fonts.g");
    expect(textFile(bundle, "styles.css")).not.toContain("fonts.googleapis.com");
  });
});
