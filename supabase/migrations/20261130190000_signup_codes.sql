-- Sign-up email verification: a 6-digit code is emailed and must be typed before the account is made.
-- Only the edge functions (service role) touch this table.
create table if not exists public.signup_codes (
  email text primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  sends int not null default 1,
  first_sent_at timestamptz not null default now(),
  sent_at timestamptz not null default now()
);
alter table public.signup_codes enable row level security;
revoke all on public.signup_codes from anon, authenticated;

-- lets the sign-up function say "this email already has an account" before sending a code
create or replace function public.email_taken(p_email text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users where lower(email) = lower(p_email));
$$;
revoke all on function public.email_taken(text) from public, anon, authenticated;
grant execute on function public.email_taken(text) to service_role;
