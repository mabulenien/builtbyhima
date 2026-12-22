// A full day (owner, Dec 22): when a Hima client's Home ring reaches 100% (or 90%+ late in the day), the app calls
// this function and Hima's chat gets a congratulations message from Hima, in the client's language (and, in Arabic,
// for a man or a woman), a different one every time. Sent as the coach, so the client also gets it as a push.
// Once per day per client (the client's own day). Only for clients with a running 1-on-1 package.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { ALMOST, COUNT, FULL, MISSING, type Line } from './lines.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const pickText = (l: Line, lang: 'en' | 'ar', female: boolean) => (lang === 'en' ? l.en : female ? (l.f ?? l.m) : l.m);
/** The fixed words of a line (around {pct}), to know an earlier message by. */
const marks = (l: Line) =>
  [l.en, l.m, l.f].filter((x): x is string => !!x).map((x) => x.split('{pct}').sort((a, b) => b.length - a.length)[0].trim());
const isFrom = (body: string, l: Line) => marks(l).some((m) => m.length > 8 && body.includes(m));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: who } = await admin.auth.getUser(token);
  const uid = who?.user?.id;
  if (!uid) return json({ error: 'auth' }, 401);

  const body = await req.json().catch(() => ({}));
  const pct = Math.max(0, Math.min(100, Math.round(Number(body.pct) || 0)));
  if (pct < 90) return json({ error: 'not_yet' }, 400);
  const tz = Number.isFinite(Number(body.tz)) ? Math.max(-840, Math.min(840, Math.round(Number(body.tz)))) : 0;
  const missing: string[] = Array.isArray(body.missing) ? body.missing.filter((x: unknown) => typeof x === 'string' && x in MISSING) : [];

  const { data: p } = await admin
    .from('profiles')
    .select('id, role, coached, coach_id, lang, sex, package_start, package_weeks, package_end')
    .eq('id', uid)
    .maybeSingle();
  if (!p || p.role === 'coach') return json({ error: 'not_client' }, 403);
  // a running 1-on-1 package (the same rule as private.hima_active)
  const todayUtc = new Date().toISOString().slice(0, 10);
  let active = false;
  if (p.coached && p.package_start && p.package_weeks) {
    if (p.package_end) active = p.package_end >= todayUtc;
    else active = Date.parse(p.package_start) + (p.package_weeks * 7 + 3) * 86400000 > Date.now();
  }
  if (!active) {
    const { data: subs } = await admin.from('subscriptions').select('expires_at, revoked_at').eq('user_id', uid).eq('kind', 'hima');
    active = (subs ?? []).some((s: { expires_at: string | null; revoked_at: string | null }) => !s.revoked_at && (!s.expires_at || Date.parse(s.expires_at) + 3 * 86400000 > Date.now()));
  }
  if (!active || !p.coach_id) return json({ error: 'no_package' }, 403);

  const lang: 'en' | 'ar' = body.lang === 'ar' || body.lang === 'en' ? body.lang : p.lang === 'ar' ? 'ar' : 'en';
  const female = (body.sex ?? p.sex) === 'female';

  // the client's own day: local midnight as a UTC time (tz = the phone's getTimezoneOffset, in minutes)
  const local = new Date(Date.now() - tz * 60000);
  const dayStart = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) + tz * 60000;

  const { data: sent, error: readErr } = await admin
    .from('messages')
    .select('body, created_at')
    .eq('client_id', uid)
    .eq('sender_id', p.coach_id)
    .order('created_at', { ascending: false })
    .limit(400);
  if (readErr) return json({ error: 'read' }, 500); // unsure: better none than two
  const mine = (sent ?? []).filter((m: { body: string }) => [...FULL, ...ALMOST].some((l) => isFrom(m.body, l)));
  if (mine.some((m: { created_at: string }) => Date.parse(m.created_at) >= dayStart)) return json({ already: true });

  // a line not used before (the whole list first; then it starts again)
  const pool = pct >= 100 ? FULL : ALMOST;
  let free = pool.filter((l) => !mine.some((m: { body: string }) => isFrom(m.body, l)));
  if (!free.length) free = pool;
  const line = free[Math.floor(Math.random() * free.length)];
  let text = pickText(line, lang, female).replaceAll('{pct}', String(pct));
  if (pct < 100 && missing.length) text += ' ' + pickText(MISSING[missing[0] as keyof typeof MISSING], lang, female);
  // counting with them: strong days this week (the last 7 days, today included)
  const week = mine.filter((m: { created_at: string }) => Date.parse(m.created_at) >= dayStart - 6 * 86400000).length + 1;
  if (week >= 2) text += '\n\n' + pickText(COUNT, lang, female).replaceAll('{n}', String(week));

  const { error } = await admin.from('messages').insert({ client_id: uid, sender_id: p.coach_id, body: text });
  if (error) return json({ error: 'insert' }, 500);
  return json({ ok: true });
});
