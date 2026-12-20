// Steps and active calories from the phone's health store:
//  · iPhone: Apple Health (this includes everything the Apple Watch records)
//  · Android: Health Connect (Samsung Health, Google Fit, Fitbit, Garmin… write into it)
// These need the real app build (TestFlight / store). In Expo Go and the browser the native
// part is missing, so everything here answers "not available" instead of crashing.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { supabase } from './supabase';

export type DayActivity = { day: string; steps: number; kcal: number };
export type HealthState = 'ready' | 'unavailable' | 'denied';

const DAY = 86400000;
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const midnight = (k: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return new Date(d.getTime() - k * DAY);
};

/* eslint-disable @typescript-eslint/no-require-imports */
function hk(): typeof import('@kingstinct/react-native-healthkit') | null {
  if (Platform.OS !== 'ios') return null;
  try {
    return require('@kingstinct/react-native-healthkit');
  } catch {
    return null;
  }
}
function hc(): typeof import('react-native-health-connect') | null {
  if (Platform.OS !== 'android') return null;
  try {
    return require('react-native-health-connect');
  } catch {
    return null;
  }
}
/* eslint-enable @typescript-eslint/no-require-imports */

/** Is there a health store we can read on this phone (in this build)? */
export async function healthAvailable(): Promise<boolean> {
  try {
    const k = hk();
    if (k) return await k.isHealthDataAvailable();
    const c = hc();
    if (c) return await c.initialize();
  } catch {
    return false;
  }
  return false;
}

// Everything the app reads, asked for in ONE request (owner, Dec 20: "it asks many times, ask once"). Apple
// shows its sheet again whenever a request names a type it hasn't asked about yet, so every screen uses
// this same list, and once it was asked on this phone the app never asks again by itself.
const IOS_READ = [
  'HKQuantityTypeIdentifierStepCount',
  'HKQuantityTypeIdentifierActiveEnergyBurned',
  // "Today's body": sleep, resting heart rate, heart rate variability, exercise minutes
  'HKCategoryTypeIdentifierSleepAnalysis',
  'HKQuantityTypeIdentifierRestingHeartRate',
  'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
  'HKQuantityTypeIdentifierAppleExerciseTime',
  // the Body page: watch workouts
  'HKWorkoutTypeIdentifier',
] as const;
export const HEALTH_ASKED = 'bbh:health-asked-all';

/** Was the one full health request already made on this phone? */
export async function healthAsked(): Promise<boolean> {
  return (await AsyncStorage.getItem(HEALTH_ASKED).catch(() => null)) === '1';
}

/** Ask the person for read access to steps, calories, sleep, heart and workouts (one request for everything). */
export async function connectHealth(): Promise<HealthState> {
  try {
    const k = hk();
    if (k) {
      if (!(await k.isHealthDataAvailable())) return 'unavailable';
      await k.requestAuthorization({ toRead: [...IOS_READ] } as never);
      await AsyncStorage.setItem(HEALTH_ASKED, '1').catch(() => {});
      // Apple never says if reading was refused; an empty result is the only sign.
      return 'ready';
    }
    const c = hc();
    if (c) {
      if (!(await c.initialize())) return 'unavailable';
      const got = await c.requestPermission([
        { accessType: 'read', recordType: 'Steps' },
        { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
        { accessType: 'read', recordType: 'SleepSession' },
        { accessType: 'read', recordType: 'RestingHeartRate' },
        { accessType: 'read', recordType: 'HeartRateVariabilityRmssd' },
      ]);
      await AsyncStorage.setItem(HEALTH_ASKED, '1').catch(() => {});
      return got.length ? 'ready' : 'denied';
    }
  } catch {
    return 'unavailable';
  }
  return 'unavailable';
}

/** Steps and active kcal for each of the last `days` days (today last). */
export async function readActivity(days = 7): Promise<DayActivity[] | null> {
  const out: DayActivity[] = [];
  try {
    const k = hk();
    const c = hc();
    if (!k && !c) return null;
    if (c && !(await c.initialize())) return null;
    for (let i = days - 1; i >= 0; i--) {
      const start = midnight(i);
      const end = i === 0 ? new Date() : midnight(i - 1);
      let steps = 0;
      let kcal = 0;
      if (k) {
        // strictStartDate: a sample that began before midnight belongs to the day before, so no
        // minutes or calories are counted on two days. The statistics query (cumulativeSum) merges the
        // sources itself - the Watch and the iPhone both count steps, but each step only once, with the
        // Watch first in Apple's default source order - so nothing is added twice.
        const filter = { date: { startDate: start, endDate: end, strictStartDate: true } };
        const s = await k.queryStatisticsForQuantity('HKQuantityTypeIdentifierStepCount', ['cumulativeSum'], { filter, unit: 'count' });
        const e = await k.queryStatisticsForQuantity('HKQuantityTypeIdentifierActiveEnergyBurned', ['cumulativeSum'], { filter, unit: 'kcal' });
        steps = s.sumQuantity?.quantity ?? 0;
        kcal = e.sumQuantity?.quantity ?? 0;
      } else if (c) {
        const timeRangeFilter = { operator: 'between' as const, startTime: start.toISOString(), endTime: end.toISOString() };
        const s = await c.aggregateRecord({ recordType: 'Steps', timeRangeFilter });
        const e = await c.aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter });
        steps = s.COUNT_TOTAL ?? 0;
        kcal = e.ACTIVE_CALORIES_TOTAL?.inKilocalories ?? 0;
      }
      out.push({ day: ymd(start), steps: Math.round(steps), kcal: Math.round(kcal) });
    }
    return out;
  } catch {
    return null;
  }
}

