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

  return (
    <div className="flex flex-wrap items-center gap-3">
      <form onSubmit={handleSearch} className="flex items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search community…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9 w-52"
          />
        </div>
        <Button type="submit" variant="secondary" size="sm">Search</Button>
      </form>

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

      <div className="flex gap-1">
        {SORT_OPTIONS.map((s) => (
          <Button
            key={s.value}
            variant="ghost"
            size="sm"
            className={cn(
              "text-xs",
              (params.sort ?? "saves") === s.value && "bg-primary/10 text-primary",
            )}
            onClick={() => update("sort", s.value)}
          >
            {s.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
