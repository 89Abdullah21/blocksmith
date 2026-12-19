const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

const PLACEHOLDER_VALUES = ["your-project.supabase.co", "your-anon-key", "your-supabase-anon-key"];

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return false;
  return PLACEHOLDER_VALUES.some((placeholder) => value.includes(placeholder));
}

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.length > 0;
  } catch {
    return false;
  }
}

export const MISSING_SUPABASE_ENV_MESSAGE =
  "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment. " +
  "On Vercel, add them under Project Settings -> Environment Variables and redeploy: NEXT_PUBLIC_* values are inlined at build time.";

export const PLACEHOLDER_SUPABASE_ENV_MESSAGE =
  "Supabase is still using placeholder credentials. Replace NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY " +
  "with the values from Supabase -> Project Settings -> API (or .env.local when developing locally), then redo the deployment or restart `npm run dev`.";

export const INVALID_SUPABASE_URL_MESSAGE =
  "NEXT_PUBLIC_SUPABASE_URL is not a valid URL. It must look like https://<project-ref>.supabase.co — " +
  "copy it from Supabase -> Project Settings -> API, save it again without quotes or spaces, then redeploy.";

/**
 * Returns a human-readable problem with the Supabase client configuration,
 * or null when the environment looks usable. Never throws: callers use this to
 * show a setup screen instead of taking the whole app down.
 */
export function getSupabaseConfigIssue(): string | null {
  if (!supabaseUrl || !supabaseAnonKey) {
    return MISSING_SUPABASE_ENV_MESSAGE;
  }

  if (isPlaceholder(supabaseUrl) || isPlaceholder(supabaseAnonKey)) {
    return PLACEHOLDER_SUPABASE_ENV_MESSAGE;
  }

  if (!isValidUrl(supabaseUrl)) {
    return INVALID_SUPABASE_URL_MESSAGE;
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

// --- Optional services ------------------------------------------------------
// Neither variable is required: without them the app uses the Postgres rate
// limiter, skips caching and builds site exports inline.

let warnedInvalidRedisUrl = false;

/**
 * REDIS_URL if it is set and looks like redis:// or rediss:// (TLS, e.g.
 * Upstash), otherwise null. A malformed value logs a warning once and is
 * treated as unset rather than failing requests.
 */
export function getRedisUrl(): string | null {
  const value = process.env.REDIS_URL?.trim();
  if (!value) return null;
  if (!/^rediss?:\/\//i.test(value)) {
    if (!warnedInvalidRedisUrl) {
      warnedInvalidRedisUrl = true;
      console.warn("REDIS_URL must start with redis:// or rediss://; continuing without Redis.");
    }
    return null;
  }
  return value;
}

/** EXPORT_QUEUE_ENABLED=true. Queue mode also needs getRedisUrl(). */
export function isExportQueueFlagEnabled(): boolean {
  return process.env.EXPORT_QUEUE_ENABLED?.trim().toLowerCase() === "true";
}
