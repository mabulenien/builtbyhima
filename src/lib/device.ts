// One account = one phone, and one free week per person.
//
// Every install gets an id kept in the iPhone Keychain / Android Keystore (it stays even when
// the app is deleted and installed again on iPhone). On iPhone it is joined with Apple's
// "vendor id", on Android with the Android id, so a fresh account on the same phone is spotted.
//
// Sign in on a new phone -> that phone becomes the account's phone and the old one is signed
// out the next time it opens (or within a minute if it is open).
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { supabase } from './supabase';

const KEY = 'bbh_device_id';
let cached: string | null = null;

function uuid() {
  const r = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${r()}${r()}-${r()}-4${r().slice(1)}-${r()}-${r()}${r()}${r()}`;
}

/** This phone's id (stable across sign-outs and, on iPhone, across reinstalls). */
export async function deviceId(): Promise<string> {
  if (cached) return cached;
  let own: string | null = null;
  try {
    own = Platform.OS === 'web' ? await AsyncStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY);
  } catch {
    own = null;
  }
  if (!own) {
    own = uuid();
    try {
      if (Platform.OS === 'web') await AsyncStorage.setItem(KEY, own);
      else await SecureStore.setItemAsync(KEY, own, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
    } catch {
      // keep the id for this run at least
    }
  }
  let hw: string | null = null;
  try {
    if (Platform.OS === 'ios') hw = await Application.getIosIdForVendorAsync();
    else if (Platform.OS === 'android') hw = Application.getAndroidId();
  } catch {
    hw = null;
  }
  cached = hw ? `${Platform.OS}:${hw}` : `${Platform.OS}:${own}`;
  return cached;
}

/** The App Review demo account; Apple reviewers use several devices, so the one-phone rule is off for it. */
export const REVIEW_EMAILS = ['bbhreview.app@gmail.com', 'appreview@builtbyhima.app'];

/** Accounts the one-phone rule does not apply to: the coach (phone + MacBook together) and the review account. */
async function exempt(): Promise<boolean> {
  const user = (await supabase.auth.getSession()).data.session?.user;
  if (!user) return false;
  const email = (user.email ?? '').trim().toLowerCase();
  if (email && REVIEW_EMAILS.includes(email)) return true;
  if (roleCache?.uid === user.id) return roleCache.coach;
  const { data: me, error } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  const coach = me?.role === 'coach';
  if (!error && me) roleCache = { uid: user.id, coach };
  return coach;
}
let roleCache: { uid: string; coach: boolean } | null = null;

/** Right after a sign-in: make this phone the account's only phone and end the other logins. */
export async function claimThisDevice() {
  // the coach uses the phone and the MacBook at the same time, and App Review uses several devices:
  // never end their other logins
  if (await exempt()) return;
  const id = await deviceId();
  const ok = await supabase.rpc('claim_device', { p_device: id, p_platform: Platform.OS }).then(
    (r) => !r.error,
    () => false,
  );
  // only after the claim saved: end every other login of this account (their tokens stop refreshing)
  if (ok) await supabase.auth.signOut({ scope: 'others' }).catch(() => {});
}

/**
 * Is this still the account's phone? 'other' = the account was opened on another phone since.
 * A login from before this rule (no phone saved yet) claims this phone.
 */
export async function checkThisDevice(): Promise<'ok' | 'other' | 'offline'> {
  // the coach and the App Review demo account are never signed out for using another device
  if (await exempt().catch(() => false)) return 'ok';
  const id = await deviceId();
  const { data, error } = await supabase.from('account_devices').select('device_id').maybeSingle();
  if (error) return 'offline';
  if (!data) {
    const ok = await supabase.rpc('claim_device', { p_device: id, p_platform: Platform.OS }).then(
      (r) => !r.error,
      () => false,
    );
    return ok ? 'ok' : 'offline';
  }
  return data.device_id === id ? 'ok' : 'other';
}

/** Start the free week. Refused when this phone or this email already had one. */
export async function startTrial(): Promise<{ ok: boolean; endsAt?: string; error?: string }> {
  const id = await deviceId();
  const { data, error } = await supabase.rpc('start_trial', { p_device: id });
  if (error) return { ok: false, error: 'offline' };
  const r = data as { ok: boolean; ends_at?: string; error?: string };
  return { ok: r.ok, endsAt: r.ends_at, error: r.error ?? undefined };
}
