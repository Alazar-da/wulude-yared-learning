-- Supabase SQL Editor ላይ አንድ ጊዜ ይሮጣል
create table members (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null,
  christian_name text,
  parish text not null,
  phone text not null,
  birth_year int not null,
  church_education text,
  is_ordained boolean not null default false,
  school_level text,
  employed boolean,
  work_field text,
  interests text,
  instagram text,
  tiktok text,
  data_consent_at timestamptz not null,
  guardian_consent_at timestamptz,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  role text not null default 'member' check (role in ('member','teacher','admin','main_admin')),
  created_at timestamptz not null default now(),
  -- ከ18 በታች ሊሆን የሚችል ሰው ያለ ወላጅ ፈቃድ አይጸድቅም
  check (status <> 'approved'
         or birth_year < extract(year from created_at)::int - 18
         or guardian_consent_at is not null)
);

create table posts (
  id bigint generated always as identity primary key,
  author_id uuid references members on delete set null,
  kind text not null check (kind in ('lesson','podcast','pdf','poster','photo','announcement')),
  title text not null,
  body text,
  file_path text,
  audience text not null default 'all' check (audience in ('all','ordained','not_ordained')),
  created_at timestamptz not null default now()
);

create table post_views (
  post_id bigint references posts on delete cascade,
  member_id uuid references members on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (post_id, member_id)
);

create table questions (
  id bigint generated always as identity primary key,
  asker_id uuid references members on delete set null, -- ስም አልባ ከሆነ null
  body text,
  file_path text,
  approved boolean not null default false,
  answer text,
  answer_file_path text,
  answered_by uuid references members on delete set null,
  created_at timestamptz not null default now()
);

-- የአንድ ቀን የሰዓት ለውጥ (መደበኛው እሁድ 14:00 = 8:00 ሰዓት)
create table schedule_changes (
  lesson_date date primary key,
  start_time time not null,
  note text
);

-- ፖሊሲ እስክንጽፍ ድረስ ሁሉም ከውጭ ዝግ ነው
alter table members enable row level security;
alter table posts enable row level security;
alter table post_views enable row level security;
alter table questions enable row level security;
alter table schedule_changes enable row level security;
