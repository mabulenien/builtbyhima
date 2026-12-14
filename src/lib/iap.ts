// Apple In-App Purchase for the two packages (Coach yourself, 1-on-1 with Hima).
// expo-iap is loaded lazily: builds before 13 don't have it, and the app must still run there.
// Every purchase is checked by our `iap` edge function (Apple's signature + the buyer's account)
// before the store is told it is done.
import AsyncStorage from '@react-native-async-storage/async-storage';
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

/** One subscription as the App Store sells it to this buyer (their currency, their price). */
export type StoreProduct = {
  id: string;
  /** e.g. "$39.99" or "39,99 €" — always show this, never a price of our own */
  displayPrice: string;
  /** the same price as a number, to work out "save x%" and "a month"; null when Apple doesn't give it */
  price: number | null;
  /** ISO currency code of the price (e.g. "USD"), null when unknown */
  currency: string | null;
  /** days free in the product's introductory offer (0 = none) */
  freeTrialDays: number;
};

const DAYS: Record<string, number> = { day: 1, week: 7, month: 30, year: 365 };
type RawOffer = { type?: string; paymentMode?: string | null; period?: { unit?: string; value?: number } | null; periodCount?: number | null };
type RawProduct = {
  id: string;
  displayPrice?: string;
  price?: number | null;
  currency?: string | null;
  subscriptionOffers?: RawOffer[] | null;
  introductoryPricePaymentModeIOS?: string;
  introductoryPriceNumberOfPeriodsIOS?: string | null;
  introductoryPriceSubscriptionPeriodIOS?: string | null;
};

/** Days free in the product's own introductory offer, read from the store (not from the group). */
function trialDays(p: RawProduct): number {
  const intro = (p.subscriptionOffers ?? []).find((o) => /intro/i.test(String(o.type ?? '')) && o.paymentMode === 'free-trial');
  if (intro?.period?.unit) return (DAYS[intro.period.unit] ?? 0) * (intro.period.value || 1) * (intro.periodCount || 1);
  if (p.introductoryPricePaymentModeIOS === 'free-trial') {
    const n = Number(p.introductoryPriceNumberOfPeriodsIOS ?? 1) || 1;
    return (DAYS[p.introductoryPriceSubscriptionPeriodIOS ?? ''] ?? 0) * n;
  }
  return 0;
}

/** The subscriptions with their real prices and intro offers, from the App Store ({} when the store can't be reached). */
export async function storeProducts(): Promise<Record<string, StoreProduct>> {
  const m = iap();
  if (!m || !(await connect())) return {};
  try {
    const list = ((await m.fetchProducts({ skus: [...ALL_SKUS], type: 'subs' })) ?? []) as unknown as RawProduct[];
    const out: Record<string, StoreProduct> = {};
    for (const p of list)
      if (p.displayPrice)
        out[p.id] = { id: p.id, displayPrice: p.displayPrice, price: typeof p.price === 'number' && p.price > 0 ? p.price : null, currency: p.currency || null, freeTrialDays: trialDays(p) };
    return out;
  } catch {
    return {};
  }
}

/** Prices in the buyer's own currency, from the App Store. */
export async function storePrices(): Promise<Record<string, string>> {
  const all = await storeProducts();
  return Object.fromEntries(Object.values(all).map((p) => [p.id, p.displayPrice]));
}

export type Verified = { ok: boolean; active?: boolean; /** the account that paid was deleted: it now belongs to this account */ reattached?: boolean; kind?: 'self' | 'hima'; product?: string; expires_at?: string | null; error?: string; /** other_account: 'apple' or a masked email of the account that holds it */ owner?: string | null };

async function verify(jws: string, move = false): Promise<Verified> {
  const { data, error } = await supabase.functions.invoke('iap', { body: move ? { jws, move: true } : { jws } });
  if (error) {
    // a clear answer from our server (e.g. other_account, bad_signature) is passed on; no answer = 'server'
    const res = (error as { context?: { status?: number; json?: () => Promise<unknown> } }).context;
    if (res?.status && res.status < 500 && typeof res.json === 'function') {
      const body = (await res.json().catch(() => null)) as { error?: string; product?: string; owner?: string | null } | null;
      if (body?.error && body.error !== 'not_signed_in') return { ok: false, error: body.error, product: body.product, owner: body.owner ?? null };
    }
    return { ok: false, error: 'server' };
  }
  return data as Verified;
}

// Purchases Apple charged but our server could not confirm yet (no signal, server down): kept on the
// phone and sent again at the next app start / sign-in, on top of Apple replaying unfinished ones.
const PENDING = 'bbh:iap-pending';
/** true when the error means "not checked yet" (worth trying again), not "refused" */
export const retryable = (v: Verified) => !v.ok && (v.error === 'server' || v.error === 'save');
async function readPending(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(PENDING);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
async function writePending(list: string[]) {
  await AsyncStorage.setItem(PENDING, JSON.stringify([...new Set(list)].slice(-10))).catch(() => {});
}
/** Send every purchase still waiting for our server again. */
export async function retryPending(): Promise<Verified[]> {
  const list = await readPending();
  if (!list.length) return [];
  const keep: string[] = [];
  const out: Verified[] = [];
  for (const jws of list) {
    const v = await verify(jws);
    if (retryable(v)) keep.push(jws);
    else out.push(v);
  }
  await writePending(keep);
  out.forEach((v) => listeners.forEach((cb) => cb(v)));
  return out;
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
  if (!m) return;
  // purchases our server could not confirm last time: try again (each sign-in / app start)
  retryPending().catch(() => {});
  if (started || !(await connect())) return;
  started = true;
  m.purchaseUpdatedListener(async (p) => {
    const jws = (p as P).purchaseToken;
    if (!jws) return;
    const v = await verify(jws);
    if (retryable(v)) await writePending([...(await readPending()), jws]);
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

/** Restore: send every purchase this Apple ID still has to our server again.
 *  move = also take over a Coach yourself subscription saved on another BBH account (it leaves that account). */
export async function restore(move = false): Promise<Verified[]> {
  const m = iap();
  if (!m || !(await connect())) return [];
  try {
    const list = ((await m.getAvailablePurchases()) ?? []) as P[];
    const out: Verified[] = [];
    for (const p of list)
      if (p.purchaseToken) {
        const v = await verify(p.purchaseToken, move && !!(p.productId ?? p.id)?.includes('.self.'));
        if (retryable(v)) await writePending([...(await readPending()), p.purchaseToken]);
        // which product it was, also when our server refused it (e.g. it belongs to another BBH account)
        out.push({ ...v, product: v.product ?? p.productId ?? p.id });
      }
    return out;
  } catch {
    return [];
  }
}

/**
 * Can this Apple ID still get the intro offer of the Coach yourself group? (Apple gives it once.)
 * Only half the answer: the paywall also needs the product itself to have a free-trial intro offer
 * (StoreProduct.freeTrialDays), so a free week is never promised that the store won't give.
 * Unknown (no store, error) = false: better to promise no trial than a wrong one.
 */
export async function trialEligible(): Promise<boolean> {
  const m = iap() as unknown as { isEligibleForIntroOfferIOS?: (group: string) => Promise<boolean> } | null;
  if (!m?.isEligibleForIntroOfferIOS || !(await connect())) return false;
  try {
    return await m.isEligibleForIntroOfferIOS('22677393');
  } catch {
    return false;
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
