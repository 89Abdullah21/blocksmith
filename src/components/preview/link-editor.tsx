"use client";

import * as React from "react";
import { Link2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { normalizeLinkHref, sectionAnchorId } from "@/lib/visual-editor/links";
import type { VisualLinkRule, VisualSelectedElement } from "@/lib/visual-editor/types";

interface LinkEditorProps {
  selected: VisualSelectedElement;
  /** Links already added to the selected element. */
  links: VisualLinkRule[];
  /** Sections of this page that a link can jump to. */
  sections: Array<{ id: string; name: string }>;
  onSave: (link: VisualLinkRule) => void;
  onRemove: (link: VisualLinkRule) => void;
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function LinkEditor(props: LinkEditorProps) {
  const { selected } = props;
  if (!selected.linkMode || selected.linkMode === "none") return null;

  return (
    <section>
      <h4 className="text-muted-foreground mb-2 text-[10px] font-semibold tracking-[0.14em] uppercase">
        Link
      </h4>
      {selected.linkMode === "inside" ? (
        <p className="text-muted-foreground text-[11px] leading-relaxed">
          This text is already part of a link or button. Choose it under “Select parent” to change
          where it goes.
        </p>
      ) : (
        // A new element or text selection starts a fresh form.
        <LinkForm
          key={[
            selected.sectionId,
            selected.selector,
            selected.linkText,
            selected.linkOccurrence,
          ].join("|")}
          {...props}
        />
      )}
    </section>
  );
}

function LinkForm({ selected, links, sections, onSave, onRemove }: LinkEditorProps) {
  const isText = selected.linkMode === "text";
  // Links and buttons have a single destination, so show the current one.
  const initialHref = isText ? "" : (links[0]?.href ?? normalizeLinkHref(selected.href ?? "") ?? "");
  const initialSection = sections.find(
    (section) => `#${sectionAnchorId(section.id)}` === initialHref,
  );

  const crossesElements = (selected.linkOccurrence ?? 0) < 0;
  const [text, setText] = React.useState(crossesElements ? "" : (selected.linkText ?? ""));
  const [occurrence, setOccurrence] = React.useState(Math.max(0, selected.linkOccurrence ?? 0));
  const [target, setTarget] = React.useState<"url" | "section">(initialSection ? "section" : "url");
  const [url, setUrl] = React.useState(initialSection ? "" : initialHref);
  const [sectionId, setSectionId] = React.useState(initialSection?.id ?? sections[0]?.id ?? "");
  const [newTab, setNewTab] = React.useState(!isText && links[0] ? links[0].newTab : false);
  const [error, setError] = React.useState<string | null>(null);

  function save(event: React.FormEvent) {
    event.preventDefault();
    const phrase = isText ? normalizeText(text) : "";
    if (phrase && !normalizeText(selected.text).includes(phrase)) {
      setError("That text is not in this element. Check the spelling and capital letters.");
      return;
    }
    const href =
      target === "section"
        ? sectionId && `#${sectionAnchorId(sectionId)}`
        : normalizeLinkHref(url);
    if (!href) {
      setError(
        target === "section"
          ? "Choose a section to link to."
          : "Enter an address such as https://example.com, /about or name@example.com.",
      );
      return;
    }
    setError(null);
    onSave({
      selector: selected.selector,
      text: phrase,
      occurrence: phrase ? occurrence : 0,
      href,
      newTab: target === "url" && newTab,
    });
  }

  function describe(href: string): string {
    const section = sections.find((item) => `#${sectionAnchorId(item.id)}` === href);
    return section ? `Section: ${section.name}` : href;
  }

  return (
    <form onSubmit={save} className="space-y-2">
      {isText && (
        <div>
          <label
            htmlFor="visual-link-text"
            className="text-muted-foreground mb-1 block text-[11px] font-medium"
          >
            Text to link
          </label>
          <Input
            id="visual-link-text"
            value={text}
            maxLength={300}
            placeholder="Whole text"
            onChange={(event) => {
              setText(event.target.value);
              setOccurrence(0);
            }}
            className="h-8 px-2 text-xs"
          />
          <p className="text-muted-foreground mt-1 text-[10px] leading-relaxed">
            {crossesElements
              ? "That selection spans differently formatted text. Select a smaller piece."
              : "Double-click a word or drag over text in the preview, or type it here. Leave empty to link the whole text."}
          </p>
        </div>
      )}

      <div className="bg-muted/60 flex rounded-lg p-0.5 text-[11px] font-medium">
        {(
          [
            { id: "url", label: "Web address" },
            { id: "section", label: "Page section" },
          ] as const
        ).map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={target === option.id}
            onClick={() => {
              setTarget(option.id);
              setError(null);
            }}
            className={cn(
              "flex-1 rounded-md px-1.5 py-1 transition-colors",
              target === option.id
                ? "text-foreground bg-white shadow-sm dark:bg-white/10"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {target === "url" ? (
        <>
          <Input
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://example.com or /about"
            aria-label="Link address"
            className="h-8 px-2 text-xs"
          />
          <label className="flex items-center gap-1.5 text-[11px]">
            <input
              type="checkbox"
              checked={newTab}
              onChange={(event) => setNewTab(event.target.checked)}
            />
            Open in a new tab
          </label>
        </>
      ) : (
        <select
          value={sectionId}
          onChange={(event) => setSectionId(event.target.value)}
          aria-label="Section to link to"
          className="border-input bg-background h-8 w-full rounded-md border px-2 text-xs"
        >
          {sections.map((section, index) => (
            <option key={section.id} value={section.id}>
              {index + 1}. {section.name}
            </option>
          ))}
        </select>
      )}

      {error && (
        <p role="alert" className="text-destructive text-[11px]">
          {error}
        </p>
      )}
      <Button type="submit" size="sm" variant="outline" className="h-8 w-full gap-1.5 text-xs">
        <Link2 className="h-3.5 w-3.5" />
        {isText ? "Add link" : "Set link"}
      </Button>

      {links.length > 0 && (
        <ul className="space-y-1 pt-1" aria-label="Links in this element">
          {links.map((link) => {
            const missing = !!link.text && !normalizeText(selected.text).includes(link.text);
            return (
              <li
                key={`${link.text}|${link.occurrence}`}
                className="flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px]"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {link.text || (isText ? "Whole text" : "This element")}
                  </p>
                  <p
                    className={cn(
                      "truncate text-[10px]",
                      missing ? "text-destructive" : "text-muted-foreground",
                    )}
                    title={link.href}
                  >
                    {missing ? "This text is no longer here" : describe(link.href)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(link)}
                  aria-label={`Remove link ${link.text || link.href}`}
                  className="text-muted-foreground hover:text-destructive p-0.5"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </form>
  );
}
