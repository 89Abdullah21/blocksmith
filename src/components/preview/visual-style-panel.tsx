"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getStyleGroups } from "@/lib/visual-editor/schema";
import type {
  VisualElementKind,
  VisualSelectedElement,
  VisualStyleControl,
  VisualStyleRule,
} from "@/lib/visual-editor/types";

const KIND_LABELS: Record<VisualElementKind, string> = {
  button: "Button / Link",
  heading: "Heading",
  text: "Text",
  image: "Image",
  section: "Section",
  container: "Container",
  generic: "Element",
};

function toHexColor(input: string): string {
  const value = input.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(value)) return value;
  if (/^#[0-9a-f]{3}$/.test(value)) {
    return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
  }
  const rgb = value.match(
    /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/,
  );
  if (rgb) {
    const channel = (raw: string) => {
      const n = Math.max(0, Math.min(255, Math.round(Number(raw))));
      return n.toString(16).padStart(2, "0");
    };
    return `#${channel(rgb[1] ?? "0")}${channel(rgb[2] ?? "0")}${channel(rgb[3] ?? "0")}`;
  }
  return "#000000";
}

interface DraftInputProps {
  value: string;
  placeholder?: string;
  onCommit: (value: string | null) => void;
  normalizePx?: boolean;
}

function DraftInput({ value, placeholder, onCommit, normalizePx }: DraftInputProps) {
  const [draft, setDraft] = React.useState(value);
  const lastCommitted = React.useRef(value);

  React.useEffect(() => {
    setDraft(value);
    lastCommitted.current = value;
  }, [value]);

  function commit() {
    const trimmed = draft.trim();
    if (!trimmed) {
      lastCommitted.current = "";
      onCommit(null);
      setDraft(value);
      return;
    }
    const normalized =
      normalizePx && /^-?\d+(\.\d+)?$/.test(trimmed) ? `${trimmed}px` : trimmed;
    setDraft(normalized);
    if (normalized !== lastCommitted.current) {
      lastCommitted.current = normalized;
      onCommit(normalized);
    }
  }

  return (
    <Input
      value={draft}
      placeholder={placeholder}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
          (event.target as HTMLInputElement).blur();
        }
      }}
      className="h-8 px-2 text-xs"
    />
  );
}

function ColorInput({
  value,
  onCommit,
}: {
  value: string;
  onCommit: (value: string | null) => void;
}) {
  const [draft, setDraft] = React.useState(value);
  const lastCommitted = React.useRef(value);

  React.useEffect(() => {
    setDraft(value);
    lastCommitted.current = value;
  }, [value]);

  function commitText() {
    const trimmed = draft.trim();
    if (!trimmed) {
      lastCommitted.current = "";
      setDraft(value);
      onCommit(null);
      return;
    }
    setDraft(trimmed);
    if (trimmed !== lastCommitted.current) {
      lastCommitted.current = trimmed;
      onCommit(trimmed);
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <input
        type="color"
        value={toHexColor(draft || value)}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          if (next !== lastCommitted.current) {
            lastCommitted.current = next;
            onCommit(next);
          }
        }}
        aria-label="Pick color"
        className="h-8 w-9 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-0.5"
      />
      <Input
        value={draft}
        placeholder="transparent"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commitText}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commitText();
            (event.target as HTMLInputElement).blur();
          }
        }}
        className="h-8 px-2 text-xs"
      />
    </div>
  );
}

