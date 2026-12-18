-- =====================================================================
-- Wulude Yared — የዳታቤዝ ማስተካከያዎች (2026-12)
-- Supabase → SQL Editor ላይ አንድ ጊዜ ያሂዱት። ደግሞ ቢሮጥ ችግር የለውም (idempotent)።
--
-- 1. ፈተና: መልሶች ወደ ስልኩ አይላኩም፤ ውጤቱ በሰርቨር ይሰላል (submit_quiz)
-- 2. 'staff' ሚና በዳታቤዙ እንዲፈቀድ
-- 3. አድሚኖች (እና staff) የአባላትን ዝርዝር ማየትና ማጽደቅ እንዲችሉ
--    + ሚና መቀየር ለ main_admin ብቻ፣ ማንም ራሱን ማጽደቅ እንዳይችል (trigger)
-- 4. Storage: የኦዲዮ ከቨር፣ የፕሮፋይል ፎቶ እና የቻት ፋይሎች እንዲታዩ/እንዲጫኑ
--
-- ማሳሰቢያ: ከማሄድዎ በፊት Supabase → Database → Backups ላይ backup እንዳለ ያረጋግጡ።
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 2. 'staff' ሚና
-- ---------------------------------------------------------------------
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.members'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%main_admin%'
  loop
    execute format('alter table public.members drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.members
  add constraint members_role_check
  check (role in ('member', 'teacher', 'staff', 'admin', 'main_admin'));

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() in ('teacher', 'staff', 'admin', 'main_admin'), false);
$$;

-- ---------------------------------------------------------------------
-- 3. አባላትን ማየትና ማጽደቅ
-- ---------------------------------------------------------------------
drop policy if exists members_select_admin on public.members;
create policy members_select_admin on public.members
  for select to authenticated
  using (public.is_admin() or public.my_role() = 'staff');

drop policy if exists members_update_admin on public.members;
create policy members_update_admin on public.members
  for update to authenticated
  using (public.is_admin() or public.my_role() = 'staff')
  with check (public.is_admin() or public.my_role() = 'staff');

-- ሚና እና ሁኔታ (status) ማን መቀየር እንደሚችል የሚጠብቅ
create or replace function public.guard_member_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- SQL Editor / service role (auth.uid() የለም) — ይፈቀዳል
  if auth.uid() is null then
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'የአባል መለያ (id) መቀየር አይቻልም።';
  end if;

  if new.role is distinct from old.role and not public.is_main_admin() then
    raise exception 'ሚና መቀየር የሚችለው main_admin ብቻ ነው።';
  end if;

  if new.status is distinct from old.status then
    if not (public.is_admin() or public.my_role() = 'staff') then
      raise exception 'የአባልነት ሁኔታን መቀየር የሚችሉት አስተዳዳሪዎች ብቻ ናቸው።';
    end if;
    if old.role = 'main_admin' and not public.is_main_admin() then
      raise exception 'የ main_admin ሁኔታን መቀየር አይቻልም።';
    end if;
  end if;

  return new;
end $$;

drop trigger if exists members_guard_changes on public.members;
create trigger members_guard_changes
  before update on public.members
  for each row execute function public.guard_member_changes();

-- ---------------------------------------------------------------------
-- 1. ፈተና በሰርቨር ይታረማል
-- ---------------------------------------------------------------------
alter table public.quizzes add column if not exists max_attempts int;      -- null = ያልተገደበ
alter table public.quiz_attempts add column if not exists answers jsonb;

alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;

-- ነባር policies ይወገዳሉ፤ ከታች ደግመን እንፈጥራቸዋለን
do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname = 'public' and tablename in ('quiz_questions', 'quiz_attempts')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- quiz_questions (ከነመልሶቹ) ለመምህራን/አስተዳዳሪዎች ብቻ
create policy quiz_questions_staff_all on public.quiz_questions
  for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- quiz_attempts: አባል የራሱን፣ መምህራን ሁሉንም ያያሉ። መጨመር በ submit_quiz ብቻ።
create policy quiz_attempts_select on public.quiz_attempts
  for select to authenticated
  using (member_id = auth.uid() or public.is_staff());

create policy quiz_attempts_delete_admin on public.quiz_attempts
  for delete to authenticated
  using (public.is_admin());

grant select, insert, update, delete on public.quiz_questions, public.quiz_attempts to authenticated;

