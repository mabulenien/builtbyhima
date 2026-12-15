// The 30-day rule (owner, Dec 15): when a client's membership ended more than 30 days ago and they
// did not renew, delete their photos and files. Kept: the account, numbers (weights, check-ins),
// chat text and payments. Deleted: check-in photos, chat photos, voice notes, and community/InBody
// pictures (their profile picture stays).
// Called once a day by pg_cron with the vault key in x-cron-key. { "dry": true } only lists who is due.
import { createClient } from 'npm:@supabase/supabase-js@2';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

type Admin = ReturnType<typeof createClient>;

/** Every file under prefix (folders walked), optionally skipping some names. */
async function filesUnder(admin: Admin, bucket: string, prefix: string, skip?: (name: string) => boolean, depth = 0): Promise<string[]> {
  if (depth > 4) return [];
  const out: string[] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000, offset });
    if (error || !data?.length) break;
    for (const x of data) {
      const path = `${prefix}/${x.name}`;
      if (!x.id) out.push(...(await filesUnder(admin, bucket, path, skip, depth + 1)));
      else if (!skip?.(x.name)) out.push(path);
    }
    if (data.length < 1000) break;
  }
  return out;
}

async function removeAll(admin: Admin, bucket: string, paths: string[]) {
  for (let i = 0; i < paths.length; i += 500) {
    const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 500));
    if (error) throw new Error(`${bucket}: ${error.message}`);
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: key } = await admin.rpc('cron_key');
  const sent = req.headers.get('x-cron-key') ?? '';
  if (!key || typeof key !== 'string' || sent !== key) return json({ error: 'forbidden' }, 403);
  const body = await req.json().catch(() => ({}));

  const { data: due, error } = await admin.rpc('expired_files_due');
  if (error) return json({ error: error.message }, 500);
  const list = (due ?? []) as { id: string; last_day: string }[];
  if (body?.dry) return json({ due: list });

  const done: { id: string; files: number }[] = [];
  const failed: { id: string; error: string }[] = [];
  for (const { id } of list) {
    try {
      let files = 0;
      for (const bucket of ['checkin-photos', 'chat-photos', 'voice-notes']) {
        const paths = await filesUnder(admin, bucket, id);
        await removeAll(admin, bucket, paths);
        files += paths.length;
      }
      // community / InBody pictures go; the profile picture (avatar-*.jpg) stays
      const pics = await filesUnder(admin, 'community-photos', id, (name) => name.startsWith('avatar-'));
      await removeAll(admin, 'community-photos', pics);
      files += pics.length;

      // the rows keep their numbers and text; the file links are cleared
      await admin.from('checkins').update({ photo_front: null, photo_side: null, photo_back: null }).eq('client_id', id).or('photo_front.not.is.null,photo_side.not.is.null,photo_back.not.is.null');
      await admin.from('messages').update({ kind: 'text', image_path: null, body: 'Photo removed (30 days after the plan ended) · حُذفت الصورة' }).eq('client_id', id).eq('kind', 'photo');
      await admin.from('messages').update({ kind: 'text', audio_path: null, duration_ms: null, body: 'Voice note removed (30 days after the plan ended) · حُذفت الرسالة الصوتية' }).eq('client_id', id).eq('kind', 'voice');
      await admin.from('profiles').update({ files_cleared_at: new Date().toISOString() }).eq('id', id);
      done.push({ id, files });
    } catch (e) {
      failed.push({ id, error: String((e as Error)?.message ?? e) });
    }
  }
  console.log('expired-cleanup', JSON.stringify({ done, failed }));
  return json({ done, failed });
});
