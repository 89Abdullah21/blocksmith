import { redirect } from "next/navigation";
import { createClient, getClaimsUser } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/app-shell";
import { CommandPalette } from "@/components/shared/command-palette";
import { Atmosphere } from "@/components/shared/atmosphere";
import { getSupabaseConfigIssue } from "@/lib/env";
import type { Profile } from "@/types/database";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const configIssue = getSupabaseConfigIssue();

  if (configIssue) {
    return (
      <div className="relative isolate flex min-h-screen items-center justify-center p-6">
        <Atmosphere />
        <div className="glass max-w-lg rounded-3xl p-8 text-center">
          <h1 className="text-xl font-semibold tracking-[-0.02em]">Configuration required</h1>
          <p className="text-muted-foreground mt-2 text-sm">{configIssue}</p>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const user = await getClaimsUser(supabase);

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
      <div className="relative isolate flex min-h-screen items-center justify-center p-6">
        <Atmosphere />
        <div className="glass max-w-lg rounded-3xl p-8 text-center">
          <h1 className="text-xl font-semibold tracking-[-0.02em]">Database permissions required</h1>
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

  const { count: unreadCount } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("read_at", null);

  return (
    <div className="bg-background relative isolate h-dvh w-full overflow-hidden">
      <Atmosphere variant="app" />
      <AppShell
        user={{
          email: user.email,
          username: profile?.username ?? null,
          displayName: profile?.display_name ?? null,
          avatarUrl: profile?.avatar_url ?? null,
        }}
        unreadCount={unreadCount ?? 0}
      >
        {children}
      </AppShell>
      <CommandPalette />
    </div>
  );
}
