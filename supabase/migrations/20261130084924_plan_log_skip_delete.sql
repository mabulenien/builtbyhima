-- deleting a plan (or a whole account) must not write history that points at a removed client
create or replace function public.log_plan_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then return old; end if;
  insert into public.plan_changes(client_id, plan_table, plan_id, before, after, changed_by)
  values (new.client_id, tg_table_name, new.id,
          case when tg_op = 'INSERT' then null else to_jsonb(old) end,
          to_jsonb(new), auth.uid());
  return new;
end $$;
revoke execute on function public.log_plan_change() from anon, authenticated, public;
