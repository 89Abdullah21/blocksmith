"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Moon, Sun, Search, LogOut, User, Settings, Menu, Bell } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { createClient } from "@/lib/supabase/client";

interface TopbarProps {
  user: {
    email?: string | null;
    username?: string | null;
    displayName?: string | null;
    avatarUrl?: string | null;
  };
  unreadCount?: number;
  onMenuClick?: () => void;
}

export function Topbar({ user, unreadCount = 0, onMenuClick }: TopbarProps) {
  const { theme, setTheme } = useTheme();
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Failed to sign out");
      return;
    }
    router.push("/login");
    router.refresh();
  }

  const initials = user.displayName
    ? user.displayName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : (user.email?.[0] ?? "U").toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-white/55 bg-white/35 px-3 backdrop-blur-2xl sm:gap-3 sm:px-4 dark:border-white/10 dark:bg-slate-950/40">
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        {/* Mobile navigation trigger */}
        <Button
          variant="ghost"
          size="icon"
          onClick={onMenuClick}
          className="shrink-0 rounded-xl md:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {/* Search trigger */}
        <button
          className="glass-subtle text-muted-foreground hover:text-foreground flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-xl px-0 text-sm transition-colors hover:bg-white/70 md:w-auto md:min-w-[260px] md:justify-start md:px-3 dark:hover:bg-white/10"
          onClick={() => {
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
          }}
          aria-label="Open quick search"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="hidden truncate md:inline">Search blocks, sites, people…</span>
          <kbd className="ml-auto hidden items-center gap-0.5 rounded-md border border-white/70 bg-white/60 px-1.5 py-0.5 text-[10px] font-medium md:inline-flex dark:border-white/10 dark:bg-white/5">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
        <Button asChild variant="ghost" size="icon" className="relative rounded-xl">
          <Link
            href="/notifications"
            aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="bg-primary text-primary-foreground absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] leading-none font-semibold">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Link>
        </Button>

        {/* Theme toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label="Toggle theme"
          className="relative rounded-xl"
        >
          <Sun className="h-4 w-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
          <Moon className="absolute h-4 w-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
        </Button>

        <span
          className="mx-0.5 hidden h-6 w-px bg-white/70 sm:block dark:bg-white/10"
          aria-hidden
        />

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-9 w-9 rounded-full p-0">
              <Avatar className="h-8 w-8 ring-2 ring-white/80 dark:ring-white/15">
                <AvatarImage src={user.avatarUrl ?? undefined} alt={user.displayName ?? ""} />
                <AvatarFallback className="text-xs">{initials}</AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-56 rounded-2xl border-white/70 bg-white/85 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/90"
            align="end"
            forceMount
          >
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm leading-none font-medium">
                  {user.displayName ?? user.username ?? "User"}
                </p>
                <p className="text-muted-foreground text-xs leading-none">{user.email}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href={user.username ? `/u/${user.username}` : "/settings"}>
                <User className="mr-2 h-4 w-4" />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings">
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleSignOut}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
