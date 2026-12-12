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
        className="w-full"
        onClick={() => handleOAuth("google")}
        disabled={isBusy}
      >
        {loading === "google" ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <GoogleIcon className="mr-2 h-4 w-4" />
        )}
        Continue with Google
      </Button>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => handleOAuth("github")}
        disabled={isBusy}
      >
        {loading === "github" ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <GithubIcon className="mr-2 h-4 w-4" />
        )}
        Continue with GitHub
      </Button>
    </div>
  );
}
