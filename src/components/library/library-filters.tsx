"use client";

import * as React from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Search, Grid, List } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const KIND_FILTERS = [
  { label: "All", value: undefined },
  { label: "Blocks", value: "block" },
  { label: "Snippets", value: "snippet" },
];

const SORT_OPTIONS = [
  { label: "Recently updated", value: "updated" },
  { label: "Recently created", value: "created" },
  { label: "A–Z", value: "name" },
  { label: "Most saved", value: "saves" },
];

type SearchParams = Record<string, string | undefined>;

interface LibraryFiltersProps {
  params: SearchParams;
}

export function LibraryFilters({ params }: LibraryFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = React.useState(params.q ?? "");

  function update(key: string, value: string | undefined) {
    const next = new URLSearchParams(searchParams.toString());
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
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
      "inline-flex min-h-9 items-center justify-center rounded-[10px] px-3.5 text-sm font-medium transition-colors",
      active
        ? "text-foreground bg-white shadow-[0_1px_0_#fff,0_6px_16px_-10px_rgba(20,24,40,0.3)] dark:bg-white/[0.12] dark:shadow-none"
        : "text-muted-foreground hover:text-foreground",
    );
  const view = params.view === "list" ? "list" : "grid";

  return (
    <div className="glass flex flex-wrap items-center gap-2.5 rounded-[18px] p-2.5">
      {/* Search */}
      <form onSubmit={handleSearch} className="flex flex-[1_1_260px] items-center gap-2">
        <div className="relative flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2" />
          <Input
            type="search"
            aria-label="Search your library"
            placeholder="Search by name or tag"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-11 pl-[42px] text-[15px]"
          />
        </div>
        <Button type="submit" variant="outline" className="h-11">
          Search
        </Button>
      </form>

      {/* Kind filters */}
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

      {/* Sort */}
      <div className={segment} role="group" aria-label="Sort">
        {SORT_OPTIONS.map((s) => (
          <button
            key={s.value}
            type="button"
            aria-pressed={(params.sort ?? "updated") === s.value}
            className={segmentButton((params.sort ?? "updated") === s.value)}
            onClick={() => update("sort", s.value)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* View toggle */}
      <div className={cn(segment, "ml-auto")} role="group" aria-label="View">
        <button
          type="button"
          aria-label="Grid view"
          aria-pressed={view === "grid"}
          className={segmentButton(view === "grid")}
          onClick={() => update("view", "grid")}
        >
          <Grid className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="List view"
          aria-pressed={view === "list"}
          className={segmentButton(view === "list")}
          onClick={() => update("view", "list")}
        >
          <List className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
