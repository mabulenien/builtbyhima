// Apple In-App Purchase for the two packages (Coach yourself, 1-on-1 with Hima).
// expo-iap is loaded lazily: builds before 13 don't have it, and the app must still run there.
// Every purchase is checked by our `iap` edge function (Apple's signature + the buyer's account)
// before the store is told it is done.
import { Platform } from 'react-native';

import { supabase } from './supabase';

export const SKU = {
  selfMonthly: 'com.builtbyhima.app.self.monthly',
  selfYearly: 'com.builtbyhima.app.self.yearly',
  hima1: 'com.builtbyhima.app.hima.1m',
  hima3: 'com.builtbyhima.app.hima.3m',
  hima6: 'com.builtbyhima.app.hima.6m',
} as const;
export const ALL_SKUS = Object.values(SKU);

type Iap = typeof import('expo-iap');
let mod: Iap | null | undefined;
function iap(): Iap | null {
  if (mod !== undefined) return mod;
  if (Platform.OS !== 'ios') return (mod = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('expo-iap') as Iap;
  } catch {
    mod = null;
  }
  return mod;
}

export const iapAvailable = () => !!iap();

let connected: Promise<boolean> | null = null;
function connect() {
  const m = iap();
  if (!m) return Promise.resolve(false);
  if (!connected) connected = m.initConnection().then(() => true, () => ((connected = null), false));
  return connected;
}

export type StorePrice = { id: string; price: string };
/** Prices in the buyer's own currency, from the App Store. */
export async function storePrices(): Promise<Record<string, string>> {
  const m = iap();
  if (!m || !(await connect())) return {};
  try {
    const list = (await m.fetchProducts({ skus: [...ALL_SKUS], type: 'subs' })) ?? [];
    const out: Record<string, string> = {};
    for (const p of list as { id: string; displayPrice?: string }[]) if (p.displayPrice) out[p.id] = p.displayPrice;
    return out;
  } catch {
    return {};
  }
}

export type Verified = { ok: boolean; active?: boolean; kind?: 'self' | 'hima'; product?: string; expires_at?: string | null; error?: string };

async function verify(jws: string): Promise<Verified> {
  const { data, error } = await supabase.functions.invoke('iap', { body: { jws } });
  if (error) return { ok: false, error: 'server' };
  return data as Verified;
}

type P = { productId?: string; id?: string; purchaseToken?: string | null };
const listeners = new Set<(v: Verified) => void>();
/** Results of purchases (also renewals and unfinished ones replayed at app start). */
export function onPurchase(cb: (v: Verified) => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

let started = false;
/** Listen to the store once, at app start (signed in). */
export async function startIap() {
  const m = iap();
  if (!m || started || !(await connect())) return;
  started = true;
  m.purchaseUpdatedListener(async (p) => {
    const jws = (p as P).purchaseToken;
    if (!jws) return;
    const v = await verify(jws);
    // done for the store only when our server saved it (else Apple replays it next launch)
    // also done when it belongs to another account: our server will never take it for this one
    if (v.ok || v.error === 'other_account') await m.finishTransaction({ purchase: p, isConsumable: false }).catch(() => {});
    listeners.forEach((cb) => cb(v));
  });
  m.purchaseErrorListener((e) => {
    const code = String((e as { code?: string }).code ?? '');
    listeners.forEach((cb) => cb({ ok: false, error: /cancel/i.test(code) ? 'cancelled' : 'store' }));
  });
}

/** Opens Apple's buy sheet. The result arrives through onPurchase. */
export async function buy(sku: string, userId: string) {
  const m = iap();
  if (!m || !(await connect())) return false;
  await startIap();
  try {
    await m.requestPurchase({ request: { apple: { sku, appAccountToken: userId } }, type: 'subs' });
    return true;
  } catch {
    return false;
  }
}

/** Restore: send every purchase this Apple ID still has to our server again. */
export async function restore(): Promise<Verified[]> {
  const m = iap();
  if (!m || !(await connect())) return [];
  try {
    const list = ((await m.getAvailablePurchases()) ?? []) as P[];
    const out: Verified[] = [];
    for (const p of list) if (p.purchaseToken) out.push(await verify(p.purchaseToken));
    return out;
  } catch {
    return [];
  }
}

/** Can this Apple ID still get the 7 free days of Coach yourself? (Apple gives it once.) */
export async function trialEligible(): Promise<boolean> {
  const m = iap() as unknown as { isEligibleForIntroOfferIOS?: (group: string) => Promise<boolean> } | null;
  if (!m?.isEligibleForIntroOfferIOS || !(await connect())) return true;
  try {
    return await m.isEligibleForIntroOfferIOS('22677393');
  } catch {
    return true;
  }
}

/** Apple's own page to change or cancel the subscription. */
export async function manageSubscription() {
  const m = iap();
  if (!m) return false;
  try {
    await m.deepLinkToSubscriptions({});
    return true;
  } catch {
    return false;
  }
}
