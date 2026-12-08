-- Community moderation, as promised in the app's community rules (Apple guideline 1.2):
--  1. a post is hidden for everyone after the FIRST report, until the coach reviews it
--     (before: only after 2 reports). The coach un-hides it if it breaks no rule.
--  2. blocking works both ways on the server: the person who blocks no longer sees the other's
--     posts (already so), and the blocked person no longer sees the blocker's posts either.
-- Not applied yet: the owner runs it with `supabase db push`.

-- 1. hide on the first report
create or replace function private.hide_reported() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.community_posts set hidden = true where id = new.post_id and not hidden;
  return new;
end $$;

drop trigger if exists community_reports_hide on public.community_reports;
create trigger community_reports_hide after insert on public.community_reports
  for each row execute function private.hide_reported();

-- posts that already have a report nobody has looked at yet are hidden now too
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'community_reports' and column_name = 'reviewed_at'
  ) then
    execute 'update public.community_posts p set hidden = true
             where not p.hidden and exists (select 1 from public.community_reports r
                                            where r.post_id = p.id and r.reviewed_at is null)';
  else
    update public.community_posts p set hidden = true
    where not p.hidden and exists (select 1 from public.community_reports r where r.post_id = p.id);
  end if;
end $$;

-- 2. blocked people's posts are hidden on the server, in both directions
drop policy if exists "members read posts" on public.community_posts;
create policy "members read posts" on public.community_posts for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_coach())
    or ((select private.is_member()) and not hidden
        and not exists (
          select 1 from public.community_blocks b
          where (b.blocker = (select auth.uid()) and b.blocked = community_posts.user_id)
             or (b.blocked = (select auth.uid()) and b.blocker = community_posts.user_id)
        ))
  );
