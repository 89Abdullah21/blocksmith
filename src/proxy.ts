import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { getSupabaseConfigIssue, getSupabaseEnv } from "@/lib/env";

const APP_PATH_PREFIXES = [
  "/dashboard",
  "/library",
  "/explore",
  "/sites",
  "/settings",
  "/u",
  "/admin",
];

function isAppPath(pathname: string) {
  return APP_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

async function handleRequest(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const { url, anonKey } = getSupabaseEnv();

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  // getClaims() refreshes an expired session first (through getSession(), which
  // writes the new cookies via setAll above) and then verifies the JWT locally
  // against the cached JWKS, so most requests skip the Supabase Auth round-trip.
  const { data: claimsData } = await supabase.auth.getClaims();
  const user = claimsData?.claims?.sub ? { id: claimsData.claims.sub } : null;

  const { pathname } = request.nextUrl;

  // Protect all (app) routes
  const isAppRoute = isAppPath(pathname);

  if (isAppRoute && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(url);
  }

  // Redirect logged-in users away from auth pages
  const isAuthRoute =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/reset-password");

  if (isAuthRoute && user) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export async function proxy(request: NextRequest) {
  // Never take the whole site down because of a configuration problem: public
  // routes still render, and protected routes surface a clear setup screen from
  // their layouts. Throwing here turns every request into a bare 500 (this is
  // exactly what happened on Vercel when the Supabase URL was a placeholder).
  const configIssue = getSupabaseConfigIssue();

  if (configIssue) {
    console.error(`[proxy] Skipping Supabase session check: ${configIssue}`);

    // App pages query Supabase in the page component itself, so send users to
    // the setup screen (rendered by the auth layout) instead of letting those
    // pages throw while the environment is unusable.
    if (isAppPath(request.nextUrl.pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = "";
      return NextResponse.redirect(url);
    }

    return NextResponse.next({ request });
  }

  try {
    return await handleRequest(request);
  } catch (error) {
    // A network hiccup or a malformed credential must not break the site.
    console.error(
      "[proxy] Supabase session check failed; continuing without auth redirects.",
      error,
    );
    return NextResponse.next({ request });
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
