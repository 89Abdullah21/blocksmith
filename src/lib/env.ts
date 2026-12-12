const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const PLACEHOLDER_VALUES = ["your-project.supabase.co", "your-anon-key", "your-supabase-anon-key"];

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return false;
  return PLACEHOLDER_VALUES.some((placeholder) => value.includes(placeholder));
}

export const MISSING_SUPABASE_ENV_MESSAGE =
  "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment. " +
  "On Vercel, add them under Project Settings -> Environment Variables and redeploy: NEXT_PUBLIC_* values are inlined at build time.";

export const PLACEHOLDER_SUPABASE_ENV_MESSAGE =
  "Supabase is still using placeholder credentials. Replace NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY " +
  "in .env.local with the values from Supabase -> Project Settings -> API, then restart `npm run dev`.";

/**
 * Returns a human-readable problem with the Supabase client configuration,
 * or null when the environment looks usable.
 */
export function getSupabaseConfigIssue(): string | null {
  if (!supabaseUrl || !supabaseAnonKey) {
    return MISSING_SUPABASE_ENV_MESSAGE;
  }

  if (isPlaceholder(supabaseUrl) || isPlaceholder(supabaseAnonKey)) {
    return PLACEHOLDER_SUPABASE_ENV_MESSAGE;
  }

  return null;
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfigIssue() === null;
}

export function getSupabaseEnv(): { url: string; anonKey: string } {
  const issue = getSupabaseConfigIssue();

  if (issue) {
    throw new Error(issue);
  }

  return { url: supabaseUrl!, anonKey: supabaseAnonKey! };
}