/** Save the daily totals so the coach and (if allowed) the leaderboard can see them. */
export async function syncActivity(uid: string, days: DayActivity[]) {
  const source = Platform.OS === 'ios' ? 'apple_health' : 'health_connect';
  const rows = days.flatMap((d) => {
    const start_at = new Date(`${d.day}T00:00:00`).toISOString();
    return [
      { client_id: uid, kind: 'steps', value: d.steps, unit: 'count', start_at, source },
      { client_id: uid, kind: 'active_kcal', value: d.kcal, unit: 'kcal', start_at, source },
    ];
  });
  await supabase.from('health_samples').upsert(rows, { onConflict: 'client_id,kind,start_at,source' }).then(
    () => {},
    () => {},
  );
}

/**
 * Save last nights' sleep, resting heart rate and HRV (from the watch or ring) so Hima sees the
 * client's recovery. Only days with a number are sent; HealthKit reads never ask for permission.
 */
export async function syncBody(uid: string, days = 8) {
  const h = await readBodyHistory(days).catch(() => null);
  if (!h) return;
  const source = Platform.OS === 'ios' ? 'apple_health' : 'health_connect';
  const rows = h.days.flatMap((d) => {
    const start_at = new Date(`${d.day}T00:00:00`).toISOString();
    const out: { client_id: string; kind: string; value: number; unit: string; start_at: string; source: string }[] = [];
    if (d.sleep.total > 0) out.push({ client_id: uid, kind: 'sleep_min', value: Math.round(d.sleep.total), unit: 'min', start_at, source });
    if (d.restingHr > 0) out.push({ client_id: uid, kind: 'resting_hr', value: d.restingHr, unit: 'bpm', start_at, source });
    if (d.hrv > 0) out.push({ client_id: uid, kind: 'hrv', value: d.hrv, unit: 'ms', start_at, source });
    return out;
  });
  if (!rows.length) return;
  await supabase.from('health_samples').upsert(rows, { onConflict: 'client_id,kind,start_at,source' }).then(
    () => {},
    () => {},
  );
}

/** Week shown before the real build (browser / Expo Go): clearly a sample. */
export function sampleWeek(): DayActivity[] {
  const steps = [7420, 9810, 6230, 11240, 8890, 10460, 6120];
  const kcal = [410, 560, 330, 640, 495, 600, 350];
  return steps.map((s, i) => ({ day: ymd(midnight(6 - i)), steps: s, kcal: kcal[i] }));
}

