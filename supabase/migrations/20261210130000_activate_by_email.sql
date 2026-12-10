-- Activate a client by email (no payment in the app).
-- The coach types the client's email + package. If the client already has a BBH account, the package
-- starts now. If not, it waits: the moment he signs up with that email, his account opens already active.
-- Paste the whole file in Supabase > SQL Editor > Run. Safe to run twice.

create table if not exists public.client_invites (
  email text primary key check (email = lower(btrim(email)) and email like '%@%'),
  coach_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  package_name text,
  package_weeks smallint not null check (package_weeks between 1 and 104),
  amount numeric not null default 0 check (amount >= 0),
  currency text not null default 'EGP',
  method text not null default 'instapay',
  note text,
  created_at timestamptz not null default now(),
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz
);
alter table public.client_invites enable row level security;
drop policy if exists "coach manages invites" on public.client_invites;
create policy "coach manages invites" on public.client_invites
  for all to authenticated
  using ((select private.is_coach()) and coach_id = (select auth.uid()))
  with check ((select private.is_coach()) and coach_id = (select auth.uid()));

-- The coach's button: activates now, or saves the invite for when he signs up.
create or replace function public.coach_activate_client(
  p_email text, p_package text, p_weeks int,
  p_amount numeric default 0, p_currency text default 'EGP', p_method text default 'instapay', p_note text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(btrim(coalesce(p_email, '')));
  me uuid := auth.uid();
  who record;
begin
  if me is null or not private.is_coach() then raise exception 'not allowed'; end if;
  if e !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then return jsonb_build_object('status', 'bad_email'); end if;
  if p_weeks is null or p_weeks < 1 or p_weeks > 104 then return jsonb_build_object('status', 'bad_weeks'); end if;
  if coalesce(p_amount, 0) < 0 then return jsonb_build_object('status', 'bad_amount'); end if;

  select p.id, p.role, p.full_name into who from public.profiles p where lower(p.email) = e limit 1;
  if found then
    if who.role <> 'client' then return jsonb_build_object('status', 'is_coach'); end if;
    update public.profiles
       set coached = true, coach_id = me, package_name = coalesce(nullif(btrim(p_package), ''), 'Coaching'),
           package_weeks = p_weeks, package_start = current_date
     where id = who.id;
    insert into public.payments(coach_id, client_id, amount, currency, method, status, paid_on, package_name, package_weeks, note)
    values (me, who.id, coalesce(p_amount, 0), coalesce(p_currency, 'EGP'), coalesce(p_method, 'instapay'), 'paid', current_date,
            coalesce(nullif(btrim(p_package), ''), 'Coaching'), p_weeks, coalesce(p_note, 'Activated by email'));
    delete from public.client_invites where email = e;
    return jsonb_build_object('status', 'activated', 'client_id', who.id, 'name', who.full_name);
  end if;

  insert into public.client_invites(email, coach_id, package_name, package_weeks, amount, currency, method, note)
  values (e, me, coalesce(nullif(btrim(p_package), ''), 'Coaching'), p_weeks, coalesce(p_amount, 0),
          coalesce(p_currency, 'EGP'), coalesce(p_method, 'instapay'), p_note)
  on conflict (email) do update
    set coach_id = excluded.coach_id, package_name = excluded.package_name, package_weeks = excluded.package_weeks,
        amount = excluded.amount, currency = excluded.currency, method = excluded.method, note = excluded.note,
        created_at = now(), used_by = null, used_at = null;
  return jsonb_build_object('status', 'invited');
end $$;
revoke all on function public.coach_activate_client(text, text, int, numeric, text, text, text) from public, anon;
grant execute on function public.coach_activate_client(text, text, int, numeric, text, text, text) to authenticated;

-- New account: same as before, plus a waiting invite for this email opens the package at once.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = '' as $function$
declare
  coach_email text;
  is_the_coach boolean;
  w jsonb; nb jsonb;
  inv public.client_invites%rowtype;
begin
  select value into coach_email from public.app_config where key = 'coach_email';
  is_the_coach := coach_email is not null and lower(new.email) = lower(coach_email);

  if not is_the_coach and new.email is not null then
    select * into inv from public.client_invites i where i.email = lower(new.email) and i.used_at is null;
  end if;

  insert into public.profiles(id, email, role, coach_id, full_name, lang, coached, package_name, package_weeks, package_start)
  values (new.id, new.email,
          case when is_the_coach then 'coach' else 'client' end,
          inv.coach_id,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          case when new.raw_user_meta_data->>'lang' = 'ar' then 'ar' else 'en' end,
          true,
          inv.package_name, inv.package_weeks,
          case when inv.email is not null then current_date end);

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
