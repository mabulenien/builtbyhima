-- Chat: photos and progress cards. A photo message points at an image in a private bucket
-- (same folder rule as voice notes); a card message carries its numbers in body as JSON.
alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages add constraint messages_kind_check check (kind in ('text', 'voice', 'photo', 'card'));
alter table public.messages add column if not exists image_path text;
alter table public.messages add constraint messages_photo_file
  check ((kind = 'photo') = (image_path is not null) and (image_path is null or image_path like client_id::text || '/%'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-photos', 'chat-photos', false, 6291456, array['image/jpeg', 'image/png', 'image/heic', 'image/webp'])
on conflict (id) do nothing;

create policy "chat photos: read own conversation" on storage.objects for select to authenticated
  using (bucket_id = 'chat-photos' and ((storage.foldername(name))[1] = (select auth.uid())::text
         or private.is_coach_of_folder((storage.foldername(name))[1])));

create policy "chat photos: add to own conversation" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-photos' and (
    ((storage.foldername(name))[1] = (select auth.uid())::text
      and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.coach_id is not null))
    or private.is_coach_of_folder((storage.foldername(name))[1])));
