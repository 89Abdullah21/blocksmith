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
  Box,
  ChevronsLeft,
  Layers,
  Bell,
  X,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Blob } from "@/components/shared/atmosphere";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

type NavItem = {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
};

const mainNav: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "My library", href: "/library", icon: Library },
  { title: "Explore", href: "/explore", icon: Globe },
  { title: "My sites", href: "/sites", icon: Monitor },
  { title: "Notifications", href: "/notifications", icon: Bell },
  { title: "Favorites", href: "/library?filter=favorites", icon: Star },
];

const categoryNav: NavItem[] = [
  { title: "Frontend", href: "/library?kind=block", icon: Layers },
  { title: "Backend", href: "/library?kind=snippet&cat=backend", icon: Server },
  { title: "Database", href: "/library?kind=snippet&cat=database", icon: Database },
  { title: "Other", href: "/library?kind=snippet&cat=other", icon: Code2 },
];

interface SidebarProps {
  className?: string;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  unreadCount?: number;
  user?: {
    email?: string | null;
    username?: string | null;
    displayName?: string | null;
    avatarUrl?: string | null;
  };
}

function initialsOf(user: SidebarProps["user"]) {
  const source = user?.displayName ?? user?.username ?? user?.email ?? "U";
  return (
    source
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "U"
  );
}

