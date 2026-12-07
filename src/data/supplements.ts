// Vitamins and supplements: what the person takes, when, and a daily reminder for each time.
// Kept on the phone. Reminders are local notifications (they work without internet).
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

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
  { en: 'Creatine', ar: 'كرياتين', dose: '5 g', doseAr: '5 غ', time: '18:00', withFood: false, color: '#D4FF3F' },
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
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

const sample: Saved = {
  items: [
    { id: 'd3', name: 'Vitamin D3', ar: 'فيتامين د3', doseAr: 'كبسولة واحدة', dose: '1 capsule', times: ['09:00'], withFood: true, color: '#F5C542' },
    { id: 'o3', name: 'Omega-3', ar: 'أوميغا 3', doseAr: 'كبسولتان', dose: '2 softgels', times: ['14:00'], withFood: true, color: '#5AB8FF' },
    { id: 'cr', name: 'Creatine', ar: 'كرياتين', doseAr: '5 غ', dose: '5 g', times: ['18:00'], withFood: false, color: '#D4FF3F' },
    { id: 'mg', name: 'Magnesium', ar: 'مغنيسيوم', doseAr: 'قرص واحد', dose: '1 tablet', times: ['22:00'], withFood: false, color: '#B79CFF' },
  ],
  taken: {},
  reminders: true,
};

/** Cancel our old reminders and schedule one daily reminder per supplement time. */
async function reschedule(s: Saved, words: { title: string; ar: boolean; body: (n: string, d: string, food: boolean) => string }) {
  if (Platform.OS === 'web') return;
  const all = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(all.filter((x) => x.identifier.startsWith('supp:')).map((x) => Notifications.cancelScheduledNotificationAsync(x.identifier)));
  if (!s.reminders) return;
  for (const it of s.items)
    for (const t of it.times) {
      const [h, m] = t.split(':').map(Number);
      await Notifications.scheduleNotificationAsync({
        identifier: `supp:${it.id}:${t}`,
        content: { title: words.title, body: words.ar ? words.body(it.ar ?? it.name, it.doseAr ?? it.dose, it.withFood) : words.body(it.name, it.dose, it.withFood), data: { url: '/supplements' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: h, minute: m },
      }).catch(() => {});
    }
}

export async function askNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const r = await Notifications.requestPermissionsAsync();
  return r.granted;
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
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      if (schedule) reschedule(next, words);
    },
    [words],
  );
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
