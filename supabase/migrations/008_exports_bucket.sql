-- ============================================================
-- 008: PRIVATE STORAGE BUCKET FOR QUEUED SITE EXPORTS
-- ============================================================
-- Used only when EXPORT_QUEUE_ENABLED=true. worker/export-worker.ts builds the
-- ZIP and uploads it to exports/{user_id}/{job_id}.zip with the service role.
-- Users never read the bucket directly: GET /api/sites/[siteId]/export/[jobId]
-- checks that the job belongs to them and returns a 5-minute signed URL
-- created with the service role.
--
-- Deliberately NO storage.objects policies for this bucket:
--   - anon/authenticated cannot list, read, write or delete anything in it
--     (RLS on storage.objects denies by default, and the item-files policies
--     from 003 are all scoped to bucket_id = 'item-files');
--   - the service role bypasses RLS, so the worker and the status route work.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'exports',
  'exports',
  false,
  null, -- use the project's global upload limit (site exports can exceed item-files' 2 MB)
  array['application/zip']
)
on conflict (id) do nothing;

-- Housekeeping: exports are only downloaded right after they are built, so old
-- objects can be removed periodically, for example daily via pg_cron or a
-- scheduled function (through the Storage API, not by deleting rows):
--   objects in bucket 'exports' with created_at < now() - interval '1 day'
