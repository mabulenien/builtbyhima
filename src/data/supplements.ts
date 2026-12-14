// Vitamins and supplements: what the person takes, when, and a daily reminder for each time.
// Kept on the phone. Reminders are local notifications (they work without internet).
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { restInApp } from '../state/live';

export type Supp = {
  id: string;
  name: string;
  dose: string;
  /** "08:00" style, one per reminder */
  times: string[];
  withFood: boolean;
  color: string;
  /** Arabic name and dose, for the ready-made ones */
  ar?: string;
  doseAr?: string;
};

/** Ready-made list to pick from (the person sets the dose their doctor or coach gave). */
export const PRESETS: { en: string; ar: string; dose: string; doseAr: string; time: string; withFood: boolean; color: string }[] = [
  { en: 'Vitamin D3', ar: 'فيتامين د3', dose: '1 capsule', doseAr: 'كبسولة واحدة', time: '09:00', withFood: true, color: '#F5C542' },
  { en: 'Omega-3', ar: 'أوميغا 3', dose: '2 softgels', doseAr: 'كبسولتان', time: '14:00', withFood: true, color: '#5AB8FF' },
  { en: 'Creatine', ar: 'كرياتين', dose: '5 g', doseAr: '5 جم', time: '18:00', withFood: false, color: '#D4FF3F' },
  { en: 'Whey protein', ar: 'بروتين مصل اللبن', dose: '1 scoop', doseAr: 'مغرفة واحدة', time: '18:30', withFood: false, color: '#E9E4D8' },
  { en: 'Magnesium', ar: 'مغنيسيوم', dose: '1 tablet', doseAr: 'قرص واحد', time: '22:00', withFood: false, color: '#B79CFF' },
  { en: 'Multivitamin', ar: 'فيتامينات متعددة', dose: '1 tablet', doseAr: 'قرص واحد', time: '09:00', withFood: true, color: '#FF7A3D' },
  { en: 'Zinc', ar: 'زنك', dose: '1 tablet', doseAr: 'قرص واحد', time: '21:00', withFood: true, color: '#9FB3C8' },
  { en: 'Vitamin B12', ar: 'فيتامين ب12', dose: '1 tablet', doseAr: 'قرص واحد', time: '09:00', withFood: false, color: '#FF5A8A' },
  { en: 'Iron', ar: 'حديد', dose: '1 tablet', doseAr: 'قرص واحد', time: '11:00', withFood: false, color: '#C0504D' },
  { en: 'Vitamin C', ar: 'فيتامين سي', dose: '1 tablet', doseAr: 'قرص واحد', time: '11:00', withFood: true, color: '#FFB347' },
  { en: 'Electrolytes', ar: 'أملاح معدنية', dose: '1 sachet', doseAr: 'كيس واحد', time: '17:30', withFood: false, color: '#4FD1C5' },
  { en: 'Pre-workout', ar: 'مكمّل ما قبل التمرين', dose: '1 scoop', doseAr: 'مغرفة واحدة', time: '17:30', withFood: false, color: '#FF5A5A' },
];

type Saved = { items: Supp[]; taken: Record<string, string[]>; reminders: boolean };
const KEY = 'bbh:supps';
const today = () => new Date().toDateString();

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async (n) =>
      // rest over with the app open: the app's own chime plays (src/state/live.ts), no banner on top of the workout
      restInApp(n.request.identifier)
        ? { shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }
        : { shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false },
  });
}

// new people start with an empty list and add their own
const sample: Saved = {
  items: [
  ],
  taken: {},
  reminders: true,
};

/** Supplement reminders are now scheduled with all other reminders (src/components/Reminders.tsx, 'rem:supp:'
 *  ids, sent to the watch too so they ring there at the same second). Here: drop the old daily 'supp:' ones
 *  and tell the reminders to plan again. */
const changed = new Set<() => void>();
export function onSuppsChanged(fn: () => void): () => void {
  changed.add(fn);
  return () => {
    changed.delete(fn);
  };
}
/** What the reminders need: the saved list (null = nothing saved yet). */
export async function loadSupps(): Promise<{ items: Supp[]; reminders: boolean } | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}
async function reschedule(_s: Saved, _words?: unknown) {
  if (Platform.OS === 'web') return;
  const all = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(all.filter((x) => x.identifier.startsWith('supp:')).map((x) => Notifications.cancelScheduledNotificationAsync(x.identifier)));
  changed.forEach((fn) => fn());
}

// Notification permission (Apple): never asked at launch or right after sign-up. Only at a useful
// moment the person chose: turning a reminder on, the soft "Turn on reminders?" card, or after the
// first finished workout. Until it is allowed, reminders are simply not scheduled (no prompt).
const allowedListeners = new Set<() => void>();

/** Called when notifications become allowed (so reminders and the push token are set up then). */
export function onNotificationsAllowed(fn: () => void): () => void {
  allowedListeners.add(fn);
  return () => {
    allowedListeners.delete(fn);
  };
}

/** Allowed already? Never shows the system prompt. */
export async function notificationsAllowed(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync().catch(() => null);
  return !!cur?.granted;
}

/** 'undetermined' = never asked yet (the only time the system prompt can still show). */
export async function notificationStatus(): Promise<'granted' | 'denied' | 'undetermined' | 'none'> {
  if (Platform.OS === 'web') return 'none';
  const cur = await Notifications.getPermissionsAsync().catch(() => null);
  if (!cur) return 'none';
  if (cur.granted) return 'granted';
  return cur.canAskAgain ? 'undetermined' : 'denied';
}

/** Ask for notifications. Call only from something the person tapped (or after their first workout). */
export async function askNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync().catch(() => null);
  if (cur?.granted) return true;
  if (cur && !cur.canAskAgain) return false;
  const r = await Notifications.requestPermissionsAsync().catch(() => null);
  if (r?.granted) allowedListeners.forEach((fn) => fn());
  return !!r?.granted;
}

export function useSupplements(words: { title: string; ar: boolean; body: (n: string, d: string, food: boolean) => string }) {
  const [s, setS] = useState<Saved | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => setS(raw ? (JSON.parse(raw) as Saved) : sample))
      .catch(() => setS(sample));
  }, []);
  const save = useCallback(
    (next: Saved, schedule = false) => {
      setS(next);
      AsyncStorage.setItem(KEY, JSON.stringify(next))
        .catch(() => {})
        .then(() => {
          if (schedule) reschedule(next, words);
        });
    },
    [words],
  );
  // notifications allowed later (a reminder switched on elsewhere): schedule the supplement reminders then
  useEffect(() => {
    if (!s) return;
    return onNotificationsAllowed(() => reschedule(s, words));
  }, [s, words]);
  const state = s ?? sample;
  const doneToday = state.taken[today()] ?? [];
  const doses = state.items.flatMap((it) => it.times.map((t) => ({ key: `${it.id}@${t}`, time: t, item: it }))).sort((a, b) => a.time.localeCompare(b.time));
  return {
    ready: !!s,
    items: state.items,
    reminders: state.reminders,
    doses,
    done: doneToday,
    toggle: (key: string) => {
      const day = today();
      const cur = state.taken[day] ?? [];
      // keep only today's ticks
      save({ ...state, taken: { [day]: cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key] } });
    },
    add: (it: Supp) => save({ ...state, items: [...state.items, it] }, true),
    update: (it: Supp) => save({ ...state, items: state.items.map((x) => (x.id === it.id ? it : x)) }, true),
    remove: (id: string) => save({ ...state, items: state.items.filter((x) => x.id !== id) }, true),
    setReminders: (on: boolean) => save({ ...state, reminders: on }, true),
  };
}
