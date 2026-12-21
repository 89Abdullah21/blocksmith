-- ============================================================
-- 009: STOP USERS FROM GRANTING THEMSELVES ADMIN
-- ============================================================
-- Problem: the profile policies in 002 only check auth.uid() = id, and 005
-- grants every column to the API roles. A signed-in user could therefore run
--   update profiles set is_admin = true where id = auth.uid()
-- from the browser and gain access to the moderation queue.
--
-- Two independent layers:
--   1. Column privileges: API roles may only write the profile fields the app
--      edits. (Re-running 005_grants.sql would restore the table-wide grant,
--      which is why layer 2 exists.)
--   2. A trigger that rejects any change to is_admin made by an API role,
--      whatever the grants say.
--
-- Admins are assigned from the SQL editor (role postgres) or with the service
-- role:  update public.profiles set is_admin = true where username = '...';

-- 1. Column-level privileges ---------------------------------------------------
revoke insert, update on table public.profiles from anon, authenticated;

grant insert (id, username, display_name, avatar_url, bio)
  on table public.profiles to authenticated;
grant update (username, display_name, avatar_url, bio)
  on table public.profiles to authenticated;

-- 2. Trigger guard ---------------------------------------------------------------
-- Not SECURITY DEFINER on purpose: current_user must be the calling role.
-- handle_new_user() is SECURITY DEFINER, so it runs as its owner and passes.
create or replace function public.protect_profile_admin_flag()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' and new.is_admin then
      raise exception 'is_admin cannot be set by this role' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and new.is_admin is distinct from old.is_admin then
      raise exception 'is_admin cannot be changed by this role' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_admin_flag on public.profiles;
create trigger profiles_protect_admin_flag
  before insert or update on public.profiles
  for each row execute procedure public.protect_profile_admin_flag();

-- 3. Audit: list the current admins and remove any you did not appoint.
--   select id, username, created_at from public.profiles where is_admin;
