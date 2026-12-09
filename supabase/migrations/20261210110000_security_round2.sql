-- BBH security, round 2 (10 Dec 2026). Not applied yet: the owner runs it (`supabase db push`
-- or paste into Supabase > SQL Editor > Run). Safe to run more than once.
--
--  1. Emailed codes: the one-step "wrong guess" counter is callable by the edge functions.
--  2. Community: only people with an active package (or the coach) can join and see the wall;
--     reports need membership and are limited to 10 a day; people can only write the columns
--     the app writes (no back-dated posts, no posts or reports that look already reviewed).
--
-- Dashboard step that goes with the sign-up functions (not SQL):
--  · Authentication > Sign In / Providers > Email: keep "Confirm email" ON. Accounts made by our
--    sign-up / verify-email functions are created already confirmed (after the 6-digit code), so
--    they are not affected; someone calling the public sign-up API directly then gets an account
--    that cannot sign in until the address is confirmed by Supabase's own email.
--    Do NOT turn off "Allow new users to sign up": that also blocks new Sign in with Apple accounts.

-- ============ 1. code attempts ============
create or replace function public.bump_code_attempt(p_email text) returns integer
language sql security definer set search_path = '' as $$
  update public.signup_codes set attempts = attempts + 1 where email = p_email returning attempts;
$$;
revoke execute on function public.bump_code_attempt(text) from public, anon, authenticated;
grant execute on function public.bump_code_attempt(text) to service_role;

-- ============ 2. community ============
-- a member counts only while their package (1-on-1 with Hima or Coach yourself) is active
create or replace function private.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.community_members where user_id = auth.uid())
    and (private.hima_active(auth.uid()) or private.self_active(auth.uid()))
$$;
revoke execute on function private.is_member() from public, anon;
grant execute on function private.is_member() to authenticated;

-- joining needs an active package (or the coach)
drop policy if exists "join as myself" on public.community_members;
create policy "join as myself" on public.community_members for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and ((select private.is_coach())
         or private.hima_active((select auth.uid()))
         or private.self_active((select auth.uid())))
  );

-- reporting needs membership (or the coach)
drop policy if exists "report as myself" on public.community_reports;
create policy "report as myself" on public.community_reports for insert to authenticated
  with check (reporter = (select auth.uid()) and ((select private.is_member()) or (select private.is_coach())));

-- one report hides a post for everyone, so one person may report at most 10 posts a day
create or replace function private.report_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_coach() and (
    select count(*) from public.community_reports r
    where r.reporter = new.reporter and r.created_at >= now() - interval '1 day'
  ) >= 10 then
    raise exception 'report_limit: 10 reports a day';
  end if;
  return new;
end $$;
revoke execute on function private.report_limit() from public, anon, authenticated;
drop trigger if exists community_reports_limit on public.community_reports;
create trigger community_reports_limit before insert on public.community_reports
  for each row execute function private.report_limit();

-- only the columns the app writes (row-level policies still decide whose rows)
revoke insert, update on public.community_members from authenticated;
grant insert (user_id, display_name, share_progress, share_health) on public.community_members to authenticated;
-- the app saves with upsert, which also sets user_id (the policy keeps it the caller's own id)
grant update (user_id, display_name, share_progress, share_health) on public.community_members to authenticated;

revoke insert, update on public.community_posts from authenticated;
grant insert (user_id, kind, caption, before_path, after_path, stats) on public.community_posts to authenticated;
-- the coach hides / un-hides (the "coach moderates" policy allows only the coach)
grant update (hidden) on public.community_posts to authenticated;

revoke insert, update on public.community_reports from authenticated;
grant insert (post_id, reporter, reason) on public.community_reports to authenticated;
-- the coach marks reports reviewed (the "coach reviews reports" policy allows only the coach)
grant update (reviewed_at, reviewed_by) on public.community_reports to authenticated;

revoke insert, update on public.community_cheers from authenticated;
grant insert (post_id, user_id) on public.community_cheers to authenticated;
