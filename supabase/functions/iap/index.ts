// Apple In-App Purchase: checks Apple's signature on a purchase and switches the package on.
//  · POST from the app (signed in): { jws } = the StoreKit 2 signed transaction.
//  · POST from Apple (App Store Server Notifications V2): { signedPayload } = renewals, refunds, expiry.
// The transaction's appAccountToken is the buyer's user id, set by the app when buying.
import { Buffer } from 'node:buffer';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { Environment, SignedDataVerifier } from 'npm:@apple/app-store-server-library@3.1.0';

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
};

const db = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });

/** Save the subscription and, for 1-on-1 with Hima, turn on coaching with the package dates. */
async function apply(tx: Tx, userHint: string | null, autoRenew: boolean | null) {
  const p = tx.productId ? PRODUCTS[tx.productId] : undefined;
  if (!p || !tx.originalTransactionId || tx.bundleId !== BUNDLE) return { ok: false, error: 'product' };
  const admin = db();
  let user = tx.appAccountToken?.toLowerCase() || null;
  if (!user) {
    const { data } = await admin.from('subscriptions').select('user_id').eq('original_transaction_id', tx.originalTransactionId).maybeSingle();
    user = data?.user_id ?? userHint;
  }
  if (!user) return { ok: false, error: 'user' };
  if (userHint && user !== userHint) return { ok: false, error: 'other_account' };
  const iso = (ms?: number) => (ms ? new Date(ms).toISOString() : null);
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
    updated_at: new Date().toISOString(),
    ...(autoRenew === null ? {} : { auto_renew: autoRenew }),
  };
  const { error } = await admin.from('subscriptions').upsert(row);
  if (error) return { ok: false, error: 'save' };
  const active = !tx.revocationDate && (!tx.expiresDate || tx.expiresDate > Date.now());
  if (p.kind === 'hima' && active) {
    await admin
      .from('profiles')
      .update({ coached: true, package_name: p.en, package_weeks: p.weeks, package_start: (iso(tx.purchaseDate) ?? new Date().toISOString()).slice(0, 10) })
      .eq('id', user);
  }
  if (p.kind === 'self' && active) {
    // chose Coach yourself: train on their own, unless a Hima package is still running
    const { data: prof } = await admin.from('profiles').select('coached, package_start, package_weeks').eq('id', user).maybeSingle();
    const pkgEnd = prof?.package_start && prof.package_weeks ? new Date(prof.package_start).getTime() + prof.package_weeks * 7 * 86_400_000 : 0;
    if (prof?.coached && pkgEnd < Date.now()) await admin.from('profiles').update({ coached: false }).eq('id', user);
  }
  if (p.kind === 'hima' && !active) {
    // expired or refunded: end the package on its last day, unless another Hima package is still running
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
      const weeks = Math.max(0, Math.ceil((end - new Date(prof.package_start).getTime()) / (7 * 86_400_000)));
      await admin.from('profiles').update({ package_weeks: weeks }).eq('id', user);
    }
  }
  return { ok: true, active, kind: p.kind, product: tx.productId, expires_at: row.expires_at };
}

async function decodeTx(jws: string): Promise<Tx | null> {
  for (const v of await verifiers()) {
    try {
      return (await v.verifyAndDecodeTransaction(jws)) as Tx;
    } catch {
      // try the other environment
    }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const body = await req.json().catch(() => ({}));

  // Apple's server notification
  if (body.signedPayload) {
    for (const v of await verifiers()) {
      try {
        const n = await v.verifyAndDecodeNotification(body.signedPayload);
        const info = n.data?.signedTransactionInfo ? await v.verifyAndDecodeTransaction(n.data.signedTransactionInfo) : null;
        const renewal = n.data?.signedRenewalInfo ? await v.verifyAndDecodeRenewalInfo(n.data.signedRenewalInfo) : null;
        const r = info ? await apply(info as Tx, null, renewal ? renewal.autoRenewStatus === 1 : null) : { ok: true };
        // a save that failed on our side answers 500 so Apple sends the notification again later
        if (!r.ok && r.error === 'save') return json({ error: 'save' }, 500);
        return json({ ok: true });
      } catch {
        // try the other environment
      }
    }
    return json({ error: 'bad_signature' }, 400);
  }

  // the app, after a purchase or a restore
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who } = await db().auth.getUser(token);
  if (!who?.user) return json({ error: 'not_signed_in' }, 401);
  if (typeof body.jws !== 'string') return json({ error: 'jws' }, 400);
  const tx = await decodeTx(body.jws);
  if (!tx) return json({ error: 'bad_signature' }, 400);
  return json(await apply(tx, who.user.id, null));
});
