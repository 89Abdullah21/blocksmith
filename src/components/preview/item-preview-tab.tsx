"use client";

import * as React from "react";
import { BlockPreview } from "./block-preview";
import { VisualPreviewEditor } from "./visual-preview-editor";
import type { VisualEditorConfig } from "./visual-preview-editor";
import type { BlockJson } from "@/types/database";
import { renderBlock } from "@/lib/blocks/render";
import { applyStoredVisualTextOverrides } from "@/lib/visual-editor/text";

interface ItemPreviewTabProps {
  htmlContent: string | null;
  blockJson: BlockJson | null;
  editor?: VisualEditorConfig | null;
}

export function ItemPreviewTab({ htmlContent, blockJson, editor }: ItemPreviewTabProps) {
  const baseSrcDoc = React.useMemo(() => {
    if (!htmlContent) return "";
    if (blockJson) {
      return renderBlock(htmlContent, blockJson);
    }
    // Plain HTML item — wrap in minimal preview doc
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0">${htmlContent}</body></html>`;
  }, [htmlContent, blockJson]);

  // When the interactive editor is mounted it applies saved text overrides
  // through the bridge so they can be reset to the underlying template text.
  // Read-only previews bake them into the document here.
  const srcDoc = React.useMemo(
    () => (editor ? baseSrcDoc : applyStoredVisualTextOverrides(baseSrcDoc)),
    [baseSrcDoc, editor],
  );

  if (!htmlContent) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16">
        <p className="text-sm text-muted-foreground">No HTML file found in this version.</p>
      </div>
    );
  }

  if (editor) {
    return <VisualPreviewEditor srcDoc={srcDoc} editor={editor} />;
  }

  return <BlockPreview srcDoc={srcDoc} className="min-h-[500px]" />;
}