-- ጥያቄዎች ያለ መልስ
create or replace function public.get_quiz_questions(p_quiz_id text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (public.is_approved() or public.is_staff()) then
    raise exception 'NOT_ALLOWED';
  end if;
  return coalesce((
    select jsonb_agg(
             jsonb_build_object(
               'id', q.id,
               'quiz_id', q.quiz_id,
               'question_type', coalesce(q.question_type, 'mcq'),
               'question', q.question,
               'options', to_jsonb(q.options)
             ) order by q.id)
    from public.quiz_questions q
    where q.quiz_id::text = p_quiz_id
  ), '[]'::jsonb);
end $$;

-- መልሶችን ተቀብሎ ያርማል፣ ውጤቱን ያስቀምጣል፣ ትክክለኛ መልሶችንና ማብራሪያዎችን ይመልሳል
-- p_answers: {"<question id>": <option index ቁጥር> ወይም "<ጽሑፍ>"}
create or replace function public.submit_quiz(p_quiz_id text, p_answers jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_max int;
  v_count int;
  v_score int := 0;
  v_total int := 0;
  v_n int := 0;
  v_review jsonb := '[]'::jsonb;
  v_ans jsonb;
  v_attempt jsonb;
  r record;
begin
  if v_uid is null or not (public.is_approved() or public.is_staff()) then
    raise exception 'NOT_ALLOWED';
  end if;

  select max_attempts into v_max from public.quizzes where id::text = p_quiz_id;
  if not found then
    raise exception 'QUIZ_NOT_FOUND';
  end if;

  if v_max is not null then
    select count(*) into v_count from public.quiz_attempts
    where quiz_id::text = p_quiz_id and member_id = v_uid;
    if v_count >= v_max then
      raise exception 'ATTEMPT_LIMIT';
    end if;
  end if;

  for r in
    select * from public.quiz_questions where quiz_id::text = p_quiz_id order by id
  loop
    v_n := v_n + 1;
    v_ans := coalesce(p_answers, '{}'::jsonb) -> (r.id::text);

    if coalesce(r.question_type, 'mcq') in ('mcq', 'tf') then
      v_total := v_total + 1;
      if v_ans is not null and jsonb_typeof(v_ans) = 'number'
         and (v_ans #>> '{}')::numeric = r.correct_index then
        v_score := v_score + 1;
      end if;
    elsif r.question_type = 'short' then
      v_total := v_total + 1;
      if v_ans is not null
         and coalesce(trim(r.correct_text), '') <> ''
         and lower(trim(v_ans #>> '{}')) = lower(trim(r.correct_text)) then
        v_score := v_score + 1;
      end if;
    end if;

    v_review := v_review || jsonb_build_array(jsonb_build_object(
      'id', r.id,
      'correct_index', r.correct_index,
      'correct_text', r.correct_text,
      'explanation', r.explanation
    ));
  end loop;

  if v_total = 0 then
    v_total := v_n;
  end if;

  insert into public.quiz_attempts (quiz_id, member_id, score, total, answers)
  select q.id, v_uid, v_score, v_total, p_answers
  from public.quizzes q where q.id::text = p_quiz_id
  returning to_jsonb(quiz_attempts.*) into v_attempt;

  return jsonb_build_object('score', v_score, 'total', v_total, 'review', v_review, 'attempt', v_attempt);
end $$;

revoke all on function public.get_quiz_questions(text), public.submit_quiz(text, jsonb) from public, anon;
grant execute on function public.get_quiz_questions(text), public.submit_quiz(text, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- 4. Storage (media bucket)
-- ---------------------------------------------------------------------
drop policy if exists media_select on storage.objects;
create policy media_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'media'
    and (
      public.is_staff()
      -- የራሱ ፎቶ / ፋይሎች (pending አባልም ቢሆን)
      or (storage.foldername(name))[2] = auth.uid()::text
      or (
        public.is_approved()
        and (
          (storage.foldername(name))[1] in ('avatars', 'chat')
          or exists (select 1 from public.posts p where p.file_path = name or p.cover_path = name)
          or exists (select 1 from public.questions q
                     where q.file_path = name or q.answer_file_path = name)
        )
      )
    )
  );

drop policy if exists media_insert_staff on storage.objects;
create policy media_insert_staff on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and public.is_staff()
    and (storage.foldername(name))[1] in ('posts', 'covers', 'answers')
  );

-- አባላት በራሳቸው ፎልደር ብቻ (avatars/<uid>/..., chat/<uid>/...)
drop policy if exists media_insert_own on storage.objects;
create policy media_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] in ('avatars', 'chat')
    and (storage.foldername(name))[2] = auth.uid()::text
  );

commit;
