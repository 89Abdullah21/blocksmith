"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Boxes, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { cn } from "@/lib/utils";

const links = [
  { label: "Features", href: "/#features" },
  { label: "Builder", href: "/#builder" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Explore", href: "/explore" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const isActive = (href: string) => href.startsWith("/explore") && pathname.startsWith("/explore");

  return (
    <header className="sticky top-0 z-50 px-4 pt-4 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="glass flex h-16 items-center gap-2 rounded-2xl px-3 pl-4">
          <Link
            href="/"
            className="group flex shrink-0 items-center gap-2.5"
            aria-label="Blocksmith home"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 text-white shadow-[0_10px_20px_-10px_rgba(15,23,42,0.8)] transition-transform duration-300 group-hover:-rotate-3 dark:from-indigo-400 dark:to-indigo-600">
              <Boxes className="h-5 w-5" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">Blocksmith</span>
          </Link>

          <nav className="mx-auto hidden items-center gap-1 md:flex" aria-label="Main">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-full px-3.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors",
                  isActive(link.href)
                    ? "text-foreground bg-white/80 shadow-sm dark:bg-white/10"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/60 dark:hover:bg-white/5",
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
            <ThemeToggle />
            <Link
              href="/login"
              className="text-muted-foreground hover:text-foreground hidden rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors hover:bg-white/60 sm:block dark:hover:bg-white/5"
            >
              Sign in
            </Link>
            <Button asChild size="sm" className="hidden rounded-full px-4 sm:inline-flex">
              <Link href="/signup">
                Get started
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>

            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="text-muted-foreground hover:text-foreground flex h-9 w-9 items-center justify-center rounded-xl transition-colors hover:bg-white/60 md:hidden dark:hover:bg-white/10"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              aria-controls="mobile-nav"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <div
          id="mobile-nav"
          className={cn(
            "glass mt-2 overflow-hidden rounded-2xl transition-all duration-300 md:hidden",
            open
              ? "max-h-96 opacity-100"
              : "pointer-events-none max-h-0 border-transparent opacity-0",
          )}
        >
          <nav className="flex flex-col gap-1 p-2" aria-label="Mobile">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "rounded-xl px-4 py-2.5 text-sm font-medium transition-colors",
                  isActive(link.href)
                    ? "text-foreground bg-white/80 shadow-sm dark:bg-white/10"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/60 dark:hover:bg-white/5",
                )}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/60 p-1 pt-3 dark:border-white/10">
              <Button asChild variant="outline" size="sm" className="rounded-xl">
                <Link href="/login" onClick={() => setOpen(false)}>
                  Sign in
                </Link>
              </Button>
              <Button asChild size="sm" className="rounded-xl">
                <Link href="/signup" onClick={() => setOpen(false)}>
                  Get started
                </Link>
              </Button>
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}
