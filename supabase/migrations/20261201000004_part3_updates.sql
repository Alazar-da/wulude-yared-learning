-- ========== 1. members.telegram ==========
alter table public.members add column if not exists telegram text;

-- ========== 2. Storage bucket: media (private, 50MB) ==========
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 52428800,
        array['audio/*', 'video/*', 'image/*', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ========== 3. Storage policies ==========
create policy media_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'media'
    and public.is_approved()
    and (
      public.is_staff()
      or exists (select 1 from public.posts p where p.file_path = name)
      or exists (select 1 from public.questions q
                 where q.file_path = name or q.answer_file_path = name)
    )
  );

create policy media_insert_staff on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and public.is_staff()
    and (storage.foldername(name))[1] in ('posts', 'answers')
  );

create policy media_insert_questions on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and public.is_approved()
    and (storage.foldername(name))[1] = 'questions'
  );

create policy media_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'media'
    and (
      public.is_admin()
      or (public.is_staff() and (storage.foldername(name))[1] in ('posts', 'answers'))
    )
  );

-- ========== 4. ተጨማሪ GRANT ==========
grant usage, select on all sequences in schema public to authenticated;
