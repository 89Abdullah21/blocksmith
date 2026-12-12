import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { CommandPalette } from "@/components/shared/command-palette";
import { MISSING_SUPABASE_ENV_MESSAGE, isSupabaseConfigured } from "@/lib/env";
import type { Profile } from "@/types/database";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) {
    return (
      <div className="bg-background flex min-h-screen items-center justify-center p-6">
        <div className="bg-card max-w-lg rounded-xl border p-8 text-center shadow-sm">
          <h1 className="text-lg font-semibold">Configuration required</h1>
          <p className="text-muted-foreground mt-2 text-sm">{MISSING_SUPABASE_ENV_MESSAGE}</p>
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

  const profile = profileRes.data as Pick<
    Profile,
    "username" | "display_name" | "avatar_url"
  > | null;

  return (
    <div className="bg-background flex h-screen overflow-hidden">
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
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
      <CommandPalette />
    </div>
  );
}
