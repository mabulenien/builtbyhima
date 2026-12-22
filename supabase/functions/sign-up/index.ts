// Step 1 of making an account: email a 6-digit code to prove the address is real.
// The account itself is made by verify-email once the code is typed.
// If the email service key (RESEND_API_KEY) is not set, it falls back to making the
// account straight away, so sign-up keeps working.
// Deployed with verify_jwt = false (there is no login yet when it is called).
import { adminClient, cors, hashCode, json, newCode, tooMany, validEmail } from '../_shared/signup.ts';

const FROM = 'BuiltByHima <noreply@builtbyhima.com>';

function mail(code: string, lang: 'en' | 'ar') {
  const ar = lang === 'ar';
  const subject = ar ? `رمز التحقق: ${code}` : `Your BuiltByHima code: ${code}`;
  const line1 = ar ? 'رمز التحقق الخاص بك في BuiltByHima' : 'Your BuiltByHima verification code';
  const line2 = ar ? 'أدخل هذا الرمز في التطبيق. ينتهي خلال 10 دقائق.' : 'Type this code in the app. It expires in 10 minutes.';
  const line3 = ar ? 'إذا لم تطلب هذا الرمز، تجاهل هذه الرسالة.' : 'If you did not ask for this code, ignore this email.';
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
  let body: { email?: string; password?: string; name?: string; lang?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  const name = String(body.name ?? '').trim().slice(0, 80);
  const lang = body.lang === 'ar' ? 'ar' : 'en';
  if (!validEmail(email)) return json({ error: 'bad_email' }, 400);
  if (password.length < 8 || password.length > 72) return json({ error: 'weak_password' }, 400);

  const admin = adminClient();
  // one place may try 20 sign-ups an hour: enough for a family on one Wi-Fi, too few to test lists of emails
  if (await tooMany(admin, req, 'signup', 20, 3600)) return json({ error: 'too_many' }, 429);
  const { data: taken } = await admin.rpc('email_taken', { p_email: email });
  if (taken) return json({ error: 'email_taken' }, 409);

  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) {
    // email service not connected yet: old behaviour
    const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name, lang } });
    if (error) return json({ error: /already|registered|exists/i.test(error.message) ? 'email_taken' : 'failed' }, 500);
    return json({ ok: true, created: true });
  }

  // not too many emails to one address: one a minute, five an hour
  const now = Date.now();
  const { data: row } = await admin.from('signup_codes').select('sends, first_sent_at, sent_at').eq('email', email).maybeSingle();
  let sends = 1;
  let first = new Date(now).toISOString();
  if (row) {
    const sinceLast = now - Date.parse(row.sent_at);
    if (sinceLast < 55_000) return json({ error: 'wait', wait: Math.ceil((60_000 - sinceLast) / 1000) }, 429);
    if (now - Date.parse(row.first_sent_at) < 3_600_000) {
      if (row.sends >= 5) return json({ error: 'too_many' }, 429);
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