function PropertyRow({
  label,
  overridden,
  onReset,
  children,
}: {
  label: string;
  overridden: boolean;
  onReset: () => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-[11px] font-medium">{label}</span>
        {overridden && (
          <button
            type="button"
            onClick={onReset}
            title="Reset to original"
            aria-label={`Reset ${label}`}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function ElementTextInput({
  value,
  overridden,
  onChange,
  onReset,
}: {
  value: string;
  overridden: boolean;
  onChange: (text: string) => void;
  onReset: () => void;
}) {
  const [draft, setDraft] = React.useState(value);
  const focusedRef = React.useRef(false);

  React.useEffect(() => {
    if (!focusedRef.current) setDraft(value);
  }, [value]);

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label
          htmlFor="visual-element-text"
          className="text-muted-foreground text-[11px] font-medium"
        >
          Text
        </label>
        {overridden && (
          <button
            type="button"
            onClick={onReset}
            title="Reset to original text"
            aria-label="Reset text"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        )}
      </div>
      <Input
        id="visual-element-text"
        value={draft}
        maxLength={2000}
        placeholder="Write the element text"
        onFocus={() => {
          focusedRef.current = true;
        }}
        onBlur={() => {
          focusedRef.current = false;
        }}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          onChange(next);
        }}
        className="h-8 px-2 text-xs"
      />
      <p className="text-muted-foreground mt-1 text-[10px] leading-relaxed">
        Type any text you want. The preview updates as you type.
      </p>
    </div>
  );
}

interface VisualStylePanelProps {
  selected: VisualSelectedElement;
  rule?: VisualStyleRule;
  textOverridden: boolean;
  /** Whether Reset has something to undo besides styles and text. */
  hasOtherEdits?: boolean;
  onStyleChange: (property: string, value: string | null) => void;
  onTextChange: (text: string) => void;
  onResetText: () => void;
  onResetElement: () => void;
  onSelectAncestor: (selector: string) => void;
  /** Link settings, shown below the text content where links are supported. */
  linkEditor?: React.ReactNode;
}

export function VisualStylePanel({
  selected,
  rule,
  textOverridden,
  hasOtherEdits = false,
  onStyleChange,
  onTextChange,
  onResetText,
  onResetElement,
  onSelectAncestor,
  linkEditor,
}: VisualStylePanelProps) {
  const groups = React.useMemo(() => getStyleGroups(selected.kind), [selected.kind]);

  function current(property: string): { value: string; overridden: boolean } {
    const override = rule?.styles[property];
    if (override !== undefined) return { value: override, overridden: true };
    return { value: selected.computed[property] ?? "", overridden: false };
  }

  function renderControl(control: VisualStyleControl) {
    if (control.kind === "spacing") {
      const sides = [
        { suffix: "top", short: "T" },
        { suffix: "right", short: "R" },
        { suffix: "bottom", short: "B" },
        { suffix: "left", short: "L" },
      ] as const;
      const properties = sides.map((side) => `${control.propertyPrefix}-${side.suffix}`);
      const anyOverridden = properties.some((prop) => rule?.styles[prop] !== undefined);

      return (
        <div key={control.propertyPrefix}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-muted-foreground text-[11px] font-medium">{control.label}</span>
            {anyOverridden && (
              <button
                type="button"
                onClick={() => {
                  for (const prop of properties) onStyleChange(prop, null);
                }}
                title={`Reset ${control.label.toLowerCase()}`}
                aria-label={`Reset ${control.label}`}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {sides.map((side, index) => {
              const prop = properties[index]!;
              const value = current(prop);
              return (
                <label key={side.suffix} className="block">
                  <span className="text-muted-foreground mb-0.5 block text-center text-[9px] font-semibold uppercase">
                    {side.short}
                  </span>
                  <DraftInput
                    value={value.value}
                    placeholder="0"
                    normalizePx
                    onCommit={(next) => onStyleChange(prop, next)}
                  />
                </label>
              );
            })}
          </div>
        </div>
      );
    }

    const value = current(control.property);
    return (
      <PropertyRow
        key={control.property}
        label={control.label}
        overridden={value.overridden}
        onReset={() => onStyleChange(control.property, null)}
      >
        {control.kind === "color" && (
          <ColorInput value={value.value} onCommit={(next) => onStyleChange(control.property, next)} />
        )}
        {control.kind === "length" && (
          <DraftInput
            value={value.value}
            placeholder={control.placeholder ?? "auto"}
            normalizePx
            onCommit={(next) => onStyleChange(control.property, next)}
          />
        )}
        {control.kind === "text" && (
          <DraftInput
            value={value.value}
            placeholder={control.placeholder ?? ""}
            onCommit={(next) => onStyleChange(control.property, next)}
          />
        )}
        {control.kind === "select" && (
          <Select
            value={value.value || undefined}
            onValueChange={(next) => onStyleChange(control.property, next)}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Default" />
            </SelectTrigger>
            <SelectContent>
              {!control.options.some((option) => option.value === value.value) &&
                value.value && (
                  <SelectItem value={value.value}>{value.value}</SelectItem>
                )}
              {control.options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </PropertyRow>
    );
  }

  const ancestors = [...selected.ancestors].reverse();

  return (
    <div>
      <div className="border-b px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-muted-foreground text-[10px] font-semibold tracking-[0.14em] uppercase">
              {KIND_LABELS[selected.kind]}
            </p>
            <p className="mt-1 truncate text-sm font-medium">
              {selected.text || selected.label}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 shrink-0 gap-1 px-2 text-xs"
            onClick={onResetElement}
            disabled={!rule && !textOverridden && !hasOtherEdits}
            title="Reset all edits on this element"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </Button>
        </div>

        <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-1 text-[10px]">
          <span>Select parent:</span>
          {ancestors.map((ancestor) => (
            <button
              key={ancestor.selector}
              type="button"
              onClick={() => onSelectAncestor(ancestor.selector)}
              className="hover:border-primary/60 hover:text-foreground max-w-[130px] truncate rounded border px-1.5 py-0.5 transition-colors"
              title={ancestor.selector}
            >
              {ancestor.label}
            </button>
          ))}
          <Badge variant="secondary" className="max-w-[130px] truncate rounded px-1.5 py-0 text-[10px]">
            {selected.tag}
          </Badge>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {selected.canEditText && (
          <section>
            <h4 className="text-muted-foreground mb-2 text-[10px] font-semibold tracking-[0.14em] uppercase">
              Content
            </h4>
            <ElementTextInput
              key={`${selected.sectionId ?? ""}:${selected.selector}`}
              value={selected.text}
              overridden={textOverridden}
              onChange={onTextChange}
              onReset={onResetText}
            />
          </section>
        )}
        {linkEditor}
        {groups.map((group) => (
          <section key={group.title}>
            <h4 className="text-muted-foreground mb-2 text-[10px] font-semibold tracking-[0.14em] uppercase">
              {group.title}
            </h4>
            <div className="space-y-3">{group.controls.map(renderControl)}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
