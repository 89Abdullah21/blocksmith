# Security fixes: what changed and what to do next

Five security problems were fixed in the code. The code changes are done, but
**one fix only works after you run a SQL file in Supabase** (Step 1 below).

Nothing has been committed or deployed yet.

---

## Part 1: What was changed

### 1. Users could make themselves admin

- **Problem:** any signed-in user could set `is_admin = true` on their own
  profile from the browser and open the moderation queue.
- **Fix:** a new database migration blocks this. Users can now only edit their
  username, display name, avatar and bio.
- **File:** `supabase/migrations/009_protect_admin_flag.sql` (new)

### 2. Uploaded files could run scripts on the site

- **Problem:** opening an uploaded HTML file through the download link ran its
  scripts as the logged-in visitor.
- **Fix:** files are now always sent as a download and never shown as a web
  page. The file type is decided by the server, not by the uploader.
- **Files:** `src/app/api/items/[itemId]/file/route.ts`,
  `src/lib/files/download.ts` (new)

### 3. The "service role" client was not really a service-role client

- **Problem:** the server client meant to bypass database rules was actually
  running as the signed-in user. Because of this, like/save notifications were
  never created and queued export downloads failed.
- **Fix:** it is now a real service-role client. Fork and restore were switched
  to the normal user client so they keep the same safe behaviour as before.
- **Files:** `src/lib/supabase/server.ts`, `src/app/actions/community.ts`,
  `src/app/actions/versions.ts`

### 4. "Open in new tab" on previews could run scripts on the site

- **Problem:** the new tab ran the template's scripts with full access to the
  visitor's session.
- **Fix:** the new tab now shows the template inside the same locked-down
  frame used by the in-app preview.
- **Files:** `src/lib/preview/open-sandboxed.ts` (new),
  `src/components/preview/block-preview.tsx`,
  `src/components/preview/visual-preview-editor.tsx`,
  `src/components/builder/site-composer.tsx`

### 5. Login could redirect to another website

- **Problem:** a link like `/login?redirectTo=https://evil.example` sent the
  user to that site after signing in.
- **Fix:** only pages inside this app are accepted; anything else goes to
  `/dashboard`.
- **File:** `src/app/(auth)/login/login-form.tsx`

### Other small changes

- `README.md`: added migration 009 to the setup list.
- Tests: 8 new tests were added (196 total, all passing).
  - `tests/unit/files.test.ts`
  - `tests/unit/open-sandboxed.test.ts` (new)
  - `tests/unit/redirect.test.ts`

---

## Part 2: Steps you need to take

### Step 1: Run the new migration (required)

1. Open your Supabase project and go to **SQL Editor**.
2. Paste the contents of `supabase/migrations/009_protect_admin_flag.sql`.
3. Click **Run**.

Until you do this, fix 1 is not active.

### Step 2: Check who is admin right now

Run this in the SQL Editor:

```sql
select id, username, created_at from public.profiles where is_admin;
```

If you see an account you did not make admin, remove it:

```sql
update public.profiles set is_admin = false where username = 'the-username';
```

To make someone admin in the future, use the SQL Editor:

```sql
update public.profiles set is_admin = true where username = 'the-username';
```

### Step 3: Check the service role key

Fix 3 needs a real key. In `.env.local` and in Vercel
(**Project Settings → Environment Variables**), make sure
`SUPABASE_SERVICE_ROLE_KEY` is set to the real value from
**Supabase → Project Settings → API**, not a placeholder.

### Step 4: Test in the browser

Run `npm run dev` and check these by hand. None of them were tested in a
browser yet.

| What to do | What should happen |
| --- | --- |
| Click a file's download icon on a template page | The file downloads; it does not open as a page |
| Click "Open in new tab" on a preview | The template shows correctly in the new tab |
| With a second account, like or save a public template | The owner gets a notification |
| Fork a public template | The fork appears in your library with all its files |
| Restore an older version of a template | A new version is created with all its files |
| Open `/login?redirectTo=https://example.com` and sign in | You land on `/dashboard` |
| Change your display name in Settings | It saves normally |

If you use queued exports (`EXPORT_QUEUE_ENABLED=true`), also export a site and
confirm the download link works.

### Step 5: Commit and deploy

```bash
git add -A
git commit -m "Fix security issues: admin flag, file downloads, service client, preview tab, login redirect"
git push
```

Then redeploy on Vercel if it does not deploy automatically.

---

## Part 3: Still open (not fixed yet)

These were found in the review and are still waiting, most important first:

1. Item owners can edit their own like and save counts in the database.
2. Saving a site accepts any data from the browser without checking it.
3. The admin "remove item" button does not actually remove the item.
4. Upload sizes and file types are trusted from the browser.
5. Two saves at the same moment can delete each other's files.
6. Scripts and styles containing `$&` or `$'` get corrupted in previews.
7. ZIP uploads always drop the first folder in the archive.
8. About twenty smaller UI bugs (autosave errors, broken links to
   `/settings/security` and `/library/<id>/edit`, stuck buttons).
9. No tests cover server actions, API routes or database rules.
