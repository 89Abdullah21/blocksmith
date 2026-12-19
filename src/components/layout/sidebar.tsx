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
  ChevronsLeft,
  ChevronsRight,
  Layers,
  Command,
  Bell,
  X,
  Sparkles,
  FilePlus,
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
      { title: "Create block/template", href: "/library/new", icon: FilePlus },
      { title: "My Library", href: "/library", icon: Library },
      { title: "Explore", href: "/explore", icon: Globe },
      { title: "Notifications", href: "/notifications", icon: Bell },
      { title: "My Sites", href: "/sites", icon: Monitor },
      { title: "Create site", href: "/sites/new", icon: Sparkles },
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
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  unreadCount?: number;
}

export function Sidebar({
  className,
  mobileOpen = false,
  onMobileClose,
  unreadCount = 0,
}: SidebarProps) {
  const [collapsed, setCollapsed] = React.useState(false);
  const pathname = usePathname();

  function openSearch() {
    onMobileClose?.();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
  }

  return (
    <TooltipProvider delayDuration={0}>
      {/* Mobile backdrop */}
      <div
        aria-hidden
        onClick={onMobileClose}
        className={cn(
          "fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] transition-opacity duration-300 md:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        aria-label="Main navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-full w-[280px] flex-col border-r border-white/55 bg-white/70 backdrop-blur-2xl transition-transform duration-300 dark:border-white/10 dark:bg-slate-950/85",
          "md:relative md:z-auto md:h-full md:translate-x-0 md:bg-white/40 md:dark:bg-slate-950/45",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "md:w-[76px]" : "md:w-60",
          className,
        )}
      >
        {/* Logo */}
        <div
          className={cn(
            "flex h-16 items-center border-b border-white/50 px-3 dark:border-white/10",
            collapsed && "md:justify-center md:px-2",
          )}
        >
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 font-semibold transition-opacity hover:opacity-80"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 text-white shadow-[0_10px_20px_-10px_rgba(15,23,42,0.8)] dark:from-indigo-400 dark:to-indigo-600">
              <Boxes className="h-5 w-5" />
            </span>
            <span className={cn("text-sm font-semibold tracking-tight", collapsed && "md:hidden")}>
              Blocksmith
            </span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={onMobileClose}
            className="ml-auto rounded-xl md:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </Button>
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
                  const isActive =
                    pathname === item.href ||
                    (item.href === "/library"
                      ? pathname.startsWith("/library/") && !pathname.startsWith("/library/new")
                      : item.href !== "/sites" &&
                        item.href !== "/library/new" &&
                        pathname.startsWith(item.href + "/"));
                  const isNotifications = item.href === "/notifications";
                  return (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>
                        <Link
                          href={item.href}
                          onClick={onMobileClose}
                          className={cn(
                            "relative flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-sm font-medium transition-all",
                            isActive
                              ? "text-foreground border-white/70 bg-white/80 shadow-sm dark:border-white/10 dark:bg-white/10"
                              : "text-muted-foreground hover:text-foreground border-transparent hover:bg-white/55 dark:hover:bg-white/5",
                            collapsed && "md:justify-center md:px-2",
                          )}
                        >
                          <item.icon
                            className={cn(
                              "h-4 w-4 shrink-0",
                              isActive ? "text-primary" : "text-muted-foreground/80",
                            )}
                          />
                          <span className={cn(collapsed && "md:hidden")}>{item.title}</span>
                          {isNotifications && unreadCount > 0 && (
                            <>
                              <span
                                className={cn(
                                  "bg-primary text-primary-foreground ml-auto flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold",
                                  collapsed && "md:hidden",
                                )}
                              >
                                {unreadCount > 9 ? "9+" : unreadCount}
                              </span>
                              <span
                                className={cn(
                                  "bg-primary absolute top-1.5 right-1.5 h-2 w-2 rounded-full",
                                  collapsed ? "hidden md:block" : "md:hidden",
                                )}
                              />
                            </>
                          )}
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

        {/* Footer: hide/show control sits above the quick-search card */}
        <div className="border-t border-white/50 p-2 dark:border-white/10">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? "Show sidebar" : "Hide sidebar"}
            aria-pressed={collapsed}
            title={collapsed ? "Show sidebar" : "Hide sidebar"}
            className={cn(
              "mb-2 hidden w-full justify-start gap-2 rounded-xl border-white/70 bg-white/60 text-xs font-medium shadow-sm md:flex dark:border-white/10 dark:bg-white/5",
              collapsed && "justify-center px-0",
            )}
          >
            {collapsed ? (
              <ChevronsRight className="h-4 w-4" />
            ) : (
              <ChevronsLeft className="h-4 w-4" />
            )}
            {!collapsed && <span>Hide sidebar</span>}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={onMobileClose}
            className="mb-2 w-full justify-start gap-2 rounded-xl border-white/70 bg-white/60 text-xs font-medium shadow-sm md:hidden dark:border-white/10 dark:bg-white/5"
          >
            <ChevronsLeft className="h-4 w-4" />
            Hide menu
          </Button>

          <button
            type="button"
            onClick={openSearch}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl border border-white/60 bg-white/50 px-3 py-2.5 text-left transition-colors hover:bg-white/70 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10",
              collapsed && "md:justify-center md:px-0",
            )}
          >
            <span className="bg-primary/10 text-primary flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">
              <Command className="h-3.5 w-3.5" />
            </span>
            <div className={cn("min-w-0", collapsed && "md:hidden")}>
              <p className="text-[11px] leading-none font-medium">Quick search</p>
              <p className="text-muted-foreground mt-1 text-[10px] leading-none">
                Press ⌘K to jump anywhere
              </p>
            </div>
          </button>
        </div>
      </aside>
    </TooltipProvider>
  );
}
