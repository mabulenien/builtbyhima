// Step 2 of making an account: check the 6-digit code that was emailed, then make the account.
// Deployed with verify_jwt = false (there is no login yet when it is called).
import { adminClient, bumpAttempt, cors, hashCode, json, MAX_TRIES, validEmail } from '../_shared/signup.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  let body: { email?: string; password?: string; name?: string; lang?: string; code?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  const name = String(body.name ?? '').trim().slice(0, 80);
  const lang = body.lang === 'ar' ? 'ar' : 'en';
  const code = String(body.code ?? '').replace(/\D/g, '');
  if (!validEmail(email)) return json({ error: 'bad_email' }, 400);
  if (password.length < 8 || password.length > 72) return json({ error: 'weak_password' }, 400);
  if (code.length !== 6) return json({ error: 'wrong_code' }, 400);

  const admin = adminClient();
  const { data: row } = await admin.from('signup_codes').select('code_hash, expires_at, attempts').eq('email', email).maybeSingle();
  if (!row || Date.parse(row.expires_at) < Date.now()) return json({ error: 'code_expired' }, 400);
  if (row.attempts >= MAX_TRIES) return json({ error: 'code_expired' }, 429);
  if (row.code_hash !== (await hashCode(email, code))) {
    // counted in one step on the server: parallel guesses can't each see the old count
    const tries = await bumpAttempt(admin, email, row.attempts);
    if (tries >= MAX_TRIES) return json({ error: 'code_expired' }, 429);
    return json({ error: 'wrong_code' }, 400);
  }
  // the right code, but only if the count is still under the limit right now (a burst of guesses
  // that raced past the check above has already used up the code)
  const { data: fresh } = await admin.from('signup_codes').select('attempts').eq('email', email).maybeSingle();
  if (!fresh || fresh.attempts >= MAX_TRIES) return json({ error: 'code_expired' }, 429);

  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name, lang } });
  if (error) {
    const exists = /already|registered|exists/i.test(error.message);
    return json({ error: exists ? 'email_taken' : 'failed' }, exists ? 409 : 500);
  }
  await admin.from('signup_codes').delete().eq('email', email);
  return json({ ok: true });
});
