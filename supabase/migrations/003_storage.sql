-- ============================================================
-- STORAGE BUCKET AND POLICIES
-- ============================================================

-- Create the private item-files bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'item-files',
  'item-files',
  false,
  2097152, -- 2 MB per file
  array[
    'text/html', 'text/css', 'text/javascript', 'application/javascript',
    'application/typescript', 'text/typescript',
    'application/json', 'text/markdown', 'text/plain',
    'image/svg+xml', 'image/png', 'image/jpeg', 'image/webp', 'image/gif',
    'application/sql', 'text/yaml', 'application/x-yaml'
  ]
)
on conflict (id) do nothing;

-- Helper: check if the calling user can access a file at a given storage path
-- Path format: {owner_id}/{item_id}/{version_number}/{relative_path}
create or replace function public.can_access_item_file(object_path text)
returns boolean language plpgsql security definer set search_path = public, storage as $$
declare
  parts text[];
  p_owner_id uuid;
  p_item_id uuid;
  item_visibility text;
  item_owner text;
begin
  parts := string_to_array(object_path, '/');
  if array_length(parts, 1) < 3 then
    return false;
  end if;
  begin
    p_owner_id := parts[1]::uuid;
    p_item_id := parts[2]::uuid;
  exception when others then
    return false;
  end;
  select i.visibility, i.owner_id::text
  into item_visibility, item_owner
  from public.items i
  where i.id = p_item_id
    and i.deleted_at is null;
  if not found then return false; end if;
  -- Owner always has access
  if auth.uid()::text = item_owner then return true; end if;
  -- Public/unlisted readable by authenticated users
  if item_visibility in ('public', 'unlisted') then return true; end if;
  return false;
end;
$$;

-- Storage RLS policies for item-files bucket
create policy "Users can upload to their own folder"
  on storage.objects for insert
  with check (
    bucket_id = 'item-files'
    and auth.uid()::text = (string_to_array(name, '/'))[1]
  );

create policy "File access follows item visibility"
  on storage.objects for select
  using (
    bucket_id = 'item-files'
    and public.can_access_item_file(name)
  );

create policy "Owners can delete their files"
  on storage.objects for delete
  using (
    bucket_id = 'item-files'
    and auth.uid()::text = (string_to_array(name, '/'))[1]
  );
