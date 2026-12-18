-- =====================================================================
-- Wulude Yared: የዜማ ቤት፣ ቤተ መጻሕፍት፣ ማስታወቂያዎች እና ማሳወቂያዎች (Notifications)
-- Supabase SQL Editor ላይ አንድ ጊዜ ይሮጣል (ደግሞ ቢሮጥ ችግር የለውም)።
-- ከዚህ በፊት db_fixes_2026_12.sql መሮጥ አለበት።
-- =====================================================================
begin;

-- የ push ማሳወቂያ ለመላክ (Supabase ላይ ያለ extension)
create extension if not exists pg_net;

-- ---------- የተመልካች (audience) መፈተሻ ----------
create or replace function public.audience_ok(p_audience text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_audience, 'all') = 'all'
      or public.is_staff()
      or (p_audience = 'ordained' and public.my_is_ordained())
      or (p_audience = 'not_ordained' and not public.my_is_ordained());
$$;

-- ያልተከለከለ (pending ወይም approved) አባል
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where id = auth.uid() and status <> 'rejected');
$$;

revoke all on function public.audience_ok(text), public.is_member() from public, anon;
grant execute on function public.audience_ok(text), public.is_member() to authenticated;

-- =====================================================================
-- 1. የዜማ ቤት (Zema library)
-- =====================================================================
create table if not exists public.zema (
  id bigint generated always as identity primary key,
  title text not null,
  category text not null default 'mezmur',   -- mezmur, wereb, kidase, seatat, kidan, mahlet, mesbak, other
  mode text,                                 -- geez, ezel, araray (የያሬድ ሦስቱ የዜማ ስልቶች)
  season text,                               -- ዘመን / በዓል (ለምሳሌ ዘመነ ጽጌ፣ ልደት)
  lyrics text,
  notes text,
  audio_path text,                           -- 'zema' bucket
  notation_path text,                        -- 'zema' bucket (ምልክት ያለው ምስል ወይም PDF)
  audience text not null default 'all' check (audience in ('all','ordained','not_ordained')),
  published boolean not null default true,
  created_by uuid references public.members on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists zema_category_idx on public.zema (category);

-- =====================================================================
-- 2. ቤተ መጻሕፍት (E-library: መጻሕፍት፣ ድምፆች፣ ሌሎች ፋይሎች)
-- =====================================================================
create table if not exists public.library_items (
  id bigint generated always as identity primary key,
  title text not null,
  author text,
  description text,
  kind text not null default 'book' check (kind in ('book','audio','video','document','other')),
  category text,
  file_path text not null,                   -- 'library' bucket
  cover_path text,                           -- 'library' bucket
  mime_type text,
  file_size bigint,
  allow_download boolean not null default true,
  audience text not null default 'all' check (audience in ('all','ordained','not_ordained')),
  created_by uuid references public.members on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists library_items_kind_idx on public.library_items (kind);

-- =====================================================================
-- 3. ማስታወቂያዎች (Announcements)
-- =====================================================================
create table if not exists public.announcements (
  id bigint generated always as identity primary key,
  title text not null,
  body text,
  priority text not null default 'normal' check (priority in ('normal','important','urgent')),
  pinned boolean not null default false,
  image_path text,                           -- 'media' bucket (announcements/...)
  audience text not null default 'all' check (audience in ('all','ordained','not_ordained')),
  expires_at timestamptz,
  created_by uuid references public.members on delete set null,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 4. ማሳወቂያዎች (Notifications) + የንባብ ምልክት + የስልክ push token
-- =====================================================================
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  member_id uuid references public.members on delete cascade,  -- null = ለሁሉም
  title text not null,
  body text,
  link text,                                 -- በአፑ ውስጥ የሚከፈተው ገጽ (ለምሳሌ /zema/5)
  kind text not null default 'general',
  audience text not null default 'all' check (audience in ('all','ordained','not_ordained')),
  push boolean not null default true,
  created_by uuid references public.members on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists notifications_member_idx on public.notifications (member_id, created_at desc);

create table if not exists public.notification_reads (
  notification_id bigint references public.notifications on delete cascade,
  member_id uuid references public.members on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id, member_id)
);

create table if not exists public.push_tokens (
  token text primary key,
  member_id uuid not null references public.members on delete cascade,
  platform text,
  updated_at timestamptz not null default now()
);

alter table public.zema enable row level security;
alter table public.library_items enable row level security;
alter table public.announcements enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;
alter table public.push_tokens enable row level security;

grant select, insert, update, delete on public.zema, public.library_items, public.announcements,
  public.notifications, public.notification_reads, public.push_tokens to authenticated;

-- ---------- Policies ----------
drop policy if exists zema_select on public.zema;
drop policy if exists zema_staff_all on public.zema;
create policy zema_select on public.zema for select to authenticated
  using (public.is_staff() or (published and public.is_approved() and public.audience_ok(audience)));
create policy zema_staff_all on public.zema for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists library_select on public.library_items;
drop policy if exists library_staff_all on public.library_items;
create policy library_select on public.library_items for select to authenticated
  using (public.is_staff() or (public.is_approved() and public.audience_ok(audience)));
create policy library_staff_all on public.library_items for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists announcements_select on public.announcements;
drop policy if exists announcements_staff_all on public.announcements;
create policy announcements_select on public.announcements for select to authenticated
  using (public.is_staff()
         or (public.is_member() and public.audience_ok(audience)
             and (expires_at is null or expires_at > now())));
create policy announcements_staff_all on public.announcements for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists notifications_select on public.notifications;
drop policy if exists notifications_insert_staff on public.notifications;
drop policy if exists notifications_delete_staff on public.notifications;
create policy notifications_select on public.notifications for select to authenticated
  using (member_id = auth.uid()
         or (member_id is null and public.is_member() and public.audience_ok(audience)));
create policy notifications_insert_staff on public.notifications for insert to authenticated
  with check (public.is_staff() and created_by = auth.uid());
create policy notifications_delete_staff on public.notifications for delete to authenticated
  using (public.is_staff());

drop policy if exists notification_reads_own on public.notification_reads;
create policy notification_reads_own on public.notification_reads for all to authenticated
  using (member_id = auth.uid()) with check (member_id = auth.uid());

drop policy if exists push_tokens_own on public.push_tokens;
create policy push_tokens_own on public.push_tokens for all to authenticated
  using (member_id = auth.uid()) with check (member_id = auth.uid());

-- ስልክ ላይ የ push token መመዝገቢያ (ስልኩ ሌላ አካውንት ቢገባበት token ይዛወራል)
create or replace function public.register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_member() then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_token is null or length(p_token) < 10 or length(p_token) > 300 then
    raise exception 'BAD_TOKEN';
  end if;
  insert into public.push_tokens (token, member_id, platform, updated_at)
  values (p_token, auth.uid(), left(p_platform, 20), now())
  on conflict (token) do update
    set member_id = excluded.member_id, platform = excluded.platform, updated_at = now();
end $$;

-- ሁሉንም ማሳወቂያዎች እንደተነበቡ ምልክት ያደርጋል
create or replace function public.mark_all_notifications_read()
returns void language sql security definer set search_path = '' as $$
  insert into public.notification_reads (notification_id, member_id)
  select n.id, auth.uid() from public.notifications n
  where auth.uid() is not null
    and (n.member_id = auth.uid()
         or (n.member_id is null and public.is_member() and public.audience_ok(n.audience)))
  on conflict do nothing;
$$;

revoke all on function public.register_push_token(text, text), public.mark_all_notifications_read() from public, anon;
grant execute on function public.register_push_token(text, text), public.mark_all_notifications_read() to authenticated;

-- ---------- አዲስ ማሳወቂያ ሲገባ በ Expo push ወደ ስልኮች ይላካል ----------
create or replace function public.send_notification_push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  batch jsonb;
begin
  if not new.push then
    return null;
  end if;
  for batch in
    select jsonb_agg(jsonb_build_object(
             'to', t.token,
             'title', new.title,
             'body', coalesce(left(new.body, 180), ''),
             'sound', 'default',
             'channelId', 'announcements',
             'data', jsonb_build_object('link', new.link, 'notification_id', new.id)))
    from (
      select pt.token, row_number() over (order by pt.token) as rn
      from public.push_tokens pt
      join public.members m on m.id = pt.member_id
      where (new.member_id is not null and pt.member_id = new.member_id)
         or (new.member_id is null and m.status = 'approved'
             and (new.audience = 'all'
                  or m.role in ('teacher','staff','admin','main_admin')
                  or (new.audience = 'ordained' and m.is_ordained)
                  or (new.audience = 'not_ordained' and not m.is_ordained)))
    ) t
    group by (t.rn - 1) / 100          -- Expo በአንድ ጥያቄ እስከ 100 መልዕክት ይቀበላል
  loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := batch,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    );
  end loop;
  return null;
exception when others then
  -- push ባይላክም ማሳወቂያው በአፑ ውስጥ ይቀመጣል
  raise warning 'push failed: %', sqlerrm;
  return null;
end $$;

drop trigger if exists notifications_send_push on public.notifications;
create trigger notifications_send_push after insert on public.notifications
  for each row execute function public.send_notification_push();

-- ---------- ራስ-ሰር ማሳወቂያዎች ----------
-- (ሀ) አባልነት ሲጸድቅ
create or replace function public.notify_member_approved() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    insert into public.notifications (member_id, title, body, link, kind)
    values (new.id, '🎉 አባልነትዎ ጸድቋል!', 'እንኳን ደስ አለዎ! አሁን ፈተናዎች፣ የዜማ ቤት እና ቤተ መጻሕፍት ተከፍተውልዎታል።', '/', 'approval');
  end if;
  return null;
end $$;

drop trigger if exists members_notify_approved on public.members;
create trigger members_notify_approved after update of status on public.members
  for each row execute function public.notify_member_approved();

-- (ለ) ጥያቄ ሲመለስ ለጠያቂው
create or replace function public.notify_question_answered() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.asker_id is not null
     and (new.answer is not null or new.answer_file_path is not null)
     and old.answer is null and old.answer_file_path is null then
    insert into public.notifications (member_id, title, body, link, kind)
    values (new.asker_id, '💬 ጥያቄዎ ተመልሷል', left(coalesce(new.answer, 'መልሱን ለማየት ይጫኑ።'), 160), '/questions', 'answer');
  end if;
  return null;
end $$;

drop trigger if exists questions_notify_answered on public.questions;
create trigger questions_notify_answered after update on public.questions
  for each row execute function public.notify_question_answered();

-- =====================================================================
-- 5. Storage: ለእያንዳንዱ ዓይነት ፋይል የራሱ bucket
--    zema    → የዜማ ድምፅ፣ የምልክት ምስል/PDF (እስከ 50MB)
--    library → መጻሕፍት (PDF/EPUB)፣ ድምፅ፣ ቪዲዮ፣ ሰነዶች (እስከ 50MB)
--    media   → (ያለው) ፖስተሮች፣ የማስታወቂያ ምስሎች፣ ቻት፣ ፕሮፋይል
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('zema', 'zema', false, 52428800,
   array['audio/*', 'image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('library', 'library', false, 52428800,
   array['application/pdf', 'application/epub+zip', 'audio/*', 'video/mp4', 'image/jpeg', 'image/png', 'image/webp',
         'application/msword',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
         'application/vnd.ms-powerpoint',
         'application/vnd.openxmlformats-officedocument.presentationml.presentation',
         'application/vnd.ms-excel',
         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
         'text/plain', 'application/zip'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists zema_library_select on storage.objects;
drop policy if exists zema_library_insert_staff on storage.objects;
drop policy if exists zema_library_update_staff on storage.objects;
drop policy if exists zema_library_delete_staff on storage.objects;
create policy zema_library_select on storage.objects for select to authenticated
  using (bucket_id in ('zema', 'library') and (public.is_staff() or public.is_approved()));
create policy zema_library_insert_staff on storage.objects for insert to authenticated
  with check (bucket_id in ('zema', 'library') and public.is_staff());
create policy zema_library_update_staff on storage.objects for update to authenticated
  using (bucket_id in ('zema', 'library') and public.is_staff());
create policy zema_library_delete_staff on storage.objects for delete to authenticated
  using (bucket_id in ('zema', 'library') and public.is_staff());

-- የማስታወቂያ ምስሎች በ 'media' bucket፣ announcements/ ማኅደር ውስጥ
drop policy if exists media_announcements_insert on storage.objects;
drop policy if exists media_announcements_select on storage.objects;
drop policy if exists media_announcements_delete on storage.objects;
create policy media_announcements_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = 'announcements' and public.is_staff());
create policy media_announcements_select on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'announcements' and public.is_member());
create policy media_announcements_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'announcements' and public.is_staff());

commit;
