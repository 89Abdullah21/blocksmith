-- ============================================================
-- ROW LEVEL SECURITY POLICIES
-- Enable RLS on every table
-- ============================================================

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.item_versions enable row level security;
alter table public.saves enable row level security;
alter table public.likes enable row level security;
alter table public.favorites enable row level security;
alter table public.sites enable row level security;
alter table public.site_versions enable row level security;
alter table public.reports enable row level security;
alter table public.recent_views enable row level security;
alter table public.rate_limits enable row level security;

-- ============================================================
-- PROFILES
-- ============================================================
create policy "Public profiles are viewable by everyone"
  on public.profiles for select
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ============================================================
-- CATEGORIES
-- ============================================================

-- Default categories (owner_id is null) are readable by everyone
-- User categories are readable by their owner
create policy "Default categories are viewable by everyone"
  on public.categories for select
  using (owner_id is null or auth.uid() = owner_id);

create policy "Users can insert their own categories"
  on public.categories for insert
  with check (auth.uid() = owner_id);

create policy "Users can update their own categories"
  on public.categories for update
  using (auth.uid() = owner_id);

create policy "Users can delete their own categories"
  on public.categories for delete
  using (auth.uid() = owner_id);

-- ============================================================
-- ITEMS
-- ============================================================

-- Visibility function: returns true if the item should be readable by the current user
create or replace function public.can_read_item(item_row public.items)
returns boolean language sql security definer set search_path = public as $$
  select (
    item_row.deleted_at is null and (
      -- Owner can always read their own items
      item_row.owner_id = auth.uid()
      -- Public items are readable by everyone
      or item_row.visibility = 'public'
      -- Unlisted items are readable by anyone with the link (we allow it via policy)
      or item_row.visibility = 'unlisted'
      -- Starter items readable by all
      or item_row.is_starter = true
    )
  );
$$;

create policy "Items are readable per visibility rules"
  on public.items for select
  using (public.can_read_item(items));

create policy "Authenticated users can insert items"
  on public.items for insert
  with check (auth.uid() = owner_id);

create policy "Owners can update their items"
  on public.items for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Owners can delete their items"
  on public.items for delete
  using (auth.uid() = owner_id);

-- ============================================================
-- ITEM VERSIONS
-- ============================================================

create or replace function public.can_read_item_version(v public.item_versions)
returns boolean language sql security definer set search_path = public as $$
  select exists (
    select 1 from public.items i
    where i.id = v.item_id
    and public.can_read_item(i)
  );
$$;

create policy "Item versions readable if item is readable"
  on public.item_versions for select
  using (public.can_read_item_version(item_versions));

create policy "Item owners can insert versions"
  on public.item_versions for insert
  with check (
    exists (
      select 1 from public.items
      where id = item_id and owner_id = auth.uid()
    )
  );

-- No UPDATE or DELETE on item_versions (immutable)

-- ============================================================
-- SAVES
-- ============================================================
create policy "Users can view their own saves"
  on public.saves for select
  using (auth.uid() = user_id);

create policy "Users can save public items"
  on public.saves for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.items
      where id = item_id and visibility = 'public' and deleted_at is null
    )
  );

create policy "Users can delete their own saves"
  on public.saves for delete
  using (auth.uid() = user_id);

create policy "Users can update their own saves"
  on public.saves for update
  using (auth.uid() = user_id);

-- ============================================================
-- LIKES
-- ============================================================
create policy "Anyone can view like counts via items"
  on public.likes for select
  using (auth.uid() = user_id);

create policy "Users can like public items"
  on public.likes for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.items
      where id = item_id and visibility = 'public' and deleted_at is null
    )
  );

create policy "Users can unlike"
  on public.likes for delete
  using (auth.uid() = user_id);

-- ============================================================
-- FAVORITES
-- ============================================================
create policy "Users can view their own favorites"
  on public.favorites for select
  using (auth.uid() = user_id);

create policy "Users can favorite accessible items"
  on public.favorites for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.items
      where id = item_id and public.can_read_item(items) and deleted_at is null
    )
  );

create policy "Users can unfavorite"
  on public.favorites for delete
  using (auth.uid() = user_id);

-- ============================================================
-- SITES
-- ============================================================
create policy "Site owners can read their sites"
  on public.sites for select
  using (auth.uid() = owner_id);

create policy "Authenticated users can create sites"
  on public.sites for insert
  with check (auth.uid() = owner_id);

create policy "Site owners can update their sites"
  on public.sites for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Site owners can delete their sites"
  on public.sites for delete
  using (auth.uid() = owner_id);

-- ============================================================
-- SITE VERSIONS
-- ============================================================
create policy "Site owners can read their site versions"
  on public.site_versions for select
  using (
    exists (
      select 1 from public.sites
      where id = site_id and owner_id = auth.uid()
    )
  );

create policy "Site owners can insert site versions"
  on public.site_versions for insert
  with check (
    exists (
      select 1 from public.sites
      where id = site_id and owner_id = auth.uid()
    )
  );

-- No UPDATE or DELETE on site_versions (immutable)

-- ============================================================
-- REPORTS
-- ============================================================
create policy "Any authenticated user can report"
  on public.reports for insert
  with check (auth.uid() = reporter_id);

-- Only admins can read and update reports
create policy "Admins can read reports"
  on public.reports for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

create policy "Admins can update reports"
  on public.reports for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

-- ============================================================
-- RECENT VIEWS
-- ============================================================
create policy "Users can view their own recent views"
  on public.recent_views for select
  using (auth.uid() = user_id);

create policy "Users can insert their own recent views"
  on public.recent_views for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own recent views"
  on public.recent_views for update
  using (auth.uid() = user_id);

-- ============================================================
-- RATE LIMITS (server-side only via security definer function)
-- ============================================================
-- No direct RLS access — the check_rate_limit function handles it
create policy "No direct access to rate_limits"
  on public.rate_limits for all
  using (false);
