// Fasting mode and Ramadan.
// Outside Ramadan the person can turn on "Fasting mode" for their own fasting days. During the month of
// Ramadan it turns on by itself and is called "Ramadan mode" (the person can still turn it off).
// In both, the day's meals become three: Iftar, a second evening meal (After Taraweeh in Ramadan),
// and Suhoor = the plan's first meal and its last meal(s) eaten together before dawn.
import type { Meal } from './sample';

/** Ramadan start and end dates (Umm al-Qura calendar). Local sightings can differ by a day. */
const RAMADAN: [string, string][] = [
  ['2026-02-18', '2026-03-19'],
  ['2027-02-08', '2027-03-08'],
  ['2028-01-28', '2028-02-25'],
  ['2029-01-16', '2029-02-13'],
  ['2030-01-05', '2030-02-03'],
  ['2030-12-26', '2031-01-23'],
  ['2031-12-16', '2032-01-13'],
  ['2032-12-04', '2033-01-02'],
  ['2033-11-23', '2033-12-22'],
  ['2034-11-12', '2034-12-11'],
  ['2035-11-01', '2035-11-30'],
  ['2036-10-21', '2036-11-18'],
  ['2037-10-10', '2037-11-08'],
];

const pad2 = (v: number) => String(v).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/**
 * The Ramadan running on this date, as its start date (used as its key), or null.
 * The night after the last fast (before noon of Eid) still counts, so Suhoor ticks aren't cut off.
 */
export function ramadanKey(now: Date = new Date()): string | null {
  const d = new Date(now);
  if (d.getHours() < 12) d.setDate(d.getDate() - 1);
  const day = ymd(d);
  const r = RAMADAN.find(([s, e]) => day >= s && day <= e);
  return r ? r[0] : null;
}

/**
 * Fasting meals: Iftar = the plan's 2nd meal, then its 3rd meal (After Taraweeh / evening),
 * then Suhoor = 1st meal + every meal after the 3rd, eaten together before dawn.
 * Calories and macros stay exactly the plan's, only the timing changes.
 */
export function fastingMeals(meals: Meal[]): Meal[] {
  const list = meals.filter(Boolean);
  if (list.length <= 1) return list;
  if (list.length === 2) return [list[1], list[0]];
  const suhoorParts = [list[0], ...list.slice(3)];
  return [list[1], list[2], suhoorParts.length === 1 ? suhoorParts[0] : merge(suhoorParts)];
}

function merge(parts: Meal[]): Meal {
  const sum = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => parts.reduce((t, m) => t + (Number(m[k]) || 0), 0);
  return {
    ...parts[0],
    id: parts.map((m) => m.id).join('+'),
    en: parts.map((m) => m.en).join(' + '),
    ar: parts.map((m) => m.ar).join(' + '),
    kcal: sum('kcal'),
    protein: sum('protein'),
    carbs: sum('carbs'),
    fat: sum('fat'),
    itemsEn: parts.map((m) => m.itemsEn).filter(Boolean).join(' · '),
    itemsAr: parts.map((m) => m.itemsAr).filter(Boolean).join(' · '),
    foods: parts.some((m) => m.foods) ? parts.flatMap((m) => m.foods ?? []) : undefined,
    options: undefined,
  };
}