/** Last night and this morning, from every watch or ring that writes to the phone's health store. */
export type TodayBody = {
  /** minutes asleep last night (0 = unknown) */
  sleepMin: number;
  /** resting heart rate today (0 = unknown) and the 7-day average */
  restingHr: number;
  restingHrAvg: number;
  /** heart rate variability (ms) today and the 7-day average (0 = unknown) */
  hrv: number;
  hrvAvg: number;
  exerciseMin: number;
};

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export async function readTodayBody(): Promise<TodayBody | null> {
  try {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const k = hk() as any;
    const c = hc() as any;
    if (!k && !c) return null;
    const now = new Date();
    const today = midnight(0);
    const week = midnight(7);
    // last night: from 6 PM yesterday until now
    const night = new Date(today.getTime() - 6 * 3600000);
    const out: TodayBody = { sleepMin: 0, restingHr: 0, restingHrAvg: 0, hrv: 0, hrvAvg: 0, exerciseMin: 0 };
    if (k) {
      const sleep = await k.queryCategorySamples('HKCategoryTypeIdentifierSleepAnalysis', { limit: 0, filter: { date: { startDate: night, endDate: now } } });
      // 1 asleep, 3 core, 4 deep, 5 REM (0 in bed and 2 awake don't count); several sources overlap, so merge the times
      const spans = (sleep as any[])
        .filter((x) => [1, 3, 4, 5].includes(Number(x.value)))
        .map((x) => [new Date(x.startDate).getTime(), new Date(x.endDate).getTime()] as [number, number])
        .sort((a, b) => a[0] - b[0]);
      let total = 0;
      let cur: [number, number] | null = null;
      for (const sp of spans) {
        if (cur && sp[0] <= cur[1]) cur[1] = Math.max(cur[1], sp[1]);
        else {
          if (cur) total += cur[1] - cur[0];
          cur = [sp[0], sp[1]];
        }
      }
      if (cur) total += cur[1] - cur[0];
      out.sleepMin = Math.round(total / 60000);
      const rhr = await k.queryQuantitySamples('HKQuantityTypeIdentifierRestingHeartRate', { limit: 0, unit: 'count/min', filter: { date: { startDate: week, endDate: now } } });
      const rv = (rhr as any[]).map((x) => ({ t: new Date(x.startDate).getTime(), v: Number(x.quantity) }));
      const rToday = rv.filter((x) => x.t >= today.getTime());
      out.restingHr = Math.round(avg(rToday.map((x) => x.v)));
      out.restingHrAvg = Math.round(avg(rv.filter((x) => x.t < today.getTime()).map((x) => x.v)));
      const hrv = await k.queryQuantitySamples('HKQuantityTypeIdentifierHeartRateVariabilitySDNN', { limit: 0, unit: 'ms', filter: { date: { startDate: week, endDate: now } } });
      const hv = (hrv as any[]).map((x) => ({ t: new Date(x.startDate).getTime(), v: Number(x.quantity) }));
      out.hrv = Math.round(avg(hv.filter((x) => x.t >= night.getTime()).map((x) => x.v)));
      out.hrvAvg = Math.round(avg(hv.filter((x) => x.t < night.getTime()).map((x) => x.v)));
      const ex = await k.queryStatisticsForQuantity('HKQuantityTypeIdentifierAppleExerciseTime', ['cumulativeSum'], { filter: { date: { startDate: today, endDate: now, strictStartDate: true } }, unit: 'min' });
      out.exerciseMin = Math.round(ex?.sumQuantity?.quantity ?? 0);
    } else if (c) {
      if (!(await c.initialize())) return null;
      const range = (a: Date, b: Date) => ({ operator: 'between', startTime: a.toISOString(), endTime: b.toISOString() });
      const sl = await c.readRecords('SleepSession', { timeRangeFilter: range(night, now) });
      out.sleepMin = Math.round(
        (sl?.records ?? []).reduce((a: number, r: any) => a + (Date.parse(r.endTime) - Date.parse(r.startTime)), 0) / 60000,
      );
      const rh = await c.readRecords('RestingHeartRate', { timeRangeFilter: range(week, now) });
      const rv = (rh?.records ?? []).map((r: any) => ({ t: Date.parse(r.time), v: Number(r.beatsPerMinute) }));
      out.restingHr = Math.round(avg(rv.filter((x: any) => x.t >= today.getTime()).map((x: any) => x.v)));
      out.restingHrAvg = Math.round(avg(rv.filter((x: any) => x.t < today.getTime()).map((x: any) => x.v)));
      const hr = await c.readRecords('HeartRateVariabilityRmssd', { timeRangeFilter: range(week, now) });
      const hv = (hr?.records ?? []).map((r: any) => ({ t: Date.parse(r.time), v: Number(r.heartRateVariabilityMillis) }));
      out.hrv = Math.round(avg(hv.filter((x: any) => x.t >= night.getTime()).map((x: any) => x.v)));
      out.hrvAvg = Math.round(avg(hv.filter((x: any) => x.t < night.getTime()).map((x: any) => x.v)));
    }
    /* eslint-enable @typescript-eslint/no-explicit-any */
    return out;
  } catch {
    return null;
  }
}

