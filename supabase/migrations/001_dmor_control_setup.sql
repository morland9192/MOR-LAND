-- ============================================================
-- DMOR CONTROL — migration 001
-- Adds conversation support to `messages`, the private media bucket,
-- and storage policies. Safe to run multiple times (idempotent).
-- Run in Supabase Dashboard → SQL Editor.
-- ============================================================

-- ------------------------------------------------------------
-- 1. MESSAGES → real conversations
--    Keeps existing rows (question/answer) intact.
-- ------------------------------------------------------------
alter table public.messages
  add column if not exists conversation_id uuid,
  add column if not exists sender text default 'user',   -- 'user' | 'admin'
  add column if not exists body text,
  add column if not exists is_read boolean default false,
  add column if not exists admin_note text,
  add column if not exists archived boolean default false;

-- Backfill: existing rows become their own conversation, body = question
update public.messages
   set conversation_id = coalesce(conversation_id, id),
       body = coalesce(body, question)
 where conversation_id is null;

create index if not exists messages_conversation_idx
  on public.messages (conversation_id, created_at);

create index if not exists messages_user_idx
  on public.messages (user_id, created_at desc);

-- ------------------------------------------------------------
-- 2. CONTENT_ITEMS → fields used by Music/Video/Memories/Calendar
-- ------------------------------------------------------------
alter table public.content_items
  add column if not exists category text,
  add column if not exists type text,
  add column if not exists artist text,
  add column if not exists link text,
  add column if not exists audio_url text,
  add column if not exists video_url text,
  add column if not exists description text,
  add column if not exists publish_at timestamptz,
  add column if not exists memory_date date,
  add column if not exists event_date timestamptz,
  add column if not exists reminder text,
  add column if not exists is_favorite boolean default false;

create index if not exists content_items_category_idx
  on public.content_items (category);

-- ------------------------------------------------------------
-- 3. MEDIA_ASSETS → metadata used by Media Studio
-- ------------------------------------------------------------
alter table public.media_assets
  add column if not exists media_type text,
  add column if not exists size_bytes bigint,
  add column if not exists folder text,
  add column if not exists description text,
  add column if not exists tags jsonb;

-- ------------------------------------------------------------
-- 4. NOTIFICATIONS → scheduling + delivery status
-- ------------------------------------------------------------
alter table public.notifications
  add column if not exists status text default 'sent',
  add column if not exists scheduled_at timestamptz;

-- ------------------------------------------------------------
-- 5. DIGITAL_LETTERS → letter type
-- ------------------------------------------------------------
alter table public.digital_letters
  add column if not exists type text;

-- ------------------------------------------------------------
-- 6. STORAGE — private bucket + policies
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dmor-media',
  'dmor-media',
  false,
  209715200, -- 200 MB
  array[
    'image/jpeg','image/png','image/webp','image/gif','image/avif','image/svg+xml',
    'video/mp4','video/webm','video/quicktime',
    'audio/mpeg','audio/wav','audio/ogg','audio/aac','audio/flac','audio/mp4',
    'application/pdf','text/plain'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Admin-only storage policies (uses the existing is_admin() function).
drop policy if exists "dmor_media_admin_read"   on storage.objects;
drop policy if exists "dmor_media_admin_write"  on storage.objects;
drop policy if exists "dmor_media_admin_update" on storage.objects;
drop policy if exists "dmor_media_admin_delete" on storage.objects;

create policy "dmor_media_admin_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'dmor-media' and public.is_admin());

create policy "dmor_media_admin_write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'dmor-media' and public.is_admin());

create policy "dmor_media_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'dmor-media' and public.is_admin());

create policy "dmor_media_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'dmor-media' and public.is_admin());

-- ------------------------------------------------------------
-- 7. MESSAGES policies for the conversation model
--    (keeps the existing "users send/read own" behaviour)
-- ------------------------------------------------------------
drop policy if exists "messages_admin_conversations" on public.messages;
create policy "messages_admin_conversations" on public.messages
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ------------------------------------------------------------
-- 8. REALTIME — publish messages for live updates
-- ------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- ============================================================
-- DONE. Verify with:
--   select column_name from information_schema.columns
--    where table_name = 'messages';
-- ============================================================
