/**
 * Turn low-level Supabase/network failures into messages that tell the user
 * what to actually fix. "Failed to fetch" on its own is impossible to debug.
 */
export function getAuthErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";

  if (
    /failed to fetch|fetch failed|load failed|networkerror|network request failed/i.test(message)
  ) {
    return "Could not reach Supabase. Check NEXT_PUBLIC_SUPABASE_URL in .env.local, then restart the dev server.";
  }

  if (/invalid api key|no api key found|invalid api key type/i.test(message)) {
    return "Supabase rejected the API key. Update NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local and restart the dev server.";
  }

  if (/provider is not enabled|unsupported provider/i.test(message)) {
    return "That sign-in provider is not enabled in Supabase yet. See README → Enable social login.";
  }

  return message || "Something went wrong. Please try again.";
}
