// Sends a chat message as a push notification to the other person (client <-> coach), straight
// through Apple (APNs) with the app's push key. Called by the database when a message is saved.
// Secrets: APNS_KEY (.p8 text),
// APNS_KEY_ID, APNS_TEAM_ID. APNS_HOST defaults to Apple's production server (TestFlight + App Store).
import { createClient } from 'npm:@supabase/supabase-js@2';

const TOPIC = 'com.builtbyhima.app';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

let jwt: { token: string; at: number } | null = null;
/** Apple's sign-in for push: a short token signed with the .p8 key, reused for 50 minutes. */
async function apnsToken(): Promise<string | null> {
  const pem = Deno.env.get('APNS_KEY');
  const kid = Deno.env.get('APNS_KEY_ID');
  const iss = Deno.env.get('APNS_TEAM_ID');
  if (!pem || !kid || !iss) return null;
  const now = Math.floor(Date.now() / 1000);
  if (jwt && now - jwt.at < 50 * 60) return jwt.token;
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = new TextEncoder();
  const head = b64url(enc.encode(JSON.stringify({ alg: 'ES256', kid })));
  const claims = b64url(enc.encode(JSON.stringify({ iss, iat: now })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${claims}`));
  jwt = { token: `${head}.${claims}.${b64url(sig)}`, at: now };
  return jwt.token;
}

const preview = (kind: string, body: string, ar: boolean) => {
  if (kind === 'voice') return ar ? '🎤 رسالة صوتية' : '🎤 Voice note';
  if (kind === 'photo') return ar ? '📷 صورة' : '📷 Photo';
  if (kind === 'card') return ar ? '📈 بطاقة تقدّم' : '📈 Progress card';
  return body.length > 180 ? `${body.slice(0, 177)}…` : body;
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const body = await req.json().catch(() => ({}));
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // a new paid 1-on-1 client (sent by the iap function, server key only): tell the coach
  if (body.coach_alert) {
    const key = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!key || key !== Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')) return json({ error: 'forbidden' }, 403);
    return json(await coachAlert(db, body.coach_alert));
  }
  const { message_id } = body;
  if (!message_id) return json({ error: 'message_id' }, 400);

  const { data: m } = await db.from('messages').select('id, client_id, sender_id, body, kind, created_at').eq('id', message_id).maybeSingle();
  if (!m) return json({ error: 'not_found' }, 404);
  // only brand-new messages (the database calls this the moment one is saved)
  if (Date.now() - new Date(m.created_at).getTime() > 2 * 60_000) return json({ ok: true, sent: 0 });
  // each message notifies once, and one sender can't set off more than 20 a minute
  const { error: dup } = await db.from('push_log').insert({ message_id: m.id, sender_id: m.sender_id });
  if (dup) return json({ ok: true, sent: 0 });
  const { count } = await db
    .from('push_log')
    .select('message_id', { count: 'exact', head: true })
    .eq('sender_id', m.sender_id)
    .gte('created_at', new Date(Date.now() - 60_000).toISOString());
  if ((count ?? 0) > 20) return json({ ok: true, sent: 0 });
  const { data: client } = await db.from('profiles').select('id, coach_id, full_name, lang').eq('id', m.client_id).maybeSingle();
  if (!client) return json({ ok: true, sent: 0 });
  // the client wrote -> their coach; anyone else (the coach) wrote -> the client
  const fromClient = m.sender_id === m.client_id;
  const to = fromClient ? client.coach_id : client.id;
  if (!to || to === m.sender_id) return json({ ok: true, sent: 0 });
  const { data: sender } = await db.from('profiles').select('full_name').eq('id', m.sender_id).maybeSingle();
  const { data: tokens } = await db.from('push_tokens').select('token, lang').eq('user_id', to);
  if (!tokens?.length) return json({ ok: true, sent: 0 });
  const auth = await apnsToken();
  if (!auth) return json({ ok: false, error: 'no_apns_key' });

  const host = Deno.env.get('APNS_HOST') ?? 'api.push.apple.com';
  let sent = 0;
  for (const t of tokens) {
    const ar = (t.lang ?? client.lang) === 'ar';
    const name = (sender?.full_name ?? '').trim() || (fromClient ? (ar ? 'عميل' : 'Client') : 'Hima');
    const payload = {
      aps: {
        alert: { title: name, body: preview(m.kind ?? 'text', m.body ?? '', ar) },
        sound: 'default',
        'thread-id': `chat-${m.client_id}`,
        category: 'chat',
      },
      url: fromClient ? `/coach/client/${m.client_id}` : '/(tabs)/coach',
    };
    // the app reads custom data from "body"
    Object.assign(payload, { body: { url: payload.url } });
    const res = await fetch(`https://${host}/3/device/${t.token}`, {
      method: 'POST',
      headers: {
        authorization: `bearer ${auth}`,
        'apns-topic': TOPIC,
        'apns-push-type': 'alert',
        'apns-priority': '10',
        'apns-collapse-id': String(m.id).slice(0, 64),
      },
      body: JSON.stringify(payload),
    }).catch(() => null);
    if (res?.ok) sent++;
    else if (res && (res.status === 410 || res.status === 400)) {
      const why = await res.json().catch(() => ({}));
      if (res.status === 410 || why?.reason === 'BadDeviceToken') await db.from('push_tokens').delete().eq('token', t.token);
    }
  }
  return json({ ok: true, sent });
});

// deno-lint-ignore no-explicit-any
async function coachAlert(db: any, a: { client_id?: string; pkg?: string; test?: boolean }) {
  if (!a.client_id) return { ok: false, error: 'client_id' };
  const { data: client } = await db.from('profiles').select('id, coach_id, full_name, email').eq('id', a.client_id).maybeSingle();
  const coach = client?.coach_id ?? (await db.from('profiles').select('id').eq('role', 'coach').order('created_at').limit(1).maybeSingle()).data?.id;
  if (!client || !coach) return { ok: true, sent: 0 };
  const { data: tokens } = await db.from('push_tokens').select('token, lang').eq('user_id', coach);
  if (!tokens?.length) return { ok: true, sent: 0 };
  const auth = await apnsToken();
  if (!auth) return { ok: false, error: 'no_apns_key' };
  const host = Deno.env.get('APNS_HOST') ?? 'api.push.apple.com';
  const who = (client.full_name ?? '').trim() || (client.email ?? '').split('@')[0] || 'Client';
  let sent = 0;
  for (const t of tokens) {
    const ar = t.lang === 'ar';
    const title = a.test ? (ar ? 'عميل جديد (تجربة)' : 'New client (test purchase)') : ar ? 'عميل جديد دفع' : 'New client paid';
    const payload = {
      aps: { alert: { title, body: `${who} · ${a.pkg ?? ''}`.trim() }, sound: 'default', 'thread-id': `chat-${client.id}` },
      body: { url: `/coach/client/${client.id}` },
    };
    const res = await fetch(`https://${host}/3/device/${t.token}`, {
      method: 'POST',
      headers: { authorization: `bearer ${auth}`, 'apns-topic': TOPIC, 'apns-push-type': 'alert', 'apns-priority': '10' },
      body: JSON.stringify(payload),
    }).catch(() => null);
    if (res?.ok) sent++;
  }
  return { ok: true, sent };
}
