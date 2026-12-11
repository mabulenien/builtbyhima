-- BBH, 11 Dec 2026 (owner): clients pay before the account opens. Someone who picked "Train with Hima"
-- but has not paid is NOT linked to the coach and does NOT show in the coach's client list.
-- They are linked when a package starts (Apple purchase -> iap welcomeOnce, or the coach's Activate by email
-- / record payment, which set coach_id themselves).

-- 1. Link to the coach only once a package has started (no more linking at onboarding).
create or replace function public.link_coach()
returns trigger
language plpgsql security definer set search_path = '' as $function$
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
    if new.coach_id is null and new.package_start is not null then
      select id into new.coach_id from public.profiles where role = 'coach' order by created_at limit 1;
    end if;
  elsif new.coached is distinct from old.coached then
    new.coach_id := null;
  end if;
  return new;
end $function$;

-- 2. The coach's list: only clients who have (or had) a package or a recorded payment.
create or replace function public.coach_overview()
 returns table(id uuid, full_name text, email text, sex text, goal text, lang text, checkin_day smallint, height_cm numeric, start_weight_kg numeric, goal_weight_kg numeric, package_name text, package_weeks smallint, package_start date, onboarded boolean, created_at timestamp with time zone, last_checkin date, last_weight numeric, last_body_fat numeric, checkins bigint, to_review bigint, last_trained date, trained_7d bigint, planned_days integer, unread bigint, last_message text, last_message_at timestamp with time zone, last_from_client boolean)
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
         lm.body, lm.created_at, lm.sender_id = p.id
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

-- 3. Unlink anyone already linked who never had a package or a payment.
update public.profiles p set coach_id = null
where p.role = 'client' and p.coach_id is not null and p.package_start is null
  and not exists (select 1 from public.payments pay where pay.client_id = p.id);
