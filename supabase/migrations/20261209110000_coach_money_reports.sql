-- Coach fixes (2026-12-09). Paste by hand in the SQL editor; safe to run more than once.
--  1. payments outlive the client: deleting a client's profile keeps their payments
--     (client_id becomes null) so past revenue stays in the money tracker.
--     The coach's access is scoped by coach_id, not by "is this still my client".
--  2. amounts keep 3 decimals (KWD, BHD and OMR have 1000 fils to the dinar/rial).
--  3. reported posts: the coach's review is stored on the server (reviewed_at / reviewed_by
--     on each report). A post shows in "Reported posts" while any report on it is not reviewed,
--     so a post the coach kept comes back when someone reports it again.

-- 1. payments: keep them when the client is deleted
alter table public.payments alter column client_id drop not null;
alter table public.payments drop constraint if exists payments_client_id_fkey;
alter table public.payments
  add constraint payments_client_id_fkey foreign key (client_id)
  references public.profiles(id) on delete set null;

drop policy if exists "coach manages payments" on public.payments;
drop policy if exists "coach reads own payments" on public.payments;
drop policy if exists "coach writes payments" on public.payments;
drop policy if exists "coach updates own payments" on public.payments;
drop policy if exists "coach deletes own payments" on public.payments;
-- read, change and delete every payment this coach recorded, also for former clients
create policy "coach reads own payments" on public.payments for select to authenticated
  using (coach_id = (select auth.uid()) and (select private.is_coach()));
create policy "coach updates own payments" on public.payments for update to authenticated
  using (coach_id = (select auth.uid()) and (select private.is_coach()))
  with check (coach_id = (select auth.uid()) and (client_id is null or private.is_coach_of(client_id)));
create policy "coach deletes own payments" on public.payments for delete to authenticated
  using (coach_id = (select auth.uid()) and (select private.is_coach()));
-- new payments only for the coach's current clients
create policy "coach writes payments" on public.payments for insert to authenticated
  with check (coach_id = (select auth.uid()) and client_id is not null and private.is_coach_of(client_id));
-- "client reads own payments" stays as it was

-- 2. three decimals
alter table public.payments alter column amount type numeric(12,3);

-- 3. reviewed reports
alter table public.community_reports add column if not exists reviewed_at timestamptz;
alter table public.community_reports add column if not exists reviewed_by uuid references public.profiles(id) on delete set null;
create index if not exists community_reports_open on public.community_reports(post_id) where reviewed_at is null;

drop policy if exists "coach reviews reports" on public.community_reports;
create policy "coach reviews reports" on public.community_reports for update to authenticated
  using ((select private.is_coach()))
  with check ((select private.is_coach()) and (reviewed_by is null or reviewed_by = (select auth.uid())));