export function Sidebar({
  className,
  mobileOpen = false,
  onMobileClose,
  unreadCount = 0,
  user,
}: SidebarProps) {
  const [collapsed, setCollapsed] = React.useState(false);
  const pathname = usePathname();

  function isActive(href: string) {
    if (pathname === href) return true;
    if (href === "/library") {
      return pathname.startsWith("/library/") && !pathname.startsWith("/library/new");
    }
    if (href === "/sites") return pathname.startsWith("/sites/");
    return !href.includes("?") && pathname.startsWith(href + "/");
  }

  function renderItem(item: NavItem) {
    const active = isActive(item.href);
    const isNotifications = item.href === "/notifications";
    return (
      <Tooltip key={item.href}>
        <TooltipTrigger asChild>
          <Link
            href={item.href}
            onClick={onMobileClose}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-h-[42px] items-center gap-[11px] rounded-xl border px-3 text-[14.5px] whitespace-nowrap transition-colors",
              active
                ? "border-white/[0.18] bg-gradient-to-b from-white/[0.12] to-white/[0.05] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                : "border-transparent text-[#B4B9C2] hover:bg-white/[0.05] hover:text-white",
              collapsed && "md:justify-center md:px-0",
            )}
          >
            <item.icon className="h-[17px] w-[17px] shrink-0" />
            <span className={cn(collapsed && "md:hidden")}>{item.title}</span>
            {isNotifications && unreadCount > 0 && (
              <>
                <span
                  className={cn(
                    "ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2A5A8E] px-1.5 text-xs font-semibold text-white",
                    collapsed && "md:hidden",
                  )}
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
                <span
                  className={cn(
                    "anim-pulse-blue absolute top-2 right-2 hidden h-2 w-2 rounded-full bg-[#5B7CFF]",
                    collapsed && "md:block",
                  )}
                />
              </>
            )}
          </Link>
        </TooltipTrigger>
        {collapsed && <TooltipContent side="right">{item.title}</TooltipContent>}
      </Tooltip>
    );
  }

  const profileHref = user?.username ? `/u/${user.username}` : "/settings";

  return (
    <TooltipProvider delayDuration={0}>
      {/* Mobile scrim */}
      <div
        aria-hidden
        onClick={onMobileClose}
        className={cn(
          "fixed inset-0 z-40 bg-black/45 transition-opacity duration-300 md:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        aria-label="App navigation"
        className={cn(
          "dark fixed inset-y-0 left-0 z-50 flex h-full w-[280px] flex-col overflow-hidden bg-[#0B0C10] text-[#E7E9EE] transition-[transform,width] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
          "md:relative md:z-auto md:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "md:w-[78px]" : "md:w-[264px]",
          className,
        )}
      >
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <Blob
            tone="teal"
            strength={0.3}
            style={{ left: -140, bottom: -60, width: 460, height: 460 }}
          />
          <Blob
            tone="indigo"
            strength={0.22}
            style={{ right: -180, top: 120, width: 360, height: 360, animationDelay: "-8s" }}
          />
        </div>

        <div className="relative flex min-h-0 flex-1 scrollbar-thin flex-col gap-[3px] overflow-y-auto px-3 py-[18px]">
          <div
            className={cn(
              "flex items-center px-2.5 pt-1 pb-4",
              collapsed && "md:justify-center md:px-0",
            )}
          >
            <Link
              href="/dashboard"
              className="flex items-center gap-[9px] text-lg font-semibold tracking-[-0.025em] text-white"
              aria-label="Blocksmith dashboard"
            >
              <Box className="h-[21px] w-[21px] shrink-0" strokeWidth={1.9} />
              <span className={cn(collapsed && "md:hidden")}>Blocksmith</span>
            </Link>
            <button
              type="button"
              onClick={onMobileClose}
              className="ml-auto flex h-9 w-9 items-center justify-center rounded-full text-[#B4B9C2] hover:bg-white/[0.06] hover:text-white md:hidden"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                href="/library/new"
                onClick={onMobileClose}
                aria-current={pathname === "/library/new" ? "page" : undefined}
                className={cn(
                  "mx-0.5 mb-3.5 flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-white px-4 text-[14.5px] font-semibold tracking-[-0.01em] whitespace-nowrap text-[#0D0E11] transition-[transform,box-shadow] active:scale-[0.97]",
                  pathname === "/library/new" &&
                    "shadow-[0_0_0_3px_#0B0C10,0_0_0_5px_rgba(169,192,255,0.9)]",
                  collapsed && "md:px-0",
                )}
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span className={cn(collapsed && "md:hidden")}>Create block/template</span>
              </Link>
            </TooltipTrigger>
            {collapsed && <TooltipContent side="right">Create block/template</TooltipContent>}
          </Tooltip>

          <nav className="flex flex-col gap-[3px]" aria-label="Main">
            {mainNav.map(renderItem)}
          </nav>

          <p
            className={cn(
              "mx-3 mt-5 mb-1.5 text-[13px] whitespace-nowrap text-[#8A8F99]",
              collapsed && "md:hidden",
            )}
          >
            Categories
          </p>
          {collapsed && <div className="mx-3 my-3 hidden h-px bg-white/10 md:block" />}
          <nav className="flex flex-col gap-[3px]" aria-label="Categories">
            {categoryNav.map(renderItem)}
          </nav>

          <div className="mt-auto flex flex-col gap-[3px] pt-4">
            {renderItem({ title: "Settings", href: "/settings", icon: Settings })}

            <Link
              href={profileHref}
              onClick={onMobileClose}
              title="Your profile"
              className={cn(
                "glass-dark mt-1.5 flex items-center gap-2.5 rounded-[14px] px-3 py-2.5 transition-colors hover:bg-white/[0.08]",
                collapsed && "md:justify-center md:px-0",
              )}
            >
              <Avatar className="h-8 w-8">
                <AvatarImage src={user?.avatarUrl ?? undefined} alt="" />
                <AvatarFallback className="bg-gradient-to-br from-[#2A5A8E] to-[#1FB89A] text-[12.5px] font-semibold text-white">
                  {initialsOf(user)}
                </AvatarFallback>
              </Avatar>
              <span className={cn("min-w-0", collapsed && "md:hidden")}>
                <span className="block truncate text-sm font-semibold text-white">
                  {user?.displayName ?? user?.username ?? "Your profile"}
                </span>
                <span className="block truncate text-[12.5px] text-[#A3A8B2]">
                  {user?.username ? `@${user.username}` : user?.email}
                </span>
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-pressed={collapsed}
              className={cn(
                "mt-1.5 hidden min-h-10 items-center gap-[11px] rounded-xl px-3 text-sm text-[#8A8F99] transition-colors hover:bg-white/[0.05] hover:text-white md:flex",
                collapsed && "justify-center px-0",
              )}
            >
              <ChevronsLeft
                className={cn("h-[17px] w-[17px] transition-transform", collapsed && "rotate-180")}
              />
              {!collapsed && <span>Collapse</span>}
            </button>
          </div>
        </div>
      </aside>
    </TooltipProvider>
  );
}
