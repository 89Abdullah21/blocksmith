"use client";

import * as React from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GOOGLE_FONTS } from "@/lib/constants";
import type { SiteTheme } from "@/types/database";

const RADIUS_OPTIONS = [
  { label: "None", value: "0px" },
  { label: "Small", value: "6px" },
  { label: "Medium", value: "12px" },
  { label: "Large", value: "20px" },
  { label: "Full", value: "9999px" },
];

const THEME_PRESETS: Array<{ label: string; theme: Partial<SiteTheme> }> = [
  { label: "Indigo", theme: { primary: "#4f46e5", onPrimary: "#ffffff", ink: "#0f172a" } },
  { label: "Rose", theme: { primary: "#e11d48", onPrimary: "#ffffff", ink: "#1c1917" } },
  { label: "Emerald", theme: { primary: "#059669", onPrimary: "#ffffff", ink: "#052e16" } },
  { label: "Amber", theme: { primary: "#d97706", onPrimary: "#ffffff", ink: "#1c1917" } },
  { label: "Sky", theme: { primary: "#0284c7", onPrimary: "#ffffff", ink: "#0c4a6e" } },
  { label: "Violet", theme: { primary: "#7c3aed", onPrimary: "#ffffff", ink: "#1e1b4b" } },
];

const COLOR_FIELDS: Array<{ key: keyof SiteTheme; label: string }> = [
  { key: "primary", label: "Primary" },
  { key: "onPrimary", label: "On Primary" },
  { key: "surface", label: "Surface" },
  { key: "surfaceAlt", label: "Surface Alt" },
  { key: "ink", label: "Text (Ink)" },
  { key: "muted", label: "Muted Text" },
  { key: "line", label: "Border (Line)" },
];

interface ThemePanelProps {
  theme: SiteTheme;
  onChange: (theme: SiteTheme) => void;
}

export function ThemePanel({ theme, onChange }: ThemePanelProps) {
  function update(key: keyof SiteTheme, value: string) {
    onChange({ ...theme, [key]: value });
  }

  function applyPreset(preset: Partial<SiteTheme>) {
    onChange({ ...theme, ...preset });
  }

  return (
    <div className="p-3 space-y-4">
      {/* Presets */}
      <div>
        <Label className="text-xs mb-2 block">Presets</Label>
        <div className="flex flex-wrap gap-1.5">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.label}
              onClick={() => applyPreset(preset.theme)}
              className="flex items-center gap-1.5 rounded border px-2 py-1 text-xs hover:border-primary/50 transition-colors"
            >
              <span
                className="h-3 w-3 rounded-full"
                style={{ background: preset.theme.primary as string }}
              />
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Colors */}
      <div className="space-y-2">
        <Label className="text-xs">Colors</Label>
        {COLOR_FIELDS.map(({ key, label }) => (
          <div key={key} className="flex items-center gap-2">
            <input
              type="color"
              value={theme[key] as string}
              onChange={(e) => update(key, e.target.value)}
              className="h-7 w-9 cursor-pointer rounded border border-input shrink-0"
            />
            <Input
              value={theme[key] as string}
              onChange={(e) => update(key, e.target.value)}
              className="h-7 text-xs flex-1"
              maxLength={7}
            />
            <span className="text-[10px] text-muted-foreground w-20 shrink-0">{label}</span>
          </div>
        ))}
      </div>

      {/* Fonts */}
      <div className="space-y-2">
        <Label className="text-xs">Fonts</Label>
        <div className="space-y-1.5">
          <div>
            <Label className="text-[10px] text-muted-foreground">Heading</Label>
            <Select value={theme.fontHeading} onValueChange={(v) => update("fontHeading", v)}>
              <SelectTrigger className="h-7 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GOOGLE_FONTS.map((f) => (
                  <SelectItem key={f} value={f}>{f}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[10px] text-muted-foreground">Body</Label>
            <Select value={theme.fontBody} onValueChange={(v) => update("fontBody", v)}>
              <SelectTrigger className="h-7 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GOOGLE_FONTS.map((f) => (
                  <SelectItem key={f} value={f}>{f}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Radius */}
      <div className="space-y-1.5">
        <Label className="text-xs">Border radius</Label>
        <div className="flex gap-1 flex-wrap">
          {RADIUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => update("radius", opt.value)}
              className={`rounded border px-2.5 py-1 text-xs transition-colors ${
                theme.radius === opt.value
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border hover:border-primary/50"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Logo text */}
      <div className="space-y-1.5">
        <Label className="text-xs">Logo text</Label>
        <Input
          value={theme.logoText}
          onChange={(e) => update("logoText", e.target.value)}
          className="h-7 text-xs"
        />
      </div>
    </div>
  );
}
