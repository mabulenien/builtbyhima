-- BBH, 10 Dec 2026: "Free access" given by the coach.
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. Safe to run twice.
--
-- profiles.free_until: the last day of free access (null = off; 2099-12-31 = no end).
-- While free_until >= today the client has Coach-yourself level access (like an active subscription).
-- Only the coach (or the server) can set it; a client cannot change it on their own profile.

-- 1. The column
alter table public.profiles add column if not exists free_until date;

-- 2. The profile guard: everything it protected before, plus free_until
--    (the coach may change these on a client's profile; a client never can).
create or replace function public.guard_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_coach() then
    if new.role is distinct from old.role or new.coach_id is distinct from old.coach_id
       or new.email is distinct from old.email
       or new.package_name is distinct from old.package_name
       or new.package_weeks is distinct from old.package_weeks
       or new.package_start is distinct from old.package_start
       or new.free_until is distinct from old.free_until then
      raise exception 'not allowed';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.guard_profile();

-- a new profile row never starts with free access set by the client
create or replace function public.guard_profile_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_coach() then
    new.free_until := null;
  end if;
  return new;
end $$;
revoke execute on function public.guard_profile_insert() from public, anon, authenticated;
drop trigger if exists profiles_guard_insert on public.profiles;
create trigger profiles_guard_insert before insert on public.profiles for each row execute function public.guard_profile_insert();

-- 3. Coach-yourself level access: an Apple subscription (or its free week) that runs, or free access
--    from the coach until free_until (inclusive). Used by check-ins, community (private.is_member) and
--    every other rule that calls private.self_active().
create or replace function private.self_active(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = uid and s.kind = 'self' and s.revoked_at is null and (s.expires_at is null or s.expires_at > now())
  ) or exists (
    select 1 from public.profiles p
    where p.id = uid and p.free_until is not null and p.free_until >= current_date
  );
$$;
revoke execute on function private.self_active(uuid) from public, anon;
grant execute on function private.self_active(uuid) to authenticated;
