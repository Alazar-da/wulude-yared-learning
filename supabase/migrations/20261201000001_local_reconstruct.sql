-- LOCAL TESTING ONLY. Production already has these (they were created in the Supabase
-- dashboard and were never saved in this repo). Rebuilt from what the app code uses.

alter table public.members
  add column if not exists email text,
  add column if not exists birth_date date,
  add column if not exists age int,
  add column if not exists status_type text,
  add column if not exists talent text,
  add column if not exists avatar_path text,
  add column if not exists bio text,
  add column if not exists sefer text,
  add column if not exists deacon_year int,
  add column if not exists abinet_school text,
  add column if not exists is_sunday_school boolean default false,
  add column if not exists service_role text,
  add column if not exists spiritual_father text;
alter table public.members drop constraint if exists members_role_check;

alter table public.posts
  add column if not exists cover_path text,
  add column if not exists allow_download boolean not null default false;
alter table public.posts drop constraint if exists posts_kind_check;

create table if not exists public.quizzes (
  id bigint generated always as identity primary key,
  title text not null,
  created_by uuid references public.members on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.quiz_questions (
  id bigint generated always as identity primary key,
  quiz_id bigint not null references public.quizzes on delete cascade,
  question_type text not null default 'mcq',
  question text not null,
  options jsonb,
  correct_index int,
  correct_text text,
  explanation text
);
create table if not exists public.quiz_attempts (
  id bigint generated always as identity primary key,
  quiz_id bigint references public.quizzes on delete cascade,
  member_id uuid references public.members on delete cascade,
  score int,
  total int,
  created_at timestamptz not null default now()
);
create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  sender_id uuid references public.members on delete cascade,
  body text,
  image_path text,
  audio_path text,
  created_at timestamptz not null default now()
);

alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.chat_messages enable row level security;
grant select, insert, update, delete on public.quizzes, public.quiz_questions, public.quiz_attempts,
  public.chat_messages to authenticated;
