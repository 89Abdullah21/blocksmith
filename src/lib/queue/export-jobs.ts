import Redis from "ioredis";
import type { SiteSection, SiteTheme } from "@/types/database";

/**
 * Shared between the Next.js app (producer, src/lib/queue/export-queue.ts) and
 * the worker process (worker/export-worker.ts). Deliberately free of
 * "server-only" and next/* imports so the worker can load it under tsx.
 */

export const SITE_EXPORT_QUEUE = "site-export";
export const EXPORTS_BUCKET = "exports";

export interface SiteExportJobData {
  userId: string;
  siteId: string;
  name: string;
  sections: SiteSection[];
  theme: SiteTheme;
}

export interface SiteExportJobResult {
  /** Object path in the exports bucket: {userId}/{jobId}.zip */
  path: string;
  /** Suggested download filename, e.g. my-site.zip */
  filename: string;
}

/**
 * A BullMQ connection. BullMQ requires maxRetriesPerRequest: null (its
 * blocking commands must not be retried by ioredis), so this is separate from
 * the fail-fast client in src/lib/redis.ts. rediss:// URLs enable TLS.
 */
export function createBullConnection(url: string, options: { failFast?: boolean } = {}): Redis {
  return new Redis(url, {
    maxRetriesPerRequest: null,
    // Producers (API routes) should fail fast instead of queueing commands
    // while Redis is down; the long-lived worker can wait for a reconnect.
    enableOfflineQueue: !options.failFast,
    lazyConnect: true,
    connectTimeout: 5_000,
    retryStrategy: (times) => Math.min(times * 500, 10_000),
  });
}
