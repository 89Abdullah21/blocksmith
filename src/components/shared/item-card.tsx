import * as React from "react";
import Link from "next/link";
import { Bookmark, Heart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn, formatRelativeTime } from "@/lib/utils";

/**
 * Small wireframe that stands in for a block preview. The layout hints at the
 * block's section so a grid of cards is scannable without real screenshots.
 */
export function BlockThumb({
  kind,
  slot,
  className,
}: {
  kind?: string | null;
  slot?: string | null;
  className?: string;
}) {
  const ink = "bg-[#2B2118]";
  const soft = "bg-[#D9D3C8]";
  const paper = "bg-[#F1ECE4]";
  let art: React.ReactNode;

  if (kind === "snippet") {
    art = (
      <div className="flex h-full flex-col justify-center gap-[7%] bg-[#0D0E12] px-[10%]">
        <i className="h-[5%] w-[46%] rounded-full bg-[#8FB4FF]" />
        <i className="ml-[8%] h-[5%] w-[62%] rounded-full bg-[#9FE0B4]" />
        <i className="ml-[8%] h-[5%] w-[38%] rounded-full bg-[#E7C38A]" />
        <i className="h-[5%] w-[24%] rounded-full bg-[#8FB4FF]" />
      </div>
    );
  } else if (slot === "header") {
    art = (
      <div className="flex h-full flex-col bg-[#1A1C22] p-[8%]">
        <div className="flex items-center gap-[5%] rounded-full bg-white/10 px-[6%] py-[4%]">
          <i className="h-[7px] w-[16%] rounded-full bg-white" />
          <i className="ml-auto h-[5px] w-[10%] rounded-full bg-white/40" />
          <i className="h-[5px] w-[10%] rounded-full bg-white/40" />
          <i className="h-[11px] w-[16%] rounded-full bg-white/35" />
        </div>
      </div>
    );
  } else if (slot === "pricing") {
    art = (
      <div className="flex h-full items-end gap-[5%] p-[10%]">
        <i className={cn("h-[70%] flex-1 rounded-md", soft)} />
        <i className={cn("h-full flex-1 rounded-md", ink)} />
      </div>
    );
  } else if (slot === "features" || slot === "testimonials") {
    art = (
      <div className="flex h-full flex-col justify-center gap-[10%] p-[10%]">
        <i className={cn("h-[7%] w-[40%] rounded-full", ink)} />
        <div className="flex h-[42%] gap-[5%]">
          <i className={cn("flex-1 rounded-md", paper)} />
          <i className={cn("flex-1 rounded-md", paper)} />
          <i className={cn("flex-1 rounded-md", paper)} />
        </div>
      </div>
    );
  } else if (slot === "cta") {
    art = (
      <div className="flex h-full flex-col items-center justify-center gap-[8%] bg-[#E7ECF5]">
        <i className="h-[7%] w-[60%] rounded-full bg-[#1C4571]" />
        <i className="h-[5%] w-[40%] rounded-full bg-[#9AAFCC]" />
        <i className="mt-[2%] h-[13%] w-[24%] rounded-full bg-[#1C4571]" />
      </div>
    );
  } else if (slot === "footer") {
    art = (
      <div className="flex h-full flex-col justify-end p-[10%]">
        <div className="flex gap-[8%] border-t border-[#D9D3C8] pt-[8%]">
          <i className={cn("h-[7px] w-[20%] rounded-full", ink)} />
          <i className={cn("ml-auto h-[5px] w-[12%] rounded-full", soft)} />
          <i className={cn("h-[5px] w-[12%] rounded-full", soft)} />
          <i className={cn("h-[5px] w-[12%] rounded-full", soft)} />
        </div>
      </div>
    );
  } else {
    // Hero and everything else: split text and image.
    art = (
      <div className="flex h-full items-center gap-[7%] p-[10%]">
        <div className="flex flex-1 flex-col gap-[9px]">
          <i className={cn("h-[7px] w-[88%] rounded-full", ink)} />
          <i className={cn("h-[7px] w-[60%] rounded-full", ink)} />
          <i className={cn("h-[5px] w-[74%] rounded-full", soft)} />
          <i className={cn("mt-1 h-[13px] w-[40%] rounded-full", ink)} />
        </div>
        <i className="h-[78%] w-[34%] rounded-lg bg-gradient-to-br from-[#EADBC6] to-[#C9A27E]" />
      </div>
    );
  }

  return (
    <div
      aria-hidden
      className={cn(
        "border-foreground/[0.09] relative aspect-[16/10] overflow-hidden rounded-[14px] border bg-[#FBFAF7] dark:border-white/10",
        className,
      )}
    >
      {art}
    </div>
  );
}

