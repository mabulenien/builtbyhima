-- BBH, 8 Dec 2026: who may use what, and chat notifications sent once.
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. Safe to run twice.

-- 1. A 1-on-1 package is active until its last day + 3 days of grace (set by an Apple purchase or by Hima).
create or replace function private.hima_active(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = uid and p.coached and p.package_start is not null and p.package_weeks is not null
      and p.package_start + (p.package_weeks * 7 + 3) > current_date
  );
$$;
-- 2. Coach yourself is active while its Apple subscription (or its free week) runs.
create or replace function private.self_active(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = uid and s.kind = 'self' and s.revoked_at is null and (s.expires_at is null or s.expires_at > now())
  );
$$;
revoke execute on function private.hima_active(uuid), private.self_active(uuid) from public, anon;
grant execute on function private.hima_active(uuid), private.self_active(uuid) to authenticated;

-- 3. Clients write to Hima only with an active package (the coach can always write).
drop policy if exists "write in own conversation" on public.messages;
create policy "write in own conversation" on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      (client_id = (select auth.uid())
        and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.coach_id is not null)
        and private.hima_active((select auth.uid())))
      or private.is_coach_of(client_id)
    )
  );

-- 4. Check-ins need an active package or Coach yourself.
drop policy if exists "client adds checkin" on public.checkins;
create policy "client adds checkin" on public.checkins for insert to authenticated
  with check (client_id = (select auth.uid()) and (private.hima_active((select auth.uid())) or private.self_active((select auth.uid()))));

-- 5. Each chat message notifies only once, and nobody can set off more than 20 a minute.
create table if not exists public.push_log (
  message_id uuid primary key,
  sender_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists push_log_sender on public.push_log (sender_id, created_at desc);
alter table public.push_log enable row level security;

-- 6. Password-reset codes: count a wrong guess in one step, so fast parallel guesses can't skip the 5-try limit.
create or replace function public.bump_code_attempt(p_email text) returns integer
language sql security definer set search_path = '' as $$
  update public.signup_codes set attempts = attempts + 1 where email = p_email returning attempts;
$$;
revoke execute on function public.bump_code_attempt(text) from public, anon, authenticated;
