import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const errorCode = searchParams.get("error_code");
  const next = searchParams.get("next") ?? "/dashboard";
  const redirectTo = searchParams.get("redirectTo") ?? "/dashboard";

  // Supabase sends expired/invalid links here with error details. Explain the
  // problem instead of bouncing silently back to the sign-in form.
  if (error || errorCode) {
    const reason = errorCode === "otp_expired" ? "link_expired" : "auth_callback_failed";
    return NextResponse.redirect(`${origin}/login?error=${reason}`);
  }

  if (code) {
    const supabase = await createClient();
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (!exchangeError) {
      const forwardedHost = request.headers.get("x-forwarded-host");
      const isLocalEnv = process.env["NODE_ENV"] === "development";
      if (isLocalEnv) {
        return NextResponse.redirect(`${origin}${next || redirectTo}`);
      } else if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${next || redirectTo}`);
      } else {
        return NextResponse.redirect(`${origin}${next || redirectTo}`);
      }
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
