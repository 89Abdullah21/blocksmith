import { describe, it, expect, vi, afterEach } from "vitest";
import { getRedisUrl, isExportQueueFlagEnabled } from "@/lib/env";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("optional Redis env", () => {
  it("treats a missing or empty REDIS_URL as unset", () => {
    vi.stubEnv("REDIS_URL", "");
    expect(getRedisUrl()).toBeNull();
  });

  it("accepts redis:// and rediss:// URLs", () => {
    vi.stubEnv("REDIS_URL", " redis://localhost:6379 ");
    expect(getRedisUrl()).toBe("redis://localhost:6379");
    vi.stubEnv("REDIS_URL", "rediss://default:secret@example.upstash.io:6379");
    expect(getRedisUrl()).toBe("rediss://default:secret@example.upstash.io:6379");
  });

  it("ignores malformed URLs instead of failing", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("REDIS_URL", "https://example.com");
    expect(getRedisUrl()).toBeNull();
  });

  it("enables the export queue only for EXPORT_QUEUE_ENABLED=true", () => {
    vi.stubEnv("EXPORT_QUEUE_ENABLED", "");
    expect(isExportQueueFlagEnabled()).toBe(false);
    vi.stubEnv("EXPORT_QUEUE_ENABLED", "false");
    expect(isExportQueueFlagEnabled()).toBe(false);
    vi.stubEnv("EXPORT_QUEUE_ENABLED", "true");
    expect(isExportQueueFlagEnabled()).toBe(true);
  });
});
