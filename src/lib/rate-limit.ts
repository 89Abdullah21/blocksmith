import "server-only";
import { createClient } from "@/lib/supabase/server";
import { ensureRedisReady, getRedis } from "@/lib/redis";

/**
 * Rate limiting.
 *
 * Primary: a Redis fixed-window counter, key `rl:{action}:{key}:{windowBucket}`.
 * Fallback (no REDIS_URL, or any Redis error):
 *   - user keys: public.check_rate_limit(p_action, p_max) in Postgres
 *     (migration 007). It counts against auth.uid() of the current session and
 *     always uses 1-hour windows. Fails closed if the rpc errors.
 *   - IP keys: allowed, with a warning (there is nothing to count against).
 * Never throws.
 */

export interface RateLimitResult {
  allowed: boolean;
  /** Requests left in this window. The Postgres fallback cannot tell, so it reports 0. */
  remaining: number;
  /** Seconds until the current window resets. */
  retryAfterSec: number;
}

export interface RateLimitOptions {
  action: string;
  /** A user id (from auth.getUser()) or a client IP. */
  key: string;
  max: number;
  windowSec?: number;
  /** "user" keys can fall back to Postgres; "ip" keys cannot. Defaults to "user" for UUID keys. */
  keyType?: "user" | "ip";
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DB_WINDOW_SEC = 3600;

type RpcError = { code?: string; message?: string } | null;
type RateLimitRpcClient = {
  rpc: (
    fn: "check_rate_limit",
    args: { p_action: string; p_max: number },
  ) => PromiseLike<{ data: boolean | null; error: RpcError }>;
};

function secondsUntilWindowEnd(windowSec: number, nowSec: number): number {
  return Math.max(1, windowSec - (nowSec % windowSec));
}

/**
 * Postgres-backed limiter (migration 007). Counts against auth.uid() of the
 * calling session, so it must run with the signed-in user's Supabase client.
 * Fails closed: any rpc error denies the request.
 */
export async function checkRateLimitDb(action: string, max: number): Promise<boolean> {
  try {
    const supabase = (await createClient()) as unknown as RateLimitRpcClient;
    const { data, error } = await supabase.rpc("check_rate_limit", {
      p_action: action,
      p_max: max,
    });

    if (error) {
      if (error.code === "PGRST202") {
        // The live database still has the old 3-argument function.
        console.warn(
          "[rate-limit] public.check_rate_limit(p_action, p_max) was not found. " +
            "Apply supabase/migrations/007_rate_limit_fix.sql. Failing closed.",
        );
      } else {
        console.error(
          `[rate-limit] check_rate_limit rpc failed (${error.code ?? "unknown"}). Failing closed.`,
        );
      }
      return false;
    }

    return data === true;
  } catch (error) {
    console.error("[rate-limit] check_rate_limit rpc threw. Failing closed.", error);
    return false;
  }
}

async function checkWithRedis(
  action: string,
  key: string,
  max: number,
  windowSec: number,
  nowSec: number,
): Promise<RateLimitResult | null> {
  const redis = getRedis();
  if (!redis) return null;

  try {
    await ensureRedisReady(redis);
    const bucket = Math.floor(nowSec / windowSec);
    const redisKey = `rl:${action}:${key}:${bucket}`;
    // INCR + EXPIRE together. The bucket is part of the key, so refreshing the
    // TTL on every hit is harmless: the next window always uses a new key.
    const results = await redis.multi().incr(redisKey).expire(redisKey, windowSec).exec();
    const [incrError, count] = results?.[0] ?? [new Error("empty MULTI result"), null];
    if (incrError || typeof count !== "number") {
      throw incrError ?? new Error("unexpected INCR result");
    }

    return {
      allowed: count <= max,
      remaining: Math.max(0, max - count),
      retryAfterSec: secondsUntilWindowEnd(windowSec, nowSec),
    };
  } catch (error) {
    console.warn(
      `[rate-limit] Redis unavailable for "${action}"; using fallback.`,
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

export async function checkRateLimit({
  action,
  key,
  max,
  windowSec = 3600,
  keyType,
}: RateLimitOptions): Promise<RateLimitResult> {
  const nowSec = Math.floor(Date.now() / 1000);
  const fromRedis = await checkWithRedis(action, key, max, windowSec, nowSec);
  if (fromRedis) return fromRedis;

  const type = keyType ?? (UUID_RE.test(key) ? "user" : "ip");
  if (type === "ip") {
    console.warn(`[rate-limit] No Redis for IP limit "${action}"; allowing the request.`);
    return { allowed: true, remaining: max, retryAfterSec: 0 };
  }

  const allowed = await checkRateLimitDb(action, max);
  return {
    allowed,
    remaining: 0,
    retryAfterSec: secondsUntilWindowEnd(DB_WINDOW_SEC, nowSec),
  };
}

/** Per-user limit. `userId` must be the signed-in user (from auth.getUser()). */
export function rateLimitUser(action: string, userId: string, max: number) {
  return checkRateLimit({ action, key: userId, max, keyType: "user" });
}

/**
 * Client IP: first x-forwarded-for entry, then x-real-ip, else "unknown".
 * On Vercel these headers are set by the platform. Behind a proxy that passes
 * client-supplied values through, they can be spoofed.
 */
export function getClientIp(request: { headers: Headers }): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const raw = forwarded || realIp || "";
  // Keep the Redis key well-formed: IPv4/IPv6 characters only, bounded length.
  const ip = raw.replace(/[^0-9a-fA-F:.]/g, "").slice(0, 64);
  return ip || "unknown";
}

/** Per-IP limit, for anonymous requests. */
export function rateLimitIp(action: string, request: { headers: Headers }, max: number) {
  return checkRateLimit({ action, key: getClientIp(request), max, keyType: "ip" });
}