/** One plain line from the numbers: train hard, train normally, or go easier. */
export function readiness(b: TodayBody): 'push' | 'normal' | 'easy' | 'unknown' {
  const hasAny = b.sleepMin > 0 || b.hrv > 0 || b.restingHr > 0;
  if (!hasAny) return 'unknown';
  let score = 0;
  if (b.sleepMin > 0) score += b.sleepMin >= 450 ? 1 : b.sleepMin < 360 ? -2 : 0;
  if (b.hrv > 0 && b.hrvAvg > 0) score += b.hrv >= b.hrvAvg * 1.05 ? 1 : b.hrv < b.hrvAvg * 0.85 ? -2 : 0;
  if (b.restingHr > 0 && b.restingHrAvg > 0) score += b.restingHr <= b.restingHrAvg - 2 ? 1 : b.restingHr >= b.restingHrAvg + 5 ? -2 : 0;
  return score >= 2 ? 'push' : score <= -2 ? 'easy' : 'normal';
}

/** One day on the "Today's body" page (0 = no data that day). */
export type BodyDay = {
  day: string;
  steps: number;
  kcal: number;
  exerciseMin: number;
  restingHr: number;
  hrv: number;
  /** the night that ended this morning, in minutes */
  sleep: { total: number; deep: number; core: number; rem: number; awake: number };
};
export type WatchWorkout = { kind: number; start: string; min: number; kcal: number };
export type BodyHistory = { days: BodyDay[]; workouts: WatchWorkout[]; sources: string[] };

/** Merge overlapping time spans (several watches and the phone write the same night) and add them up, in minutes. */
function spanMinutes(spans: [number, number][]) {
  const s = [...spans].sort((a, b) => a[0] - b[0]);
  let total = 0;
  let cur: [number, number] | null = null;
  for (const sp of s) {
    if (cur && sp[0] <= cur[1]) cur[1] = Math.max(cur[1], sp[1]);
    else {
      if (cur) total += cur[1] - cur[0];
      cur = [sp[0], sp[1]];
    }
  }
  if (cur) total += cur[1] - cur[0];
  return Math.round(total / 60000);
}

