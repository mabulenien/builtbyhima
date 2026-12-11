-- BBH, 11 Dec 2026: a 1-on-1 client also counts as active while his Apple Hima subscription runs,
-- plus the same 3 grace days, so chat and check-ins never lock while Apple's renewal message is on its way.
create or replace function private.hima_active(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = uid and p.coached and p.package_start is not null and p.package_weeks is not null
      and p.package_start + (p.package_weeks * 7 + 3) > current_date
  ) or exists (
    select 1 from public.subscriptions s
    where s.user_id = uid and s.kind = 'hima' and s.revoked_at is null and (s.expires_at is null or s.expires_at + interval '3 days' > now())
  );
$$;
revoke execute on function private.hima_active(uuid) from public, anon;
grant execute on function private.hima_active(uuid) to authenticated;
