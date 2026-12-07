-- Coach dashboard v2 (2026-12-07): the money tracker and the progress board.
--  * payments: every payment a client makes for coaching (recorded by the coach today,
--    written by the Paymob webhook later). Only the coach sees and changes them;
--    the client can read their own.
--  * coach_weights(): every client's weigh-ins in one call, for the progress board.

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'EGP' check (currency in ('EGP','USD','SAR','AED','KWD','QAR','BHD','OMR')),
  method text not null default 'instapay' check (method in ('paymob','instapay','vodafone','bank','cash','card','other')),
  status text not null default 'paid' check (status in ('paid','pending','refunded')),
  paid_on date not null default current_date,
  package_name text,
  package_weeks smallint check (package_weeks between 1 and 104),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
comment on table public.payments is 'Coaching payments (money tracker). Recorded by the coach; Paymob later.';
create index if not exists payments_coach_idx on public.payments(coach_id, paid_on desc);
create index if not exists payments_client_idx on public.payments(client_id, paid_on desc);

alter table public.payments enable row level security;
create policy "coach manages payments" on public.payments for all to authenticated
  using (coach_id = (select auth.uid()) and private.is_coach_of(client_id))
  with check (coach_id = (select auth.uid()) and private.is_coach_of(client_id));
create policy "client reads own payments" on public.payments for select to authenticated
  using (client_id = (select auth.uid()));

-- every weigh-in of every client of this coach, oldest first
create or replace function public.coach_weights()
returns table (client_id uuid, checkin_date date, weight_kg numeric, body_fat_pct numeric, waist_cm numeric)
language sql stable security invoker set search_path = '' as $$
  select c.client_id, c.checkin_date, c.weight_kg, c.body_fat_pct, c.waist_cm
  from public.checkins c
  join public.profiles p on p.id = c.client_id
  where p.coach_id = (select auth.uid())
  order by c.client_id, c.checkin_date, c.created_at;
$$;
revoke execute on function public.coach_weights() from public, anon;
grant execute on function public.coach_weights() to authenticated;
