-- Fix (Dec 19): Apple purchases of 1-on-1 with Hima never switched the package on.
-- guard_profile / guard_profile_insert called private.is_coach() in the same IF as auth.uid().
-- Server code (edge functions with the service role: iap, expired-cleanup) has no auth.uid(), but
-- Postgres still has to resolve private.is_coach() to plan that IF, and service_role has no USAGE on
-- schema private -> "permission denied for schema private" (HTTP 403) -> the iap update of the profile
-- (coached, package_name/start/weeks) failed silently and the buyer stayed on Coach yourself.
-- Now private.is_coach() is only reached when someone is signed in.
create or replace function public.guard_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    if not private.is_coach() then
      if new.role is distinct from old.role or new.coach_id is distinct from old.coach_id
         or new.email is distinct from old.email
         or new.package_name is distinct from old.package_name
         or new.package_weeks is distinct from old.package_weeks
         or new.package_start is distinct from old.package_start
         or new.package_end is distinct from old.package_end
         or new.free_until is distinct from old.free_until then
        raise exception 'not allowed';
      end if;
      if new.coached is distinct from old.coached
         and ((old.coached and old.package_start is not null and old.package_weeks is not null
               and case when old.package_end is not null then old.package_end >= current_date
                        else old.package_start + (old.package_weeks * 7 + 3) > current_date end)
              or (not old.coached and old.free_until is not null and old.free_until >= current_date)) then
        new.coached := old.coached;
      end if;
    end if;
  end if;
  if (new.package_start is distinct from old.package_start or new.package_weeks is distinct from old.package_weeks)
     and new.package_end is not distinct from old.package_end then
    new.package_end := null;
  end if;
  return new;
end $$;

create or replace function public.guard_profile_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    if not private.is_coach() then
      new.free_until := null;
    end if;
  end if;
  return new;
end $$;
