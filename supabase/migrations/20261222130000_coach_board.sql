-- Coach dashboard, "nothing missed" (owner, Dec 22): one read-only call with everything the client
-- list does not say. Coach only.
--   watch   = per coached client: last time the app was opened, meals ticked in the last 3 full days,
--             since when a message waits for an answer, how old the plans are, last check-in's feelings
--   invites = people activated by email who have not signed up yet
--   errors  = problems the app met on people's phones in the last 7 days
--   feed    = what happened in the last 14 days, newest first (no message text, no photos)
create or replace function public.coach_board()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  me uuid := auth.uid();
  since timestamptz := now() - interval '14 days';
  today date := (now() at time zone 'Africa/Cairo')::date;
  out jsonb;
begin
  if me is null or not private.is_coach() then
    return null;
  end if;

  with mine as (
    select p.id, p.full_name from public.profiles p where p.role = 'client' and p.coach_id = me
  ),
  people as (
    -- the coach's clients and everybody who trains on their own
    select p.id, p.full_name, p.created_at, p.coach_id = me as coached
    from public.profiles p
    where p.role = 'client' and (p.coach_id = me or (p.coach_id is null and p.coached = false))
  ),
  watch as (
    select m.id,
      (select max(coalesce(s.refreshed_at at time zone 'UTC', s.updated_at, s.created_at)) from auth.sessions s where s.user_id = m.id) as last_open,
      food.done as meals_done, food.planned as meals_planned, coalesce(food.days, 0) as meal_days,
      (select min(x.created_at) from public.messages x
        where x.client_id = m.id and x.sender_id = m.id
          and x.created_at > coalesce((select max(y.created_at) from public.messages y where y.client_id = m.id and y.sender_id <> m.id), '-infinity'::timestamptz)) as waiting_since,
      (select greatest(max(w.created_at), max(ch.changed_at)) from public.workout_plans w
        left join public.plan_changes ch on ch.plan_id = w.id and ch.changed_by is distinct from m.id
        where w.client_id = m.id and w.is_active) as workout_at,
      (select greatest(max(w.created_at), max(ch.changed_at)) from public.nutrition_plans w
        left join public.plan_changes ch on ch.plan_id = w.id and ch.changed_by is distinct from m.id
        where w.client_id = m.id and w.is_active) as meals_at,
      lc.energy, lc.sleep, lc.stress, lc.checkin_date as felt_on,
      exists (select 1 from public.push_tokens t where t.user_id = m.id) as push_on
    from mine m
    left join lateral (
      -- a day is saved at the client's own midnight; 6 hours later is the same calendar day in every country we sell in
      select sum(h.value) filter (where h.kind = 'meals_done') as done,
             sum(h.value) filter (where h.kind = 'meals_planned') as planned,
             count(distinct (h.start_at + interval '6 hours')::date) as days
      from public.health_samples h
      where h.client_id = m.id and h.kind in ('meals_done', 'meals_planned')
        and ((h.start_at + interval '6 hours') at time zone 'UTC')::date between today - 3 and today - 1
    ) food on true
    left join lateral (
      select c.energy, c.sleep, c.stress, c.checkin_date from public.checkins c
      where c.client_id = m.id order by c.checkin_date desc, c.created_at desc limit 1
    ) lc on true
  ),
  feed as (
    select p.created_at as at, 'join' as kind, p.id, p.full_name as name, p.coached, null::numeric as n, null::text as txt, null::numeric as amount, null::text as cur
      from people p where p.created_at > since
    union all
    select c.created_at, 'checkin', p.id, p.full_name, true, c.weight_kg, c.id::text, null, null
      from public.checkins c join mine p on p.id = c.client_id where c.created_at > since
    union all
    -- one line per client and day, not one per message
    select max(x.created_at), 'msg', p.id, p.full_name, true, count(*), null, null, null
      from public.messages x join mine p on p.id = x.client_id
      where x.sender_id = x.client_id and x.created_at > since
      group by p.id, p.full_name, (x.created_at at time zone 'Africa/Cairo')::date
    union all
    select max(s.created_at), 'workout', p.id, p.full_name, true, count(*), null, null, null
      from public.set_logs s join mine p on p.id = s.client_id where s.created_at > since
      group by p.id, p.full_name, s.performed_on
    union all
    select x.created_at, 'pay', x.client_id, p.full_name, true, null, x.status, x.amount, x.currency
      from public.payments x left join public.profiles p on p.id = x.client_id
      where x.coach_id = me and x.created_at > since and x.amount > 0
    union all
    select s.purchased_at, 'sub', p.id, p.full_name, false, null, s.product_id || case when s.environment = 'Production' then '' else '|test' end, s.price, s.currency
      from public.subscriptions s join people p on p.id = s.user_id
      where s.kind = 'self' and s.purchased_at > since
    union all
    -- turned off renewal, or refunded (updated_at = when Apple told us)
    select s.updated_at, case when s.revoked_at is not null then 'refund' else 'cancel' end, p.id, p.full_name, p.coached, null,
           s.kind || case when s.environment = 'Production' then '' else '|test' end, null, null
      from public.subscriptions s join people p on p.id = s.user_id
      where (s.auto_renew = false or s.revoked_at is not null) and s.updated_at > since
    union all
    select i.created_at, 'inbody', p.id, p.full_name, true, i.pbf, null, null, null
      from public.inbody_scans i join mine p on p.id = i.client_id where i.created_at > since
    union all
    select u.created_at, 'slip', p.id, p.full_name, true, null, u.slip, null, null
      from public.makeups u join mine p on p.id = u.client_id where u.created_at > since
    union all
    select o.created_at, 'post', p.id, p.full_name, p.coached, null, null, null, null
      from public.community_posts o join people p on p.id = o.user_id where o.created_at > since and not o.hidden
  )
  select jsonb_build_object(
    'watch', coalesce((select jsonb_agg(to_jsonb(w)) from watch w), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('email', i.email, 'kind', i.kind, 'created_at', i.created_at) order by i.created_at)
                 from public.client_invites i where i.coach_id = me and i.used_at is null), '[]'::jsonb),
    'errors', (select jsonb_build_object('n', count(*), 'people', count(distinct e.user_id), 'last', max(e.created_at))
                 from public.app_errors e where e.created_at > now() - interval '7 days'),
    'feed', coalesce((select jsonb_agg(to_jsonb(f) order by f.at desc) from (select * from feed where at is not null order by at desc limit 80) f), '[]'::jsonb)
  ) into out;
  return out;
end $$;

revoke all on function public.coach_board() from public, anon;
grant execute on function public.coach_board() to authenticated;
