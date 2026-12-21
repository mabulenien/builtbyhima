// Apple In-App Purchase: checks Apple's signature on a purchase and switches the package on.
//  · POST from the app (signed in): { jws } = the StoreKit 2 signed transaction.
//  · POST from Apple (App Store Server Notifications V2): { signedPayload } = renewals, refunds, expiry.
// The transaction's appAccountToken is the buyer's user id, set by the app when buying.
import { Buffer } from 'node:buffer';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { Environment, SignedDataVerifier } from 'npm:@apple/app-store-server-library@3.1.0';
import { verifyAppleJws } from '../_shared/applejws.ts';

const BUNDLE = 'com.builtbyhima.app';
const APP_APPLE_ID = 6844201783;
/** product id -> package */
const PRODUCTS: Record<string, { kind: 'self' | 'hima'; weeks: number; en: string }> = {
  'com.builtbyhima.app.self.monthly': { kind: 'self', weeks: 4, en: 'Coach yourself · monthly' },
  'com.builtbyhima.app.self.yearly': { kind: 'self', weeks: 52, en: 'Coach yourself · yearly' },
  'com.builtbyhima.app.hima.1m': { kind: 'hima', weeks: 4, en: '1-on-1 with Hima · 1 month' },
  'com.builtbyhima.app.hima.3m': { kind: 'hima', weeks: 13, en: '1-on-1 with Hima · 3 months' },
  'com.builtbyhima.app.hima.6m': { kind: 'hima', weeks: 26, en: '1-on-1 with Hima · 6 months' },
};

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

let roots: Buffer[] | null = null;
async function appleRoots() {
  if (roots) return roots;
  const urls = ['https://www.apple.com/certificateauthority/AppleRootCA-G3.cer', 'https://www.apple.com/appleca/AppleIncRootCertificate.cer'];
  roots = await Promise.all(urls.map(async (u) => Buffer.from(await (await fetch(u)).arrayBuffer())));
  return roots;
}
async function verifiers() {
  const r = await appleRoots();
  return [
    new SignedDataVerifier(r, false, Environment.PRODUCTION, BUNDLE, APP_APPLE_ID),
    new SignedDataVerifier(r, false, Environment.SANDBOX, BUNDLE),
  ];
}

type Tx = {
  productId?: string; originalTransactionId?: string; transactionId?: string; appAccountToken?: string;
  purchaseDate?: number; expiresDate?: number; revocationDate?: number; environment?: string; bundleId?: string;
  /** what Apple charged, in thousandths (199000 = 199.00), and its currency (ISO 4217) */
  price?: number; currency?: string;
};

const db = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });

// ---- Sandbox purchases (TestFlight, App Review, Xcode) ----
// Apple signs TestFlight and App Review purchases as "Sandbox": they cost nothing. Who may unlock
// the app with one is set by the function secret IAP_SANDBOX (Supabase > Edge Functions > Secrets):
//   · "on"      (default when not set): everybody. Keeps TestFlight and App Review working.
//   · "testers" only the emails in IAP_SANDBOX_TESTERS (comma separated) and the coach.
//               Put every TestFlight tester AND the App Review demo account in that list.
//   · "off"     nobody (production only). Do NOT use while a build is in App Review: Apple's
//               reviewers buy in Sandbox and would see the purchase fail.
// A Sandbox purchase is never mixed with a real one: it is saved with environment "Sandbox".
async function sandboxAllowed(user: string): Promise<boolean> {
  const mode = (Deno.env.get('IAP_SANDBOX') ?? 'on').trim().toLowerCase();
  if (mode === 'on' || mode === '') return true;
  if (mode !== 'testers') return false;
  const list = (Deno.env.get('IAP_SANDBOX_TESTERS') ?? '')
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  const { data: prof } = await db().from('profiles').select('email, role').eq('id', user).maybeSingle();
  if (prof?.role === 'coach') return true;
  return !!prof?.email && list.includes(String(prof.email).toLowerCase());
}

