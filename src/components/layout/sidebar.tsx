"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Library,
  Globe,
  Monitor,
  Settings,
  Star,
  Code2,
  Database,
  Server,
  Boxes,
  ChevronRight,
  ChevronLeft,
  Layers,
  Command,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

type NavSection = {
  title: string;
  items: {
    title: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
};

const navSections: NavSection[] = [
  {
    title: "Main",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { title: "My Library", href: "/library", icon: Library },
      { title: "Explore", href: "/explore", icon: Globe },
      { title: "My Sites", href: "/sites", icon: Monitor },
      { title: "Favorites", href: "/library?filter=favorites", icon: Star },
    ],
  },
  {
    title: "Categories",
    items: [
      { title: "Frontend", href: "/library?kind=block", icon: Layers },
      { title: "Backend", href: "/library?kind=snippet&cat=backend", icon: Server },
      { title: "Database", href: "/library?kind=snippet&cat=database", icon: Database },
      { title: "Other", href: "/library?kind=snippet&cat=other", icon: Code2 },
    ],
  },
  {
    title: "Settings",
    items: [{ title: "Settings", href: "/settings", icon: Settings }],
  },
];

interface SidebarProps {
  className?: string;
}

export function Sidebar({ className }: SidebarProps) {
  const [collapsed, setCollapsed] = React.useState(false);
  const pathname = usePathname();

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          "relative flex h-full flex-col border-r border-white/55 bg-white/40 backdrop-blur-2xl transition-all duration-300 dark:border-white/10 dark:bg-slate-950/45",
          collapsed ? "w-[72px]" : "w-60",
          className,
        )}
      >
        {/* Logo */}
        <div
          className={cn(
            "flex h-16 items-center border-b border-white/50 px-3 dark:border-white/10",
            collapsed && "justify-center px-2",
          )}
        >
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 font-semibold transition-opacity hover:opacity-80"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 text-white shadow-[0_10px_20px_-10px_rgba(15,23,42,0.8)] dark:from-indigo-400 dark:to-indigo-600">
              <Boxes className="h-5 w-5" />
            </span>
            {!collapsed && <span className="text-sm font-semibold tracking-tight">Blocksmith</span>}
          </Link>
        </div>

        {/* Navigation */}
        <ScrollArea className="flex-1 py-3">
          <nav className="flex flex-col gap-0.5 px-2">
            {navSections.map((section, i) => (
              <React.Fragment key={section.title}>
                {i > 0 && <div className="my-2 h-px bg-white/50 dark:bg-white/10" />}
                {!collapsed && (
                  <p className="text-muted-foreground/80 mb-1 px-2.5 text-[10px] font-semibold tracking-[0.14em] uppercase">
                    {section.title}
                  </p>
                )}
                {section.items.map((item) => {
                  const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>
                        <Link
                          href={item.href}
                          className={cn(
                            "flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-sm font-medium transition-all",
                            isActive
                              ? "text-foreground border-white/70 bg-white/80 shadow-sm dark:border-white/10 dark:bg-white/10"
                              : "text-muted-foreground hover:text-foreground border-transparent hover:bg-white/55 dark:hover:bg-white/5",
                            collapsed && "justify-center px-2",
                          )}
                        >
                          <item.icon
                            className={cn(
                              "h-4 w-4 shrink-0",
                              isActive ? "text-primary" : "text-muted-foreground/80",
                            )}
                          />
                          {!collapsed && <span>{item.title}</span>}
                        </Link>
                      </TooltipTrigger>
                      {collapsed && <TooltipContent side="right">{item.title}</TooltipContent>}
                    </Tooltip>
                  );
                })}
              </React.Fragment>
            ))}
          </nav>
        </ScrollArea>

        {/* Footer */}
        <div className="border-t border-white/50 p-2 dark:border-white/10">
          {!collapsed && (
            <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-white/60 bg-white/50 px-3 py-2.5 dark:border-white/10 dark:bg-white/5">
              <span className="bg-primary/10 text-primary flex h-7 w-7 items-center justify-center rounded-lg">
                <Command className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] leading-none font-medium">Quick search</p>
                <p className="text-muted-foreground mt-1 text-[10px] leading-none">
                  Press ⌘K to jump anywhere
                </p>
              </div>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(!collapsed)}
            className="w-full rounded-xl"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>
      </aside>
    </TooltipProvider>
  );
}
