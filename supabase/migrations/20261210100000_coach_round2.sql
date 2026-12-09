-- BBH coach fixes, round 2 (10 Dec 2026). Safe to run more than once. NOT applied automatically:
-- paste into Supabase > SQL Editor after review.
--  1. (B10) App Store purchases of a 1-on-1 package show in the coach's Money tab: every new
--     Production transaction of a 'hima' subscription writes one payment (method 'apple');
--     a refund (revoked_at) marks it refunded. Apple does not tell the price to the server, so
--     the amount comes from app_config 'iap_price:<product id>' = '<amount> <currency>'
--     (e.g. 'iap_price:com.builtbyhima.app.hima.1m' = '2500 EGP'); without it the amount is 0
--     and the note says so, so the coach can fill it in.
--  2. (B11) check-ins are in the realtime publication (the coach's dashboard refreshes on new ones).
--  3. (B12) a client cannot write the coach's reply or the review time on a check-in, and a client
--     with a running 1-on-1 package cannot switch themselves to "on my own" (coached stays true).
--  4. (B13) a new sign-up is no longer linked to the coach at once: a client is linked when they
--     finish onboarding with "Train with Hima" or get a package. The coach's list shows only
--     clients who finished onboarding, have (or had) a package, or have a payment.

-- ============ 1. App Store purchases -> payments ============
alter table public.payments add column if not exists external_ref text;
create unique index if not exists payments_external_ref on public.payments(external_ref) where external_ref is not null;

alter table public.payments drop constraint if exists payments_method_check;
alter table public.payments add constraint payments_method_check
  check (method in ('paymob','instapay','vodafone','bank','cash','card','other','apple'));

create or replace function private.payment_from_iap() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ref text;
  the_coach uuid;
  price text;
  amt numeric(12,3) := 0;
  cur text := 'EGP';
  weeks smallint;
  pname text;
begin
  if new.kind <> 'hima' or coalesce(new.environment, '') <> 'Production' then
    return new; -- Coach yourself, or a Sandbox / TestFlight purchase: not coaching money
  end if;
  ref := 'apple:' || coalesce(new.last_transaction_id, new.original_transaction_id);

  -- refunded by Apple: the payment it wrote is refunded too
  if new.revoked_at is not null then
    update public.payments set status = 'refunded' where external_ref = ref and status <> 'refunded';
    return new;
  end if;
  -- the same transaction saved again (auto-renew flag, restore): nothing new was paid
  if tg_op = 'UPDATE' and new.last_transaction_id is not distinct from old.last_transaction_id
     and old.revoked_at is null then
    return new;
  end if;

  select coalesce(p.coach_id, (select c.id from public.profiles c where c.role = 'coach' order by c.created_at limit 1))
    into the_coach from public.profiles p where p.id = new.user_id;
  if the_coach is null then
    return new;
  end if;

  select value into price from public.app_config where key = 'iap_price:' || new.product_id;
  if price is not null then
    begin
      amt := greatest(0, split_part(trim(price), ' ', 1)::numeric);
      cur := upper(coalesce(nullif(split_part(trim(price), ' ', 2), ''), 'EGP'));
      if cur not in ('EGP','USD','SAR','AED','KWD','QAR','BHD','OMR') then cur := 'EGP'; end if;
    exception when others then
      amt := 0; cur := 'EGP'; price := null;
    end;
  end if;

  weeks := case
    when new.product_id like '%.hima.1m' then 4
    when new.product_id like '%.hima.3m' then 13
    when new.product_id like '%.hima.6m' then 26
  end;
  pname := case weeks
    when 4 then '1-on-1 with Hima · 1 month'
    when 13 then '1-on-1 with Hima · 3 months'
    when 26 then '1-on-1 with Hima · 6 months'
    else '1-on-1 with Hima'
  end;

  insert into public.payments(coach_id, client_id, amount, currency, method, status, paid_on,
                              package_name, package_weeks, note, external_ref)
  values (the_coach, new.user_id, amt, cur, 'apple', 'paid',
          (coalesce(new.purchased_at, now()) at time zone 'Africa/Cairo')::date,
          pname, weeks,
          case when price is null then 'App Store purchase (set the amount: no price saved for this product)'
               else 'App Store purchase' end,
          ref)
  on conflict (external_ref) where external_ref is not null do nothing;
  return new;
exception when others then
  -- a payment that cannot be written must never break the purchase itself
  raise warning 'payment_from_iap: %', sqlerrm;
  return new;
end $$;
revoke execute on function private.payment_from_iap() from public, anon, authenticated;

drop trigger if exists subscriptions_payment on public.subscriptions;
create trigger subscriptions_payment after insert or update on public.subscriptions
  for each row execute function private.payment_from_iap();

-- ============ 2. check-ins in realtime ============
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'checkins'
  ) then
    alter publication supabase_realtime add table public.checkins;
  end if;
