-- 2026-12-07: InBody scans, one device per account, one free week per person,
-- and the community (leaderboards, before/after wall, reports and blocks).

-- ============ InBody scans (numbers only; the PDF or photo is not kept) ============
create table if not exists public.inbody_scans (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  scan_date date not null default current_date,
  weight_kg numeric(5,1),
  smm_kg numeric(5,1),          -- skeletal muscle mass
  body_fat_kg numeric(5,1),     -- body fat mass
  pbf numeric(4,1),             -- percent body fat
  bmi numeric(4,1),
  bmr_kcal integer,
  visceral_level numeric(4,1),
  tbw_l numeric(5,1),           -- total body water
  score smallint,               -- InBody score (some machines)
  segmental jsonb,              -- lean mass per arm/leg/trunk when the sheet has it
  source text not null default 'manual' check (source in ('pdf','photo','manual')),
  created_at timestamptz not null default now()
);
create index if not exists inbody_client_idx on public.inbody_scans(client_id, scan_date desc);
alter table public.inbody_scans enable row level security;
create policy "read inbody" on public.inbody_scans for select to authenticated
  using (client_id = (select auth.uid()) or private.is_coach_of(client_id));
create policy "add own inbody" on public.inbody_scans for insert to authenticated with check (client_id = (select auth.uid()));
create policy "edit own inbody" on public.inbody_scans for update to authenticated
  using (client_id = (select auth.uid())) with check (client_id = (select auth.uid()));
create policy "delete own inbody" on public.inbody_scans for delete to authenticated using (client_id = (select auth.uid()));

-- ============ one device per account ============
-- The phone that signed in last is the only one allowed. Older phones notice and sign out.
create table if not exists public.account_devices (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  device_id text not null,
  platform text,
  signed_in_at timestamptz not null default now()
);
alter table public.account_devices enable row level security;
create policy "read own device" on public.account_devices for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.claim_device(p_device text, p_platform text default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.account_devices(user_id, device_id, platform, signed_in_at)
  values (auth.uid(), left(p_device, 200), left(p_platform, 20), now())
  on conflict (user_id) do update set device_id = excluded.device_id, platform = excluded.platform, signed_in_at = now();
$$;
revoke execute on function public.claim_device(text, text) from public, anon;
grant execute on function public.claim_device(text, text) to authenticated;

-- ============ one free week per person (phone + email), on top of Apple / Google's own rule ============
-- the claim stays when the account is deleted (user_id becomes null), so a new account cannot take a second week
create table if not exists public.trial_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  device_hash text not null,
  email_norm text,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create unique index if not exists trial_claims_user on public.trial_claims(user_id) where user_id is not null;
create index if not exists trial_claims_device on public.trial_claims(device_hash);
create index if not exists trial_claims_email on public.trial_claims(email_norm);
alter table public.trial_claims enable row level security;
create policy "read own trial" on public.trial_claims for select to authenticated using (user_id = (select auth.uid()));

-- a.b.c+gym@gmail.com and abc@gmail.com are the same inbox
create or replace function private.norm_email(e text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  local text := split_part(lower(trim(e)), '@', 1);
  dom text := split_part(lower(trim(e)), '@', 2);
begin
  if e is null or dom = '' then return null; end if;
  local := split_part(local, '+', 1);
  if dom in ('gmail.com', 'googlemail.com') then
    local := replace(local, '.', '');
    dom := 'gmail.com';
  end if;
  return local || '@' || dom;
end $$;

-- returns {ok:true, ends_at} or {ok:false, error:'used'}
create or replace function public.start_trial(p_device text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  dev text := md5('bbh:' || coalesce(p_device, ''));
  em text;
  mine public.trial_claims;
begin
  if uid is null or coalesce(p_device, '') = '' then return jsonb_build_object('ok', false, 'error', 'bad_request'); end if;
  select * into mine from public.trial_claims where user_id = uid;
  if found then
    return jsonb_build_object('ok', mine.ends_at > now(), 'ends_at', mine.ends_at, 'error', case when mine.ends_at > now() then null else 'used' end);
  end if;
  select private.norm_email(email) into em from auth.users where id = uid;
  if exists(select 1 from public.trial_claims where device_hash = dev or (em is not null and email_norm = em)) then
    return jsonb_build_object('ok', false, 'error', 'used');
  end if;
  insert into public.trial_claims(user_id, device_hash, email_norm, ends_at) values (uid, dev, em, now() + interval '7 days')
  returning * into mine;
  return jsonb_build_object('ok', true, 'ends_at', mine.ends_at);
end $$;
revoke execute on function public.start_trial(text) from public, anon;
grant execute on function public.start_trial(text) to authenticated;

-- ============ health: steps + active calories (Apple Health / Health Connect) ============
-- the app saves one row per day and kind and updates today's row as the day goes on
create policy "update own health" on public.health_samples for update to authenticated
  using (client_id = (select auth.uid())) with check (client_id = (select auth.uid()));

-- ============ community ============
create table if not exists public.community_members (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 24),
  share_progress boolean not null default true,  -- % of the way to the goal on the leaderboard
  share_health boolean not null default false,   -- Apple Watch / Apple Health steps on the leaderboard
  joined_at timestamptz not null default now()
);
alter table public.community_members enable row level security;

create or replace function private.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.community_members where user_id = auth.uid())
$$;
grant execute on function private.is_member() to authenticated;

create policy "members see members" on public.community_members for select to authenticated
  using (user_id = (select auth.uid()) or private.is_member() or private.is_coach());
create policy "join as myself" on public.community_members for insert to authenticated with check (user_id = (select auth.uid()));
create policy "edit my membership" on public.community_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "leave" on public.community_members for delete to authenticated using (user_id = (select auth.uid()));

create table if not exists public.community_blocks (
  blocker uuid not null references public.profiles(id) on delete cascade,
  blocked uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
alter table public.community_blocks enable row level security;
create policy "my blocks" on public.community_blocks for all to authenticated
  using (blocker = (select auth.uid())) with check (blocker = (select auth.uid()));

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('before_after', 'milestone')),
  caption text check (char_length(caption) <= 280),
  before_path text,
  after_path text,
  stats jsonb not null default '{}'::jsonb,   -- e.g. {"days":84,"kg":-6.2}
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists community_posts_new on public.community_posts(created_at desc);
alter table public.community_posts enable row level security;
create policy "members read posts" on public.community_posts for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_coach()
    or (private.is_member() and not hidden
        and not exists(select 1 from public.community_blocks b where b.blocker = (select auth.uid()) and b.blocked = community_posts.user_id))
  );