/** The last `days` days (today last) of everything the "Today's body" page shows. */
export async function readBodyHistory(days: number): Promise<BodyHistory | null> {
  // browser tests only: a sample history can be put on the page
  const test = Platform.OS === 'web' ? (globalThis as { __bodySample?: (n: number) => BodyHistory }).__bodySample : undefined;
  if (test) return test(days);
  try {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const k = hk() as any;
    const c = hc() as any;
    if (!k && !c) return null;
    const now = new Date();
    const first = midnight(days - 1);
    const out: BodyDay[] = [];
    for (let i = days - 1; i >= 0; i--)
      out.push({ day: ymd(midnight(i)), steps: 0, kcal: 0, exerciseMin: 0, restingHr: 0, hrv: 0, sleep: { total: 0, deep: 0, core: 0, rem: 0, awake: 0 } });
    const at = new Map(out.map((d) => [d.day, d]));
    const sources = new Set<string>();
    const workouts: WatchWorkout[] = [];
    if (k) {
      const filter = { date: { startDate: first, endDate: now } };
      const coll = async (id: string, stat: 'cumulativeSum' | 'discreteAverage', unit: string, put: (d: BodyDay, v: number) => void) => {
        try {
          const rows = await k.queryStatisticsCollectionForQuantity(id, [stat], first, { day: 1 }, { filter, unit });
          for (const r of rows as any[]) {
            const d = r.startDate && at.get(ymd(new Date(r.startDate)));
            const q = stat === 'cumulativeSum' ? r.sumQuantity?.quantity : r.averageQuantity?.quantity;
            if (d && q) put(d, Math.round(Number(q)));
            for (const s of r.sources ?? []) if (s?.name) sources.add(String(s.name));
          }
        } catch {
          // that kind of data not allowed or not there
        }
      };
      await coll('HKQuantityTypeIdentifierStepCount', 'cumulativeSum', 'count', (d, v) => (d.steps = v));
      await coll('HKQuantityTypeIdentifierActiveEnergyBurned', 'cumulativeSum', 'kcal', (d, v) => (d.kcal = v));
      await coll('HKQuantityTypeIdentifierAppleExerciseTime', 'cumulativeSum', 'min', (d, v) => (d.exerciseMin = v));
      await coll('HKQuantityTypeIdentifierRestingHeartRate', 'discreteAverage', 'count/min', (d, v) => (d.restingHr = v));
      await coll('HKQuantityTypeIdentifierHeartRateVariabilitySDNN', 'discreteAverage', 'ms', (d, v) => (d.hrv = v));
      try {
        // nights: from 6 PM the evening before the first day; a night counts for the morning it ends
        const sl = await k.queryCategorySamples('HKCategoryTypeIdentifierSleepAnalysis', { limit: 0, filter: { date: { startDate: new Date(first.getTime() - 6 * 3600000), endDate: now } } });
        const nights = new Map<string, Record<number, [number, number][]>>();
        for (const x of sl as any[]) {
          const a = new Date(x.startDate).getTime();
          const b = new Date(x.endDate).getTime();
          const key = ymd(new Date(a + 12 * 3600000));
          if (!at.has(key)) continue;
          const v = Number(x.value);
          const n = nights.get(key) ?? {};
          (n[v] ??= []).push([a, b]);
          nights.set(key, n);
          const src = x.sourceRevision?.source?.name;
          if (src) sources.add(String(src));
        }
        for (const [key, n] of nights) {
          const d = at.get(key)!;
          // 3 core, 4 deep, 5 REM, 2 awake; 1 = asleep with no stages (older watches, phone, rings)
          const deep = spanMinutes(n[4] ?? []);
          const core = spanMinutes(n[3] ?? []);
          const rem = spanMinutes(n[5] ?? []);
          const staged = deep + core + rem;
          d.sleep = { total: staged || spanMinutes(n[1] ?? []), deep, core, rem, awake: spanMinutes(n[2] ?? []) };
        }
      } catch {
        // sleep not allowed
      }
      try {
        const ws = await k.queryWorkoutSamples({ limit: 12, ascending: false, filter: { date: { startDate: first, endDate: now } } });
        for (const w of ws as any[]) {
          const sec = Number(w.duration?.quantity ?? 0);
          workouts.push({ kind: Number(w.workoutActivityType), start: new Date(w.startDate).toISOString(), min: Math.round(sec / 60), kcal: Math.round(Number(w.totalEnergyBurned?.quantity ?? 0)) });
        }
      } catch {
        // workouts not allowed yet
      }
    } else if (c) {
      if (!(await c.initialize())) return null;
      const range = (a: Date, b: Date) => ({ operator: 'between', startTime: a.toISOString(), endTime: b.toISOString() });
      for (const d of out) {
        const a = new Date(`${d.day}T00:00:00`);
        const b = new Date(a.getTime() + 86400000);
        try {
          const s = await c.aggregateRecord({ recordType: 'Steps', timeRangeFilter: range(a, b) });
          const e = await c.aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter: range(a, b) });
          d.steps = Math.round(s.COUNT_TOTAL ?? 0);
          d.kcal = Math.round(e.ACTIVE_CALORIES_TOTAL?.inKilocalories ?? 0);
        } catch {
          // not allowed
        }
      }
      const all = range(new Date(first.getTime() - 6 * 3600000), now);
      const avgBy = (recs: any[], t: (r: any) => number, v: (r: any) => number, put: (d: BodyDay, x: number) => void) => {
        const g = new Map<string, number[]>();
        for (const r of recs) {
          const key = ymd(new Date(t(r)));
          g.set(key, [...(g.get(key) ?? []), v(r)]);
        }
        for (const [key, xs] of g) {
          const d = at.get(key);
          if (d) put(d, Math.round(avg(xs)));
        }
      };
      try {
        const rh = await c.readRecords('RestingHeartRate', { timeRangeFilter: all });
        avgBy(rh?.records ?? [], (r) => Date.parse(r.time), (r) => Number(r.beatsPerMinute), (d, x) => (d.restingHr = x));
        const hv = await c.readRecords('HeartRateVariabilityRmssd', { timeRangeFilter: all });
        avgBy(hv?.records ?? [], (r) => Date.parse(r.time), (r) => Number(r.heartRateVariabilityMillis), (d, x) => (d.hrv = x));
        const sl = await c.readRecords('SleepSession', { timeRangeFilter: all });
        for (const r of sl?.records ?? []) {
          const a = Date.parse(r.startTime);
          const d = at.get(ymd(new Date(a + 12 * 3600000)));
          if (d) d.sleep.total += Math.round((Date.parse(r.endTime) - a) / 60000);
        }
      } catch {
        // not allowed
      }
    }
    /* eslint-enable @typescript-eslint/no-explicit-any */
    return { days: out, workouts, sources: [...sources] };
  } catch {
    return null;
  }
}

/** The Body page: asks only if this phone never had the one full request (people who connected before it). */
export async function askBodyPage() {
  try {
    if (!hk() || (await healthAsked())) return;
    await connectHealth();
  } catch {
    // ignore
  }
}
