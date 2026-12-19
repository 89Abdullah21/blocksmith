import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getExportJob, isExportQueueEnabled } from "@/lib/queue/export-queue";
import { EXPORTS_BUCKET } from "@/lib/queue/export-jobs";
import { UUID_RE } from "@/lib/sites/export-source";

export const runtime = "nodejs";

const SIGNED_URL_TTL_SEC = 5 * 60;
const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * Status of a queued site export (see POST ../route.ts). Only the user who
 * queued the job, for this site, can see it; anything else is a 404. When the
 * job is done the response includes a 5-minute signed URL for the ZIP.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ siteId: string; jobId: string }> },
) {
  const { siteId, jobId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const notFound = NextResponse.json({ error: "Export not found" }, { status: 404 });
  if (!isExportQueueEnabled() || !UUID_RE.test(jobId)) return notFound;

  let job: Awaited<ReturnType<typeof getExportJob>>;
  try {
    job = await getExportJob(jobId);
  } catch (error) {
    console.warn(
      "[export] Could not read export job status.",
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { error: "Export status is temporarily unavailable" },
      { status: 503, headers: { ...NO_STORE, "Retry-After": "5" } },
    );
  }

  if (!job || job.data.userId !== user.id || job.data.siteId !== siteId) return notFound;

  const state = await job.getState();
  const progress = typeof job.progress === "number" ? job.progress : 0;

  if (state === "failed") {
    return NextResponse.json(
      { state, progress, error: "Export failed. Please try again." },
      { headers: NO_STORE },
    );
  }

  if (state !== "completed") {
    return NextResponse.json({ state, progress }, { headers: NO_STORE });
  }

  const result = job.returnvalue;
  // Defence in depth: only ever sign this user's own objects.
  if (!result?.path || !result.path.startsWith(`${user.id}/`)) return notFound;

  const service = await createServiceClient();
  const { data, error } = await service.storage
    .from(EXPORTS_BUCKET)
    .createSignedUrl(result.path, SIGNED_URL_TTL_SEC, { download: result.filename || true });

  if (error || !data?.signedUrl) {
    console.error("[export] Could not sign the export download URL.", error?.message);
    return NextResponse.json(
      { error: "Could not prepare the download" },
      { status: 500, headers: NO_STORE },
    );
  }

  return NextResponse.json(
    { state, progress: 100, url: data.signedUrl, filename: result.filename },
    { headers: NO_STORE },
  );
}
