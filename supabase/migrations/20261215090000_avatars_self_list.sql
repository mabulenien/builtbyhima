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

-- ---------------------------------------------------------------------------------------------
-- Exact end of Hima coaching (Dec 15): the coach can set the last day (e.g. 2027-03-01) or a number
-- of days. When that day is over, all Hima access stops (no grace days). The weeks still hold the
-- length rounded up. Any later change of start/weeks that doesn't set an end (an Apple renewal,
-- Record payment, Stop coaching) clears the exact end, so it can never cut a new package short.
alter table public.profiles add column if not exists package_end date;

create or replace function public.guard_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_coach() then
    if new.role is distinct from old.role or new.coach_id is distinct from old.coach_id
       or new.email is distinct from old.email
       or new.package_name is distinct from old.package_name
       or new.package_weeks is distinct from old.package_weeks
       or new.package_start is distinct from old.package_start
       or new.package_end is distinct from old.package_end
       or new.free_until is distinct from old.free_until then
      raise exception 'not allowed';
    end if;
  end if;
  -- what Hima activated stays (Dec 15): while a Hima package runs or free Coach-yourself access from the
  -- coach lasts, the client's own app can't switch "coached" (sign-up answers came before the activation)
  if auth.uid() is not null and not private.is_coach() and new.coached is distinct from old.coached
     and ((old.coached and old.package_start is not null and old.package_weeks is not null
           and case when old.package_end is not null then old.package_end >= current_date
                    else old.package_start + (old.package_weeks * 7 + 3) > current_date end)
          or (not old.coached and old.free_until is not null and old.free_until >= current_date)) then
    new.coached := old.coached;
  end if;
  -- a new start or length without its own end: the old exact end no longer applies
  if (new.package_start is distinct from old.package_start or new.package_weeks is distinct from old.package_weeks)
     and new.package_end is not distinct from old.package_end then
    new.package_end := null;
  end if;
  return new;
end $$;

create or replace function private.hima_active(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = uid and p.coached and p.package_start is not null and p.package_weeks is not null
      and case when p.package_end is not null then p.package_end >= current_date
               else p.package_start + (p.package_weeks * 7 + 3) > current_date end
  ) or exists (
    select 1 from public.subscriptions s
    where s.user_id = uid and s.kind = 'hima' and s.revoked_at is null and (s.expires_at is null or s.expires_at + interval '3 days' > now())
  );
$$;
revoke execute on function private.hima_active(uuid) from public, anon;
grant execute on function private.hima_active(uuid) to authenticated;
