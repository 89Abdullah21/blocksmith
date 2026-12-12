"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GithubIcon } from "@/components/shared/github-icon";
import { GoogleIcon } from "@/components/shared/google-icon";
import { createClient } from "@/lib/supabase/client";

type OAuthProvider = "google" | "github";

interface OAuthButtonsProps {
  /** Where the user lands after the provider redirects back. */
  redirectTo?: string;
  disabled?: boolean;
}

export function OAuthButtons({ redirectTo = "/dashboard", disabled }: OAuthButtonsProps) {
  const [loading, setLoading] = React.useState<OAuthProvider | null>(null);

  async function handleOAuth(provider: OAuthProvider) {
    setLoading(provider);
    const supabase = createClient();
    const params = new URLSearchParams({ next: redirectTo });

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?${params.toString()}`,
      },
    });

    if (error) {
      toast.error(error.message);
      setLoading(null);
    }
  }

  const isBusy = disabled || loading !== null;

  return (
    <div className="grid gap-2">
      <Button
        type="button"
        variant="outline"
        className="group w-full transition-all duration-200 hover:-translate-y-0.5 hover:border-white/90 hover:bg-white/90 hover:shadow-[0_14px_30px_-14px_rgba(15,23,42,0.45)] active:translate-y-0 dark:hover:border-white/20 dark:hover:bg-white/10 dark:hover:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.8)]"
        onClick={() => handleOAuth("google")}
        disabled={isBusy}
      >
        {loading === "google" ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <GoogleIcon className="mr-2 h-4 w-4 transition-transform duration-200 group-hover:scale-110" />
        )}
        Continue with Google
      </Button>

      <Button
        type="button"
        variant="outline"
        className="group w-full transition-all duration-200 hover:-translate-y-0.5 hover:border-white/90 hover:bg-white/90 hover:shadow-[0_14px_30px_-14px_rgba(15,23,42,0.45)] active:translate-y-0 dark:hover:border-white/20 dark:hover:bg-white/10 dark:hover:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.8)]"
        onClick={() => handleOAuth("github")}
        disabled={isBusy}
      >
        {loading === "github" ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <GithubIcon className="mr-2 h-4 w-4 transition-transform duration-200 group-hover:scale-110" />
        )}
        Continue with GitHub
      </Button>
    </div>
  );
}
