-- Apple In-App Purchase subscriptions (Coach yourself + 1-on-1 with Hima). Rows are written only by
-- the `iap` edge function after it checks Apple's signature; the app reads its own rows.
create table if not exists public.subscriptions (
  original_transaction_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null,
  kind text not null check (kind in ('self', 'hima')),
  environment text not null,
  purchased_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  auto_renew boolean,
  last_transaction_id text,
  updated_at timestamptz not null default now()
);
create index if not exists subscriptions_user on public.subscriptions (user_id);
alter table public.subscriptions enable row level security;
drop policy if exists "subscriptions: read own" on public.subscriptions;
create policy "subscriptions: read own" on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()) or private.is_coach());
