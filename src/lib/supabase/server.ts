import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { getSupabaseEnv } from "@/lib/env";

export async function createClient() {
  const cookieStore = await cookies();
  const { url, anonKey } = getSupabaseEnv();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Component - cookies are read-only; middleware handles refresh
        }
      },
    },
  });
}

/**
 * The signed-in user from the session JWT, via auth.getClaims(). With
 * asymmetric JWT signing keys the token is verified locally against the cached
 * JWKS, so there is no round-trip to Supabase Auth (with a legacy HS256 secret
 * getClaims() falls back to getUser() internally). Claims are only as fresh as
 * the token (up to its expiry), so use this for read-only rendering. Server
 * actions, API routes and admin checks must keep using auth.getUser().
 */
export async function getClaimsUser(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<{ id: string; email: string | undefined } | null> {
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : undefined };
}

export async function createServiceClient() {
  const cookieStore = await cookies();
  const { url } = getSupabaseEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    throw new Error(
      "Missing SUPABASE_SERVICE_ROLE_KEY. Set it in your environment (server-side only) and redeploy.",
    );
  }

  return createServerClient<Database>(url, serviceRoleKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Component - read-only
        }
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
