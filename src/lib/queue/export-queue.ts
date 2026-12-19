import "server-only";
import { randomUUID } from "node:crypto";
import { Queue } from "bullmq";
import type Redis from "ioredis";
import { getRedisUrl, isExportQueueFlagEnabled } from "@/lib/env";
import {
  createBullConnection,
  SITE_EXPORT_QUEUE,
  type SiteExportJobData,
  type SiteExportJobResult,
} from "@/lib/queue/export-jobs";

/**
 * Producer side of the "site-export" queue (the worker is
 * worker/export-worker.ts). Used only when isExportQueueEnabled(); every call
 * is bounded by a timeout so a slow or missing Redis never hangs a request.
 */

const QUEUE_TIMEOUT_MS = 3_000;
const ERROR_LOG_INTERVAL_MS = 30_000;

type ExportQueue = Queue<SiteExportJobData, SiteExportJobResult>;

let queue: ExportQueue | null = null;
let connection: Redis | null = null;
let lastErrorLogAt = 0;

/** Queue mode needs both EXPORT_QUEUE_ENABLED=true and a REDIS_URL. */
export function isExportQueueEnabled(): boolean {
  return isExportQueueFlagEnabled() && getRedisUrl() !== null;
}

function logError(error: Error) {
  const now = Date.now();
  if (now - lastErrorLogAt < ERROR_LOG_INTERVAL_MS) return;
  lastErrorLogAt = now;
  console.warn(`[export-queue] ${error.message}`);
}

function getQueue(): ExportQueue {
  if (queue) return queue;

  const url = getRedisUrl();
  if (!url) throw new Error("REDIS_URL is not set");

  connection = createBullConnection(url, { failFast: true });
  connection.on("error", logError);

  queue = new Queue<SiteExportJobData, SiteExportJobResult>(SITE_EXPORT_QUEUE, {
    connection,
    defaultJobOptions: {
      attempts: 2,
      backoff: { type: "exponential", delay: 5_000 },
      removeOnComplete: { age: 60 * 60 }, // 1 hour
      removeOnFail: { age: 24 * 60 * 60 }, // 24 hours
    },
  });
  queue.on("error", logError);
  return queue;
}

function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${QUEUE_TIMEOUT_MS}ms`)),
      QUEUE_TIMEOUT_MS,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Adds an export job and returns its id (a random UUID, so ids are not guessable). */
export async function enqueueSiteExport(data: SiteExportJobData): Promise<string> {
  const jobId = randomUUID();
  await withTimeout(getQueue().add("export", data, { jobId }), "enqueue");
  return jobId;
}

export async function getExportJob(jobId: string) {
  const job = await withTimeout(getQueue().getJob(jobId), "getJob");
  return job ?? null;
}
