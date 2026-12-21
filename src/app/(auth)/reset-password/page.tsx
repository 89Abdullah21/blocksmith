"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard, AuthLede, AuthTitle, FieldError } from "@/components/auth/auth-parts";
import { createClient } from "@/lib/supabase/client";
import { getAuthErrorMessage } from "@/lib/auth/errors";

const schema = z.object({
  email: z.string().email("Please enter a valid email"),
});
type FormData = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [loading, setLoading] = React.useState(false);
  const [sent, setSent] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormData) {
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(data.email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/settings/security`,
      });
      if (error) throw error;
      setSent(true);
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard className="max-w-[440px] flex-none">
      <span className="glass-dark flex h-12 w-12 items-center justify-center rounded-[14px]">
        <Lock className="h-[22px] w-[22px]" />
      </span>
      <div className="mt-5">
        <AuthTitle>{sent ? "Check your email" : "Reset your password"}</AuthTitle>
      </div>

      {sent ? (
        <div className="anim-enter">
          <AuthLede>
            If an account exists for that email, a reset link is on its way. Use the newest link if
            you asked more than once.
          </AuthLede>
        </div>
      ) : (
        <>
          <AuthLede>
            Enter the email you signed up with and we’ll send you a link to choose a new password.
          </AuthLede>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-[22px]">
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
            <Button
              variant="white"
              className="mt-5 h-12 w-full text-[15px]"
              type="submit"
              disabled={loading}
            >
              {loading && <Loader2 className="animate-spin" />}
              Send reset link
            </Button>
          </form>
        </>
      )}

      <p className="mt-5 text-center text-[15px]">
        <Link href="/login" className="font-semibold text-[#A9C0FF] hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}
