-- Coach dashboard and real chat.
--  * messages: one conversation per client (client <-> their coach)
--  * checkins.reviewed_at: when the coach looked at a check-in
--  * coach_notes: the coach's private notes about a client (the client never sees them)
--  * coach_overview(): one row per client with everything the dashboard list needs

-- ============ chat ============
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,   -- whose conversation
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz                                                          -- read by the other side
);
comment on table public.messages is 'Chat between a client and their coach. client_id names the conversation.';
create index if not exists messages_thread_idx on public.messages(client_id, created_at desc);
create index if not exists messages_unread_idx on public.messages(client_id) where read_at is null;
create index if not exists messages_sender_idx on public.messages(sender_id);

alter table public.messages enable row level security;
create policy "read own conversation" on public.messages for select to authenticated
  using (client_id = (select auth.uid()) or private.is_coach_of(client_id));
-- a client writes in their own conversation (only when they have a coach); the coach writes to their clients
create policy "write in own conversation" on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      (client_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.coach_id is not null))
      or private.is_coach_of(client_id)
    )
  );

-- marks the other side's messages in one conversation as read
create or replace function public.mark_read(p_client uuid) returns void
language sql security definer set search_path = '' as $$
  update public.messages set read_at = now()
  where client_id = p_client and read_at is null and sender_id <> auth.uid()
    and (p_client = auth.uid() or private.is_coach_of(p_client));
$$;
revoke execute on function public.mark_read(uuid) from public, anon;
grant execute on function public.mark_read(uuid) to authenticated;

-- live updates for the chat screens (row-level security still applies)
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- ============ check-in review ============
alter table public.checkins add column if not exists reviewed_at timestamptz;

-- ============ private coach notes ============
create table if not exists public.coach_notes (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  body text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.coach_notes enable row level security;
create policy "coach notes" on public.coach_notes for all to authenticated
  using (private.is_coach_of(client_id)) with check (private.is_coach_of(client_id));

-- ============ the dashboard list ============
create or replace function public.coach_overview()
returns table (
  id uuid, full_name text, email text, sex text, goal text, lang text, checkin_day smallint,
  height_cm numeric, start_weight_kg numeric, goal_weight_kg numeric,
  package_name text, package_weeks smallint, package_start date, onboarded boolean, created_at timestamptz,
  last_checkin date, last_weight numeric, last_body_fat numeric, checkins bigint, to_review bigint,
  last_trained date, trained_7d bigint, planned_days integer,
  unread bigint, last_message text, last_message_at timestamptz, last_from_client boolean
)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.full_name, p.email, p.sex, p.goal, p.lang, p.checkin_day,
         p.height_cm, p.start_weight_kg, p.goal_weight_kg,
         p.package_name, p.package_weeks, p.package_start, p.onboarded, p.created_at,
         lc.checkin_date, lc.weight_kg, lc.body_fat_pct,
         (select count(*) from public.checkins c where c.client_id = p.id),
         (select count(*) from public.checkins c where c.client_id = p.id and c.reviewed_at is null),
         (select max(s.performed_on) from public.set_logs s where s.client_id = p.id),
         (select count(distinct s.performed_on) from public.set_logs s where s.client_id = p.id and s.performed_on > current_date - 7),
         (select count(*)::int from public.workout_plans w, jsonb_array_elements(w.days) d
            where w.client_id = p.id and w.is_active and jsonb_typeof(w.days) = 'array'
              and coalesce((d->>'rest')::boolean, false) = false),
         (select count(*) from public.messages m where m.client_id = p.id and m.sender_id = p.id and m.read_at is null),
         lm.body, lm.created_at, lm.sender_id = p.id
  from public.profiles p
  left join lateral (select c.checkin_date, c.weight_kg, c.body_fat_pct from public.checkins c
                     where c.client_id = p.id order by c.checkin_date desc, c.created_at desc limit 1) lc on true
  left join lateral (select m.body, m.created_at, m.sender_id from public.messages m
                     where m.client_id = p.id order by m.created_at desc limit 1) lm on true
  where p.coach_id = (select auth.uid()) and p.role = 'client'
  order by p.full_name;
$$;
revoke execute on function public.coach_overview() from public, anon;
grant execute on function public.coach_overview() to authenticated;
