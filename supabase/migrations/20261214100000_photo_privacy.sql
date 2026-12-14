-- Progress photo privacy (owner rule, Dec 14):
--  * women: the coach NEVER sees their check-in photos, and there is no way to share them
--  * men: the coach sees them only when the client switched "Let Hima see my photos" on,
--    and only while he is on 1-on-1 coaching with Hima
alter table public.profiles add column if not exists share_photos boolean not null default false;

create or replace function private.coach_may_see_photos(folder text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id::text = folder
      and p.coach_id = (select auth.uid())
      and p.sex = 'male'
      and p.share_photos
      and private.hima_active(p.id)
  );
$$;
revoke execute on function private.coach_may_see_photos(text) from public, anon;
grant execute on function private.coach_may_see_photos(text) to authenticated;

drop policy if exists "client or coach reads photos" on storage.objects;
create policy "client or coach reads photos" on storage.objects for select to authenticated
  using (bucket_id = 'checkin-photos' and ((storage.foldername(name))[1] = (select auth.uid())::text
         or private.coach_may_see_photos((storage.foldername(name))[1])));

-- only the client himself can switch sharing; a coach can never turn it on for someone
create or replace function private.guard_share_photos() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.share_photos is distinct from old.share_photos and auth.uid() is distinct from old.id
     and auth.uid() is not null then
    raise exception 'not allowed';
  end if;
  if new.sex is distinct from 'male' then new.share_photos := false; end if;
  return new;
end $$;
revoke execute on function private.guard_share_photos() from public, anon, authenticated;
drop trigger if exists profiles_share_photos on public.profiles;
create trigger profiles_share_photos before update on public.profiles
  for each row execute function private.guard_share_photos();