create policy "members post" on public.community_posts for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_member() and not hidden);
create policy "delete own post" on public.community_posts for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_coach());
create policy "coach moderates" on public.community_posts for update to authenticated
  using (private.is_coach()) with check (private.is_coach());

create table if not exists public.community_cheers (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.community_cheers enable row level security;
create policy "members read cheers" on public.community_cheers for select to authenticated using (private.is_member() or private.is_coach());
create policy "cheer as myself" on public.community_cheers for insert to authenticated with check (user_id = (select auth.uid()) and private.is_member());
create policy "take back cheer" on public.community_cheers for delete to authenticated using (user_id = (select auth.uid()));

create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  reporter uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('spam', 'nudity', 'abuse', 'fake', 'other')),
  created_at timestamptz not null default now(),
  unique (post_id, reporter)
);
alter table public.community_reports enable row level security;
create policy "report as myself" on public.community_reports for insert to authenticated with check (reporter = (select auth.uid()));
create policy "coach reads reports" on public.community_reports for select to authenticated using (private.is_coach() or reporter = (select auth.uid()));

-- a post reported by 2 different people is hidden at once, until the coach looks at it
create or replace function private.hide_reported() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.community_reports where post_id = new.post_id) >= 2 then
    update public.community_posts set hidden = true where id = new.post_id;
  end if;
  return new;
end $$;
drop trigger if exists community_reports_hide on public.community_reports;
create trigger community_reports_hide after insert on public.community_reports for each row execute function private.hide_reported();

-- photos on the wall: a private bucket only members can read
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-photos', 'community-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "community: members read photos" on storage.objects for select to authenticated
  using (bucket_id = 'community-photos' and (private.is_member() or private.is_coach()));
create policy "community: add own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'community-photos' and (storage.foldername(name))[1] = (select auth.uid())::text and private.is_member());
create policy "community: delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'community-photos' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_coach()));

-- leaderboard of the last 7 days. metric: workouts | progress | steps | calories (daily averages for the last two)
create or replace function public.community_leaderboard(p_metric text)
returns table(user_id uuid, display_name text, value numeric, rank bigint, me boolean)
language sql stable security definer set search_path = '' as $$
  with m as (
    select cm.* from public.community_members cm
    where (private.is_member() or private.is_coach())
      and not exists(select 1 from public.community_blocks b where b.blocker = auth.uid() and b.blocked = cm.user_id)
  ), v as (
    select m.user_id, m.display_name,
      case p_metric
        when 'workouts' then (select count(distinct s.performed_on)::numeric from public.set_logs s
                              where s.client_id = m.user_id and s.performed_on > current_date - 7)
        when 'progress' then case when m.share_progress then (
          select round(least(100, greatest(0,
                   (p.start_weight_kg - c.weight_kg) / nullif(p.start_weight_kg - p.goal_weight_kg, 0) * 100)), 0)
          from public.profiles p
          cross join lateral (select weight_kg from public.checkins where client_id = m.user_id order by checkin_date desc, created_at desc limit 1) c
          where p.id = m.user_id) end
        when 'steps' then case when m.share_health then (
          select round(sum(h.value) / 7) from public.health_samples h
          where h.client_id = m.user_id and h.kind = 'steps' and h.start_at > now() - interval '7 days') end
        when 'calories' then case when m.share_health then (
          select round(sum(h.value) / 7) from public.health_samples h
          where h.client_id = m.user_id and h.kind = 'active_kcal' and h.start_at > now() - interval '7 days') end
      end as value
    from m
  )
  select v.user_id, v.display_name, v.value, rank() over (order by v.value desc nulls last), v.user_id = auth.uid()
  from v where v.value is not null and v.value > 0
  order by 4, 2
  limit 100;
$$;
revoke execute on function public.community_leaderboard(text) from public, anon;
grant execute on function public.community_leaderboard(text) to authenticated;
