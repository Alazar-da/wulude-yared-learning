-- ማስታወሻ: ይህ ፋይል ለማጣቀሻ ነው። በ Supabase ላይ ቀድሞ ስለሮጠ እንደገና አያሂዱት (policy ስሞች ይደግማሉ)።
-- ========== Helper functions (RLS recursion ለመከላከል security definer) ==========
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select status = 'approved' from public.members where id = auth.uid()), false);
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.members where id = auth.uid() and status = 'approved';
$$;

create or replace function public.my_is_ordained() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_ordained from public.members where id = auth.uid() and status = 'approved'), false);
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() in ('teacher','admin','main_admin'), false);
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() in ('admin','main_admin'), false);
$$;

create or replace function public.is_main_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() = 'main_admin', false);
$$;

revoke all on function public.is_approved(), public.my_role(), public.my_is_ordained(),
  public.is_staff(), public.is_admin(), public.is_main_admin() from public, anon;
grant execute on function public.is_approved(), public.my_role(), public.my_is_ordained(),
  public.is_staff(), public.is_admin(), public.is_main_admin() to authenticated;

-- authenticated role ለሰንጠረዦች GRANT (ያለዚህ RLS ብቻ በቂ አይደለም)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.members, public.posts, public.post_views,
  public.questions, public.schedule_changes to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ያልገቡ (anon) ተጠቃሚዎች ምንም እንዳያዩ
revoke all on public.members, public.posts, public.post_views,
  public.questions, public.schedule_changes from anon;

-- ========== members ==========
create policy members_select_own on public.members
  for select to authenticated using (id = auth.uid());

create policy members_select_main_admin on public.members
  for select to authenticated using (public.is_main_admin());

create policy members_insert_self on public.members
  for insert to authenticated
  with check (
    id = auth.uid()
    and status = 'pending'
    and role = 'member'
    and created_at > now() - interval '5 minutes'
  );

create policy members_update_main_admin on public.members
  for update to authenticated
  using (public.is_main_admin()) with check (public.is_main_admin());

create policy members_delete_main_admin on public.members
  for delete to authenticated using (public.is_main_admin());

create view public.members_public as
  select id, full_name, christian_name, parish, role, is_ordained
  from public.members
  where status = 'approved' and public.is_approved();

revoke all on public.members_public from anon;
grant select on public.members_public to authenticated;

-- ========== posts ==========
create policy posts_select on public.posts
  for select to authenticated
  using (
    public.is_approved() and (
      audience = 'all'
      or public.is_staff()
      or (audience = 'ordained' and public.my_is_ordained())
      or (audience = 'not_ordained' and not public.my_is_ordained())
    )
  );

create policy posts_insert on public.posts
  for insert to authenticated
  with check (public.is_staff() and author_id = auth.uid());

create policy posts_update on public.posts
  for update to authenticated
  using (public.is_admin() or (public.is_staff() and author_id = auth.uid()))
  with check (public.is_admin() or (public.is_staff() and author_id = auth.uid()));

create policy posts_delete on public.posts
  for delete to authenticated
  using (public.is_admin() or (public.is_staff() and author_id = auth.uid()));

-- ========== post_views ==========
create policy post_views_select on public.post_views
  for select to authenticated
  using (member_id = auth.uid() or public.is_staff());

create policy post_views_insert on public.post_views
  for insert to authenticated
  with check (
    member_id = auth.uid()
    and public.is_approved()
    and exists (select 1 from public.posts p where p.id = post_id)
  );

-- ========== questions ==========
create policy questions_select on public.questions
  for select to authenticated
  using (
    public.is_staff()
    or (public.is_approved() and (approved = true or asker_id = auth.uid()))
  );

create policy questions_insert on public.questions
  for insert to authenticated
  with check (
    public.is_approved()
    and (asker_id = auth.uid() or asker_id is null)
    and approved = false
    and answer is null and answer_file_path is null and answered_by is null
  );

create policy questions_update_staff on public.questions
  for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy questions_delete_admin on public.questions
  for delete to authenticated using (public.is_admin());

-- ========== schedule_changes ==========
create policy schedule_select on public.schedule_changes
  for select to authenticated using (public.is_approved());

create policy schedule_write on public.schedule_changes
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
