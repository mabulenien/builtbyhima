-- BBH, 11 Dec 2026: Apple's refresh token per Sign in with Apple account, used to revoke the Apple link
-- when the account is deleted (Apple guideline 5.1.1(v)). Server-only: RLS on with no policies and no
-- grants for app users, so only the edge functions (service role) can read or write it. Removed with the account.
create table if not exists public.apple_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token text not null,
  updated_at timestamptz not null default now()
);
alter table public.apple_tokens enable row level security;
revoke all on public.apple_tokens from public, anon, authenticated;
