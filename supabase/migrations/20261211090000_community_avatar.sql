-- BBH: let Community members see each other's avatar (Dec 9, 2026)
-- Paste in Supabase > SQL Editor > Run. Safe to run twice.
alter table public.community_members add column if not exists avatar text;

-- only one of the 20 BBH figures (m01..m10, f01..f10) or a photo in the person's own folder
alter table public.community_members drop constraint if exists community_members_avatar_ok;
alter table public.community_members add constraint community_members_avatar_ok check (
  avatar is null
  or avatar ~ '^[mf](0[1-9]|10)$'
  or avatar like 'photo:' || user_id::text || '/avatar-%.jpg'
);
