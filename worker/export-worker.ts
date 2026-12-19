import "./load-env"; // keep first: loads .env.local before anything reads process.env
import { UnrecoverableError, Worker, type Job } from "bullmq";
import { createClient } from "@supabase/supabase-js";
import { getRedisUrl, getSupabaseEnv } from "@/lib/env";
import {
  createBullConnection,
  EXPORTS_BUCKET,
  SITE_EXPORT_QUEUE,
  type SiteExportJobData,
  type SiteExportJobResult,
} from "@/lib/queue/export-jobs";
import { buildSiteExportZip, loadSiteExportTemplates, UUID_RE } from "@/lib/sites/export-source";
import type { Database } from "@/types/database";

/**
 * Site export worker: a long-lived Node process (not part of the Next.js app).
 * Consumes the "site-export" queue, builds the ZIP and uploads it to the
 * private "exports" bucket. Run with `npm run worker` (or `npm run worker:dev`).
 *
 * It uses the SERVICE ROLE, which bypasses RLS, so every access rule the
 * route relies on is re-checked here before anything is read.
 */

const LOG = "[export-worker]";
const CONCURRENCY = 2;
const SHUTDOWN_TIMEOUT_MS = 60_000;

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`${LOG} ${name} is not set. Add it to .env.local or the environment.`);
    process.exit(1);
  }
  return value;
}

const redisUrl = getRedisUrl();
if (!redisUrl) {
  console.error(`${LOG} REDIS_URL must be set to a redis:// or rediss:// URL.`);
  process.exit(1);
}
const serviceRoleKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
const { url: supabaseUrl } = getSupabaseEnv();

const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function assertJobData(data: SiteExportJobData): void {
  const valid =
    typeof data?.userId === "string" &&
    UUID_RE.test(data.userId) &&
    typeof data.siteId === "string" &&
    UUID_RE.test(data.siteId) &&
    typeof data.name === "string" &&
    Array.isArray(data.sections) &&
    data.theme !== null &&
    typeof data.theme === "object";
  if (!valid) throw new UnrecoverableError("Invalid export job data");
}

async function processExport(
  job: Job<SiteExportJobData, SiteExportJobResult>,
): Promise<SiteExportJobResult> {
  assertJobData(job.data);
  if (!job.id) throw new UnrecoverableError("Job has no id");
  const { userId, siteId, name, sections, theme } = job.data;
  await job.updateProgress(5);

  // Same check as the route: the site must belong to this user and not be deleted.
  const { data: site, error: siteError } = await supabase
    .from("sites")
    .select("id")
    .eq("id", siteId)
    .eq("owner_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (siteError) throw new Error(`Could not load site: ${siteError.message}`);
  if (!site) throw new UnrecoverableError("Site not found");
  await job.updateProgress(15);

  // Every referenced item must be owned by the user or not private; with
  // serviceRole the loader also mirrors the items RLS rule and only reads
  // files inside each item's own storage folder.
  const loaded = await loadSiteExportTemplates(supabase, userId, sections, { serviceRole: true });
  if (!loaded.ok) throw new UnrecoverableError(loaded.error);
  await job.updateProgress(50);

  const { archive, filename } = await buildSiteExportZip({
    name,
    theme,
    sections,
    templates: loaded.templates,
  });
  await job.updateProgress(85);

  const path = `${userId}/${job.id}.zip`;
  const { error: uploadError } = await supabase.storage
    .from(EXPORTS_BUCKET)
    .upload(path, archive, { contentType: "application/zip", upsert: true });
  if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

  await job.updateProgress(100);
  return { path, filename };
}

const connection = createBullConnection(redisUrl);
const worker = new Worker<SiteExportJobData, SiteExportJobResult>(
  SITE_EXPORT_QUEUE,
  processExport,
  { connection, concurrency: CONCURRENCY },
);

worker.on("ready", () =>
  console.log(`${LOG} listening on "${SITE_EXPORT_QUEUE}" (concurrency ${CONCURRENCY})`),
);
worker.on("completed", (job) => console.log(`${LOG} job ${job.id} completed`));
worker.on("failed", (job, error) =>
  console.warn(
    `${LOG} job ${job?.id ?? "?"} failed (attempt ${job?.attemptsMade ?? "?"}): ${error.message}`,
  ),
);
worker.on("error", (error) => console.error(`${LOG} ${error.message}`));

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${LOG} ${signal} received; waiting for active jobs to finish...`);

  const forceExit = setTimeout(() => {
    console.error(`${LOG} shutdown timed out; exiting.`);
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  try {
    await worker.close(); // stops taking jobs and waits for the active ones
    await connection.quit();
    console.log(`${LOG} stopped cleanly.`);
    process.exit(0);
  } catch (error) {
    console.error(`${LOG} error during shutdown`, error);
    process.exit(1);
  }
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
