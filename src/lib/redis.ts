import "server-only";
import Redis from "ioredis";
import { getRedisUrl } from "@/lib/env";

/**
 * Optional shared Redis client (rate limiting + caching).
 *
 * - Returns null when REDIS_URL is unset: callers must then fall back
 *   (Postgres rate limiter, uncached loaders, inline export).
 * - Fails fast instead of queueing: maxRetriesPerRequest 1, no offline queue,
 *   short connect timeout. A flaky Redis never stalls a request.
 * - redis:// locally, rediss:// (TLS) for Upstash in production: ioredis turns
 *   TLS on automatically for rediss:// URLs.
 *
 * BullMQ needs different connection options (maxRetriesPerRequest: null), so
 * the export queue builds its own connection instead of reusing this one.
 */

let client: Redis | null | undefined;
let connecting: Promise<void> | null = null;
let lastErrorLogAt = 0;

const ERROR_LOG_INTERVAL_MS = 30_000;

export function getRedis(): Redis | null {
  if (client !== undefined) return client;

  const url = getRedisUrl();
  if (!url) {
    client = null;
    return client;
  }

  try {
    const instance = new Redis(url, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      lazyConnect: true,
      connectTimeout: 2_000,
      commandTimeout: 2_000,
      // Keep reconnecting in the background with a capped backoff; commands
      // fail fast in the meantime and callers fall back.
      retryStrategy: (times) => Math.min(times * 500, 10_000),
    });

    instance.on("error", (error: Error) => {
      // ioredis emits an error per failed reconnect attempt: throttle the log.
      const now = Date.now();
      if (now - lastErrorLogAt < ERROR_LOG_INTERVAL_MS) return;
      lastErrorLogAt = now;
      console.warn(`[redis] connection error: ${error.message}`);
    });

    client = instance;
  } catch (error) {
    console.warn("[redis] could not create client; continuing without Redis.", error);
    client = null;
  }

  return client;
}

/**
 * With lazyConnect and no offline queue, the first command would be rejected
 * before a connection exists. Call this before issuing commands: it starts the
 * connection once (shared by concurrent callers) and throws if it fails, so
 * the caller can fall back. While ioredis is reconnecting it returns at once
 * and the command itself fails fast.
 */
export async function ensureRedisReady(redis: Redis): Promise<void> {
  if (redis.status !== "wait") return;
  if (!connecting) {
    connecting = redis.connect().finally(() => {
      connecting = null;
    });
  }
  await connecting;
}
