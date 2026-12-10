-- Activate by email: the coach picks Train with Hima OR Coach yourself.
-- Coach yourself = free Coach-yourself access (profiles.free_until) for the chosen weeks, not linked to the coach.
-- Paste the whole file in Supabase > SQL Editor > Run. Safe to run twice.

alter table public.client_invites add column if not exists kind text not null default 'hima';
alter table public.client_invites drop constraint if exists client_invites_kind_check;
alter table public.client_invites add constraint client_invites_kind_check check (kind in ('hima', 'self'));

drop function if exists public.coach_activate_client(text, text, int, numeric, text, text, text);
create or replace function public.coach_activate_client(
  p_email text, p_package text, p_weeks int,
  p_amount numeric default 0, p_currency text default 'EGP', p_method text default 'instapay', p_note text default null,
  p_kind text default 'hima'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(btrim(coalesce(p_email, '')));
  me uuid := auth.uid();
  k text := case when p_kind = 'self' then 'self' else 'hima' end;
  pkg text := case when k = 'self' then 'Coach yourself' else coalesce(nullif(btrim(p_package), ''), 'Coaching') end;
  who record;
begin
  if me is null or not private.is_coach() then raise exception 'not allowed'; end if;
  if e !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then return jsonb_build_object('status', 'bad_email'); end if;
  if p_weeks is null or p_weeks < 1 or p_weeks > 104 then return jsonb_build_object('status', 'bad_weeks'); end if;
  if coalesce(p_amount, 0) < 0 then return jsonb_build_object('status', 'bad_amount'); end if;

  select p.id, p.role, p.full_name into who from public.profiles p where lower(p.email) = e limit 1;
  if found then
    if who.role <> 'client' then return jsonb_build_object('status', 'is_coach'); end if;
    if k = 'hima' then
      update public.profiles
         set coached = true, coach_id = me, package_name = pkg, package_weeks = p_weeks, package_start = current_date
       where id = who.id;
    else
      -- trains on their own (no coach chat), unless a Hima package is still running
      update public.profiles
         set free_until = current_date + p_weeks * 7 - 1,
             coached = case when package_start is not null and package_weeks is not null
                             and package_start + package_weeks * 7 >= current_date then coached else false end
       where id = who.id;
    end if;
    insert into public.payments(coach_id, client_id, amount, currency, method, status, paid_on, package_name, package_weeks, note)
    values (me, who.id, coalesce(p_amount, 0), coalesce(p_currency, 'EGP'), coalesce(p_method, 'instapay'), 'paid', current_date,
            pkg, p_weeks, coalesce(p_note, 'Activated by email'));
    delete from public.client_invites where email = e;
    return jsonb_build_object('status', 'activated', 'client_id', who.id, 'name', who.full_name, 'kind', k);
  end if;

  insert into public.client_invites(email, coach_id, package_name, package_weeks, amount, currency, method, note, kind)
  values (e, me, pkg, p_weeks, coalesce(p_amount, 0), coalesce(p_currency, 'EGP'), coalesce(p_method, 'instapay'), p_note, k)
  on conflict (email) do update
    set coach_id = excluded.coach_id, package_name = excluded.package_name, package_weeks = excluded.package_weeks,
        amount = excluded.amount, currency = excluded.currency, method = excluded.method, note = excluded.note,
        kind = excluded.kind, created_at = now(), used_by = null, used_at = null;
  return jsonb_build_object('status', 'invited', 'kind', k);
end $$;
revoke all on function public.coach_activate_client(text, text, int, numeric, text, text, text, text) from public, anon;
grant execute on function public.coach_activate_client(text, text, int, numeric, text, text, text, text) to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = '' as $function$
declare
  coach_email text;
  is_the_coach boolean;
  w jsonb; nb jsonb;
  inv public.client_invites%rowtype;
  hima boolean;
begin
  select value into coach_email from public.app_config where key = 'coach_email';
  is_the_coach := coach_email is not null and lower(new.email) = lower(coach_email);

  if not is_the_coach and new.email is not null then
    select * into inv from public.client_invites i where i.email = lower(new.email) and i.used_at is null;
  end if;
  hima := inv.email is not null and inv.kind = 'hima';

  insert into public.profiles(id, email, role, coach_id, full_name, lang, coached, package_name, package_weeks, package_start, free_until)
  values (new.id, new.email,
          case when is_the_coach then 'coach' else 'client' end,
          case when hima then inv.coach_id end,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          case when new.raw_user_meta_data->>'lang' = 'ar' then 'ar' else 'en' end,
          case when inv.email is not null and inv.kind = 'self' then false else true end,
          case when hima then inv.package_name end,
          case when hima then inv.package_weeks end,
          case when hima then current_date end,
          case when inv.email is not null and inv.kind = 'self' then current_date + inv.package_weeks * 7 - 1 end);

  if inv.email is not null then
    insert into public.payments(coach_id, client_id, amount, currency, method, status, paid_on, package_name, package_weeks, note)
    values (inv.coach_id, new.id, inv.amount, inv.currency, inv.method, 'paid', current_date, inv.package_name, inv.package_weeks,
            coalesce(inv.note, 'Activated by email'));
    update public.client_invites set used_by = new.id, used_at = now() where email = inv.email;
  end if;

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
end $function$;
