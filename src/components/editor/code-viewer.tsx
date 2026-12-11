"use client";

import * as React from "react";
import Editor, { DiffEditor } from "@monaco-editor/react";
import { useTheme } from "next-themes";

interface CodeViewerProps {
  content: string;
  language?: string;
  readOnly?: boolean;
  onChange?: (value: string) => void;
  className?: string;
}

function getLanguage(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    js: "javascript",
    jsx: "javascript",
    html: "html",
    css: "css",
    json: "json",
    md: "markdown",
    sql: "sql",
    yml: "yaml",
    yaml: "yaml",
    txt: "plaintext",
    svg: "xml",
  };
  return map[ext] ?? "plaintext";
}

export function CodeViewer({
  content,
  language = "html",
  readOnly = true,
  onChange,
  className,
}: CodeViewerProps) {
  const { resolvedTheme } = useTheme();

  return (
    <div className={className}>
      <Editor
        height="400px"
        language={language}
        value={content}
        theme={resolvedTheme === "dark" ? "vs-dark" : "vs"}
        options={{
          readOnly,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          wordWrap: "on",
          fontSize: 13,
          lineNumbers: "on",
          folding: true,
          automaticLayout: true,
          padding: { top: 12, bottom: 12 },
        }}
        onChange={readOnly ? undefined : (val) => onChange?.(val ?? "")}
      />
    </div>
  );
}

export function DiffViewer({
  original,
  modified,
  language = "html",
  className,
}: {
  original: string;
  modified: string;
  language?: string;
  className?: string;
}) {
  const { resolvedTheme } = useTheme();

  return (
    <div className={className}>
      <DiffEditor
        height="500px"
        language={language}
        original={original}
        modified={modified}
        theme={resolvedTheme === "dark" ? "vs-dark" : "vs"}
        options={{
          readOnly: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 13,
          automaticLayout: true,
        }}
      />
    </div>
  );
}

export { getLanguage };
