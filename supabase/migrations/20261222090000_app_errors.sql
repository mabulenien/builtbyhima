-- Crash log (Dec 22): the app writes down every error it meets and sends it here when signed in,
-- so "the app crashed" can be traced to the exact page and line. A user can only add their own rows;
-- nobody can read them through the app (the coach reads them in the Supabase dashboard).
create table if not exists public.app_errors (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  place text,
  message text,
  stack text,
  app_version text,
  os text,
  created_at timestamptz not null default now()
);
alter table public.app_errors enable row level security;
drop policy if exists "add my own errors" on public.app_errors;
create policy "add my own errors" on public.app_errors for insert to authenticated
  with check (user_id = auth.uid() and length(coalesce(message, '')) <= 500 and length(coalesce(stack, '')) <= 3000);
grant insert on public.app_errors to authenticated;
create index if not exists app_errors_at on public.app_errors (created_at desc);
