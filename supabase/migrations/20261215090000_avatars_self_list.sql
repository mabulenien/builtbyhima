-- BBH (Dec 15, 2026): profile pictures everywhere + the coach's "Coach yourself" list.
--  * profiles.avatar: the person's picture, one of the 20 BBH characters (m01..m10, f01..f10)
--    or their own photo, kept at community-photos/<their id>/avatar-<time>.jpg.
--  * set_my_avatar(): the only way to change it (the app calls it when the picture changes).
--  * avatars_of(): pictures the caller may see: their own, their coach's, and (for the coach)
--    every client and every Coach-yourself user.
--  * coach_self_users(): coach only, the Coach-yourself people with NAME + PICTURE only.
--  * storage: anyone may upload their own avatar photo (before, only community members could),
--    and the coach / the client of that coach may read it.
-- Safe to run twice.

alter table public.profiles add column if not exists avatar text;
alter table public.profiles drop constraint if exists profiles_avatar_ok;
alter table public.profiles add constraint profiles_avatar_ok check (
  avatar is null
  or avatar ~ '^[mf](0[1-9]|10)$'
  or avatar like 'photo:' || id::text || '/avatar-%.jpg'
);

-- returns the old value, so the app can remove an old photo file
create or replace function public.set_my_avatar(p_avatar text) returns text
language plpgsql security definer set search_path = '' as $$
declare old text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select avatar into old from public.profiles where id = auth.uid();
  update public.profiles set avatar = nullif(p_avatar, '') where id = auth.uid();
  return old;
end $$;
revoke execute on function public.set_my_avatar(text) from public, anon;
grant execute on function public.set_my_avatar(text) to authenticated;

create or replace function public.avatars_of(p_ids uuid[]) returns table(id uuid, avatar text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.avatar from public.profiles p
  where p.id = any(p_ids) and p.avatar is not null
    and (p.id = auth.uid()
         or p.id = (select me.coach_id from public.profiles me where me.id = auth.uid())
         or (private.is_coach() and p.role = 'client' and (p.coach_id = auth.uid() or p.coach_id is null)))
$$;
revoke execute on function public.avatars_of(uuid[]) from public, anon;
grant execute on function public.avatars_of(uuid[]) to authenticated;

-- Coach yourself people: only who they are (name + picture), nothing about their training
create or replace function public.coach_self_users() returns table(id uuid, full_name text, avatar text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.avatar from public.profiles p
  where private.is_coach() and p.role = 'client' and p.coached = false and p.coach_id is null
  order by lower(p.full_name), p.created_at
$$;
revoke execute on function public.coach_self_users() from public, anon;
grant execute on function public.coach_self_users() to authenticated;

-- avatar photos (community-photos/<uid>/avatar-*.jpg)
drop policy if exists "avatar: add own photo" on storage.objects;
create policy "avatar: add own photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'community-photos'
              and (storage.foldername(name))[1] = (select auth.uid())::text
              and storage.filename(name) like 'avatar-%.jpg');
drop policy if exists "avatar: remove own photo" on storage.objects;
create policy "avatar: remove own photo" on storage.objects for delete to authenticated
  using (bucket_id = 'community-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text
         and storage.filename(name) like 'avatar-%.jpg');
drop policy if exists "avatar: read" on storage.objects;
create policy "avatar: read" on storage.objects for select to authenticated
  using (bucket_id = 'community-photos'
         and storage.filename(name) like 'avatar-%.jpg'
         and ((storage.foldername(name))[1] = (select auth.uid())::text
              or private.is_coach()
              or (storage.foldername(name))[1] = (select me.coach_id::text from public.profiles me where me.id = (select auth.uid()))));
