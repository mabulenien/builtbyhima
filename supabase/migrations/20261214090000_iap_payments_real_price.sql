-- BBH, 14 Dec 2026 (owner: "nobody who pays in the app ever shows in my dashboard").
-- 1. The real price Apple charged is saved on the subscription (from the signed transaction:
--    price + currency), so an App Store payment in the Money tab has its true amount
--    (before: app_config 'iap_price:*' was never filled, so every amount was 0).
-- 2. TestFlight / App Review purchases (Sandbox, no real money) are written too, with status 'test':
--    the coach sees them in the list (tag "Test"), they never count in any total.
-- 3. Any 3-letter currency Apple uses is accepted (EUR, GBP...), not only the 8 picker ones.
-- 4. coach_overview tells whether the coach has made the client's plan yet (coach_plan):
--    a paid client without Hima's plan shows in "Needs you" as "New client: make his plan".
-- Safe to run more than once.

alter table public.subscriptions add column if not exists price numeric(12,3);
alter table public.subscriptions add column if not exists currency text;

alter table public.payments drop constraint if exists payments_status_check;
alter table public.payments add constraint payments_status_check check (status in ('paid','pending','refunded','test'));
alter table public.payments drop constraint if exists payments_currency_check;
alter table public.payments add constraint payments_currency_check check (currency ~ '^[A-Z]{3}$');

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
  test boolean;
begin
  if new.kind <> 'hima' then
    return new; -- Coach yourself is app money, not coaching money
  end if;
  test := coalesce(new.environment, '') <> 'Production';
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

  if new.price is not null and new.currency ~ '^[A-Z]{3}$' then
    amt := greatest(0, new.price);
    cur := new.currency;
  else
    select value into price from public.app_config where key = 'iap_price:' || new.product_id;
    if price is not null then
      begin
        amt := greatest(0, split_part(trim(price), ' ', 1)::numeric);
        cur := upper(coalesce(nullif(split_part(trim(price), ' ', 2), ''), 'EGP'));
        if cur !~ '^[A-Z]{3}$' then cur := 'EGP'; end if;
      exception when others then
        amt := 0; cur := 'EGP'; price := null;
      end;
    end if;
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
  values (the_coach, new.user_id, amt, cur, 'apple', case when test then 'test' else 'paid' end,
          (coalesce(new.purchased_at, now()) at time zone 'Africa/Cairo')::date,
          pname, weeks,
          case when test then 'TEST purchase (TestFlight): no real money'
               when new.price is null and price is null then 'App Store purchase (set the amount: Apple sent no price)'
               else 'App Store purchase' end,
          ref)
  on conflict (external_ref) where external_ref is not null do nothing;
  return new;
exception when others then
  raise warning 'payment_from_iap: %', sqlerrm;
  return new;
end $$;
revoke execute on function private.payment_from_iap() from public, anon, authenticated;

drop trigger if exists subscriptions_payment on public.subscriptions;
create trigger subscriptions_payment after insert or update on public.subscriptions
  for each row execute function private.payment_from_iap();

-- 4. coach_overview + coach_plan (return type changes, so drop first)
drop function if exists public.coach_overview();
create or replace function public.coach_overview()
 returns table(id uuid, full_name text, email text, sex text, goal text, lang text, checkin_day smallint, height_cm numeric, start_weight_kg numeric, goal_weight_kg numeric, package_name text, package_weeks smallint, package_start date, onboarded boolean, created_at timestamp with time zone, last_checkin date, last_weight numeric, last_body_fat numeric, checkins bigint, to_review bigint, last_trained date, trained_7d bigint, planned_days integer, unread bigint, last_message text, last_message_at timestamp with time zone, last_from_client boolean, coach_plan boolean)
 language sql stable set search_path to ''
as $function$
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
         lm.body, lm.created_at, lm.sender_id = p.id,
         exists (select 1 from public.workout_plans w where w.client_id = p.id and w.is_active
                   and w.title is distinct from (select t.body->>'title' from public.plan_templates t where t.id = 'default-workout'))
  from public.profiles p
  left join lateral (select c.checkin_date, c.weight_kg, c.body_fat_pct from public.checkins c
                     where c.client_id = p.id order by c.checkin_date desc, c.created_at desc limit 1) lc on true
  left join lateral (select m.body, m.created_at, m.sender_id from public.messages m
                     where m.client_id = p.id order by m.created_at desc limit 1) lm on true
  where p.coach_id = (select auth.uid()) and p.role = 'client'
    and (p.package_start is not null
         or exists (select 1 from public.payments pay where pay.client_id = p.id))
  order by p.full_name, p.id;
$function$;
revoke execute on function public.coach_overview() from public, anon;
grant execute on function public.coach_overview() to authenticated;

-- 5. The coach can also check in on his own account (he tests the client side: "Couldn't save" before,
--    because the coach has no package, so the insert was refused).
drop policy if exists "client adds checkin" on public.checkins;
create policy "client adds checkin" on public.checkins for insert to authenticated
  with check (client_id = (select auth.uid())
              and (private.hima_active((select auth.uid())) or private.self_active((select auth.uid())) or private.is_coach()));
