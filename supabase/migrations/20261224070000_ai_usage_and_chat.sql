-- AI (Dec 24): one usage table for every AI feature (Coach yourself AI chat, meal photo scan), counted per
-- user, per day and per kind, and the AI coach's conversation history. Only the server writes them.

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  kind text not null check (kind in ('chat', 'meal_scan')),
  count integer not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  primary key (user_id, day, kind)
);
alter table public.ai_usage enable row level security;
-- a person may see their own counts (the app shows "x left today"); nobody but the server writes
drop policy if exists "own ai usage" on public.ai_usage;
create policy "own ai usage" on public.ai_usage for select using (auth.uid() = user_id);

create or replace function public.ai_count(p_user uuid, p_kind text, p_in bigint, p_out bigint)
returns void language sql security definer set search_path = public as $$
  insert into public.ai_usage (user_id, day, kind, count, input_tokens, output_tokens)
  values (p_user, (now() at time zone 'utc')::date, p_kind, 1, greatest(p_in, 0), greatest(p_out, 0))
  on conflict (user_id, day, kind) do update
    set count = ai_usage.count + 1,
        input_tokens = ai_usage.input_tokens + excluded.input_tokens,
        output_tokens = ai_usage.output_tokens + excluded.output_tokens;
$$;
revoke all on function public.ai_count(uuid, text, bigint, bigint) from public, anon, authenticated;

-- The AI coach chat: one conversation per person. role = 'user' | 'ai'. actions = buttons the AI offered
-- (fixed list in the app, e.g. open Make it up), shown under its answer.
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'ai')),
  body text not null check (length(body) <= 4000),
  actions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_messages_user_time on public.ai_messages (user_id, created_at desc);
alter table public.ai_messages enable row level security;
drop policy if exists "own ai messages read" on public.ai_messages;
create policy "own ai messages read" on public.ai_messages for select using (auth.uid() = user_id);
-- the person may clear their own chat
drop policy if exists "own ai messages delete" on public.ai_messages;
create policy "own ai messages delete" on public.ai_messages for delete using (auth.uid() = user_id);

-- What the AI coach remembers about a person between chats (an injury, a food they hate, night shifts).
-- Up to 20 short facts; the person can clear them.
create table if not exists public.ai_memory (
  user_id uuid primary key references auth.users(id) on delete cascade,
  facts jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.ai_memory enable row level security;
drop policy if exists "own ai memory read" on public.ai_memory;
create policy "own ai memory read" on public.ai_memory for select using (auth.uid() = user_id);
drop policy if exists "own ai memory delete" on public.ai_memory;
create policy "own ai memory delete" on public.ai_memory for delete using (auth.uid() = user_id);

-- Who may use the AI: a running Coach yourself (paid or free week), and the coach himself (to try it).
create or replace function public.ai_allowed(uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.self_active(uid)
      or exists (select 1 from public.profiles p where p.id = uid and p.role = 'coach');
$$;
revoke all on function public.ai_allowed(uuid) from public, anon, authenticated;
