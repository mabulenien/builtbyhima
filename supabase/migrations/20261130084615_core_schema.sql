-- ============ helpers ============
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

-- private settings (coach email etc.), never readable by app users
create table public.app_config (
  key text primary key,
  value text not null
);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;

-- ============ profiles ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'client' check (role in ('client','coach')),
  coach_id uuid references public.profiles(id) on delete set null,
  full_name text not null default '',
  sex text check (sex in ('male','female')),
  goal text check (goal in ('fat','muscle','fit')),
  coached boolean not null default true,
  checkin_day smallint check (checkin_day between 0 and 6),   -- 0 = Saturday … 6 = Friday
  height_cm numeric(5,1),
  start_weight_kg numeric(5,1),
  goal_weight_kg numeric(5,1),
  lang text not null default 'en' check (lang in ('en','ar')),
  package_name text,            -- membership the client bought
  package_weeks smallint,
  package_start date,
  onboarded boolean not null default false,
  health_sync jsonb not null default '{}'::jsonb,  -- future Apple Health / Health Connect settings
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'One row per app user. role=coach for Hima. Clients link to their coach via coach_id.';
create index profiles_coach_idx on public.profiles(coach_id);
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- security definer helpers (avoid RLS recursion); moved to schema private in the next migration
create or replace function public.is_coach() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'coach')
$$;
create or replace function public.is_coach_of(client uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles p where p.id = client and p.coach_id = auth.uid())
$$;
create or replace function public.is_coach_of_folder(folder text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles p where p.id::text = folder and p.coach_id = auth.uid())
$$;

-- clients cannot promote themselves or change their coach
create or replace function public.guard_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_coach() then
    if new.role is distinct from old.role or new.coach_id is distinct from old.coach_id
       or new.email is distinct from old.email
       or new.package_name is distinct from old.package_name
       or new.package_weeks is distinct from old.package_weeks
       or new.package_start is distinct from old.package_start then
      raise exception 'not allowed';
    end if;
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles for each row execute function public.guard_profile();

alter table public.profiles enable row level security;
create policy "own profile read" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_coach_of(id));
create policy "own profile update" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or public.is_coach_of(id))
  with check (id = (select auth.uid()) or public.is_coach_of(id));

