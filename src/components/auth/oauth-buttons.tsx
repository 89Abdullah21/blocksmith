"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GithubIcon } from "@/components/shared/github-icon";
import { GoogleIcon } from "@/components/shared/google-icon";
import { createClient } from "@/lib/supabase/client";
import { getAuthErrorMessage } from "@/lib/auth/errors";
import { getSupabaseEnv } from "@/lib/env";

type OAuthProvider = "google" | "github";

interface OAuthButtonsProps {
  /** Where the user lands after the provider redirects back. */
  redirectTo?: string;
  disabled?: boolean;
}

const PROVIDER_LABELS: Record<OAuthProvider, string> = {
  google: "Google",
  github: "GitHub",
};

export function OAuthButtons({ redirectTo = "/dashboard", disabled }: OAuthButtonsProps) {
  const [loading, setLoading] = React.useState<OAuthProvider | null>(null);
  const [enabled, setEnabled] = React.useState<Partial<Record<OAuthProvider, boolean>> | null>(
    null,
  );

  React.useEffect(() => {
    let cancelled = false;

    async function loadProviderSettings() {
      try {
        const { url, anonKey } = getSupabaseEnv();
        const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey } });
        if (!res.ok) return;
        const settings = await res.json();
        if (!cancelled) {
          setEnabled({
            google: Boolean(settings.external?.google),
            github: Boolean(settings.external?.github),
          });
        }
      } catch {
        // Non-fatal: let the provider redirect surface its own error.
      }
    }

    loadProviderSettings();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleOAuth(provider: OAuthProvider) {
    if (enabled?.[provider] === false) {
      toast.error(
        `${PROVIDER_LABELS[provider]} sign-in is not enabled in Supabase yet. Enable it under Authentication → Providers.`,
      );
      return;
    }

    setLoading(provider);
    try {
      const supabase = createClient();
      const params = new URLSearchParams({ next: redirectTo });

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?${params.toString()}`,
        },
      });

      if (error) throw error;
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
      setLoading(null);
    }
  }

  const isBusy = disabled || loading !== null;

  return (
    <div className="grid gap-2.5">
      <Button
        type="button"
        variant="outline"
        className="group h-11 w-full rounded-[13px] text-[15px]"
        onClick={() => handleOAuth("github")}
        disabled={isBusy}
      >
        {loading === "github" ? (
          <Loader2 className="h-[18px] w-[18px] animate-spin" />
        ) : (
          <GithubIcon className="h-[18px] w-[18px] transition-transform duration-200 group-hover:scale-110" />
        )}
        Continue with GitHub
      </Button>

      <Button
        type="button"
        variant="outline"
        className="group h-11 w-full rounded-[13px] text-[15px]"
        onClick={() => handleOAuth("google")}
        disabled={isBusy}
      >
        {loading === "google" ? (
          <Loader2 className="h-[18px] w-[18px] animate-spin" />
        ) : (
          <GoogleIcon className="h-[18px] w-[18px] transition-transform duration-200 group-hover:scale-110" />
        )}
        Continue with Google
      </Button>
    </div>
  );
}
