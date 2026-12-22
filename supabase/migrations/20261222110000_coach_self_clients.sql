-- Coach dashboard: who uses "Coach yourself", with email and plan (owner, Dec 22; before: name + picture only).
-- Coach only. Nothing about their training, food, body or photos.
-- coach_self_users() stays for phones that have not updated yet. Safe to run twice.
create or replace function public.coach_self_clients()
returns table(
  id uuid, full_name text, email text, avatar text, joined_at timestamptz, free_until date,
  product_id text, price numeric, currency text, environment text,
  purchased_at timestamptz, expires_at timestamptz, revoked_at timestamptz, auto_renew boolean
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.email, p.avatar, p.created_at, p.free_until::date,
         s.product_id, s.price::numeric, s.currency, s.environment,
         s.purchased_at, s.expires_at, s.revoked_at, s.auto_renew
  from public.profiles p
  left join lateral (
    select x.* from public.subscriptions x
    where x.user_id = p.id and x.kind = 'self'
    order by (x.revoked_at is null) desc, x.expires_at desc nulls last limit 1
  ) s on true
  where private.is_coach() and p.role = 'client' and p.coached = false and p.coach_id is null
  order by p.created_at desc
$$;
revoke execute on function public.coach_self_clients() from public, anon;
grant execute on function public.coach_self_clients() to authenticated;
