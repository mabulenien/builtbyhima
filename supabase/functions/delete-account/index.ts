// Deletes the signed-in user's account for good (or, called by the coach with { client_id }, that client's): all their files in every storage bucket,
// then the login itself. Every table row (profile, plans, check-ins, sets,
// health data) is removed with it (on delete cascade). Apple requires this.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { revoke, siwaReady } from '../_shared/siwa.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const body = await req.json().catch(() => ({}));
  const { data: who, error: whoErr } = await admin.auth.getUser(token);
  if (whoErr || !who?.user) {
    // A second tap (or a retry after a slow answer) arrives after the first call already deleted the
    // account: the login is valid (the gateway checked its signature) but its user is gone. That is a
    // finished delete, not an error, so the app must not say "something went wrong".
    const sub = jwtSub(token);
    if (sub && !body?.client_id && (await isGone(admin, sub))) return json({ ok: true, already: true });
    return json({ error: 'not_signed_in' }, 401);
  }
  // Hima can delete one of his clients (or a Coach-yourself user) from the dashboard: body { client_id }.
  // Only a coach, never another coach's client, never a coach account.
  let uid = who.user.id;
  const target = typeof body?.client_id === 'string' ? body.client_id : null;
  if (target && target !== uid) {
    const { data: me } = await admin.from('profiles').select('role').eq('id', uid).maybeSingle();
    if (me?.role !== 'coach') return json({ error: 'not_allowed' }, 403);
    const { data: them } = await admin.from('profiles').select('role, coach_id').eq('id', target).maybeSingle();
    if (!them) return json({ error: 'not_found' }, 404);
    if (them.role !== 'client' || (them.coach_id && them.coach_id !== uid)) return json({ error: 'not_allowed' }, 403);
    uid = target;
  }

  // Every file of this person in every storage bucket: check-in photos (checkin-photos/<uid>/<checkin>/...),
  // community wall photos (community-photos/<uid>/...), chat photos and voice notes (chat-photos/<uid>/...,
  // voice-notes/<uid>/...) and any InBody upload or future bucket that keeps files under <uid>/.
  // All buckets are swept (not a fixed list), so a new bucket can't be forgotten.
  const { data: buckets, error: bucketsErr } = await admin.storage.listBuckets();
  if (bucketsErr) return json({ error: 'storage' }, 500);
  for (const b of buckets ?? []) {
    const err = await removeFolder(admin, b.id, uid);
    if (err) return json({ error: 'storage', bucket: b.id }, 500);
  }

  // Sign in with Apple (guideline 5.1.1(v)): tell Apple the account is gone, with the refresh token
  // saved at sign-in by apple-token. Best effort: a failed revoke never blocks the delete.
  try {
    const { data: tok } = await admin.from('apple_tokens').select('refresh_token').eq('user_id', uid).maybeSingle();
    if (tok?.refresh_token && (await siwaReady())) await revoke(tok.refresh_token);
  } catch (e) {
    console.error('delete-account: apple revoke', String((e as Error)?.message ?? e));
  }

  const { error } = await admin.auth.admin.deleteUser(uid);
  // two calls at once: the other one may have deleted the user a moment earlier
  if (error) return (await isGone(admin, uid)) ? json({ ok: true, already: true }) : json({ error: 'failed' }, 500);
  return json({ ok: true });
});

/** The user id inside a login token (its signature was already checked by the function gateway). */
function jwtSub(token: string): string | null {
  try {
    const part = token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
    const sub = JSON.parse(atob(part + '='.repeat((4 - (part.length % 4)) % 4)))?.sub;
    return typeof sub === 'string' && /^[0-9a-f-]{36}$/i.test(sub) ? sub : null;
  } catch {
    return null;
  }
}

/** True only when the auth server says this user does not exist any more. */
async function isGone(admin: ReturnType<typeof createClient>, id: string): Promise<boolean> {
  const { data, error } = await admin.auth.admin.getUserById(id);
  if (data?.user) return false;
  return !!error && ((error as { status?: number }).status === 404 || /not.?found/i.test(error.message ?? ''));
}

type Admin = ReturnType<typeof createClient>;

/** Removes every file under <prefix>/ in a bucket, going into sub-folders. Returns an error text or null. */
async function removeFolder(admin: Admin, bucket: string, prefix: string, depth = 0): Promise<string | null> {
  if (depth > 5) return null;
  const store = admin.storage.from(bucket);
  for (let round = 0; round < 50; round++) {
    const { data: items, error } = await store.list(prefix, { limit: 1000 });
    if (error) return error.message;
    if (!items?.length) return null;
    // files have an id; folders don't
    const files = items.filter((x) => x.id).map((x) => `${prefix}/${x.name}`);
    const folders = items.filter((x) => !x.id).map((x) => `${prefix}/${x.name}`);
    for (const f of folders) {
      const err = await removeFolder(admin, bucket, f, depth + 1);
      if (err) return err;
    }
    if (files.length) {
      const { error: rmErr } = await store.remove(files);
      if (rmErr) return rmErr.message;
    }
    if (items.length < 1000) return null;
  }
  return null;
}
