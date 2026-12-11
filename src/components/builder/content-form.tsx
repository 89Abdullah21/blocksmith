"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { BlockField } from "@/types/database";

interface ContentFormProps {
  fields: BlockField[];
  content: Record<string, unknown>;
  onChange: (content: Record<string, unknown>) => void;
}

export function ContentForm({ fields, content, onChange }: ContentFormProps) {
  function update(key: string, value: unknown) {
    onChange({ ...content, [key]: value });
  }

  return (
    <div className="space-y-4">
      {fields.map((field) => (
        <FieldInput
          key={field.key}
          field={field}
          value={content[field.key]}
          onChange={(v) => update(field.key, v)}
        />
      ))}
    </div>
  );
}

interface FieldInputProps {
  field: BlockField;
  value: unknown;
  onChange: (value: unknown) => void;
}

function FieldInput({ field, value, onChange }: FieldInputProps) {
  if (field.type === "text" || field.type === "url") {
    return (
      <div className="space-y-1">
        <Label className="text-xs">{field.label}</Label>
        <Input
          value={typeof value === "string" ? value : (field.default as string | undefined) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 text-xs"
          placeholder={field.type === "url" ? "https://" : field.label}
        />
      </div>
    );
  }

  if (field.type === "textarea") {
    return (
      <div className="space-y-1">
        <Label className="text-xs">{field.label}</Label>
        <Textarea
          value={typeof value === "string" ? value : (field.default as string | undefined) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className="text-xs min-h-16"
          rows={3}
        />
      </div>
    );
  }

  if (field.type === "color") {
    const val = typeof value === "string" ? value : (field.default as string | undefined) ?? "#000000";
    return (
      <div className="space-y-1">
        <Label className="text-xs">{field.label}</Label>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={val}
            onChange={(e) => onChange(e.target.value)}
            className="h-7 w-9 cursor-pointer rounded border border-input"
          />
          <Input
            value={val}
            onChange={(e) => onChange(e.target.value)}
            className="h-7 text-xs flex-1"
            maxLength={7}
          />
        </div>
      </div>
    );
  }

  if (field.type === "boolean") {
    const val = typeof value === "boolean" ? value : (field.default as boolean | undefined) ?? false;
    return (
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id={field.key}
          checked={val}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 rounded border-input"
        />
        <Label htmlFor={field.key} className="text-xs">{field.label}</Label>
      </div>
    );
  }

  if (field.type === "select") {
    const val = typeof value === "string" ? value : (field.default as string | undefined) ?? field.options[0]?.value ?? "";
    return (
      <div className="space-y-1">
        <Label className="text-xs">{field.label}</Label>
        <Select value={val} onValueChange={onChange}>
          <SelectTrigger className="h-7 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {field.options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  if (field.type === "image") {
    const img = value as { src: string; alt: string } | undefined;
    const def = field.default as { src: string; alt: string } | undefined;
    return (
      <div className="space-y-1">
        <Label className="text-xs">{field.label}</Label>
        <Input
          value={img?.src ?? def?.src ?? ""}
          onChange={(e) => onChange({ src: e.target.value, alt: img?.alt ?? def?.alt ?? "" })}
          className="h-7 text-xs"
          placeholder="https://…"
        />
        <Input
          value={img?.alt ?? def?.alt ?? ""}
          onChange={(e) => onChange({ src: img?.src ?? def?.src ?? "", alt: e.target.value })}
          className="h-7 text-xs"
          placeholder="Alt text"
        />
      </div>
    );
  }

  if (field.type === "list") {
    const listField = field;
    const items = (Array.isArray(value) ? value : (listField.default as unknown[] | undefined) ?? []) as Array<Record<string, string>>;

    function updateItem(idx: number, key: string, val: string) {
      const next = items.map((item, i) => (i === idx ? { ...item, [key]: val } : item));
      onChange(next);
    }

    function addItem() {
      const empty = Object.fromEntries(listField.item.map((f) => [f.key, ""]));
      onChange([...items, empty]);
    }

    function removeItem(idx: number) {
      onChange(items.filter((_, i) => i !== idx));
    }

    return (
      <div className="space-y-2">
        <Label className="text-xs">{field.label}</Label>
        {items.map((item, idx) => (
          <div key={idx} className="rounded border p-2 space-y-1">
            {listField.item.map((subField) => (
              <div key={subField.key} className="space-y-0.5">
                <Label className="text-[10px] text-muted-foreground">{subField.label}</Label>
                <Input
                  value={item[subField.key] ?? ""}
                  onChange={(e) => updateItem(idx, subField.key, e.target.value)}
                  className="h-6 text-xs"
                />
              </div>
            ))}
            <button
              onClick={() => removeItem(idx)}
              className="mt-1 text-xs text-destructive hover:text-destructive/80"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
        {(!listField.max || items.length < listField.max) && (
          <Button variant="outline" size="sm" className="w-full h-7 text-xs gap-1" onClick={addItem}>
            <Plus className="h-3 w-3" /> Add item
          </Button>
        )}
      </div>
    );
  }

  return null;
}