export interface ItemCardData {
  id: string;
  name: string;
  description?: string | null;
  kind: string;
  slot?: string | null;
  tags?: string[];
  is_builder_ready?: boolean;
  save_count?: number;
  like_count?: number;
  updated_at: string;
}

interface ItemCardProps {
  item: ItemCardData;
  href: string;
  /** Line under the name, e.g. "by @mara". */
  byline?: React.ReactNode;
  /** Small icon shown beside the name, e.g. visibility. */
  corner?: React.ReactNode;
  showCounts?: boolean;
}

/** Card for a block or snippet, shared by the library, community and profiles. */
export function ItemCard({ item, href, byline, corner, showCounts = true }: ItemCardProps) {
  return (
    <Link
      href={href}
      className="glass hover-lift focus-visible:ring-ring flex h-full flex-col rounded-[22px] p-2 focus-visible:ring-2 focus-visible:outline-none"
    >
      <BlockThumb kind={item.kind} slot={item.slot} />
      <div className="flex flex-1 flex-col px-3 pt-3.5 pb-2.5">
        <div className="flex items-start justify-between gap-2">
          <p className="line-clamp-1 text-base font-semibold tracking-[-0.015em]">{item.name}</p>
          {corner && <span className="text-muted-foreground mt-1 shrink-0">{corner}</span>}
        </div>
        {byline && <p className="text-muted-foreground mt-0.5 truncate text-sm">{byline}</p>}
        {item.description && (
          <p className="text-muted-foreground mt-1.5 line-clamp-2 text-[13px] leading-snug">
            {item.description}
          </p>
        )}
        <div className="text-muted-foreground mt-auto flex flex-wrap items-center gap-2 pt-3 text-[13px]">
          {item.is_builder_ready && <Badge variant="success">Builder-ready</Badge>}
          {item.slot && (
            <Badge variant="secondary" className="capitalize">
              {item.slot}
            </Badge>
          )}
          {!item.slot &&
            item.tags?.slice(0, 1).map((tag) => (
              <Badge key={tag} variant="outline">
                {tag}
              </Badge>
            ))}
          <span className="ml-auto flex items-center gap-3 whitespace-nowrap">
            {showCounts ? (
              <>
                <span className="flex items-center gap-1">
                  <Heart className="h-3.5 w-3.5" />
                  {item.like_count ?? 0}
                </span>
                <span className="flex items-center gap-1">
                  <Bookmark className="h-3.5 w-3.5" />
                  {item.save_count ?? 0}
                </span>
              </>
            ) : (
              formatRelativeTime(item.updated_at)
            )}
          </span>
        </div>
      </div>
    </Link>
  );
}

/** Dashed, centred empty state on a frosted card. */
export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="glass text-muted-foreground flex flex-col items-center rounded-[22px] px-5 py-12 text-center">
      <Icon className="h-[34px] w-[34px]" />
      <p className="text-foreground mt-2.5 text-[17px] font-semibold">{title}</p>
      {children}
    </div>
  );
}

/** Full-bleed dark hero used at the top of Explore and profile pages. */
export function DarkHero({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "dark relative -mx-4 -mt-4 overflow-hidden bg-[#07080B] px-4 pt-11 pb-10 text-white sm:-mx-6 sm:-mt-6 sm:px-6 lg:-mx-10 lg:-mt-7 lg:px-10",
        className,
      )}
    >
      {children}
    </section>
  );
}
