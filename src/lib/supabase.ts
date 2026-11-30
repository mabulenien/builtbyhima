// The app's connection to its backend (Supabase: logins, plans, check-ins, photos).
// The URL and publishable key are meant to be in the app; row-level security on
// the server decides what each signed-in person may read or change.
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

export const SUPABASE_URL = 'https://hsfirgbhkzzfxeabxmsq.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_NweaOOWZVvq9U_za5cYXAg_13qb8uiK';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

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
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body ?? {}),
    });
    const json = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data: json } : { ok: false, error: json.error ?? 'failed' };
  } catch {
    return { ok: false, error: 'offline' };
  }
}