-- ============ plan templates (the coach's default plans) ============
create table public.plan_templates (
  id text primary key,
  kind text not null check (kind in ('workout','nutrition')),
  title text not null,
  body jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.plan_templates enable row level security;
create policy "templates readable" on public.plan_templates for select to authenticated using (true);
create trigger templates_touch before update on public.plan_templates for each row execute function public.touch_updated_at();

-- ============ workout plans ============
create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  start_date date not null default current_date,  -- day 1 of the 7-day cycle
  days jsonb not null,                            -- array of PlanDay (see src/data/plan.ts)
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on column public.workout_plans.days is 'Array of 7 days: {id,en,ar,minutes,rest?,exercises:[{id,en,ar,sets,reps,primary,secondary?,bodyweight?,rest?,note?:{en,ar}}],abs:[...],cardio:{minutes,en,ar}}';
create unique index workout_plans_one_active on public.workout_plans(client_id) where is_active;
create trigger workout_plans_touch before update on public.workout_plans for each row execute function public.touch_updated_at();

-- ============ nutrition plans ============
create table public.nutrition_plans (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  kcal integer not null,
  protein_g integer not null,
  carbs_g integer not null,
  fat_g integer not null,
  water_ml integer not null default 3000,
  meals jsonb not null default '[]'::jsonb,       -- [{id,time,en,ar,kcal,protein,carbs,fat,itemsEn,itemsAr}]
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index nutrition_plans_one_active on public.nutrition_plans(client_id) where is_active;
create trigger nutrition_plans_touch before update on public.nutrition_plans for each row execute function public.touch_updated_at();

alter table public.workout_plans enable row level security;
alter table public.nutrition_plans enable row level security;
-- clients read their own plans; only the coach (or Claude via the connector) writes them
create policy "read own workout plan" on public.workout_plans for select to authenticated
  using (client_id = (select auth.uid()) or public.is_coach_of(client_id));
create policy "coach writes workout plans" on public.workout_plans for all to authenticated
  using (public.is_coach_of(client_id)) with check (public.is_coach_of(client_id));
create policy "read own nutrition plan" on public.nutrition_plans for select to authenticated
  using (client_id = (select auth.uid()) or public.is_coach_of(client_id));
create policy "coach writes nutrition plans" on public.nutrition_plans for all to authenticated
  using (public.is_coach_of(client_id)) with check (public.is_coach_of(client_id));

-- ============ plan change history (every edit, so any change can be undone) ============
create table public.plan_changes (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  plan_table text not null,
  plan_id uuid not null,
  before jsonb,
  after jsonb,
  changed_by uuid,           -- null = changed by Claude/connector
  changed_at timestamptz not null default now()
);
create index plan_changes_client_idx on public.plan_changes(client_id, changed_at desc);
alter table public.plan_changes enable row level security;
create policy "coach reads history" on public.plan_changes for select to authenticated using (public.is_coach_of(client_id));

create or replace function public.log_plan_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.plan_changes(client_id, plan_table, plan_id, before, after, changed_by)
  values (coalesce(new.client_id, old.client_id), tg_table_name, coalesce(new.id, old.id),
          case when tg_op = 'INSERT' then null else to_jsonb(old) end,
          case when tg_op = 'DELETE' then null else to_jsonb(new) end,
          auth.uid());
  return coalesce(new, old);
end $$;
create trigger workout_plans_log after insert or update or delete on public.workout_plans for each row execute function public.log_plan_change();
create trigger nutrition_plans_log after insert or update or delete on public.nutrition_plans for each row execute function public.log_plan_change();

-- ============ check-ins ============
create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  checkin_date date not null default current_date,
  weight_kg numeric(5,1) not null,
  waist_cm numeric(5,1),
  neck_cm numeric(5,1),
  hips_cm numeric(5,1),
  body_fat_pct numeric(4,1),
  energy smallint check (energy between 1 and 5),
  sleep smallint check (sleep between 1 and 5),
  hunger smallint check (hunger between 1 and 5),
  stress smallint check (stress between 1 and 5),
  note text,
  photo_front text,   -- storage paths in bucket checkin-photos: <client_id>/<checkin_id>/front.jpg
  photo_side text,
  photo_back text,
  coach_reply text,
  created_at timestamptz not null default now()
);
create index checkins_client_idx on public.checkins(client_id, checkin_date desc);
alter table public.checkins enable row level security;
create policy "read checkins" on public.checkins for select to authenticated
  using (client_id = (select auth.uid()) or public.is_coach_of(client_id));
create policy "client adds checkin" on public.checkins for insert to authenticated
  with check (client_id = (select auth.uid()));
create policy "client or coach updates checkin" on public.checkins for update to authenticated
  using (client_id = (select auth.uid()) or public.is_coach_of(client_id))
  with check (client_id = (select auth.uid()) or public.is_coach_of(client_id));
create policy "client deletes checkin" on public.checkins for delete to authenticated
  using (client_id = (select auth.uid()));

-- ============ workout set logs ============
create table public.set_logs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  performed_on date not null default current_date,
  day_id text,
  exercise_id text not null,
  set_no smallint not null,
  kg numeric(6,2) not null default 0,
  reps smallint not null,
  created_at timestamptz not null default now(),
  unique (client_id, performed_on, exercise_id, set_no)
);
create index set_logs_lookup on public.set_logs(client_id, exercise_id, performed_on desc);
alter table public.set_logs enable row level security;
create policy "read sets" on public.set_logs for select to authenticated
  using (client_id = (select auth.uid()) or public.is_coach_of(client_id));
create policy "write own sets" on public.set_logs for insert to authenticated with check (client_id = (select auth.uid()));
create policy "update own sets" on public.set_logs for update to authenticated
  using (client_id = (select auth.uid())) with check (client_id = (select auth.uid()));
create policy "delete own sets" on public.set_logs for delete to authenticated using (client_id = (select auth.uid()));

-- ============ health samples (Apple Health / Health Connect, later) ============
create table public.health_samples (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,          -- steps | resting_hr | sleep_min | active_kcal | weight_kg | workout_min ...
  value numeric not null,
  unit text,
  start_at timestamptz not null,
  end_at timestamptz,
  source text not null default 'apple_health',
  created_at timestamptz not null default now(),
  unique (client_id, kind, start_at, source)
);
alter table public.health_samples enable row level security;
create policy "read health" on public.health_samples for select to authenticated
  using (client_id = (select auth.uid()) or public.is_coach_of(client_id));
create policy "write own health" on public.health_samples for insert to authenticated with check (client_id = (select auth.uid()));
create policy "delete own health" on public.health_samples for delete to authenticated using (client_id = (select auth.uid()));

-- ============ new user: profile + copies of the default plans (replaced in a later migration) ============
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, email) values (new.id, new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from anon, authenticated, public;
revoke execute on function public.log_plan_change() from anon, authenticated, public;

-- ============ storage: private check-in photos ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('checkin-photos', 'checkin-photos', false, 10485760, array['image/jpeg','image/png','image/heic','image/webp'])
on conflict (id) do nothing;

create policy "client uploads own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'checkin-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "client or coach reads photos" on storage.objects for select to authenticated
  using (bucket_id = 'checkin-photos' and ((storage.foldername(name))[1] = (select auth.uid())::text
         or public.is_coach_of_folder((storage.foldername(name))[1])));
create policy "client replaces own photos" on storage.objects for update to authenticated
  using (bucket_id = 'checkin-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "client deletes own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'checkin-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
