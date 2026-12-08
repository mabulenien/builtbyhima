-- Chat push notifications: each phone saves its Apple push token; a new chat message calls the
-- `push` edge function, which sends the notification to the other person (client <-> coach).
create table if not exists public.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null default 'ios',
  lang text,
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;

create policy "push tokens: own" on public.push_tokens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- a token moves to whoever signs in on that phone
create or replace function public.save_push_token(p_token text, p_platform text, p_lang text)
returns void language sql security definer set search_path = '' as $$
  insert into public.push_tokens (token, user_id, platform, lang, updated_at)
  values (p_token, (select auth.uid()), coalesce(p_platform, 'ios'), p_lang, now())
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, lang = excluded.lang, updated_at = now();
$$;
revoke all on function public.save_push_token(text, text, text) from public, anon;
grant execute on function public.save_push_token(text, text, text) to authenticated;

create extension if not exists pg_net with schema extensions;

-- the hook's secret lives in the vault (set once, outside this file)
create or replace function private.notify_new_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  secret text;
begin
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_hook_secret' limit 1;
  if secret is null then return new; end if;
  perform net.http_post(
    url := 'https://hsfirgbhkzzfxeabxmsq.supabase.co/functions/v1/push',
    body := jsonb_build_object('message_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret),
    timeout_milliseconds := 5000
  );
  return new;
end $$;

drop trigger if exists messages_push on public.messages;
create trigger messages_push after insert on public.messages
  for each row execute function private.notify_new_message();