const exists = async (uid: string) => {
  const { data } = await db().from('profiles').select('id').eq('id', uid).maybeSingle();
  return !!data;
};

/**
 * How the person can find the account that holds the purchase, without showing it whole:
 * 'apple' when it was made with Sign in with Apple, else the email masked (a•••@gmail.com).
 * Only ever sent to someone signed in on the same Apple ID that paid for it.
 */
async function ownerHint(uid: string): Promise<string | null> {
  const { data } = await db().auth.admin.getUserById(uid).catch(() => ({ data: null }));
  const u = data?.user;
  if (!u) return null;
  const email = (u.email ?? '').toLowerCase();
  const providers: string[] = (u.app_metadata?.providers as string[] | undefined) ?? [u.app_metadata?.provider as string];
  if (email.endsWith('privaterelay.appleid.com') || (!providers.includes('email') && providers.includes('apple'))) return 'apple';
  const [name, domain] = email.split('@');
  if (!name || !domain) return null;
  return `${name.slice(0, Math.min(2, name.length - 1) || 1)}•••@${domain}`;
}

/** Save the subscription and, for 1-on-1 with Hima, turn on coaching with the package dates. */
async function apply(tx: Tx, userHint: string | null, autoRenew: boolean | null, move = false) {
  const p = tx.productId ? PRODUCTS[tx.productId] : undefined;
  if (!p || !tx.originalTransactionId || tx.bundleId !== BUNDLE) return { ok: false, error: 'product' };
  const admin = db();
  const { data: saved } = await admin
    .from('subscriptions')
    .select('user_id, expires_at, revoked_at, last_transaction_id, environment')
    .eq('original_transaction_id', tx.originalTransactionId)
    .maybeSingle();
  // The buyer: the account id the app put on the purchase. When that account was deleted (the
  // person deleted it and made a new one), the purchase follows the account that has it now,
  // or the account asking (restore), instead of being refused for ever.
  // Once saved, the saved account wins over the token: a Coach yourself subscription the person moved
  // to another of his accounts ("Move here") keeps following him on every renewal.
  let user: string | null = saved?.user_id && (await exists(saved.user_id)) ? saved.user_id : null;
  // the account the purchase was made for no longer exists (deleting it also deletes its saved row)
  let buyerGone = false;
  if (!user) {
    user = tx.appAccountToken?.toLowerCase() || null;
    if (user && !(await exists(user))) {
      user = null;
      buyerGone = true;
    }
  }
  if (!user) user = userHint;
  // nobody to give it to (account deleted, Apple's notification): nothing to do, and Apple must not retry
  if (!user) return { ok: true, active: false, ignored: true };
  // "Follow the Apple ID" (owner, Dec 14): the account that paid was deleted, so the running subscription
  // goes to the account asking now. The app tells him so; a Hima package starts again at Day 1 as a new client.
  // (A delete cascades to the saved row, so a missing row whose buyer account is gone counts too.)
  const reattached = !move && ((!!saved && saved.user_id !== user) || (!saved && buyerGone));
  if (userHint && user !== userHint) {
    // One Apple ID holds one subscription, so it can't be bought again for a second BBH account.
    // Coach yourself can be MOVED (the old account loses it); a Hima package is a person's coaching, never moved.
    if (!move || p.kind !== 'self') return { ok: false, error: 'other_account', product: tx.productId, owner: await ownerHint(user) };
    user = userHint;
  }
  if (tx.environment === 'Sandbox' && !(await sandboxAllowed(user))) return { ok: false, error: 'sandbox' };
  const iso = (ms?: number) => (ms ? new Date(ms).toISOString() : null);

  // Apple's messages can arrive out of order, and a restore can send an older renewal: a transaction
  // that ends before the one already saved never replaces it (only its own refund counts).
  const savedEnd = saved?.expires_at ? Date.parse(saved.expires_at) : 0;
  const older = !!saved && saved.user_id === user && !!tx.expiresDate && savedEnd > tx.expiresDate && tx.transactionId !== saved.last_transaction_id;
  if (older) {
    if (autoRenew !== null) await admin.from('subscriptions').update({ auto_renew: autoRenew, updated_at: new Date().toISOString() }).eq('original_transaction_id', tx.originalTransactionId);
    const active = !saved.revoked_at && savedEnd > Date.now();
    return { ok: true, active, kind: p.kind, product: tx.productId, expires_at: saved.expires_at };
  }
  const row = {
    original_transaction_id: tx.originalTransactionId,
    user_id: user,
    product_id: tx.productId!,
    kind: p.kind,
    environment: tx.environment ?? '',
    purchased_at: iso(tx.purchaseDate),
    expires_at: iso(tx.expiresDate),
    revoked_at: iso(tx.revocationDate),
    last_transaction_id: tx.transactionId ?? null,
    // the real price, for the coach's Money tab (a free trial is 0)
    ...(typeof tx.price === 'number' && tx.currency ? { price: tx.price / 1000, currency: String(tx.currency).toUpperCase() } : {}),
    updated_at: new Date().toISOString(),
    ...(autoRenew === null ? {} : { auto_renew: autoRenew }),
  };
  const { error } = await admin.from('subscriptions').upsert(row);
  if (error) return { ok: false, error: 'save' };
  const active = !tx.revocationDate && (!tx.expiresDate || tx.expiresDate > Date.now());
  if (p.kind === 'hima' && active) {
    // A renewal (or a switch to another length) carries on the running package: the start date stays,
    // so the client keeps his week and day count, and the weeks grow to cover the new end date.
    // A first purchase, or coming back after the package ended, starts fresh on the purchase day.
    const WEEK = 7 * 86_400_000;
    const bought = tx.purchaseDate ?? Date.now();
    const { data: prof } = await admin.from('profiles').select('coached, package_start, package_weeks').eq('id', user).maybeSingle();
    const prevStart = prof?.coached && prof.package_start && prof.package_weeks ? new Date(prof.package_start).getTime() : 0;
    // still running (with the 3 grace days and a few days for Apple's billing retries) when this payment came in
    const carryOn = !!prevStart && prevStart <= bought && prevStart + (prof!.package_weeks! * 7 + 3 + 4) * 86_400_000 >= bought;
    const start = carryOn ? prevStart : reattached ? Date.now() : bought;
    const cover = tx.expiresDate ? Math.ceil((tx.expiresDate - start) / WEEK) : 0;
    const weeks = Math.max(carryOn ? prof!.package_weeks! : p.weeks, cover, p.weeks);
    await admin
      .from('profiles')
      .update({
        coached: true,
        package_name: p.en,
        package_weeks: weeks,
        ...(carryOn ? {} : { package_start: new Date(start).toISOString().slice(0, 10) }),
      })
      .eq('id', user);
    await welcomeOnce(user);
    // a new 1-on-1 client (not a renewal): Hima gets a notification at once
    if (!carryOn && (reattached || saved?.last_transaction_id !== tx.transactionId)) await alertCoach(user, p.en, tx.environment === 'Sandbox');
  }
  if (p.kind === 'self' && active) {
    // chose Coach yourself: train on their own, unless a Hima package is still running
    const { data: prof } = await admin.from('profiles').select('coached, package_start, package_weeks').eq('id', user).maybeSingle();
    const pkgEnd = prof?.package_start && prof.package_weeks ? new Date(prof.package_start).getTime() + prof.package_weeks * 7 * 86_400_000 : 0;
    if (prof?.coached && pkgEnd < Date.now()) await admin.from('profiles').update({ coached: false }).eq('id', user);
  }
  if (p.kind === 'hima' && !active) {
    // expired or refunded: end the package on its last day, unless another Hima package is still running.
    // Whole weeks rounded DOWN, so access never runs on for days after Apple stopped (the app adds 3 grace days).
    const { data: others } = await admin
      .from('subscriptions')
      .select('original_transaction_id, expires_at, revoked_at')
      .eq('user_id', user)
      .eq('kind', 'hima')
      .is('revoked_at', null)
      .gt('expires_at', new Date().toISOString());
    const { data: prof } = await admin.from('profiles').select('package_name, package_start').eq('id', user).maybeSingle();
    if (!others?.length && prof?.package_name === p.en && prof.package_start) {
      const end = tx.revocationDate ?? tx.expiresDate ?? Date.now();
      const weeks = Math.max(0, Math.floor((end - new Date(prof.package_start).getTime()) / (7 * 86_400_000)));
      await admin.from('profiles').update({ package_weeks: weeks }).eq('id', user);
    }
  }
  return { ok: true, active, kind: p.kind, product: tx.productId, expires_at: row.expires_at, ...(reattached && active ? { reattached: true } : {}) };
}

