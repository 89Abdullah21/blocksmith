"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  Box,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Heading,
  Image as ImageIcon,
  LayoutTemplate,
  ListTree,
  MousePointerClick,
  Square,
  Type,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { VisualElementKind, VisualStructureNode } from "@/lib/visual-editor/types";

const KIND_META: Record<VisualElementKind, { label: string; icon: typeof Box }> = {
  button: { label: "Button", icon: MousePointerClick },
  heading: { label: "Heading", icon: Heading },
  text: { label: "Text", icon: Type },
  image: { label: "Image", icon: ImageIcon },
  section: { label: "Section", icon: LayoutTemplate },
  container: { label: "Container", icon: Box },
  generic: { label: "Element", icon: Square },
};

const PANEL_WIDTH = 300;
const PANEL_HEIGHT = 440;
const EDGE = 8;
const HEADER_HEIGHT = 40;

type ElementRef = Pick<VisualStructureNode, "selector" | "sectionId">;

function keyOf(ref: ElementRef): string {
  return `${ref.sectionId ?? ""}|${ref.selector}`;
}

/** Keys of every ancestor of `target`, or null when it is not in the tree. */
function findAncestorKeys(nodes: VisualStructureNode[], target: string): string[] | null {
  for (const node of nodes) {
    const key = keyOf(node);
    if (key === target) return [];
    const below = findAncestorKeys(node.children, target);
    if (below) return [key, ...below];
  }
  return null;
}

function clampPosition(x: number, y: number, width: number) {
  return {
    x: Math.max(EDGE, Math.min(x, window.innerWidth - width - EDGE)),
    y: Math.max(EDGE, Math.min(y, window.innerHeight - HEADER_HEIGHT - EDGE)),
  };
}

interface StructurePanelProps {
  nodes: VisualStructureNode[];
  selected: ElementRef | null;
  /** Friendly names for site sections, keyed by section id. */
  sectionNames?: Record<string, string>;
  onSelect: (node: VisualStructureNode) => void;
  onHover: (node: VisualStructureNode | null) => void;
  onClose: () => void;
}

