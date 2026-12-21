"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ChevronRight, Loader2 } from "lucide-react";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AsidePoint,
  AuthAside,
  AuthCard,
  AuthDivider,
  AuthLede,
  AuthTitle,
  FieldError,
} from "@/components/auth/auth-parts";
import { createClient } from "@/lib/supabase/client";
import { getAuthErrorMessage } from "@/lib/auth/errors";

const schema = z.object({
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(30, "Username must be at most 30 characters")
    .regex(/^[a-z0-9_-]+$/, "Username can only contain lowercase letters, numbers, - and _"),
  email: z.string().email("Please enter a valid email"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password is too long"),
});
type FormData = z.infer<typeof schema>;

export default function SignupPage() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const passwordLength = (watch("password") ?? "").length;
  const strength = Math.min(passwordLength / 12, 1);
  const passwordHint =
    passwordLength === 0
      ? "Use at least 8 characters."
      : passwordLength < 8
        ? `${8 - passwordLength} more character${8 - passwordLength === 1 ? "" : "s"} to go.`
        : passwordLength < 12
          ? "Good. Longer is stronger."
          : "Strong password.";

  async function onSubmit(data: FormData) {
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: result, error } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: { username: data.username },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) throw error;

      if (result.session) {
        toast.success("Account created. Welcome to Blocksmith!");
        router.push("/dashboard");
        router.refresh();
      } else {
        toast.success("Account created! Check your email to confirm your address.");
        router.push("/login");
      }
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <AuthAside
        before="Start a library of"
        highlight="blocks"
        after="you’ll actually reuse."
        className="order-last min-[900px]:order-none"
      >
        <div className="mt-9 grid max-w-[460px] gap-3">
          <AsidePoint>Private by default, with full version history</AsidePoint>
          <AsidePoint>Fork open-source blocks from the community</AsidePoint>
          <AsidePoint>Export full sites as clean HTML, free</AsidePoint>
        </div>
      </AuthAside>

      <AuthCard>
        <AuthTitle>Create your account</AuthTitle>
        <AuthLede>Free and open source. No credit card.</AuthLede>

        <div className="mt-6">
          <OAuthButtons disabled={loading} />
        </div>

        <AuthDivider>or with email</AuthDivider>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Label htmlFor="username" className="mb-2 block text-[#D3D6DC]">
            Username
          </Label>
          <Input
            id="username"
            placeholder="yourname"
            autoComplete="username"
            className="h-[46px] text-base"
            {...register("username")}
          />
          <FieldError>{errors.username?.message}</FieldError>

          <Label htmlFor="email" className="mt-3.5 mb-2 block text-[#D3D6DC]">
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

          <Label htmlFor="password" className="mt-3.5 mb-2 block text-[#D3D6DC]">
            Password
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            aria-describedby="password-hint"
            className="h-[46px] text-base"
            {...register("password")}
          />
          <div className="mt-2 h-1 overflow-hidden rounded-sm bg-white/10" aria-hidden>
            <div
              className="h-1 rounded-sm transition-[width,background-color] duration-300"
              style={{
                width: `${strength * 100}%`,
                backgroundColor: passwordLength < 8 ? "#F5A623" : "#3DDC97",
              }}
            />
          </div>
          {errors.password ? (
            <FieldError>{errors.password.message}</FieldError>
          ) : (
            <p id="password-hint" className="mt-1.5 text-[13px] text-[#A3A8B2]">
              {passwordHint}
            </p>
          )}

          <Button
            variant="white"
            className="mt-5 h-12 w-full text-[15px]"
            type="submit"
            disabled={loading}
          >
            {loading && <Loader2 className="animate-spin" />}
            Create account
            {!loading && <ChevronRight />}
          </Button>
        </form>

        <p className="mt-[18px] text-center text-[15px] text-[#B8BCC5]">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[#A9C0FF] hover:underline">
            Sign in
          </Link>
        </p>
      </AuthCard>
    </>
  );
}
