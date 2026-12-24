-- Who may use the meal photo scan (Dec 24): everyone the AI chat allows (running Coach yourself, the coach),
-- plus Hima 1-on-1 clients with a running package, who log meals they ate out too.
create or replace function public.meal_scan_allowed(uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.ai_allowed(uid) or private.hima_active(uid);
$$;
revoke all on function public.meal_scan_allowed(uuid) from public, anon, authenticated;
