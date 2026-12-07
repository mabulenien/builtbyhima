// Steps and active calories from the phone's health store:
//  · iPhone: Apple Health (this includes everything the Apple Watch records)
//  · Android: Health Connect (Samsung Health, Google Fit, Fitbit, Garmin… write into it)
// These need the real app build (TestFlight / store). In Expo Go and the browser the native
// part is missing, so everything here answers "not available" instead of crashing.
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

/** Ask the person for read access to steps and active calories. */
export async function connectHealth(): Promise<HealthState> {
  try {
    const k = hk();
    if (k) {
      if (!(await k.isHealthDataAvailable())) return 'unavailable';
      await k.requestAuthorization({ toRead: ['HKQuantityTypeIdentifierStepCount', 'HKQuantityTypeIdentifierActiveEnergyBurned'] });
      // Apple never says if reading was refused; an empty result is the only sign.
      return 'ready';
    }
    const c = hc();
    if (c) {
      if (!(await c.initialize())) return 'unavailable';
      const got = await c.requestPermission([
        { accessType: 'read', recordType: 'Steps' },
        { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
      ]);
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
        const filter = { date: { startDate: start, endDate: end } };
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

/** Week shown before the real build (browser / Expo Go): clearly a sample. */
export function sampleWeek(): DayActivity[] {
  const steps = [7420, 9810, 6230, 11240, 8890, 10460, 6120];
  const kcal = [410, 560, 330, 640, 495, 600, 350];
  return steps.map((s, i) => ({ day: ymd(midnight(6 - i)), steps: s, kcal: kcal[i] }));
}
