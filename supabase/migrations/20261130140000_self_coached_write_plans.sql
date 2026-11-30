-- "Coach yourself": people who train on their own (profiles.coached = false) build and edit
-- their own workout and meal plans in the app. Coached clients still cannot change the coach's plan.
create or replace function private.is_self_coached() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.coached = false);
$$;
revoke execute on function private.is_self_coached() from public, anon;
grant execute on function private.is_self_coached() to authenticated;

create policy "self-coached writes own workout plan" on public.workout_plans for all to authenticated
  using (client_id = (select auth.uid()) and private.is_self_coached())
  with check (client_id = (select auth.uid()) and private.is_self_coached());
create policy "self-coached writes own nutrition plan" on public.nutrition_plans for all to authenticated
  using (client_id = (select auth.uid()) and private.is_self_coached())
  with check (client_id = (select auth.uid()) and private.is_self_coached());
