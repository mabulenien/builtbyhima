// "Forgot password". Two calls:
//   { email, lang }                  -> emails a 6-digit code (always answers ok, also when rate limited, so nobody can test which emails have accounts)
//   { email, code, password }        -> checks the code and sets the new password
// Uses the same signup_codes table: an email either has an account (reset) or not (sign-up), never both.
// Deployed with verify_jwt = false (the person is not logged in).
import { adminClient, bumpAttempt, cors, hashCode, json, MAX_TRIES, newCode, tooMany, validEmail } from '../_shared/signup.ts';

const FROM = 'BuiltByHima <noreply@builtbyhima.com>';

function mail(code: string, lang: 'en' | 'ar') {
  const ar = lang === 'ar';
  const subject = ar ? `رمز تغيير كلمة المرور: ${code}` : `Your BuiltByHima password code: ${code}`;
  const line1 = ar ? 'رمز تغيير كلمة المرور في BuiltByHima' : 'Your BuiltByHima password reset code';
  const line2 = ar ? 'أدخل هذا الرمز في التطبيق ثم اختر كلمة مرور جديدة. ينتهي خلال 10 دقائق.' : 'Type this code in the app, then choose a new password. It expires in 10 minutes.';
  const line3 = ar ? 'إذا لم تطلب ذلك، تجاهل هذه الرسالة. كلمة مرورك لن تتغير.' : 'If you did not ask for this, ignore this email. Your password stays the same.';
  const html = `<div dir="${ar ? 'rtl' : 'ltr'}" style="font-family:Arial,Helvetica,sans-serif;background:#030A0D;padding:32px 20px;color:#F2F2EC;text-align:center">
<p style="font-size:15px;margin:0 0 18px">${line1}</p>
<p style="font-size:34px;letter-spacing:8px;font-weight:bold;color:#D4FF3F;margin:0 0 18px" dir="ltr">${code}</p>
<p style="font-size:13px;color:#A9ADA6;margin:0 0 8px">${line2}</p>
<p style="font-size:12px;color:#7A7E78;margin:0">${line3}</p></div>`;
  return { subject, html, text: `${line1}: ${code}\n${line2}\n${line3}` };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  let body: { email?: string; password?: string; lang?: string; code?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  const email = String(body.email ?? '').trim().toLowerCase();
  const lang = body.lang === 'ar' ? 'ar' : 'en';
  if (!validEmail(email)) return json({ error: 'bad_email' }, 400);
  const admin = adminClient();
  const { data: userId } = await admin.rpc('user_id_by_email', { p_email: email });

  // ---- second call: check the code, set the password ----
  if (body.code !== undefined) {
    const code = String(body.code).replace(/\D/g, '');
    const password = String(body.password ?? '');
    if (password.length < 8 || password.length > 72) return json({ error: 'weak_password' }, 400);
    if (code.length !== 6) return json({ error: 'wrong_code' }, 400);
    const { data: row } = await admin.from('signup_codes').select('code_hash, expires_at, attempts').eq('email', email).maybeSingle();
    if (!userId || !row || Date.parse(row.expires_at) < Date.now() || row.attempts >= MAX_TRIES) return json({ error: 'code_expired' }, 400);
    if (row.code_hash !== (await hashCode(email, code))) {
      // counted in one step on the server, so parallel guesses can't each see the old count
      const tries = await bumpAttempt(admin, email, row.attempts);
      if (tries >= MAX_TRIES) return json({ error: 'code_expired' }, 400);
      return json({ error: 'wrong_code' }, 400);
    }
    const { data: fresh } = await admin.from('signup_codes').select('attempts').eq('email', email).maybeSingle();
    if (!fresh || fresh.attempts >= MAX_TRIES) return json({ error: 'code_expired' }, 400);
    const { error } = await admin.auth.admin.updateUserById(userId, { password });
    if (error) return json({ error: 'failed' }, 500);
    await admin.from('signup_codes').delete().eq('email', email);
    // every phone that was logged in must log in again with the new password (a stolen login stops here)
    await admin.rpc('end_sessions', { p_user: userId });
    return json({ ok: true });
  }

  // ---- first call: email a code ----
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) return json({ error: 'mail_failed' }, 503);
  // Same answer, after about the same time, whether or not the email has an account: the answer
  // must not tell anyone which emails are registered (no "wait" / "too many" only for real accounts).
  const sameAnswer = async () => {
    await new Promise((r) => setTimeout(r, 250 + Math.floor(Math.random() * 450)));
    return json({ ok: true, code_sent: true });
  };
  // one place may ask for 20 codes an hour (same answer either way)
  if (await tooMany(admin, req, 'reset', 20, 3600)) return await sameAnswer();
  if (!userId) return await sameAnswer();

  const now = Date.now();
  const { data: row } = await admin.from('signup_codes').select('sends, first_sent_at, sent_at').eq('email', email).maybeSingle();
  let sends = 1;
  let first = new Date(now).toISOString();
  if (row) {
    const sinceLast = now - Date.parse(row.sent_at);
    // the code sent less than a minute ago still works; no new email
    if (sinceLast < 55_000) return await sameAnswer();
    if (now - Date.parse(row.first_sent_at) < 3_600_000) {
      if (row.sends >= 5) return await sameAnswer();
      sends = row.sends + 1;
      first = row.first_sent_at;
    }
  }
  const code = newCode();
  const { error: saveErr } = await admin.from('signup_codes').upsert({
    email,
    code_hash: await hashCode(email, code),
    expires_at: new Date(now + 10 * 60_000).toISOString(),
    attempts: 0,
    sends,
    first_sent_at: first,
    sent_at: new Date(now).toISOString(),
  });
  if (saveErr) return json({ error: 'failed' }, 500);
  const m = mail(code, lang);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [email], subject: m.subject, html: m.html, text: m.text }),
  });
  if (!res.ok) {
    console.error('resend', res.status, await res.text());
    await admin.from('signup_codes').delete().eq('email', email);
    return json({ error: 'mail_failed' }, 502);
  }
  return json({ ok: true, code_sent: true });
});
