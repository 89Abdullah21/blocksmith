"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AuthAside,
  AuthCard,
  AuthDivider,
  AuthLede,
  AuthTitle,
  FieldError,
  MiniBuilder,
} from "@/components/auth/auth-parts";
import { createClient } from "@/lib/supabase/client";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { getAuthErrorMessage } from "@/lib/auth/errors";
import { safeRedirectPath } from "@/lib/utils";

const schema = z.object({
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});
type FormData = z.infer<typeof schema>;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Straight from the query string: only same-origin paths are allowed, so a
  // crafted /login?redirectTo=https://evil.example cannot send people off-site.
  const redirectTo = safeRedirectPath(searchParams.get("redirectTo"));
  const errorParam = searchParams.get("error");
  const [loading, setLoading] = React.useState(false);
  const errorToasted = React.useRef(false);

  React.useEffect(() => {
    if (!errorParam || errorToasted.current) return;
    errorToasted.current = true;

    if (errorParam === "link_expired") {
      toast.error(
        "That confirmation link has expired or was already used. Sign up again (or request a new email) and use the newest link.",
      );
    } else {
      toast.error("We couldn't complete that sign-in. Please try again.");
    }
  }, [errorParam]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormData) {
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });

      if (error) throw error;

      router.push(redirectTo);
      router.refresh();
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleMagicLink(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const emailInput = form.elements.namedItem("magic-email") as HTMLInputElement;
    if (!emailInput.value) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email: emailInput.value,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?redirectTo=${encodeURIComponent(redirectTo)}`,
        },
      });
      if (error) throw error;
      toast.success("Magic link sent — check your email!");
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <AuthCard>
        <AuthTitle>Welcome back</AuthTitle>
        <AuthLede>Sign in to get back to your library, sites and saved blocks.</AuthLede>

        <div className="mt-6">
          <OAuthButtons redirectTo={redirectTo} disabled={loading} />
        </div>

        <AuthDivider>or with email</AuthDivider>

        {/* Email + password */}
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Label htmlFor="email" className="mb-2 block text-[#D3D6DC]">
            Email
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            className="h-[46px] text-base"
            {...register("email")}
          />
          <FieldError>{errors.email?.message}</FieldError>

          <div className="mt-3.5 mb-2 flex items-baseline">
            <Label htmlFor="password" className="text-[#D3D6DC]">
              Password
            </Label>
            <Link
              href="/reset-password"
              className="ml-auto text-sm font-semibold text-[#A9C0FF] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            className="h-[46px] text-base"
            {...register("password")}
          />
          <FieldError>{errors.password?.message}</FieldError>

          <Button
            variant="white"
            className="btn-shine btn-shine-blue mt-[22px] h-12 w-full text-[15px]"
            type="submit"
            disabled={loading}
          >
            {loading && <Loader2 className="animate-spin" />}
            Sign in
            {!loading && <ChevronRight />}
          </Button>
        </form>

        <AuthDivider>or get a magic link</AuthDivider>

        {/* Magic link */}
        <form onSubmit={handleMagicLink} className="flex gap-2">
          <Input
            id="magic-email"
            name="magic-email"
            type="email"
            aria-label="Email for magic link"
            placeholder="you@example.com"
            className="h-11 flex-1"
          />
          <Button type="submit" variant="outline" className="h-11" disabled={loading}>
            Send link
          </Button>
        </form>

        <p className="mt-5 text-center text-[15px] text-[#B8BCC5]">
          New to Blocksmith?{" "}
          <Link href="/signup" className="font-semibold text-[#A9C0FF] hover:underline">
            Create an account
          </Link>
        </p>
      </AuthCard>

      <AuthAside before="Your" highlight="blocks" after="are right where you left them.">
        <MiniBuilder />
      </AuthAside>
    </>
  );
}
