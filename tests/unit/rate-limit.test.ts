import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// In-memory stand-in for the ioredis MULTI used by the limiter.
class FakeRedis {
  status = "ready";
  store = new Map<string, number>();
  ttl = new Map<string, number>();
  fail = false;

  multi() {
    const ops: Array<() => [Error | null, unknown]> = [];
    const chain = {
      incr: (key: string) => {
        ops.push(() => {
          const next = (this.store.get(key) ?? 0) + 1;
          this.store.set(key, next);
          return [null, next];
        });
        return chain;
      },
      expire: (key: string, seconds: number) => {
        ops.push(() => {
          this.ttl.set(key, seconds);
          return [null, 1];
        });
        return chain;
      },
      exec: async () => {
        if (this.fail) throw new Error("Connection is closed.");
        return ops.map((op) => op());
      },
    };
    return chain;
  }
}

const mocks = vi.hoisted(() => ({
  redis: null as FakeRedis | null,
  rpc: vi.fn(),
}));

vi.mock("@/lib/redis", () => ({
  getRedis: () => mocks.redis,
  ensureRedisReady: async () => {},
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ rpc: mocks.rpc }),
}));

import { checkRateLimit, getClientIp, rateLimitIp, rateLimitUser } from "@/lib/rate-limit";

const USER_ID = "11111111-2222-3333-4444-555555555555";

function requestWith(headers: Record<string, string>) {
  return { headers: new Headers(headers) };
}

beforeEach(() => {
  mocks.redis = new FakeRedis();
  mocks.rpc.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("checkRateLimit with Redis", () => {
  it("allows up to max requests, then blocks", async () => {
    const results = [];
    for (let i = 0; i < 4; i++) {
      results.push(await rateLimitUser("publish", USER_ID, 3));
    }

    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results.map((r) => r.remaining)).toEqual([2, 1, 0, 0]);
    expect(results[3]!.retryAfterSec).toBeGreaterThan(0);
    expect(results[3]!.retryAfterSec).toBeLessThanOrEqual(3600);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("uses rl:{action}:{key}:{windowBucket} keys with an expiry", async () => {
    await checkRateLimit({ action: "zip", key: USER_ID, max: 5, windowSec: 60 });

    const [key] = [...mocks.redis!.store.keys()];
    const bucket = Math.floor(Date.now() / 1000 / 60);
    expect(key).toBe(`rl:zip:${USER_ID}:${bucket}`);
    expect(mocks.redis!.ttl.get(key!)).toBe(60);
  });

  it("counts actions and keys separately", async () => {
    await rateLimitUser("like", USER_ID, 1);
    expect((await rateLimitUser("save", USER_ID, 1)).allowed).toBe(true);
    expect((await rateLimitUser("like", USER_ID, 1)).allowed).toBe(false);
  });
});

describe("checkRateLimit fallback", () => {
  it("falls back to the Postgres rpc when getRedis() returns null", async () => {
    mocks.redis = null;
    mocks.rpc.mockResolvedValueOnce({ data: true, error: null });
    mocks.rpc.mockResolvedValueOnce({ data: false, error: null });

    expect((await rateLimitUser("report", USER_ID, 20)).allowed).toBe(true);
    expect((await rateLimitUser("report", USER_ID, 20)).allowed).toBe(false);
    expect(mocks.rpc).toHaveBeenCalledWith("check_rate_limit", { p_action: "report", p_max: 20 });
  });

  it("falls back to the Postgres rpc when Redis errors", async () => {
    mocks.redis!.fail = true;
    mocks.rpc.mockResolvedValueOnce({ data: true, error: null });

    expect((await rateLimitUser("fork", USER_ID, 20)).allowed).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("fails closed when the rpc errors (e.g. migration 007 not applied)", async () => {
    mocks.redis = null;
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "PGRST202", message: "Could not find the function" },
    });

    const result = await rateLimitUser("publish", USER_ID, 10);
    expect(result.allowed).toBe(false);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("007_rate_limit_fix.sql"));
  });

  it("fails closed when the rpc throws", async () => {
    mocks.redis = null;
    mocks.rpc.mockRejectedValueOnce(new Error("network down"));
    expect((await rateLimitUser("publish", USER_ID, 10)).allowed).toBe(false);
  });

  it("allows IP-keyed requests when there is no Redis", async () => {
    mocks.redis = null;
    const result = await rateLimitIp("zip", requestWith({ "x-forwarded-for": "1.2.3.4" }), 15);
    expect(result.allowed).toBe(true);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("limits IP-keyed requests in Redis", async () => {
    const request = requestWith({ "x-forwarded-for": "1.2.3.4" });
    expect((await rateLimitIp("zip", request, 1)).allowed).toBe(true);
    expect((await rateLimitIp("zip", request, 1)).allowed).toBe(false);
    expect((await rateLimitIp("zip", requestWith({ "x-real-ip": "5.6.7.8" }), 1)).allowed).toBe(
      true,
    );
  });
});

describe("getClientIp", () => {
  it("uses the first x-forwarded-for entry", () => {
    expect(getClientIp(requestWith({ "x-forwarded-for": " 203.0.113.7 , 10.0.0.1" }))).toBe(
      "203.0.113.7",
    );
  });

  it("falls back to x-real-ip", () => {
    expect(getClientIp(requestWith({ "x-real-ip": "2001:db8::1" }))).toBe("2001:db8::1");
  });

  it("prefers x-forwarded-for over x-real-ip", () => {
    expect(
      getClientIp(requestWith({ "x-forwarded-for": "198.51.100.2", "x-real-ip": "10.0.0.9" })),
    ).toBe("198.51.100.2");
  });

  it('returns "unknown" when neither header is present', () => {
    expect(getClientIp(requestWith({}))).toBe("unknown");
  });

  it("strips characters that are not part of an IP", () => {
    expect(getClientIp(requestWith({ "x-forwarded-for": "1.2.3.4:*:rl" }))).toBe("1.2.3.4::");
  });
});
