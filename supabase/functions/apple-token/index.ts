// After a Sign in with Apple, the app sends Apple's one-time authorization code here. It is swapped
// for Apple's refresh token, kept server-only (table public.apple_tokens), so that deleting the
// account can tell Apple to remove the link (guideline 5.1.1(v)). Never fails the sign-in.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { exchangeCode, siwaReady } from '../_shared/siwa.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who } = await admin.auth.getUser(token);
  if (!who?.user) return json({ error: 'not_signed_in' }, 401);
  const body = await req.json().catch(() => ({}));
  if (typeof body.code !== 'string' || body.code.length > 2000) return json({ error: 'code' }, 400);
  if (!(await siwaReady())) return json({ ok: false, error: 'not_set_up' });
  const refresh = await exchangeCode(body.code).catch(() => null);
  if (!refresh) return json({ ok: false, error: 'exchange' });
  const { error } = await admin.from('apple_tokens').upsert({ user_id: who.user.id, refresh_token: refresh, updated_at: new Date().toISOString() });
  return json(error ? { ok: false, error: 'save' } : { ok: true });
});
