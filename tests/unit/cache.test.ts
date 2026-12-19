import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

class FakeRedis {
  status = "ready";
  store = new Map<string, string>();
  expiries = new Map<string, number>();
  failReads = false;
  scanCalls = 0;
  keysCalled = false;

  async get(key: string) {
    if (this.failReads) throw new Error("Connection is closed.");
    return this.store.get(key) ?? null;
  }
  async set(key: string, value: string, mode: string, ttl: number) {
    this.store.set(key, value);
    if (mode === "EX") this.expiries.set(key, ttl);
    return "OK";
  }
  async del(...keys: string[]) {
    let removed = 0;
    for (const key of keys) if (this.store.delete(key)) removed++;
    return removed;
  }
  // Returns one key per page so the SCAN loop has to iterate.
  async scan(cursor: string, _match: string, pattern: string) {
    this.scanCalls++;
    const re = new RegExp(`^${pattern.replace(/[.+^${}()|\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
    const all = [...this.store.keys()].filter((key) => re.test(key));
    // The caller deletes each page before asking for the next one.
    const next = all.length <= 1 ? "0" : String(Number(cursor) + 1);
    return [next, all.slice(0, 1)] as [string, string[]];
  }
  async keys() {
    this.keysCalled = true;
    return [];
  }
}

const mocks = vi.hoisted(() => ({ redis: null as FakeRedis | null }));

vi.mock("@/lib/redis", () => ({
  getRedis: () => mocks.redis,
  ensureRedisReady: async () => {},
}));

import { cached, cacheKeys, invalidate, invalidatePublicItem } from "@/lib/cache";

beforeEach(() => {
  mocks.redis = new FakeRedis();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("cached", () => {
  it("calls the loader once on a miss and serves later reads from Redis", async () => {
    const loader = vi.fn(async () => ({ items: [1, 2, 3] }));

    const first = await cached("k", 60, loader);
    const second = await cached("k", 60, loader);

    expect(first).toEqual({ items: [1, 2, 3] });
    expect(second).toEqual({ items: [1, 2, 3] });
    expect(loader).toHaveBeenCalledTimes(1);
    expect(mocks.redis!.expiries.get("k")).toBe(60);
  });

  it("returns cached JSON on a hit without calling the loader", async () => {
    mocks.redis!.store.set("hit", JSON.stringify({ name: "cached" }));
    const loader = vi.fn(async () => ({ name: "fresh" }));

    expect(await cached("hit", 60, loader)).toEqual({ name: "cached" });
    expect(loader).not.toHaveBeenCalled();
  });

  it("does not cache null results", async () => {
    const loader = vi.fn(async () => null);
    await cached("missing", 60, loader);
    await cached("missing", 60, loader);
    expect(loader).toHaveBeenCalledTimes(2);
    expect(mocks.redis!.store.has("missing")).toBe(false);
  });

  it("just calls the loader when Redis is null", async () => {
    mocks.redis = null;
    const loader = vi.fn(async () => "value");
    expect(await cached("k", 60, loader)).toBe("value");
    expect(await cached("k", 60, loader)).toBe("value");
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("falls back to the loader when Redis errors", async () => {
    mocks.redis!.failReads = true;
    const loader = vi.fn(async () => "value");
    expect(await cached("k", 60, loader)).toBe("value");
    expect(loader).toHaveBeenCalledTimes(1);
  });
});

describe("invalidate", () => {
  it("deletes plain keys and SCANs patterns without using KEYS", async () => {
    const redis = mocks.redis!;
    redis.store.set(cacheKeys.exploreFeed(["block", null, null]), "[]");
    redis.store.set(cacheKeys.exploreFeed([null, "hero", "likes"]), "[]");
    redis.store.set(cacheKeys.publicItem("item-1"), "{}");
    redis.store.set(cacheKeys.publicItem("item-2"), "{}");

    await invalidate(cacheKeys.exploreFeedPattern(), cacheKeys.publicItem("item-1"));

    expect([...redis.store.keys()]).toEqual([cacheKeys.publicItem("item-2")]);
    expect(redis.scanCalls).toBeGreaterThan(0);
    expect(redis.keysCalled).toBe(false);
  });

  it("invalidatePublicItem clears the feed, the item and the owner's profile list", async () => {
    const redis = mocks.redis!;
    redis.store.set(cacheKeys.exploreFeed([null, null, null]), "[]");
    redis.store.set(cacheKeys.publicItem("item-1"), "{}");
    redis.store.set(cacheKeys.profileItems("owner-1"), "[]");
    redis.store.set(cacheKeys.profileItems("owner-2"), "[]");

    await invalidatePublicItem("item-1", "owner-1");

    expect([...redis.store.keys()]).toEqual([cacheKeys.profileItems("owner-2")]);
  });

  it("is a no-op when Redis is null", async () => {
    mocks.redis = null;
    await expect(invalidate(cacheKeys.exploreFeedPattern())).resolves.toBeUndefined();
  });
});

describe("cacheKeys", () => {
  it("builds stable feed keys for the same filters", () => {
    expect(cacheKeys.exploreFeed(["block", "hero", null])).toBe(
      cacheKeys.exploreFeed(["block", "hero", null]),
    );
    expect(cacheKeys.exploreFeed(["block", "hero", null])).not.toBe(
      cacheKeys.exploreFeed(["snippet", "hero", null]),
    );
  });

  it("hashes usernames so glob characters never reach a key", () => {
    expect(cacheKeys.profile("a*b")).toMatch(/^cache:v1:profile:user:[0-9a-f]{32}$/);
  });
});
