-- BBH, 11 Dec 2026: the Sign in with Apple .p8 key lives in Supabase Vault (secret 'apple_siwa_key', base64 body
-- only, added by hand, never in git). Only the edge functions (service role) can read it through this function.
create or replace function public.siwa_key() returns text
language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'apple_siwa_key' limit 1;
$$;
revoke execute on function public.siwa_key() from public, anon, authenticated;
grant execute on function public.siwa_key() to service_role;
