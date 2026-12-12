
-- Rate limits table already exists from migration 001.
-- Its columns are: id, user_id, action, window_start, count.

-- Index for efficient hourly window queries
create index if not exists rate_limits_user_action_window_idx
  on public.rate_limits (user_id, action, window_start);

-- Auto-clean rows older than 2 hours
-- Can be run via Supabase scheduled function or pg_cron:
-- delete from public.rate_limits
-- where window_start < now() - interval '2 hours';

-- Enable RLS
alter table public.rate_limits enable row level security;

-- Users can only insert their own rows
create policy "users insert own rate_limit rows"
  on public.rate_limits for insert
  with check (auth.uid() = user_id);

-- Service role reads all rate_limits
create policy "service role reads all rate_limits"
  on public.rate_limits for select
  using (auth.role() = 'service_role');
