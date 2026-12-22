-- Dec 22 security round.
-- 1) A simple per-key limit (key = a hashed IP + what is being done), so nobody can hammer sign-up or
--    "forgot password" from one place to find out which emails have accounts or to spam codes.
create table if not exists private.rate_hits (
  key text primary key,
  n int not null default 0,
  window_start timestamptz not null default now()
);
create or replace function public.hit_limit(p_key text, p_max int, p_window_s int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare r private.rate_hits%rowtype;
begin
  insert into private.rate_hits(key, n, window_start) values (p_key, 1, now())
  on conflict (key) do update set
    n = case when private.rate_hits.window_start < now() - make_interval(secs => p_window_s) then 1 else private.rate_hits.n + 1 end,
    window_start = case when private.rate_hits.window_start < now() - make_interval(secs => p_window_s) then now() else private.rate_hits.window_start end
  returning * into r;
  -- old rows go now and then
  if random() < 0.01 then delete from private.rate_hits where window_start < now() - interval '1 day'; end if;
  return r.n > p_max;
end $$;
revoke all on function public.hit_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.hit_limit(text, int, int) to service_role;

-- 2) After a password reset every phone that was logged in is logged out (a stolen login stops working).
create or replace function public.end_sessions(p_user uuid)
returns void language sql security definer set search_path = '' as $$
  delete from auth.sessions where user_id = p_user;
$$;
revoke all on function public.end_sessions(uuid) from public, anon, authenticated;
grant execute on function public.end_sessions(uuid) to service_role;