// The first Hima package: Hima's welcome in the chat, with what he needs to build the plan.
// Sent once per client (a renewal or a restore never sends it again). Never fails the purchase.
const WELCOME_EN = `Welcome to 1-on-1 coaching with Hima! I'm glad you're here.

To build your plan, send me these here in the chat:
1. Your goal (lose fat, build muscle or both) and the weight you want to reach
2. Your weight, height and age today
3. Three photos: front, side and back (same light, fitted clothes)
4. How many days a week you can train, and where (gym or home)
5. Any injury, pain or health condition
6. Foods you love, foods you don't eat, and what you usually eat in a day
7. Your work hours and sleep times
8. Any supplements or medicines you take

As soon as I have them, I start building your workout and meal plan.`;
const WELCOME_AR = `أهلًا بك في التدريب الخاص مع هيما! سعيد بانضمامك.

لأبدأ في بناء خطتك، أرسل لي هنا في المحادثة:
1. هدفك: خسارة الدهون أم بناء العضل أم الاثنان معًا، والوزن الذي تريد الوصول إليه
2. وزنك وطولك وعمرك اليوم
3. ثلاث صور: من الأمام ومن الجانب ومن الخلف (بالإضاءة نفسها وبملابس ضيقة)
4. كم يومًا في الأسبوع تستطيع التمرين، وأين: في النادي أم في البيت
5. أي إصابة أو ألم أو حالة صحية
6. الأكلات التي تحبها، وما لا تأكله، وما تأكله عادة في يومك
7. مواعيد عملك ونومك
8. أي مكملات أو أدوية تتناولها

بمجرد أن تصلني، أبدأ في تجهيز خطة التمرين والتغذية الخاصة بك.`;
async function welcomeOnce(user: string) {
  try {
    const admin = db();
    const { data: prof } = await admin.from('profiles').select('coach_id, lang').eq('id', user).maybeSingle();
    let coach = prof?.coach_id as string | null | undefined;
    if (!coach) {
      const { data: c } = await admin.from('profiles').select('id').eq('role', 'coach').order('created_at').limit(1).maybeSingle();
      coach = c?.id;
      if (coach) await admin.from('profiles').update({ coach_id: coach }).eq('id', user);
    }
    if (!coach) return;
    // already welcomed (either language): nothing more
    const { data: sent, error: readErr } = await admin.from('messages').select('body').eq('client_id', user).eq('sender_id', coach).order('created_at').limit(200);
    if (readErr) return; // unsure: better no welcome than two
    if ((sent ?? []).some((m: { body: string }) => m.body.startsWith(WELCOME_EN.slice(0, 30)) || m.body.startsWith(WELCOME_AR.slice(0, 20)))) return;
    const { error } = await admin.from('messages').insert({ client_id: user, sender_id: coach, body: prof?.lang === 'ar' ? WELCOME_AR : WELCOME_EN });
    if (error) console.error('iap welcome: insert failed', error.message);
  } catch (e) {
    console.error('iap welcome:', String((e as Error)?.message ?? e));
  }
}

