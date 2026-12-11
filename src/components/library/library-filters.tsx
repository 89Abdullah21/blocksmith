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

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Search */}
      <form onSubmit={handleSearch} className="flex items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9 w-52"
          />
        </div>
        <Button type="submit" variant="secondary" size="sm">
          Search
        </Button>
      </form>

      {/* Kind filters */}
      <div className="flex gap-1">
        {KIND_FILTERS.map((f) => (
          <Button
            key={String(f.value)}
            variant="ghost"
            size="sm"
            className={cn(params.kind === f.value && "bg-primary/10 text-primary")}
            onClick={() => update("kind", f.value)}
          >
            {f.label}
          </Button>
        ))}
      </div>

      {/* Sort */}
      <div className="flex gap-1">
        {SORT_OPTIONS.map((s) => (
          <Button
            key={s.value}
            variant="ghost"
            size="sm"
            className={cn(
              "text-xs",
              (params.sort ?? "updated") === s.value && "bg-primary/10 text-primary",
            )}
            onClick={() => update("sort", s.value)}
          >
            {s.label}
          </Button>
        ))}
      </div>

      {/* View toggle */}
      <div className="ml-auto flex gap-1">
        <Button
          variant="ghost"
          size="icon"
          className={cn((!params.view || params.view === "grid") && "bg-muted")}
          onClick={() => update("view", "grid")}
        >
          <Grid className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className={cn(params.view === "list" && "bg-muted")}
          onClick={() => update("view", "list")}
        >
          <List className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
