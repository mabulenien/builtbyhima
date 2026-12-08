-- 2026-12-08: Community "Post today": workout, meal and proof posts, at most 3 a day per person.
alter table public.community_posts drop constraint if exists community_posts_kind_check;
alter table public.community_posts add constraint community_posts_kind_check
  check (kind in ('before_after', 'milestone', 'workout', 'meal', 'proof'));

create or replace function private.post_today_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind in ('workout', 'meal', 'proof') and (
    select count(*) from public.community_posts p
    where p.user_id = new.user_id and p.kind in ('workout', 'meal', 'proof')
      and p.created_at >= date_trunc('day', now())
  ) >= 3 then
    raise exception 'post_today_limit: 3 posts a day';
  end if;
  return new;
end $$;
revoke execute on function private.post_today_limit() from public, anon, authenticated;

drop trigger if exists community_posts_today_limit on public.community_posts;
create trigger community_posts_today_limit before insert on public.community_posts
  for each row execute function private.post_today_limit();
