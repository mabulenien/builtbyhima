// Swaps inside one meal: "chicken, fish or beef" is one food with two swaps, not three foods.
// The meal keeps its foods (each with its swaps), and every combination is saved as one of the meal's
// `options`, so the Food tab, the watch and the community read a swap like any other dish of a meal.
// `mealSwap` stays an index into that list; option 0 is the meal as planned.

import { type Food, amountText, macros } from './foods';
import type { Meal } from './sample';

export type SwapItem = { id: string; qty: number };
export type MealItem = SwapItem & { /** eaten in place of this food, when the person picks it */ alts?: SwapItem[] };

/** Swaps for one food, and combinations for one meal. */
export const MAX_ALTS = 4;
const MAX_COMBOS = 64;

export const choicesOf = (it: MealItem): SwapItem[] => [{ id: it.id, qty: it.qty }, ...(it.alts ?? [])];
export const hasSwaps = (foods?: MealItem[]) => !!foods?.some((f) => f.alts?.length);
export const comboCount = (foods: MealItem[]) => foods.reduce((a, f) => a * (1 + (f.alts?.length ?? 0)), 1);
export const fits = (foods: MealItem[]) => comboCount(foods) <= MAX_COMBOS && foods.every((f) => (f.alts?.length ?? 0) <= MAX_ALTS);

/** Which choice of each food an option index means, and back. */
export function picksOf(foods: MealItem[], index: number): number[] {
  let left = Math.max(0, index);
  return foods.map((f) => {
    const size = 1 + (f.alts?.length ?? 0);
    const p = left % size;
    left = Math.floor(left / size);
    return p;
  });
}
export function indexOf(foods: MealItem[], picks: number[]): number {
  let mul = 1;
  let out = 0;
  foods.forEach((f, i) => {
    out += (picks[i] ?? 0) * mul;
    mul *= 1 + (f.alts?.length ?? 0);
  });
  return out;
}

/** About the same as `qty` of `from`: the same protein for a protein food, else the same calories. */
export function sameAs(from: Food, qty: number, to: Food): number {
  const a = macros(from, qty);
  const one = macros(to, 1);
  const by = from.cat === 'protein' && to.cat === 'protein' && one.protein > 0 ? 'protein' : 'kcal';
  if (!one[by] || !a[by]) return to.serving;
  const v = a[by] / one[by];
  return to.unit === 'pc' ? Math.min(30, Math.max(0.5, Math.round(v * 2) / 2)) : Math.min(1000, Math.max(10, Math.round(v / 10) * 10));
}

const short = (s: string) => s.replace(/\s*\(.*?\)/g, '').trim();

/** Every version of a meal, the planned one first. Nothing when no food has a swap. */
export function swapOptions(foods: MealItem[], name: { en: string; ar: string }, food: (id: string) => Food | undefined): Meal['options'] {
  if (!hasSwaps(foods) || !fits(foods)) return undefined;
  return Array.from({ length: comboCount(foods) }, (_, index) => {
    const picks = picksOf(foods, index);
    const list = foods.map((f, i) => choicesOf(f)[picks[i]]);
    const changed = list.filter((_x, i) => picks[i] > 0);
    const t = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    for (const x of list) {
      const m = macros(food(x.id)!, x.qty);
      t.kcal += m.kcal;
      t.protein += m.protein;
      t.carbs += m.carbs;
      t.fat += m.fat;
    }
    const line = (l: 'en' | 'ar') => list.map((x) => `${amountText(food(x.id)!, x.qty, l)} ${food(x.id)![l]}`).join(' · ');
    const title = (l: 'en' | 'ar') => (changed.length ? `${name[l]} · ${changed.map((x) => short(food(x.id)![l])).join(l === 'ar' ? '، ' : ', ')}` : name[l]);
    return { days: [], en: title('en'), ar: title('ar'), kcal: Math.round(t.kcal), protein: Math.round(t.protein), carbs: Math.round(t.carbs), fat: Math.round(t.fat), itemsEn: line('en'), itemsAr: line('ar') };
  });
}
