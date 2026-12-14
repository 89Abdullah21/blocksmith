"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Library,
  Globe,
  Monitor,
  Settings,
  Plus,
  Search,
  Bell,
  Sparkles,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";

export function CommandPalette() {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  function runCommand(command: () => void) {
    setOpen(false);
    command();
  }

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Type a command or search…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Navigation">
          <CommandItem onSelect={() => runCommand(() => router.push("/dashboard"))}>
            <LayoutDashboard />
            Dashboard
            <CommandShortcut>⌘D</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/library"))}>
            <Library />
            My Library
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/explore"))}>
            <Globe />
            Explore
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/notifications"))}>
            <Bell />
            Notifications
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/sites"))}>
            <Monitor />
            My Sites
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/settings"))}>
            <Settings />
            Settings
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Create">
          <CommandItem onSelect={() => runCommand(() => router.push("/library/new"))}>
            <Plus />
            New Block / Snippet
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/sites/new"))}>
            <Sparkles />
            Create your own site
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Search">
          <CommandItem onSelect={() => runCommand(() => router.push("/library"))}>
            <Search />
            Search Library…
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/explore"))}>
            <Search />
            Search Community…
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
