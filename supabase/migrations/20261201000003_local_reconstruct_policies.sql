-- LOCAL TESTING ONLY: policies that production has but this repo never saved.
create policy quizzes_select on public.quizzes for select to authenticated
  using (public.is_approved());
create policy quizzes_staff on public.quizzes for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy chat_select on public.chat_messages for select to authenticated
  using (exists (select 1 from public.members where id = auth.uid() and status <> 'rejected'));
create policy chat_insert on public.chat_messages for insert to authenticated
  with check (sender_id = auth.uid());
create policy chat_delete on public.chat_messages for delete to authenticated
  using (sender_id = auth.uid() or public.is_admin());
alter publication supabase_realtime add table public.chat_messages;
