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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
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
          "relative flex h-full flex-col border-r bg-background transition-all duration-300",
          collapsed ? "w-14" : "w-56",
          className,
        )}
      >
        {/* Logo */}
        <div className="flex h-14 items-center border-b px-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-semibold transition-opacity"
          >
            <Boxes className="h-6 w-6 shrink-0 text-primary" />
            {!collapsed && <span className="text-sm font-bold tracking-tight">Blocksmith</span>}
          </Link>
        </div>

        {/* Navigation */}
        <ScrollArea className="flex-1 py-2">
          <nav className="flex flex-col gap-1 px-2">
            {navSections.map((section, i) => (
              <React.Fragment key={section.title}>
                {i > 0 && <Separator className="my-2" />}
                {!collapsed && (
                  <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {section.title}
                  </p>
                )}
                {section.items.map((item) => {
                  const isActive =
                    pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>
                        <Link
                          href={item.href}
                          className={cn(
                            "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium transition-colors",
                            "hover:bg-accent hover:text-accent-foreground",
                            isActive
                              ? "bg-primary/10 text-primary"
                              : "text-muted-foreground",
                            collapsed && "justify-center px-2",
                          )}
                        >
                          <item.icon className="h-4 w-4 shrink-0" />
                          {!collapsed && <span>{item.title}</span>}
                        </Link>
                      </TooltipTrigger>
                      {collapsed && (
                        <TooltipContent side="right">{item.title}</TooltipContent>
                      )}
                    </Tooltip>
                  );
                })}
              </React.Fragment>
            ))}
          </nav>
        </ScrollArea>

        {/* Collapse toggle */}
        <div className="border-t p-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(!collapsed)}
            className="w-full"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </Button>
        </div>
      </aside>
    </TooltipProvider>
  );
}
