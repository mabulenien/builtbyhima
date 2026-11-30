-- keep the RLS helper functions out of the public API
create schema if not exists private;
grant usage on schema private to authenticated;
alter function public.is_coach() set schema private;
alter function public.is_coach_of(uuid) set schema private;
alter function public.is_coach_of_folder(text) set schema private;
revoke execute on function private.is_coach(), private.is_coach_of(uuid), private.is_coach_of_folder(text) from public, anon;
grant execute on function private.is_coach(), private.is_coach_of(uuid), private.is_coach_of_folder(text) to authenticated;

create or replace function public.guard_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_coach() then
    if new.role is distinct from old.role or new.coach_id is distinct from old.coach_id
       or new.email is distinct from old.email
       or new.package_name is distinct from old.package_name
       or new.package_weeks is distinct from old.package_weeks
       or new.package_start is distinct from old.package_start then
      raise exception 'not allowed';
    end if;
  end if;
  return new;
end $$;

create policy "no direct access" on public.app_config for select to authenticated using (false);