exception when undefined_object then null; when duplicate_object then null; end $$;

-- ============ 3. columns only the coach writes ============
-- coach_reply and reviewed_at belong to the coach. A client's own insert or update keeps the
-- values that are there (no error, so editing a check-in still works); the coach and the server
-- (no auth.uid()) are not limited.
create or replace function private.guard_checkin_coach_cols() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or private.is_coach_of(new.client_id) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.coach_reply := null;
    new.reviewed_at := null;
  else
    new.coach_reply := old.coach_reply;
    new.reviewed_at := old.reviewed_at;
  end if;
  return new;
end $$;
revoke execute on function private.guard_checkin_coach_cols() from public, anon, authenticated;
drop trigger if exists checkins_guard_coach_cols on public.checkins;
create trigger checkins_guard_coach_cols before insert or update on public.checkins
  for each row execute function private.guard_checkin_coach_cols();

-- ============ 3b + 4. linking to the coach ============
-- Linked when the client finished onboarding with "Train with Hima" (coached) or has a package.
-- Unlinked when they choose "on my own", except while a 1-on-1 package is running: a paying
-- client stays coached (only the coach or the server can end it).
create or replace function public.link_coach() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role <> 'client' then
    return new;
  end if;
  if not new.coached and old.coached
     and (select auth.uid()) is not null and not private.is_coach()
     and new.package_start is not null and new.package_weeks is not null
     and new.package_start + (new.package_weeks * 7 + 3) > current_date then
    new.coached := true;
  end if;
  if new.coached then
    if new.coach_id is null and (new.onboarded or new.package_start is not null) then
      select id into new.coach_id from public.profiles where role = 'coach' order by created_at limit 1;
    end if;
  elsif new.coached is distinct from old.coached then
    new.coach_id := null;
  end if;
  return new;
end $$;
revoke execute on function public.link_coach() from anon, authenticated, public;
drop trigger if exists profiles_link_coach on public.profiles;
create trigger profiles_link_coach before update on public.profiles for each row execute function public.link_coach();

-- New login: profile (coach role if the email matches app_config.coach_email) and the client's
-- own copies of the default plans. Not linked to the coach yet (see link_coach above).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  coach_email text;
  is_the_coach boolean;
  w jsonb; nb jsonb;
begin
  select value into coach_email from public.app_config where key = 'coach_email';
  is_the_coach := coach_email is not null and lower(new.email) = lower(coach_email);

  insert into public.profiles(id, email, role, coach_id, full_name, lang)
  values (new.id, new.email,
          case when is_the_coach then 'coach' else 'client' end,
          null,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          case when new.raw_user_meta_data->>'lang' = 'ar' then 'ar' else 'en' end);

  if is_the_coach then
    update public.profiles set coach_id = new.id
    where role = 'client' and coached and coach_id is null and (onboarded or package_start is not null);
  end if;

  select body into w from public.plan_templates where id = 'default-workout';
  if w is not null then
    insert into public.workout_plans(client_id, title, days) values (new.id, w->>'title', w->'days');
  end if;
  select body into nb from public.plan_templates where id = 'default-nutrition';
  if nb is not null then
    insert into public.nutrition_plans(client_id, title, kcal, protein_g, carbs_g, fat_g, water_ml, meals)
    values (new.id, nb->>'title', (nb->>'kcal')::int, (nb->>'protein')::int, (nb->>'carbs')::int,
            (nb->>'fat')::int, coalesce((nb->>'water_ml')::int, 3000), nb->'meals');
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from anon, authenticated, public;

-- The coach's list: same columns as before, without sign-ups that never chose coaching
-- (linked by the old sign-up rule but not onboarded, no package, no payment).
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
    and (p.package_start is not null
         or (p.coached and p.onboarded)
         or exists (select 1 from public.payments pay where pay.client_id = p.id))
  order by p.full_name, p.id;
$$;
revoke execute on function public.coach_overview() from public, anon;
grant execute on function public.coach_overview() to authenticated;
