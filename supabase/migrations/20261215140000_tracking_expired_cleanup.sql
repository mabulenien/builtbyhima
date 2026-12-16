-- Dec 15 (owner): client tracking + expired memberships.
-- 1) "Make it up" slips saved on the server so Hima sees them on the client's card.
-- 2) profiles.files_cleared_at: when the 30-day rule deleted an expired client's photos and files.
-- 3) The list of clients whose photos/files are due (last day + 30 days passed, no renewal, nothing running).
-- 4) A daily job that calls the expired-cleanup function (pg_cron + pg_net, key kept in the vault).

create table if not exists public.makeups (
  client_id uuid not null references public.profiles(id) on delete cascade,
  made date not null,
  day date not null,
  slip text not null check (slip in ('workout', 'food', 'both')),
  pick text not null check (pick in ('cardio', 'carbs', 'steps', 'sets', 'redo')),
  spun boolean not null default false,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (client_id, made)
);
alter table public.makeups enable row level security;
drop policy if exists "makeups: own" on public.makeups;
create policy "makeups: own" on public.makeups for all to authenticated
  using (client_id = (select auth.uid())) with check (client_id = (select auth.uid()));
drop policy if exists "makeups: coach reads" on public.makeups;
create policy "makeups: coach reads" on public.makeups for select to authenticated
  using (private.is_coach_of(client_id));
grant select, insert, update, delete on public.makeups to authenticated;

alter table public.profiles add column if not exists files_cleared_at timestamptz;

-- clients whose membership ended more than 30 days ago and who have not renewed.
-- Stopped (0 weeks) counts from the stop day (package_end); a 0-week row without one is skipped.
create or replace function private.files_due()
returns table (id uuid, last_day date)
language sql stable security definer set search_path = '' as $$
  select p.id, x.last_day
  from public.profiles p
  cross join lateral (
    select case
      when p.package_end is not null then p.package_end
      when coalesce(p.package_weeks, 0) > 0 then p.package_start + p.package_weeks * 7
    end as last_day
  ) x
  where p.role = 'client'
    and p.package_start is not null
    and x.last_day is not null
    and x.last_day < current_date - 30
    and not private.hima_active(p.id)
    and (p.free_until is null or p.free_until < current_date)
    and (p.files_cleared_at is null or p.files_cleared_at::date <= x.last_day);
$$;
revoke all on function private.files_due() from public, anon, authenticated;

-- service role only (the cleanup function): the list, and marking a client done
create or replace function public.expired_files_due()
returns table (id uuid, last_day date)
language sql stable security definer set search_path = '' as $$
  select * from private.files_due();
$$;
revoke all on function public.expired_files_due() from public, anon, authenticated;
grant execute on function public.expired_files_due() to service_role;

-- the key the daily job sends; the function checks it (service role only)
create or replace function public.cron_key()
returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'cron_key' limit 1;
$$;
revoke all on function public.cron_key() from public, anon, authenticated;
grant execute on function public.cron_key() to service_role;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'cron_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'cron_key', 'daily job -> expired-cleanup');
  end if;
end $$;

create extension if not exists pg_cron;

-- every day 03:10 Cairo (01:10 UTC)
select cron.unschedule('expired-cleanup') where exists (select 1 from cron.job where jobname = 'expired-cleanup');
select cron.schedule(
  'expired-cleanup',
  '10 1 * * *',
  $job$
  select net.http_post(
    url := 'https://hsfirgbhkzzfxeabxmsq.supabase.co/functions/v1/expired-cleanup',
    headers := jsonb_build_object('content-type', 'application/json',
      'x-cron-key', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_key' limit 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $job$
);
