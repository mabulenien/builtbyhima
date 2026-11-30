-- Voice notes in the chat: a message can point at a sound file in a private bucket.
alter table public.messages
  add column if not exists kind text not null default 'text' check (kind in ('text', 'voice')),
  add column if not exists audio_path text,
  add column if not exists duration_ms integer check (duration_ms is null or duration_ms between 0 and 300000);

-- a voice message always has its file, a text message never does, and the file sits in that conversation's folder
alter table public.messages add constraint messages_voice_file
  check ((kind = 'voice') = (audio_path is not null) and (audio_path is null or audio_path like client_id::text || '/%'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice-notes', 'voice-notes', false, 3145728, array['audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/aac', 'audio/webm'])
on conflict (id) do nothing;

-- files live in voice-notes/<client id>/<file>: the client (once linked to the coach) and that client's coach
create policy "voice notes: read own conversation" on storage.objects for select to authenticated
  using (bucket_id = 'voice-notes' and ((storage.foldername(name))[1] = (select auth.uid())::text
         or private.is_coach_of_folder((storage.foldername(name))[1])));

create policy "voice notes: add to own conversation" on storage.objects for insert to authenticated
  with check (bucket_id = 'voice-notes' and (
    ((storage.foldername(name))[1] = (select auth.uid())::text
      and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.coach_id is not null))
    or private.is_coach_of_folder((storage.foldername(name))[1])));
