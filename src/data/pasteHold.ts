// A pasted plan on its way from "Paste my plan" (src/app/build/paste.tsx) to the builder that opens next.
// The builder takes it once when it opens; nothing here is saved anywhere.

import type { MealItem } from './foodSwap';
import type { PlanDay } from './plan';

export type PastedMeal = { en: string; ar: string; foods: MealItem[] };

const hold: { days: PlanDay[] | null; meals: PastedMeal[] | null; kcal: number | null } = { days: null, meals: null, kcal: null };

export function putPastedWorkout(days: PlanDay[]) {
  hold.days = days;
}
export function putPastedMeals(meals: PastedMeal[], kcal: number | null) {
  hold.meals = meals;
  hold.kcal = kcal;
}
/** The pasted week, once: the builder that asked for it starts from it. */
export function takePastedWorkout(): PlanDay[] | null {
  const d = hold.days;
  hold.days = null;
  return d;
}
export function takePastedMeals(): { meals: PastedMeal[]; kcal: number | null } | null {
  const m = hold.meals;
  const kcal = hold.kcal;
  hold.meals = null;
  hold.kcal = null;
  return m ? { meals: m, kcal } : null;
}
