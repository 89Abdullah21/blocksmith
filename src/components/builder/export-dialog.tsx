"use client";

import * as React from "react";
import { Download, Copy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { renderPage, resolveSiteSections } from "@/lib/sites/render-page";
import type { SiteFragmentMap } from "@/lib/sites/render-page";
import type { SiteTheme, SiteSection } from "@/types/database";

const POLL_INTERVAL_MS = 1500;
const POLL_TIMEOUT_MS = 2 * 60 * 1000;

type ExportJobStatus = {
  state?: string;
  progress?: number;
  url?: string;
  filename?: string;
  error?: string;
};

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error ?? fallback;
  } catch {
    // Use the default message when the response has no JSON body.
    return fallback;
  }
}

function downloadUrl(href: string, filename: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.rel = "noopener";
  a.click();
}

interface ExportDialogProps {
  siteId: string;
  siteName: string;
  theme: SiteTheme;
  sections: SiteSection[];
  fragments?: SiteFragmentMap;
  onClose: () => void;
}

export function ExportDialog({
  siteId,
  siteName,
  theme,
  sections,
  fragments = {},
  onClose,
}: ExportDialogProps) {
  const [exporting, setExporting] = React.useState(false);
  const [progressLabel, setProgressLabel] = React.useState<string | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  // Stop polling a queued export when the dialog closes (unmounts).
  React.useEffect(() => () => abortRef.current?.abort(), []);

  const exportHtml = React.useMemo(() => {
    const resolved = resolveSiteSections(sections, fragments);
    return renderPage(theme, resolved, { mode: "export" });
  }, [theme, sections, fragments]);

  // Queue mode: poll the job until it completes, then return its signed URL.
  async function waitForExportJob(
    jobId: string,
    signal: AbortSignal,
  ): Promise<{ url: string; filename?: string }> {
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    while (Date.now() < deadline) {
      await wait(POLL_INTERVAL_MS, signal);
      const response = await fetch(`/api/sites/${siteId}/export/${jobId}`, {
        cache: "no-store",
        signal,
      });
      if (response.status === 503) continue; // status briefly unavailable: keep trying
      if (!response.ok) throw new Error(await readError(response, "Export failed"));

      const status = (await response.json()) as ExportJobStatus;
      if (status.state === "completed" && status.url) {
        return { url: status.url, filename: status.filename };
      }
      if (status.state === "failed") throw new Error(status.error ?? "Export failed");
      const progress = typeof status.progress === "number" ? Math.round(status.progress) : 0;
      setProgressLabel(progress > 0 ? `Preparing export… ${progress}%` : "Preparing export…");
    }
    throw new Error("The export is taking longer than expected. Please try again.");
  }

  async function handleExportZip() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setExporting(true);
    setProgressLabel(null);
    try {
      const response = await fetch(`/api/sites/${siteId}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: siteName, theme, sections }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(await readError(response, "Export failed"));
      }

      if (response.status === 202) {
        const { jobId } = (await response.json()) as { jobId: string };
        setProgressLabel("Preparing export…");
        const result = await waitForExportJob(jobId, controller.signal);
        const fallbackName = `${siteName.replace(/[^a-z0-9]/gi, "-").toLowerCase() || "site"}.zip`;
        downloadUrl(result.url, result.filename ?? fallbackName);
        toast.success("Site exported!");
        return;
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const filename =
        disposition.match(/filename="?([^";]+)"?/i)?.[1] ??
        `${siteName.replace(/[^a-z0-9]/gi, "-").toLowerCase() || "site"}.zip`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Site exported!");
    } catch (err) {
      if (controller.signal.aborted) return; // dialog closed or export restarted
      toast.error("Export failed: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      if (abortRef.current === controller) {
        setExporting(false);
        setProgressLabel(null);
      }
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
          Download a complete ZIP with the page, combined CSS and JS, and every asset used by its
          templates.
        </p>

        <div className="bg-muted/40 mb-6 space-y-1 rounded-lg p-4 font-mono text-xs">
          <p>
            📄 index.html <span className="text-muted-foreground">— full page</span>
          </p>
          <p>
            🎨 styles.css{" "}
            <span className="text-muted-foreground">— compiled Tailwind + all template CSS</span>
          </p>
          <p>
            ⚙️ scripts.js{" "}
            <span className="text-muted-foreground">— all template scripts combined</span>
          </p>
          <p>
            🖼️ assets/{" "}
            <span className="text-muted-foreground">— images, fonts, and other template files</span>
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
          Multiple templates are merged into one <code>styles.css</code> and one{" "}
          <code>scripts.js</code>, so the exported folder works without any build step or CDN
          runtime.
        </p>

        <div className="flex gap-3">
          <Button className="flex-1 gap-2" onClick={handleExportZip} disabled={exporting}>
            <Download className="h-4 w-4" />
            {exporting ? (progressLabel ?? "Exporting…") : "Download ZIP"}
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
