import "server-only";
import { createHash } from "node:crypto";
import { ensureRedisReady, getRedis } from "@/lib/redis";

/**
 * Small read-through cache in Redis for data that is the SAME FOR EVERY VIEWER
 * (public Explore feed, public item details, public profiles).
 *
 * Never cache anything that depends on who is asking: liked/saved state,
 * private or unlisted items, notifications, owner-only fields. Fetch those
 * separately, uncached, and merge them in the page.
 *
 * Redis is optional: with no REDIS_URL, or on any Redis error, the loader just
 * runs. null/undefined results (e.g. "not found") are not cached.
 */

const PREFIX = "cache:v1";

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

export const cacheKeys = {
  /** Explore feed for one filter/search combination. */
  exploreFeed: (params: unknown) => `${PREFIX}:explore:feed:${hash(JSON.stringify(params))}`,
  exploreFeedPattern: () => `${PREFIX}:explore:feed:*`,
  /** Public item detail (item row, author, recent version manifests). */
  publicItem: (itemId: string) => `${PREFIX}:item:${itemId}`,
  /** Public profile row, looked up by username (hashed: usernames are user input). */
  profile: (username: string) => `${PREFIX}:profile:user:${hash(username)}`,
  /** A user's public items list on their profile page. */
  profileItems: (userId: string) => `${PREFIX}:profile:items:${userId}`,
  profileItemsPattern: () => `${PREFIX}:profile:items:*`,
};

function warn(message: string, error: unknown) {
  console.warn(`[cache] ${message}`, error instanceof Error ? error.message : error);
}

export async function cached<T>(key: string, ttlSec: number, loader: () => Promise<T>): Promise<T> {
  const redis = getRedis();
  if (!redis) return loader();

  try {
    await ensureRedisReady(redis);
    const hit = await redis.get(key);
    if (hit !== null) return JSON.parse(hit) as T;
  } catch (error) {
    warn(`read failed for ${key}; loading uncached.`, error);
    return loader();
  }

  const value = await loader();
  if (value === null || value === undefined) return value;

  try {
    await redis.set(key, JSON.stringify(value), "EX", ttlSec);
  } catch (error) {
    warn(`write failed for ${key}.`, error);
  }
  return value;
}

const GLOB_RE = /[*?[\]]/;

/**
 * Delete cache entries. Plain keys are deleted directly; glob patterns are
 * walked with SCAN (never KEYS, which blocks Redis). Never throws.
 */
export async function invalidate(...patternsOrKeys: string[]): Promise<void> {
  const redis = getRedis();
  if (!redis || patternsOrKeys.length === 0) return;

  try {
    await ensureRedisReady(redis);
    const keys = patternsOrKeys.filter((value) => !GLOB_RE.test(value));
    const patterns = patternsOrKeys.filter((value) => GLOB_RE.test(value));

    if (keys.length > 0) await redis.del(...keys);

    for (const pattern of patterns) {
      let cursor = "0";
      do {
        const [next, found] = await redis.scan(cursor, "MATCH", pattern, "COUNT", 200);
        cursor = next;
        if (found.length > 0) await redis.del(...found);
      } while (cursor !== "0");
    }
  } catch (error) {
    warn(`invalidate failed for ${patternsOrKeys.join(", ")}.`, error);
  }
}

/**
 * Call after anything that changes a public item, or could make an item
 * appear in or disappear from public listings: publish/visibility change,
 * delete, new version, builder-ready flag, new public copy.
 */
export function invalidatePublicItem(itemId: string, ownerId: string | null): Promise<void> {
  return invalidate(
    cacheKeys.exploreFeedPattern(),
    cacheKeys.publicItem(itemId),
    ownerId ? cacheKeys.profileItems(ownerId) : cacheKeys.profileItemsPattern(),
  );
}
