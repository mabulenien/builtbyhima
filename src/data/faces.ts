// Profile pictures across the app (Dec 15, 2026).
// Everyone has a picture: one of the 20 BBH characters or their own photo. The choice lives on the
// phone (app state) and is copied to the person's profile, so Hima sees it on the dashboard and in
// chat, and the client sees Hima's in their chat. Photos sit at community-photos/<id>/avatar-<time>.jpg.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { supabase } from '../lib/supabase';
import { useApp } from '../state/app';
import { useData } from '../state/data';

/** What to draw: a character id ('m01'...) or a photo link. */
export type Face = { id?: string; uri?: string };

const signed = new Map<string, { uri: string; at: number }>();
async function photoLink(path: string) {
  const hit = signed.get(path);
  if (hit && Date.now() - hit.at < 50 * 60 * 1000) return hit.uri;
  const { data } = await supabase.storage.from('community-photos').createSignedUrl(path, 3600);
  if (data?.signedUrl) signed.set(path, { uri: data.signedUrl, at: Date.now() });
  return data?.signedUrl ?? null;
}

/** A saved profile value ('m01' or 'photo:<path>') as something to draw. */
export async function faceOf(v?: string | null): Promise<Face | null> {
  if (!v) return null;
  if (v.startsWith('photo:')) {
    const uri = await photoLink(v.slice(6)).catch(() => null);
    return uri ? { uri } : null;
  }
  return { id: v };
}

// ---- other people's pictures: asked in small batches, kept for a few minutes ----
const cache = new Map<string, { face: Face | null; at: number }>();
const listeners = new Set<() => void>();
let queue = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
const FRESH = 5 * 60 * 1000;
const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

function ask(id: string) {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < FRESH) return;
  // sample clients have made-up ids: nothing to ask
  if (!isUuid(id)) return;
  queue.add(id);
  if (timer) return;
  timer = setTimeout(async () => {
    timer = null;
    const ids = [...queue];
    queue = new Set();
    const { data, error } = await supabase.rpc('avatars_of', { p_ids: ids });
    if (error) return;
    const got = new Map(((data ?? []) as { id: string; avatar: string | null }[]).map((r) => [r.id, r.avatar]));
    await Promise.all(ids.map(async (x) => cache.set(x, { face: await faceOf(got.get(x)).catch(() => null), at: Date.now() })));
    listeners.forEach((f) => f());
  }, 60);
}

/** Forget a person's picture so it is asked again (after they change it). */
export function forgetFace(id: string) {
  cache.delete(id);
}

/** Another person's picture (null until known, or when they have none). */
export function useFace(userId?: string | null): Face | null {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!userId) return;
    const f = () => tick((x) => x + 1);
    listeners.add(f);
    ask(userId);
    return () => {
      listeners.delete(f);
    };
  }, [userId]);
  return userId ? (cache.get(userId)?.face ?? null) : null;
}

/** Copies my picture to my profile whenever it changes (and brings a character back after a reinstall). */
export function useSaveMyFace() {
  const { avatar, avatarPhoto, avatarSaved, set } = useApp();
  const data = useData();
  const uid = data.session?.user.id ?? null;
  const server = (data.profile as { avatar?: string | null } | null)?.avatar ?? null;
  const want = avatar === 'photo' ? (avatarPhoto ? `photo|${avatarPhoto}` : '') : (avatar ?? '');
  const key = uid ? `${uid}:${want}` : '';
  const [retry, setRetry] = useState(0);

  // a new phone (or a reinstall): take the character saved on the profile
  useEffect(() => {
    if (uid && !avatar && server && !server.startsWith('photo:') && data.profile?.id === uid) set({ avatar: server, avatarSaved: `${uid}:${server}` });
  }, [uid, avatar, server, data.profile?.id]);

  useEffect(() => {
    if (!uid || !want || avatarSaved === key) return;
    let live = true;
    (async () => {
      let value = want;
      if (want.startsWith('photo|')) {
        const buf = await (await fetch(want.slice(6))).arrayBuffer();
        const path = `${uid}/avatar-${Date.now()}.jpg`;
        const { error } = await supabase.storage.from('community-photos').upload(path, new Uint8Array(buf), { contentType: 'image/jpeg' });
        if (error) throw error;
        value = `photo:${path}`;
      }
      const { data: old, error } = await supabase.rpc('set_my_avatar', { p_avatar: value });
      if (error) {
        if (value.startsWith('photo:')) await supabase.storage.from('community-photos').remove([value.slice(6)]).catch(() => null);
        throw error;
      }
      // the old photo is not needed any more (unless Community still shows it)
      const was = typeof old === 'string' ? old : null;
      if (was?.startsWith('photo:') && was !== value) await supabase.storage.from('community-photos').remove([was.slice(6)]).catch(() => null);
      forgetFace(uid);
      if (live) set({ avatarSaved: key });
    })().catch(() => {
      // offline or the server isn't ready: try again when the app comes back to the screen
      const sub = AppState.addEventListener('change', (s) => {
        if (s === 'active') {
          sub.remove();
          setRetry((x) => x + 1);
        }
      });
    });
    return () => {
      live = false;
    };
  }, [uid, key, avatarSaved, retry]);
}
