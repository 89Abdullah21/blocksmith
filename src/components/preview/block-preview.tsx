"use client";

import * as React from "react";
import { RefreshCw, Maximize2, ExternalLink, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type DeviceMode = "desktop" | "tablet" | "mobile";

const DEVICE_WIDTHS: Record<DeviceMode, number> = {
  desktop: 1280,
  tablet: 768,
  mobile: 375,
};

interface RuntimeError {
  message: string;
  filename?: string;
  lineno?: number;
}

interface BlockPreviewProps {
  srcDoc: string;
  className?: string;
}

export function BlockPreview({ srcDoc, className }: BlockPreviewProps) {
  const [device, setDevice] = React.useState<DeviceMode>("desktop");
  const [errors, setErrors] = React.useState<RuntimeError[]>([]);
  const [showErrors, setShowErrors] = React.useState(false);
  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const [key, setKey] = React.useState(0);

  React.useEffect(() => {
    function handleMessage(e: MessageEvent) {
      if (iframeRef.current && e.source !== iframeRef.current.contentWindow) return;
      if (typeof e.data !== "object" || !e.data) return;

      const msg = e.data as { type: string; message?: string; filename?: string; lineno?: number };
      if (msg.type === "runtime-error") {
        setErrors((prev) => [
          ...prev,
          { message: msg.message ?? "Unknown error", filename: msg.filename, lineno: msg.lineno },
        ]);
        setShowErrors(true);
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  function refresh() {
    setErrors([]);
    setKey((k) => k + 1);
  }

  function openFullscreen() {
    const blob = new Blob([srcDoc], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank");
    if (win) {
      win.addEventListener("unload", () => URL.revokeObjectURL(url));
    }
  }

  const width = DEVICE_WIDTHS[device];

  return (
    <div className={cn("flex flex-col rounded-lg border bg-muted/30 overflow-hidden", className)}>
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 border-b bg-card px-3 py-1.5">
        <div className="flex gap-1">
          {(["desktop", "tablet", "mobile"] as DeviceMode[]).map((d) => (
            <Button
              key={d}
              variant="ghost"
              size="sm"
              className={cn(
                "h-7 px-2.5 text-xs capitalize",
                device === d && "bg-primary/10 text-primary",
              )}
              onClick={() => setDevice(d)}
            >
              {d === "desktop" ? "1280" : d === "tablet" ? "768" : "375"}
            </Button>
          ))}
        </div>
        <div className="flex gap-1">
          {errors.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-xs text-destructive hover:text-destructive"
              onClick={() => setShowErrors((s) => !s)}
            >
              <AlertCircle className="h-3.5 w-3.5" />
              {errors.length} error{errors.length !== 1 ? "s" : ""}
            </Button>
          )}
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={refresh}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={openFullscreen}>
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Preview area */}
      <div className="flex flex-1 justify-center overflow-auto bg-muted/20 p-4">
        <div
          className="relative overflow-hidden rounded bg-white shadow-sm transition-all duration-200"
          style={{ width, minHeight: 300, maxWidth: "100%" }}
        >
          <iframe
            key={key}
            ref={iframeRef}
            srcDoc={srcDoc}
            sandbox="allow-scripts"
            className="block w-full border-0"
            style={{ height: 500 }}
            title="Block preview"
          />
        </div>
      </div>

      {/* Error console */}
      {showErrors && errors.length > 0 && (
        <div className="border-t bg-destructive/5 p-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-medium text-destructive">Runtime errors</span>
            <button
              className="text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setErrors([])}
            >
              Clear
            </button>
          </div>
          <div className="space-y-1">
            {errors.map((err, i) => (
              <div key={i} className="font-mono text-xs text-destructive">
                {err.filename && (
                  <span className="text-muted-foreground">
                    {err.filename.split("/").pop()}:{err.lineno}{" "}
                  </span>
                )}
                {err.message}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Fullscreen button (kept for direct export)
export function FullscreenButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" size="icon" onClick={onClick}>
      <Maximize2 className="h-4 w-4" />
    </Button>
  );
}