/** Push to the coach's phone: "New client: <name> · 1-on-1 with Hima · 3 months". Never fails the purchase. */
async function alertCoach(user: string, pkg: string, test: boolean) {
  try {
    const url = `${Deno.env.get('SUPABASE_URL')}/functions/v1/push`;
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}` },
      body: JSON.stringify({ coach_alert: { client_id: user, pkg, test } }),
    });
  } catch (e) {
    console.error('iap alertCoach:', String((e as Error)?.message ?? e));
  }
}

// Apple's JWS checked with WebCrypto (see _shared/applejws.ts): used when the library refuses,
// because on this runtime its certificate checks failed for real TestFlight purchases.
async function fallback<T extends { bundleId?: string; appAppleId?: number; environment?: string }>(jws: string, what: string): Promise<T | null> {
  try {
    const out = await verifyAppleJws<T>(jws, (await appleRoots()).map((r) => new Uint8Array(r)));
    if (out.bundleId && out.bundleId !== BUNDLE) throw new Error('bundle');
    if (out.environment === 'Production' && out.appAppleId && out.appAppleId !== APP_APPLE_ID) throw new Error('app_id');
    return out;
  } catch (e) {
    console.error(`iap ${what}: fallback refused`, String((e as Error)?.message ?? e));
    return null;
  }
}

async function decodeTx(jws: string): Promise<Tx | null> {
  const errs: string[] = [];
  for (const v of await verifiers()) {
    try {
      return (await v.verifyAndDecodeTransaction(jws)) as Tx;
    } catch (e) {
      errs.push(String((e as Error)?.message ?? e));
    }
  }
  console.error('iap tx: library refused', errs.join(' | '));
  return await fallback<Tx>(jws, 'tx');
}

type Note = { data?: { signedTransactionInfo?: string; signedRenewalInfo?: string; bundleId?: string; appAppleId?: number; environment?: string } };
async function decodeNotification(signed: string): Promise<{ info: Tx | null; autoRenew: boolean | null } | null> {
  const errs: string[] = [];
  for (const v of await verifiers()) {
    try {
      const n = await v.verifyAndDecodeNotification(signed);
      const info = n.data?.signedTransactionInfo ? ((await v.verifyAndDecodeTransaction(n.data.signedTransactionInfo)) as Tx) : null;
      const renewal = n.data?.signedRenewalInfo ? await v.verifyAndDecodeRenewalInfo(n.data.signedRenewalInfo) : null;
      return { info, autoRenew: renewal ? renewal.autoRenewStatus === 1 : null };
    } catch (e) {
      errs.push(String((e as Error)?.message ?? e));
    }
  }
  console.error('iap notification: library refused', errs.join(' | '));
  const n = await fallback<Note & { bundleId?: string }>(signed, 'notification');
  if (!n) return null;
  if (n.data?.bundleId && n.data.bundleId !== BUNDLE) return null;
  const info = n.data?.signedTransactionInfo ? await fallback<Tx>(n.data.signedTransactionInfo, 'notification tx') : null;
  if (n.data?.signedTransactionInfo && !info) return null;
  const renewal = n.data?.signedRenewalInfo ? await fallback<{ autoRenewStatus?: number; environment?: string }>(n.data.signedRenewalInfo, 'renewal') : null;
  return { info, autoRenew: renewal ? renewal.autoRenewStatus === 1 : null };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const body = await req.json().catch(() => ({}));

  // Apple's server notification
  if (body.signedPayload) {
    const n = await decodeNotification(body.signedPayload);
    if (!n) return json({ error: 'bad_signature' }, 400);
    const r = n.info ? await apply(n.info, null, n.autoRenew) : { ok: true };
    // a save that failed on our side answers 500 so Apple sends the notification again later
    if (!r.ok && (r as { error?: string }).error === 'save') return json({ error: 'save' }, 500);
    return json({ ok: true });
  }

  // the app, after a purchase or a restore
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who } = await db().auth.getUser(token);
  if (!who?.user) return json({ error: 'not_signed_in' }, 401);
  if (typeof body.jws !== 'string') return json({ error: 'jws' }, 400);
  const tx = await decodeTx(body.jws);
  if (!tx) return json({ error: 'bad_signature' }, 400);
  return json(await apply(tx, who.user.id, null, body.move === true));
});