/** Draggable outline of every element on the page. */
export function StructurePanel({
  nodes,
  selected,
  sectionNames = {},
  onSelect,
  onHover,
  onClose,
}: StructurePanelProps) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const dragRef = React.useRef<{ dx: number; dy: number } | null>(null);
  // Opens beside the right-hand editing sidebar so it does not cover it.
  const [position, setPosition] = React.useState(() =>
    clampPosition(window.innerWidth - 340 - PANEL_WIDTH - 24, 120, PANEL_WIDTH),
  );
  const [defaultDepth, setDefaultDepth] = React.useState(1);
  const [toggled, setToggled] = React.useState<Record<string, boolean>>({});

  const selectedKey = selected ? keyOf(selected) : null;

  // Reveal the selected element, including when it was clicked in the preview.
  const revealedKey = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!selectedKey) {
      revealedKey.current = null;
      return;
    }
    if (revealedKey.current === selectedKey) return;
    const ancestors = findAncestorKeys(nodes, selectedKey);
    if (!ancestors) return;
    revealedKey.current = selectedKey;
    setToggled((previous) => ({
      ...previous,
      ...Object.fromEntries(ancestors.map((key) => [key, true])),
    }));
  }, [selectedKey, nodes]);

  React.useEffect(() => {
    if (!selectedKey) return;
    panelRef.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView?.({ block: "nearest" });
  }, [selectedKey, toggled]);

  React.useEffect(() => {
    function keepOnScreen() {
      const width = panelRef.current?.offsetWidth ?? PANEL_WIDTH;
      setPosition((current) => clampPosition(current.x, current.y, width));
    }
    window.addEventListener("resize", keepOnScreen);
    return () => window.removeEventListener("resize", keepOnScreen);
  }, []);

  function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target as Element).closest("button")) return;
    dragRef.current = { dx: event.clientX - position.x, dy: event.clientY - position.y };
    // Capturing keeps the drag alive while the pointer is above the preview iframe.
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function drag(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    setPosition(
      clampPosition(
        event.clientX - dragRef.current.dx,
        event.clientY - dragRef.current.dy,
        panelRef.current?.offsetWidth ?? PANEL_WIDTH,
      ),
    );
  }

  function endDrag() {
    dragRef.current = null;
  }

  function setAll(open: boolean) {
    setDefaultDepth(open ? Infinity : 0);
    setToggled({});
  }

  function renderNode(node: VisualStructureNode, depth: number): React.ReactNode {
    const key = keyOf(node);
    const hasChildren = node.children.length > 0;
    const open = hasChildren && (toggled[key] ?? depth < defaultDepth);
    const isSelected = key === selectedKey;
    const meta = KIND_META[node.kind];
    const Icon = meta.icon;
    const sectionName = node.isSection && node.sectionId ? sectionNames[node.sectionId] : undefined;
    const label = sectionName ?? meta.label;

    return (
      <li key={key}>
        <div
          className={cn(
            "flex h-7 items-center rounded-md pr-1.5 transition-colors",
            isSelected ? "bg-primary/15 text-primary" : "hover:bg-muted",
          )}
          style={{ paddingLeft: Math.min(depth, 12) * 12 }}
          onMouseEnter={() => onHover(node)}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={() => setToggled((previous) => ({ ...previous, [key]: !open }))}
              aria-expanded={open}
              aria-label={`${open ? "Collapse" : "Expand"} ${label}`}
              className="text-muted-foreground hover:text-foreground flex h-7 w-5 shrink-0 items-center justify-center"
            >
              <ChevronRight className={cn("h-3 w-3 transition-transform", open && "rotate-90")} />
            </button>
          ) : (
            <span className="w-5 shrink-0" />
          )}
          <button
            type="button"
            onClick={() => {
              if (!node.selectable) {
                setToggled((previous) => ({ ...previous, [key]: true }));
              }
              onSelect(node);
            }}
            aria-current={isSelected || undefined}
            title={node.detail || label}
            className="flex h-full min-w-0 flex-1 items-center gap-1.5 text-left text-[11px]"
          >
            <Icon className="h-3 w-3 shrink-0 opacity-70" />
            <span className={cn("shrink-0 font-medium", node.isSection && "max-w-[60%] truncate")}>
              {label}
            </span>
            <span className="text-muted-foreground min-w-0 flex-1 truncate">{node.detail}</span>
            {node.tag && (
              <span className="text-muted-foreground/80 shrink-0 font-mono text-[9px]">
                {node.tag}
              </span>
            )}
          </button>
        </div>
        {open && <ul>{node.children.map((child) => renderNode(child, depth + 1))}</ul>}
      </li>
    );
  }

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Structure"
      className="bg-card text-card-foreground fixed z-[45] flex min-h-40 min-w-56 resize flex-col overflow-hidden rounded-xl border shadow-2xl"
      style={{
        left: position.x,
        top: position.y,
        width: PANEL_WIDTH,
        height: PANEL_HEIGHT,
        maxWidth: `calc(100vw - ${EDGE * 2}px)`,
        maxHeight: `calc(100vh - ${position.y + EDGE}px)`,
      }}
    >
      <div
        onPointerDown={startDrag}
        onPointerMove={drag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="bg-muted/50 flex h-10 shrink-0 cursor-move touch-none items-center justify-between border-b pr-1.5 pl-3 select-none"
      >
        <span className="flex items-center gap-1.5 text-xs font-semibold">
          <ListTree className="h-3.5 w-3.5" />
          Structure
        </span>
        <span className="text-muted-foreground flex items-center">
          <button
            type="button"
            onClick={() => setAll(true)}
            aria-label="Expand all"
            title="Expand all"
            className="hover:text-foreground p-1.5"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setAll(false)}
            aria-label="Collapse all"
            title="Collapse all"
            className="hover:text-foreground p-1.5"
          >
            <ChevronsDownUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close structure"
            title="Close"
            className="hover:text-foreground p-1.5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-1.5" onMouseLeave={() => onHover(null)}>
        {nodes.length > 0 ? (
          <ul>{nodes.map((node) => renderNode(node, 0))}</ul>
        ) : (
          <p className="text-muted-foreground px-3 py-8 text-center text-xs">
            No elements on the page yet.
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
}
