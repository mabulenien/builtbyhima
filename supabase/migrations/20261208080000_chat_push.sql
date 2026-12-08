-- BBH setup, 8 Dec 2026: chat push tokens and Apple subscriptions.
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. Safe to run twice.
create table if not exists public.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null default 'ios',
  lang text,
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
drop policy if exists "push tokens: own" on public.push_tokens;
create policy "push tokens: own" on public.push_tokens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.save_push_token(p_token text, p_platform text, p_lang text)
returns void language sql security definer set search_path = '' as $$
  insert into public.push_tokens (token, user_id, platform, lang, updated_at)
  values (p_token, (select auth.uid()), coalesce(p_platform, 'ios'), p_lang, now())
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, lang = excluded.lang, updated_at = now();
$$;
revoke all on function public.save_push_token(text, text, text) from public, anon;
grant execute on function public.save_push_token(text, text, text) to authenticated;

create extension if not exists pg_net with schema extensions;

create or replace function private.notify_new_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://hsfirgbhkzzfxeabxmsq.supabase.co/functions/v1/push',
    body := jsonb_build_object('message_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json'),
    timeout_milliseconds := 5000
  );
  return new;
end $$;

drop trigger if exists messages_push on public.messages;
create trigger messages_push after insert on public.messages
  for each row execute function private.notify_new_message();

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
