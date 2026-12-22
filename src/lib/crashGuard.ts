// Crash guard (Dec 22). Two jobs:
// 1. Keep the app open when a small piece of code fails outside a screen (a timer, a button, a message from the
//    watch). In a release build React Native closes the whole app on such an error; here it is written down
//    instead and the app carries on. Errors in the first seconds after opening, or many in a row, still go to
//    the normal handler, so a broken update can still be rolled back by expo-updates.
// 2. Write every error down (on the phone, last 30) and send it to the server table app_errors when signed in,
//    so the next "it crashed" can be traced to the exact screen and line.
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const KEY = 'bbh:crashlog';
type Entry = { at: string; where: string; msg: string; stack: string; sent?: boolean };

export function logCrash(e: unknown, where = 'js') {
  const err = e as Error;
  const entry: Entry = {
    at: new Date().toISOString(),
    where,
    msg: String(err?.message ?? e).slice(0, 500),
    stack: String(err?.stack ?? '').slice(0, 3000),
  };
  AsyncStorage.getItem(KEY)
    .then((raw) => {
      let list: Entry[] = [];
      try {
        list = raw ? (JSON.parse(raw) as Entry[]) : [];
      } catch {
        list = [];
      }
      return AsyncStorage.setItem(KEY, JSON.stringify([...list, entry].slice(-30)));
    })
    .then(() => flushCrashes())
    .catch(() => {});
}

let flushing = false;
/** Send errors not sent yet (needs a login; the table only accepts the signed-in user's own rows). */
export async function flushCrashes() {
  if (flushing) return;
  flushing = true;
  try {
    // loaded late: this file runs before the rest of the app
    const { supabase } = await import('./supabase');
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user.id;
    if (!uid) return;
    const raw = await AsyncStorage.getItem(KEY);
    const list: Entry[] = raw ? JSON.parse(raw) : [];
    const todo = list.filter((x) => !x.sent);
    if (!todo.length) return;
    const version = `${Constants.expoConfig?.version ?? '?'} (${Constants.expoConfig?.ios?.buildNumber ?? '?'})`;
    const { error } = await supabase.from('app_errors').insert(
      todo.map((x) => ({ user_id: uid, at: x.at, place: x.where, message: x.msg, stack: x.stack, app_version: version, os: `${Platform.OS} ${Platform.Version}` })),
    );
    if (error) return;
    await AsyncStorage.setItem(KEY, JSON.stringify(list.map((x) => ({ ...x, sent: true }))));
  } catch {
    // try again next time
  } finally {
    flushing = false;
  }
}

type Handler = (e: Error, isFatal?: boolean) => void;
const EU = (globalThis as { ErrorUtils?: { getGlobalHandler: () => Handler; setGlobalHandler: (h: Handler) => void } }).ErrorUtils;
const started = Date.now();
let recent: number[] = [];
if (EU && !__DEV__) {
  const prev = EU.getGlobalHandler();
  EU.setGlobalHandler((e, isFatal) => {
    try {
      logCrash(e, isFatal ? 'fatal' : 'soft');
    } catch {
      // never fail here
    }
    const now = Date.now();
    recent = [...recent.filter((t) => now - t < 10_000), now];
    // while opening, or a storm of errors: let the normal handler act (a broken update gets rolled back)
    if (now - started < 8000 || recent.length > 5) prev(e, isFatal);
  });
}
