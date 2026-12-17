-- LOCAL TESTING ONLY (supabase start / supabase db reset). Never run on production.
-- Test accounts, all with the password: WyLocalTest-2026
--   main@test.local     main_admin
--   admin@test.local    admin
--   teacher@test.local  teacher
--   member@test.local   member (approved)
--   pending@test.local  member (pending approval)

do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('00000000-0000-0000-0000-0000000000a1'::uuid, 'main@test.local',    'ዋና አስተዳዳሪ',   'main_admin', 'approved', true),
      ('00000000-0000-0000-0000-0000000000a2'::uuid, 'admin@test.local',   'አስተዳዳሪ ሙከራ',  'admin',      'approved', false),
      ('00000000-0000-0000-0000-0000000000a3'::uuid, 'teacher@test.local', 'መምህር ሙከራ',    'teacher',    'approved', true),
      ('00000000-0000-0000-0000-0000000000a4'::uuid, 'member@test.local',  'አባል ሙከራ',     'member',     'approved', false),
      ('00000000-0000-0000-0000-0000000000a5'::uuid, 'pending@test.local', 'አዲስ ተመዝጋቢ',  'member',     'pending',  false)
    ) as t(id, email, name, role, status, ordained)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
            extensions.crypt('WyLocalTest-2026', extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (u.id::text, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
            'email', now(), now(), now());
    insert into public.members (id, email, full_name, christian_name, parish, phone, birth_year, age,
                                data_consent_at, status, role, is_ordained, status_type, telegram)
    values (u.id, u.email, u.name, 'ወልደ ሚካኤል', 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል', '0911000000', 1995, 31,
            now(), u.status, u.role, u.ordained, 'student', '@test');
  end loop;
end $$;

-- A member added by an admin, with no app account
insert into public.members (full_name, parish, phone, birth_year, data_consent_at, status, role, added_by)
values ('ያለ አካውንት የተመዘገበ', 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል', '0911222333', 2000, now(), 'approved', 'member',
        '00000000-0000-0000-0000-0000000000a2');

insert into public.announcements (title, body, priority, pinned, created_by)
values ('የእሑድ ትምህርት ሰዓት ተቀይሯል', 'በዚህ እሑድ ትምህርቱ 9:00 ሰዓት ይጀምራል።', 'important', true,
        '00000000-0000-0000-0000-0000000000a2');

insert into public.zema (title, category, mode, season, lyrics, created_by)
values ('ሃሌ ሉያ ለአብ', 'wereb', 'geez', 'ዘመነ ልደት', 'ሃሌ ሉያ ሃሌ ሉያ ሃሌ ሉያ
ለአብ ስብሐት ለወልድ ስብሐት', '00000000-0000-0000-0000-0000000000a3');

insert into public.gatherings (title, kind, location, starts_at, ends_at, self_checkin, created_by)
values ('የእሑድ ትምህርት', 'sunday_class', 'ቤተ ክርስቲያን አዳራሽ', now() - interval '20 minutes',
        now() + interval '2 hours', true, '00000000-0000-0000-0000-0000000000a2');
insert into public.gathering_codes (gathering_id, code) select id, 'YARED' from public.gatherings limit 1;

insert into public.quizzes (title, created_by) values ('የሙከራ ፈተና', '00000000-0000-0000-0000-0000000000a3');
insert into public.quiz_questions (quiz_id, question_type, question, options, correct_index, explanation)
select id, 'mcq', 'ቅዱስ ያሬድ ስንት የዜማ ስልቶችን አዘጋጀ?', '["2","3","4"]', 1, 'ግዕዝ፣ ዕዝል እና አራራይ' from public.quizzes limit 1;
