-- ============================================================
-- 007: FIX THE DATABASE RATE LIMITER
-- ============================================================
-- Problems this fixes:
--   1. The app counted rows on a `created_at` column that does not exist and
--      read through a policy only service_role passes, so every request was
--      allowed.
--   2. public.check_rate_limit(p_user_id, p_action, p_max) trusted the caller's
--      p_user_id, so any signed-in user could use up another user's limit.
--   3. Policy "users insert own rate_limit rows" (004) let a user insert their
--      own counter row with any `count` (for example -1000000) for the current
--      window, which disables their limit. Only the SECURITY DEFINER function
--      below needs to write this table.
--
-- The app calls: supabase.rpc('check_rate_limit', { p_action, p_max })
-- with the signed-in user's session; the user id comes from auth.uid().

-- 1. Replace the 3-argument function with one that derives the user itself.
drop function if exists public.check_rate_limit(uuid, text, integer);

create or replace function public.check_rate_limit(p_action text, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_window timestamptz := date_trunc('hour', now());
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'check_rate_limit: not authenticated' using errcode = '28000';
  end if;

  if p_action is null or length(p_action) = 0 or length(p_action) > 64 then
    raise exception 'check_rate_limit: invalid action' using errcode = '22023';
  end if;

  if p_max is null or p_max < 1 then
    raise exception 'check_rate_limit: invalid max' using errcode = '22023';
  end if;

  insert into public.rate_limits (user_id, action, window_start, count)
  values (v_user_id, p_action, v_window, 1)
  on conflict (user_id, action, window_start)
  do update set count = public.rate_limits.count + 1
  returning count into v_count;

  return v_count <= p_max;
end;
$$;

-- 2. Only signed-in users may call it. 005 grants all routines to anon by
--    default privileges, so revoke explicitly.
revoke all on function public.check_rate_limit(text, integer) from public;
revoke all on function public.check_rate_limit(text, integer) from anon;
grant execute on function public.check_rate_limit(text, integer) to authenticated;
grant execute on function public.check_rate_limit(text, integer) to service_role;

-- 3. Clients must not write counter rows directly (see problem 3 above).
--    The SECURITY DEFINER function runs as its owner and is unaffected.
drop policy if exists "users insert own rate_limit rows" on public.rate_limits;
revoke insert, update, delete on table public.rate_limits from anon, authenticated;

-- Housekeeping (unchanged from 004): old windows can be removed with
--   delete from public.rate_limits where window_start < now() - interval '2 hours';
-- via pg_cron or a scheduled function.
