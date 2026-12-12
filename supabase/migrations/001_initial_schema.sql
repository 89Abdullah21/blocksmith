-- Enable necessary extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pg_trgm";

-- ============================================================
-- PROFILES
-- ============================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text,
  avatar_url text,
  bio text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_length check (char_length(username) between 3 and 30),
  constraint username_format check (username ~ '^[a-z0-9_-]+$')
);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  raw_username text;
  safe_username text;
  final_username text;
  counter int := 0;
begin
  raw_username := coalesce(
    new.raw_user_meta_data->>'username',
    new.raw_user_meta_data->>'user_name',
    split_part(new.email, '@', 1)
  );
  -- Sanitize: lowercase, replace invalid chars with _
  safe_username := lower(regexp_replace(raw_username, '[^a-z0-9_-]', '_', 'g'));
  -- Ensure min length
  if length(safe_username) < 3 then
    safe_username := safe_username || '_user';
  end if;
  safe_username := left(safe_username, 25);
  final_username := safe_username;
  -- Handle collisions
  while exists (select 1 from public.profiles where username = final_username) loop
    counter := counter + 1;
    final_username := safe_username || counter::text;
  end loop;
  insert into public.profiles (id, username, display_name, avatar_url)
  values (
    new.id,
    final_username,
    coalesce(new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'full_name'),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

-- ============================================================
-- CATEGORIES
-- ============================================================
create table public.categories (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid references public.profiles(id) on delete cascade,
  parent_id uuid references public.categories(id) on delete set null,
  name text not null,
  kind_hint text check (kind_hint in ('block', 'snippet')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  constraint category_name_length check (char_length(name) between 1 and 80)
);

create index categories_owner_idx on public.categories(owner_id);
create index categories_parent_idx on public.categories(parent_id);

-- ============================================================
-- ITEMS
-- ============================================================
create table public.items (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('block', 'snippet')),
  slot text check (slot in ('header','hero','features','pricing','testimonials','cta','footer','other')),
  name text not null,
  description text,
  category_id uuid references public.categories(id) on delete set null,
  tags text[] not null default '{}',
  technologies text[] not null default '{}',
  visibility text not null default 'private' check (visibility in ('private','unlisted','public')),
  license text,
  current_version_id uuid, -- FK added after item_versions
  forked_from_item_id uuid references public.items(id) on delete set null,
  forked_from_version_id uuid, -- FK added after item_versions
  is_starter boolean not null default false,
  is_builder_ready boolean not null default false,
  save_count integer not null default 0,
  like_count integer not null default 0,
  search_vec tsvector,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint item_name_length check (char_length(name) between 1 and 120)
);

create index items_owner_idx on public.items(owner_id);
create index items_visibility_idx on public.items(visibility) where deleted_at is null;
create index items_kind_idx on public.items(kind) where deleted_at is null;
create index items_slot_idx on public.items(slot) where deleted_at is null and kind = 'block';
-- Automatically maintain full-text search vector
create or replace function public.update_item_search_vector()
returns trigger
language plpgsql
as $$
begin
  new.search_vec :=
    to_tsvector(
      'english',
      coalesce(new.name, '') || ' ' ||
      coalesce(new.description, '') || ' ' ||
      coalesce(array_to_string(new.tags, ' '), '') || ' ' ||
      coalesce(array_to_string(new.technologies, ' '), '')
    );

  return new;
end;
$$;

create trigger items_search_vector_trigger
  before insert or update of name, description, tags, technologies
  on public.items
  for each row
  execute procedure public.update_item_search_vector();
create index items_search_idx on public.items using gin(search_vec);
create index items_tags_idx on public.items using gin(tags);
create index items_technologies_idx on public.items using gin(technologies);
create index items_starter_idx on public.items(is_starter) where is_starter = true;

create trigger items_updated_at
  before update on public.items
  for each row execute procedure public.set_updated_at();

-- ============================================================
-- ITEM VERSIONS
-- ============================================================
create table public.item_versions (
  id uuid primary key default uuid_generate_v4(),
  item_id uuid not null references public.items(id) on delete cascade,
  number integer not null,
  changelog text not null,
  storage_prefix text not null,
  file_manifest jsonb not null default '[]',
  block_json jsonb,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  constraint unique_version_per_item unique (item_id, number),
  constraint changelog_length check (char_length(changelog) between 1 and 500)
);

create index item_versions_item_idx on public.item_versions(item_id);

-- Now add FK constraints from items to item_versions
alter table public.items
  add constraint items_current_version_fk
    foreign key (current_version_id) references public.item_versions(id) on delete set null;
alter table public.items
  add constraint items_forked_version_fk
    foreign key (forked_from_version_id) references public.item_versions(id) on delete set null;

-- ============================================================
-- SAVES
-- ============================================================
create table public.saves (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  pinned_version_id uuid not null references public.item_versions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index saves_user_idx on public.saves(user_id);
create index saves_item_idx on public.saves(item_id);

-- ============================================================
-- LIKES
-- ============================================================
create table public.likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index likes_item_idx on public.likes(item_id);

-- ============================================================
-- FAVORITES
-- ============================================================
create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index favorites_user_idx on public.favorites(user_id);

-- ============================================================
-- SITES
-- ============================================================
create table public.sites (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  theme jsonb not null default '{
    "primary": "#4f46e5",
    "onPrimary": "#ffffff",
    "surface": "#ffffff",
    "surfaceAlt": "#f6f7f9",
    "ink": "#0f172a",
    "muted": "#64748b",
    "line": "#e2e8f0",
    "fontHeading": "Inter",
    "fontBody": "Inter",
    "radius": "12px",
    "logoText": "My Site"
  }'::jsonb,
  sections jsonb not null default '[]'::jsonb,
  current_version_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_name_length check (char_length(name) between 1 and 80)
);

create index sites_owner_idx on public.sites(owner_id);

create trigger sites_updated_at
  before update on public.sites
  for each row execute procedure public.set_updated_at();

-- ============================================================
-- SITE VERSIONS
-- ============================================================
create table public.site_versions (
  id uuid primary key default uuid_generate_v4(),
  site_id uuid not null references public.sites(id) on delete cascade,
  number integer not null,
  changelog text not null,
  theme jsonb not null,
  sections jsonb not null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  constraint unique_site_version unique (site_id, number)
);

create index site_versions_site_idx on public.site_versions(site_id);

alter table public.sites
  add constraint sites_current_version_fk
    foreign key (current_version_id) references public.site_versions(id) on delete set null;

-- ============================================================
-- REPORTS
-- ============================================================
create table public.reports (
  id uuid primary key default uuid_generate_v4(),
  item_id uuid not null references public.items(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('malicious_code','stolen_code','spam','inappropriate')),
  details text,
  status text not null default 'open' check (status in ('open','actioned','dismissed')),
  handled_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index reports_status_idx on public.reports(status);
create index reports_item_idx on public.reports(item_id);

create trigger reports_updated_at
  before update on public.reports
  for each row execute procedure public.set_updated_at();

-- ============================================================
-- RECENT VIEWS
-- ============================================================
create table public.recent_views (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index recent_views_user_idx on public.recent_views(user_id, viewed_at desc);

-- ============================================================
-- COUNTER TRIGGERS (security definer)
-- ============================================================

-- save_count
create or replace function public.update_item_save_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'INSERT') then
    update public.items set save_count = save_count + 1 where id = new.item_id;
  elsif (tg_op = 'DELETE') then
    update public.items set save_count = greatest(0, save_count - 1) where id = old.item_id;
  end if;
  return null;
end;
$$;

create trigger saves_count_trigger
  after insert or delete on public.saves
  for each row execute procedure public.update_item_save_count();

-- like_count
create or replace function public.update_item_like_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'INSERT') then
    update public.items set like_count = like_count + 1 where id = new.item_id;
  elsif (tg_op = 'DELETE') then
    update public.items set like_count = greatest(0, like_count - 1) where id = old.item_id;
  end if;
  return null;
end;
$$;

create trigger likes_count_trigger
  after insert or delete on public.likes
  for each row execute procedure public.update_item_like_count();

-- ============================================================
-- RATE LIMITING (simple per-user, per-action)
-- ============================================================
create table public.rate_limits (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  action text not null,
  window_start timestamptz not null default date_trunc('hour', now()),
  count integer not null default 1,
  unique (user_id, action, window_start)
);

create or replace function public.check_rate_limit(p_user_id uuid, p_action text, p_max integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  current_count integer;
  window timestamptz := date_trunc('hour', now());
begin
  insert into public.rate_limits (user_id, action, window_start, count)
  values (p_user_id, p_action, "window", 1)
  on conflict (user_id, action, window_start)
  do update set count = rate_limits.count + 1
  returning count into current_count;
  return current_count <= p_max;
end;
$$;
