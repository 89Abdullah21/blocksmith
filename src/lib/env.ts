const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const MISSING_SUPABASE_ENV_MESSAGE =
  "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment. " +
  "On Vercel, add them under Project Settings -> Environment Variables and redeploy: NEXT_PUBLIC_* values are inlined at build time.";

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

export function getSupabaseEnv(): { url: string; anonKey: string } {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(MISSING_SUPABASE_ENV_MESSAGE);
  }

  return { url: supabaseUrl, anonKey: supabaseAnonKey };
}
