-- =====================================================================
-- Wulude Yared: ስብሰባዎች/መርሐ ግብሮች፣ የአባላት ክትትል (Attendance) እና የአባላት ሙሉ አስተዳደር
-- Supabase SQL Editor ላይ አንድ ጊዜ ይሮጣል (ደግሞ ቢሮጥ ችግር የለውም)።
-- ከዚህ በፊት db_fixes_2026_12.sql እና features_2026_12.sql መሮጥ አለባቸው።
-- =====================================================================
begin;

-- =====================================================================
-- 1. አስተዳዳሪ አባላትን መመዝገብ እንዲችል (አፑን የማይጠቀሙ አባላትም ጭምር)
--    members.id ከዚህ በፊት auth.users ላይ ብቻ የተመሠረተ ነበር። አሁን አካውንት የሌለው
--    አባል (ለምሳሌ ስልክ የሌላቸው ወይም ሕፃናት) በአስተዳዳሪ ሊመዘገብ ይችላል።
-- =====================================================================
do $$
declare c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.members'::regclass
      and con.contype = 'f'
      and con.confrelid = 'auth.users'::regclass
  loop
    execute format('alter table public.members drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.members alter column id set default gen_random_uuid();
alter table public.members add column if not exists added_by uuid;
alter table public.members add column if not exists admin_note text;

-- አካውንቱ ሲጠፋ የአባልነት መረጃውም ይጠፋል (ከዚህ በፊት FK cascade የሚሠራው ሥራ)
create or replace function public.delete_member_for_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.members where id = old.id;
  return old;
end $$;

drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted after delete on auth.users
  for each row execute function public.delete_member_for_user();

-- id የገባ ተጠቃሚ (አካውንት) መሆኑን ይፈትሻል
create or replace function public.is_auth_user(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = p_id);
$$;
revoke all on function public.is_auth_user(uuid) from public, anon;
grant execute on function public.is_auth_user(uuid) to authenticated;

-- አስተዳዳሪ/ስታፍ አዲስ አባል ይመዘግባል (ሚና 'member' ብቻ፤ የሌላ ሰው አካውንት መያዝ አይቻልም)
drop policy if exists members_insert_admin on public.members;
create policy members_insert_admin on public.members for insert to authenticated
  with check (
    (public.is_admin() or public.my_role() = 'staff')
    and added_by = auth.uid()
    and (role = 'member' or public.is_main_admin())
    and role <> 'main_admin'
    and not public.is_auth_user(id)
  );

-- አስተዳዳሪ አባል ያጠፋል (አድሚኖችን ማጥፋት የሚችለው main_admin ብቻ፤ ራስን ማጥፋት አይቻልም)
drop policy if exists members_delete_admin on public.members;
create policy members_delete_admin on public.members for delete to authenticated
  using (
    id <> auth.uid()
    and role <> 'main_admin'
    and (public.is_main_admin() or (public.is_admin() and role in ('member', 'teacher', 'staff')))
  );

-- አባሉ የራሱን መገለጫ ማስተካከል ይችላል (ሚና/ሁኔታ በ guard trigger ይጠበቃሉ)
drop policy if exists members_update_self on public.members;
create policy members_update_self on public.members for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- guard: ከዚህ በፊት ከነበረው በተጨማሪ የአስተዳዳሪ ማስታወሻ እና የ main_admin መረጃ ይጠበቃሉ
create or replace function public.guard_member_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_manager boolean := public.is_admin() or public.my_role() = 'staff';
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.id is distinct from old.id then
    raise exception 'የአባል መለያ (id) መቀየር አይቻልም።';
  end if;
  if new.role is distinct from old.role and not public.is_main_admin() then
    raise exception 'ሚና መቀየር የሚችለው main_admin ብቻ ነው።';
  end if;
  if old.role = 'main_admin' and old.id <> auth.uid() and not public.is_main_admin() then
    raise exception 'የ main_admin መረጃን መቀየር አይቻልም።';
  end if;
  if new.status is distinct from old.status and not v_manager then
    raise exception 'የአባልነት ሁኔታን መቀየር የሚችሉት አስተዳዳሪዎች ብቻ ናቸው።';
  end if;
  if (new.admin_note is distinct from old.admin_note or new.added_by is distinct from old.added_by)
     and not v_manager then
    raise exception 'ይህን መረጃ መቀየር የሚችሉት አስተዳዳሪዎች ብቻ ናቸው።';
  end if;
  return new;
end $$;

-- =====================================================================
-- 2. ስብሰባዎች / መርሐ ግብሮች (Gatherings)
-- =====================================================================
create table if not exists public.gatherings (
  id bigint generated always as identity primary key,
  title text not null,
  kind text not null default 'meeting'
    check (kind in ('sunday_class', 'zema_practice', 'meeting', 'service', 'event', 'other')),
  description text,
  location text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  audience text not null default 'all' check (audience in ('all', 'ordained', 'not_ordained')),
  self_checkin boolean not null default false,   -- አባላት በራሳቸው "ተገኝቻለሁ" ማለት ይችላሉ
  created_by uuid references public.members on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create index if not exists gatherings_starts_idx on public.gatherings (starts_at desc);

-- ለራስ-ምዝገባ የሚያስፈልግ አጭር ኮድ — ለአባላት እንዳይታይ በተለየ ሰንጠረዥ (ስታፍ ብቻ ያየዋል)
create table if not exists public.gathering_codes (
  gathering_id bigint primary key references public.gatherings on delete cascade,
  code text not null
);

create table if not exists public.attendance (
  gathering_id bigint not null references public.gatherings on delete cascade,
  member_id uuid not null references public.members on delete cascade,
  status text not null check (status in ('present', 'late', 'absent', 'excused')),
  note text,
  method text not null default 'admin' check (method in ('admin', 'self')),
  marked_by uuid references public.members on delete set null,
  marked_at timestamptz not null default now(),
  primary key (gathering_id, member_id)
);
create index if not exists attendance_member_idx on public.attendance (member_id);

alter table public.gatherings enable row level security;
alter table public.attendance enable row level security;
alter table public.gathering_codes enable row level security;
grant select, insert, update, delete on public.gatherings, public.attendance, public.gathering_codes to authenticated;
revoke all on public.gatherings, public.attendance, public.gathering_codes from anon;

drop policy if exists gathering_codes_staff on public.gathering_codes;
create policy gathering_codes_staff on public.gathering_codes for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists gatherings_select on public.gatherings;
drop policy if exists gatherings_staff_all on public.gatherings;
create policy gatherings_select on public.gatherings for select to authenticated
  using (public.is_staff() or (public.is_member() and public.audience_ok(audience)));
create policy gatherings_staff_all on public.gatherings for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists attendance_select on public.attendance;
drop policy if exists attendance_staff_all on public.attendance;
create policy attendance_select on public.attendance for select to authenticated
  using (member_id = auth.uid() or public.is_staff());
create policy attendance_staff_all on public.attendance for all to authenticated
  using (public.is_staff()) with check (public.is_staff() and marked_by = auth.uid());

-- አባሉ ራሱ "ተገኝቻለሁ" ይላል (ከመጀመሩ 1 ሰዓት በፊት እስከ መጨረሻው፤ ከ15 ደቂቃ በኋላ 'ዘግይቶ')
create or replace function public.check_in(p_gathering_id bigint, p_code text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  g public.gatherings;
  st text;
  v_code text;
begin
  if auth.uid() is null or not public.is_approved() then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into g from public.gatherings where id = p_gathering_id;
  if not found or not public.audience_ok(g.audience) then
    raise exception 'NOT_FOUND';
  end if;
  if not g.self_checkin then
    raise exception 'CHECKIN_CLOSED';
  end if;
  select code into v_code from public.gathering_codes where gathering_id = g.id;
  if coalesce(v_code, '') <> ''
     and upper(trim(coalesce(p_code, ''))) <> upper(trim(v_code)) then
    raise exception 'BAD_CODE';
  end if;
  if now() < g.starts_at - interval '1 hour'
     or now() > coalesce(g.ends_at, g.starts_at + interval '6 hours') then
    raise exception 'OUTSIDE_TIME';
  end if;
  st := case when now() > g.starts_at + interval '15 minutes' then 'late' else 'present' end;
  insert into public.attendance (gathering_id, member_id, status, method, marked_by)
  values (g.id, auth.uid(), st, 'self', auth.uid())
  on conflict (gathering_id, member_id) do nothing;   -- የአስተዳዳሪ ምልክት አይቀየርም
  select status into st from public.attendance where gathering_id = g.id and member_id = auth.uid();
  return st;
end $$;

-- የአባላት የመገኘት ሪፖርት (ለስታፍ)
create or replace function public.attendance_report(p_from timestamptz default null, p_to timestamptz default null)
returns table (member_id uuid, full_name text, present int, late int, absent int, excused int)
language sql stable security definer set search_path = '' as $$
  select m.id, m.full_name,
         count(*) filter (where a.status = 'present')::int,
         count(*) filter (where a.status = 'late')::int,
         count(*) filter (where a.status = 'absent')::int,
         count(*) filter (where a.status = 'excused')::int
  from public.members m
  join public.attendance a on a.member_id = m.id
  join public.gatherings g on g.id = a.gathering_id
  where public.is_staff()
    and (p_from is null or g.starts_at >= p_from)
    and (p_to is null or g.starts_at <= p_to)
  group by m.id, m.full_name
  order by m.full_name;
$$;

revoke all on function public.check_in(bigint, text), public.attendance_report(timestamptz, timestamptz) from public, anon;
grant execute on function public.check_in(bigint, text), public.attendance_report(timestamptz, timestamptz) to authenticated;

commit;
