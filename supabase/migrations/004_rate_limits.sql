-- Rate limits table: simple per-user, per-action hourly counters
create table if not exists public.rate_limits (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  action     text not null,
  created_at timestamptz not null default now()
);

-- Index for efficient hourly window queries
create index if not exists rate_limits_user_action_created_idx
  on public.rate_limits (user_id, action, created_at);

-- Auto-clean rows older than 2 hours (keep table small)
-- This can be run via a Supabase scheduled function or pg_cron:
-- delete from public.rate_limits where created_at < now() - interval '2 hours';

-- RLS: users can only insert their own rows; no reads needed from client
alter table public.rate_limits enable row level security;

create policy "users insert own rate_limit rows"
  on public.rate_limits for insert
  with check (auth.uid() = user_id);

-- Service role reads all (for server-side checks)
create policy "service role reads all rate_limits"
  on public.rate_limits for select
  using (auth.role() = 'service_role');
