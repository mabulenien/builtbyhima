-- Only Hima's own clients are linked to him; people training on their own stay private.
create or replace function public.link_coach() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'client' and new.coached is distinct from old.coached then
    if new.coached then
      select id into new.coach_id from public.profiles where role = 'coach' order by created_at limit 1;
    else
      new.coach_id := null;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.link_coach() from anon, authenticated, public;
create trigger profiles_link_coach before update on public.profiles for each row execute function public.link_coach();

-- New login: profile (coach role if the email matches app_config.coach_email),
-- link to the coach, and the client's own copies of the default plans.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  coach_email text;
  the_coach uuid;
  is_the_coach boolean;
  w jsonb; nb jsonb;
begin
  select value into coach_email from public.app_config where key = 'coach_email';
  is_the_coach := coach_email is not null and lower(new.email) = lower(coach_email);
  select id into the_coach from public.profiles where role = 'coach' order by created_at limit 1;

  insert into public.profiles(id, email, role, coach_id, full_name, lang)
  values (new.id, new.email,
          case when is_the_coach then 'coach' else 'client' end,
          case when is_the_coach then null else the_coach end,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          case when new.raw_user_meta_data->>'lang' = 'ar' then 'ar' else 'en' end);

  if is_the_coach then
    update public.profiles set coach_id = new.id where role = 'client' and coached and coach_id is null;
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
