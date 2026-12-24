// The app's connection to its backend (Supabase: logins, plans, check-ins, photos).
// The URL and publishable key are meant to be in the app; row-level security on
// the server decides what each signed-in person may read or change.
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, isAuthRetryableFetchError, type AuthChangeEvent, type Session } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

export const SUPABASE_URL = 'https://hsfirgbhkzzfxeabxmsq.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_NweaOOWZVvq9U_za5cYXAg_13qb8uiK';

/** A request that never answers (weak gym Wi-Fi) used to spin for a minute or more: give up after a while so
 * the app can say "slow connection, try again" (Dec 22). Photo and voice uploads and AI answers get longer. */
export function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
  // the AI (meal photo scan, AI chat) can take 20-60 s to answer
  const ms = /\/storage\/v1\/|\/functions\/v1\/(meal-scan|ai-coach)/.test(url) ? 90_000 : 25_000;
  const ctrl = new AbortController();
  const outer = init?.signal;
  if (outer) {
    if (outer.aborted) ctrl.abort();
    else outer.addEventListener('abort', () => ctrl.abort());
  }
  const id = setTimeout(() => ctrl.abort(), ms);
  return fetch(input, { ...init, signal: ctrl.signal }).finally(() => clearTimeout(id));
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  global: { fetch: fetchWithTimeout },
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Offline with an expired access token: the library can't refresh it (no signal), so getSession()
// and the first auth event report "no session" although the login is still saved on the phone.
// The app would then show Welcome and drop the person's unsaved sets. A login that is still in
// storage was NOT ended (a real sign-out, or a refresh token the server refused, clears storage),
// so we keep using it: requests fail offline anyway, and once there is signal the library refreshes
// it (or signs out for real, which empties storage and sends SIGNED_OUT as usual).
const STORAGE_KEY: string = (supabase.auth as unknown as { storageKey?: string }).storageKey ?? `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`;

async function storedSession(): Promise<Session | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session | null;
    return s && typeof s.access_token === 'string' && typeof s.refresh_token === 'string' && s.user?.id ? s : null;
  } catch {
    return null;
  }
}

const origGetSession = supabase.auth.getSession.bind(supabase.auth);
supabase.auth.getSession = (async () => {
  // offline the library keeps retrying the refresh for ~30 s: don't hold the app on a blank screen for that
  const slow = Symbol('slow');
  const first = await Promise.race([origGetSession(), new Promise<typeof slow>((res) => setTimeout(() => res(slow), 3000))]);
  if (first === slow) {
    const kept = await storedSession();
    if (kept) return { data: { session: kept }, error: null };
  }
  const r = first === slow ? await origGetSession() : first;
  if (r.data.session || !r.error || !isAuthRetryableFetchError(r.error)) return r;
  const kept = await storedSession();
  return kept ? { data: { session: kept }, error: null } : r;
}) as typeof supabase.auth.getSession;

const origOnAuth = supabase.auth.onAuthStateChange.bind(supabase.auth);
supabase.auth.onAuthStateChange = ((cb: (event: AuthChangeEvent, session: Session | null) => void | Promise<void>) =>
  origOnAuth(async (event, session) => {
    // only the first event of a listener: SIGNED_OUT always clears storage first, so it passes through
    if (event === 'INITIAL_SESSION' && !session) {
      const kept = await storedSession();
      return cb(event, kept);
    }
    return cb(event, session);
  })) as typeof supabase.auth.onAuthStateChange;

// keep the login fresh only while the app is open
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (s) => {
    if (s === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** Calls one of our server functions (sign-up, delete-account). */
export async function callFunction(name: string, body: unknown, token?: string): Promise<{ ok: boolean; error?: string; data?: Record<string, unknown> }> {
  try {
    const res = await fetchWithTimeout(`${SUPABASE_URL}/functions/v1/${name}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body ?? {}),
    });
    const json = await res.json().catch(() => ({}));
    // the error answer keeps its details too (e.g. how many seconds to wait before a new code)
    return res.ok ? { ok: true, data: json } : { ok: false, error: json.error ?? 'failed', data: json };
  } catch {
    return { ok: false, error: 'offline' };
  }
}
