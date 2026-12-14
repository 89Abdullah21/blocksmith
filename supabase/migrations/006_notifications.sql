-- ============================================================
-- NOTIFICATIONS
-- ============================================================
-- Owners are notified when another account likes or saves one of
-- their public templates. Rows are written by server actions with
-- the service role; recipients can only read and mark their own
-- notifications as read.

create table if not exists public.notifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('like', 'save')),
  item_id uuid references public.items(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_no_self check (user_id <> actor_id),
  constraint notifications_unique_actor_action unique (user_id, actor_id, item_id, type)
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create index if not exists notifications_user_unread_idx
  on public.notifications (user_id)
  where read_at is null;

alter table public.notifications enable row level security;

drop policy if exists "Users can view their own notifications" on public.notifications;
create policy "Users can view their own notifications"
  on public.notifications for select
  using (auth.uid() = user_id);

drop policy if exists "Users can update their own notifications" on public.notifications;
create policy "Users can update their own notifications"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own notifications" on public.notifications;
create policy "Users can delete their own notifications"
  on public.notifications for delete
  using (auth.uid() = user_id);

-- Service role writes notification rows on behalf of the actor.
grant select, update, delete on public.notifications to authenticated;
grant all privileges on public.notifications to service_role;

-- Keep future tables/functions accessible (mirrors 005_grants.sql).
alter default privileges in schema public
  grant all privileges on tables to anon, authenticated, service_role;
