import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { CommandPalette } from "@/components/shared/command-palette";
import { Atmosphere } from "@/components/shared/atmosphere";
import { getSupabaseConfigIssue } from "@/lib/env";
import type { Profile } from "@/types/database";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const configIssue = getSupabaseConfigIssue();

  if (configIssue) {
    return (
      <div className="relative flex min-h-screen items-center justify-center p-6">
        <Atmosphere />
        <div className="glass max-w-lg rounded-3xl p-8 text-center">
          <h1 className="text-lg font-semibold">Configuration required</h1>
          <p className="text-muted-foreground mt-2 text-sm">{configIssue}</p>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profileRes = await supabase
    .from("profiles")
    .select("username, display_name, avatar_url")
    .eq("id", user.id)
    .single();

  if (profileRes.error?.code === "42501") {
    return (
      <div className="relative flex min-h-screen items-center justify-center p-6">
        <Atmosphere />
        <div className="glass max-w-lg rounded-3xl p-8 text-center">
          <h1 className="text-lg font-semibold">Database permissions required</h1>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            The Supabase API roles are missing table grants. Open the Supabase SQL Editor, run{" "}
            <code className="rounded-md bg-white/70 px-1.5 py-0.5 text-xs dark:bg-white/10">
              supabase/migrations/005_grants.sql
            </code>
            , then reload this page.
          </p>
        </div>
      </div>
    );
  }

  const profile = profileRes.data as Pick<
    Profile,
    "username" | "display_name" | "avatar_url"
  > | null;

  return (
    <div className="relative flex h-screen overflow-hidden">
      <Atmosphere variant="app" />
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar
          user={{
            email: user.email,
            username: profile?.username ?? null,
            displayName: profile?.display_name ?? null,
            avatarUrl: profile?.avatar_url ?? null,
          }}
        />
        <main className="flex-1 scrollbar-thin overflow-y-auto p-4 sm:p-6">{children}</main>
      </div>
      <CommandPalette />
    </div>
  );
}
