import { NextResponse } from "next/server";
import { getSupabaseConfigIssue, isSupabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Deployment smoke check. `supabaseConfigured` reflects the environment the
 * app was built with: NEXT_PUBLIC_* variables are inlined during `next build`,
 * so changing them on Vercel requires a redeploy.
 */
export function GET() {
  return NextResponse.json({
    ok: true,
    supabaseConfigured: isSupabaseConfigured(),
    supabaseIssue: getSupabaseConfigIssue(),
    serviceRoleConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    siteUrlConfigured: Boolean(process.env.NEXT_PUBLIC_SITE_URL),
  });
}
