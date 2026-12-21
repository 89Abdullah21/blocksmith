"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, LogOut, User, Settings, Menu, Bell } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/theme-toggle";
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
    <header className="border-foreground/[0.09] sticky top-0 z-30 flex h-[68px] shrink-0 items-center justify-between gap-2 border-b bg-[#F6F6F4]/62 px-4 backdrop-blur-[18px] backdrop-saturate-[1.6] sm:gap-3 sm:px-6 lg:px-10 dark:border-white/10 dark:bg-[#0A0B0E]/55">
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        {/* Mobile navigation trigger */}
        <Button
          variant="outline"
          size="icon"
          onClick={onMenuClick}
          className="h-11 w-11 shrink-0 md:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {/* Search trigger */}
        <button
          className="glass text-muted-foreground hover:text-foreground flex h-11 w-11 shrink-0 items-center justify-center gap-2.5 rounded-[13px] px-0 text-[15px] transition-colors md:w-full md:max-w-[440px] md:justify-start md:pr-2.5 md:pl-3.5"
          onClick={() => {
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
          }}
          aria-label="Open quick search"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="hidden truncate md:inline">Search blocks, sites and pages</span>
          <kbd className="border-foreground/[0.09] text-muted-foreground ml-auto hidden items-center gap-0.5 rounded-md border bg-white/78 px-[7px] py-0.5 font-mono text-xs md:inline-flex dark:border-white/10 dark:bg-white/[0.07]">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {/* Theme toggle */}
        <ThemeToggle />

        <Button asChild variant="outline" size="icon" className="relative h-11 w-11">
          <Link
            href="/notifications"
            aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="anim-pulse-blue absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-[#5B7CFF]" />
            )}
          </Link>
        </Button>

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="relative h-11 w-11 p-0" aria-label="Account menu">
              <Avatar className="h-[34px] w-[34px]">
                <AvatarImage src={user.avatarUrl ?? undefined} alt={user.displayName ?? ""} />
                <AvatarFallback className="bg-gradient-to-br from-[#2A5A8E] to-[#1FB89A] text-[12.5px] font-semibold text-white">{initials}</AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-56 rounded-2xl border-white/95 bg-white/90 p-1.5 backdrop-blur-xl dark:border-white/[0.13] dark:bg-[#14161B]/95"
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
