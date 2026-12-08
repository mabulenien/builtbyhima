// Deletes the signed-in user's account for good: all their files in every storage bucket,
// then the login itself. Every table row (profile, plans, check-ins, sets,
// health data) is removed with it (on delete cascade). Apple requires this.
import { createClient } from 'npm:@supabase/supabase-js@2';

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
  const { data: who, error: whoErr } = await admin.auth.getUser(token);
  if (whoErr || !who?.user) return json({ error: 'not_signed_in' }, 401);
  const uid = who.user.id;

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

  // TODO(owner): Sign in with Apple token revocation (Apple guideline 5.1.1(v)).
  // When the person signed up with Apple, Apple asks apps to revoke the user's token on delete:
  // POST https://appleid.apple.com/auth/revoke with client_id=com.builtbyhima.app, a client_secret JWT
  // signed with the Sign in with Apple key (.p8, Key ID, Team ID L5HAR7YT93) and the user's refresh token.
  // Needs from the owner: the .p8 key + Key ID as function secrets (APPLE_SIWA_KEY, APPLE_SIWA_KEY_ID),
  // and the Apple refresh token saved at sign-in. Until then this step is skipped.

  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) return json({ error: 'failed' }, 500);
  return json({ ok: true });
});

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
