// Deletes the signed-in user's account for good: their check-in photos and voice notes,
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

  // photos live in checkin-photos/<uid>/<checkin id>/<front|side|back>.jpg
  const bucket = admin.storage.from('checkin-photos');
  const { data: folders } = await bucket.list(uid, { limit: 1000 });
  const paths: string[] = [];
  for (const f of folders ?? []) {
    const { data: files } = await bucket.list(`${uid}/${f.name}`, { limit: 100 });
    if (files && files.length) for (const file of files) paths.push(`${uid}/${f.name}/${file.name}`);
    else paths.push(`${uid}/${f.name}`);
  }
  if (paths.length) {
    const { error } = await bucket.remove(paths);
    if (error) return json({ error: 'photos' }, 500);
  }

  // voice notes of this person's chat live in voice-notes/<uid>/<file>
  const voice = admin.storage.from('voice-notes');
  for (;;) {
    const { data: notes } = await voice.list(uid, { limit: 1000 });
    if (!notes?.length) break;
    const { error } = await voice.remove(notes.map((f) => `${uid}/${f.name}`));
    if (error) return json({ error: 'voice' }, 500);
    if (notes.length < 1000) break;
  }

  // before/after pictures shared on the community wall: community-photos/<uid>/<file>
  const wall = admin.storage.from('community-photos');
  for (;;) {
    const { data: pics } = await wall.list(uid, { limit: 1000 });
    if (!pics?.length) break;
    const { error } = await wall.remove(pics.map((f) => `${uid}/${f.name}`));
    if (error) return json({ error: 'community' }, 500);
    if (pics.length < 1000) break;
  }

  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) return json({ error: 'failed' }, 500);
  return json({ ok: true });
});
