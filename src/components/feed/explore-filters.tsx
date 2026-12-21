"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import * as React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const KIND_FILTERS = [
  { label: "All", value: undefined },
  { label: "Blocks", value: "block" },
  { label: "Snippets", value: "snippet" },
];

const SORT_OPTIONS = [
  { label: "Most saved", value: "saves" },
  { label: "Most liked", value: "likes" },
  { label: "Recently updated", value: "updated" },
];

interface ExploreFiltersProps {
  params: { kind?: string; q?: string; sort?: string };
}

export function ExploreFilters({ params }: ExploreFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = React.useState(params.q ?? "");

  function update(key: string, value: string | undefined) {
    const next = new URLSearchParams(searchParams.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.push(`${pathname}?${next.toString()}`);
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    update("q", query || undefined);
  }

  const segment =
    "border-foreground/[0.09] inline-flex flex-wrap gap-1 rounded-[14px] border bg-white/78 p-1 dark:border-white/10 dark:bg-white/[0.07]";
  const segmentButton = (active: boolean) =>
    cn(
      "inline-flex min-h-9 items-center rounded-[10px] px-3.5 text-sm font-medium transition-colors",
      active
        ? "text-foreground bg-white shadow-[0_1px_0_#fff,0_6px_16px_-10px_rgba(20,24,40,0.3)] dark:bg-white/[0.12] dark:shadow-none"
        : "text-muted-foreground hover:text-foreground",
    );

  return (
    <div className="glass flex flex-wrap items-center gap-2.5 rounded-[18px] p-2.5">
      <form onSubmit={handleSearch} className="flex flex-[1_1_260px] items-center gap-2">
        <div className="relative flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2" />
          <Input
            type="search"
            aria-label="Search the community"
            placeholder="Search pricing tables, navbars, footers…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-11 pl-[42px] text-[15px]"
          />
        </div>
        <Button type="submit" variant="outline" className="h-11">
          Search
        </Button>
      </form>

      <div className={segment} role="group" aria-label="Kind">
        {KIND_FILTERS.map((f) => (
          <button
            key={String(f.value)}
            type="button"
            aria-pressed={params.kind === f.value}
            className={segmentButton(params.kind === f.value)}
            onClick={() => update("kind", f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className={segment} role="group" aria-label="Sort">
        {SORT_OPTIONS.map((s) => (
          <button
            key={s.value}
            type="button"
            aria-pressed={(params.sort ?? "saves") === s.value}
            className={segmentButton((params.sort ?? "saves") === s.value)}
            onClick={() => update("sort", s.value)}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
