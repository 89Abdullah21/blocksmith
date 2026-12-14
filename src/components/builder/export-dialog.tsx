"use client";

import * as React from "react";
import JSZip from "jszip";
import { Download, Copy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { renderPage, resolveSiteSections } from "@/lib/sites/render-page";
import type { SiteFragmentMap } from "@/lib/sites/render-page";
import type { SiteTheme, SiteSection } from "@/types/database";
import { STARTER_BLOCKS } from "@/lib/blocks/starters";

interface ExportDialogProps {
  siteName: string;
  theme: SiteTheme;
  sections: SiteSection[];
  fragments?: SiteFragmentMap;
  onClose: () => void;
}

export function ExportDialog({
  siteName,
  theme,
  sections,
  fragments = {},
  onClose,
}: ExportDialogProps) {
  const [exporting, setExporting] = React.useState(false);

  const exportHtml = React.useMemo(() => {
    const resolved = resolveSiteSections(sections, fragments);
    return renderPage(theme, resolved, { mode: "export" });
  }, [theme, sections, fragments]);

  async function handleExportZip() {
    setExporting(true);
    try {
      const zip = new JSZip();
      zip.file("index.html", exportHtml);
      zip.file("site.json", JSON.stringify({ name: siteName, theme, sections }, null, 2));
      zip.file("CREDITS.md", buildCredits(siteName, sections));
      zip.file(
        "README.md",
        `# ${siteName}\n\nBuilt with [Blocksmith](https://github.com/blocksmith-dev/blocksmith).\n\n## Open locally\n\nOpen \`index.html\` in your browser.\n\n## Deploy for free\n\n- **Vercel / Netlify**: drag the folder into the dashboard.\n- **GitHub Pages**: push to a repo and enable Pages.\n\n## Roadmap\n\n- [ ] Compile Tailwind to static CSS at export time (removes CDN dependency).\n- [ ] Multi-page support.\n- [ ] One-click deploy to Vercel/Netlify from the builder.\n`,
      );

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${siteName.replace(/[^a-z0-9]/gi, "-").toLowerCase()}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Site exported!");
    } catch (err) {
      toast.error("Export failed: " + String(err));
    } finally {
      setExporting(false);
    }
  }

  async function handleCopyHtml() {
    try {
      await navigator.clipboard.writeText(exportHtml);
      toast.success("HTML copied to clipboard!");
    } catch {
      toast.error("Could not access clipboard.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card relative mx-4 w-full max-w-md rounded-xl border p-6 shadow-xl">
        <button
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground absolute top-4 right-4"
        >
          <X className="h-4 w-4" />
        </button>
        <h2 className="mb-1 text-lg font-bold">Export site</h2>
        <p className="text-muted-foreground mb-6 text-sm">
          Download a complete ZIP with HTML, theme data, and credits.
        </p>

        <div className="bg-muted/40 mb-6 space-y-1 rounded-lg p-4 font-mono text-xs">
          <p>
            📄 index.html <span className="text-muted-foreground">— full page (Tailwind CDN)</span>
          </p>
          <p>
            📄 site.json{" "}
            <span className="text-muted-foreground">— theme + section definitions</span>
          </p>
          <p>
            📄 CREDITS.md <span className="text-muted-foreground">— block attributions</span>
          </p>
          <p>
            📄 README.md <span className="text-muted-foreground">— deployment guide</span>
          </p>
        </div>

        <p className="text-muted-foreground mb-4 text-xs">
          Note: Tailwind is loaded from CDN in the exported file. A future version will compile
          Tailwind to a static CSS file. See <code>docs/ARCHITECTURE.md</code>.
        </p>

        <div className="flex gap-3">
          <Button className="flex-1 gap-2" onClick={handleExportZip} disabled={exporting}>
            <Download className="h-4 w-4" />
            {exporting ? "Exporting…" : "Download ZIP"}
          </Button>
          <Button variant="outline" className="gap-2" onClick={handleCopyHtml}>
            <Copy className="h-4 w-4" />
            Copy HTML
          </Button>
        </div>
      </div>
    </div>
  );
}

function buildCredits(siteName: string, sections: SiteSection[]): string {
  const lines = [`# Credits for ${siteName}`, ""];
  lines.push(
    "This site was built with [Blocksmith](https://github.com/blocksmith-dev/blocksmith).",
    "",
  );
  lines.push("## Blocks used", "");

  const seen = new Set<string>();
  for (const section of sections) {
    if (section.versionId.startsWith("starter:")) {
      const slug = section.versionId.replace("starter:", "");
      if (seen.has(slug)) continue;
      seen.add(slug);
      const block = STARTER_BLOCKS.find((b) => b.slug === slug);
      if (block) {
        lines.push(
          `- **${block.blockJson.name}** (starter block, slot: ${block.blockJson.slot}) — MIT License`,
        );
      }
    }
  }

  lines.push(
    "",
    "All starter blocks are MIT licensed. See https://github.com/blocksmith-dev/blocksmith for details.",
  );
  return lines.join("\n");
}
