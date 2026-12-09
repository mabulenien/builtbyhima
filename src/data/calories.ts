// The calorie and macro suggestion for people who coach themselves.
// Mifflin-St Jeor for the resting need, an activity factor from the training days,
// then the goal moves it down or up. The person can always change the result.

export type Target = 'lose' | 'keep' | 'gain';
export type Pace = 'easy' | 'normal' | 'fast';

export type Need = { kcal: number; protein: number; carbs: number; fat: number; maintain: number };

const round = (v: number, to: number) => Math.round(v / to) * to;

/** Never fewer carbs than this (g), so protein and fat never eat the whole day. */
const CARB_FLOOR = 50;

/**
 * Carbs fill what is left after protein and fat.
 * Protein is based on the goal weight when losing (a heavy person does not need protein for the fat they are losing),
 * capped at 2.2 g per kg of goal weight. If protein and fat would not fit in the calories with the carb floor,
 * both are scaled down together, so protein*4 + fat*9 + carbs*4 is never more than the day's calories.
 */
export function macrosFor(kcal: number, weightKg: number, target: Target, goalKg?: number): { protein: number; carbs: number; fat: number } {
  const base = target === 'lose' && goalKg && goalKg > 0 && goalKg < weightKg ? goalKg : weightKg;
  const cap = goalKg && goalKg > 0 ? goalKg * 2.2 : Infinity;
  let protein = Math.min(base * (target === 'lose' ? 2.2 : 2), cap);
  let fat = Math.max(base * 0.8, (kcal * 0.2) / 9);
  const room = Math.max(0, kcal - CARB_FLOOR * 4);
  const used = protein * 4 + fat * 9;
  if (used > room) {
    const k = room / used;
    protein *= k;
    fat *= k;
  }
  // round down to 5 g so rounding never pushes the total over the calories
  protein = Math.floor(protein / 5) * 5;
  fat = Math.floor(fat / 5) * 5;
  const carbs = Math.max(0, Math.floor((kcal - protein * 4 - fat * 9) / 4 / 5) * 5);
  return { protein, carbs, fat };
}

export function needs(p: { sex: 'male' | 'female'; weightKg: number; heightCm: number; age: number; trainingDays: number; target: Target; pace: Pace; goalKg?: number }): Need {
  const rest = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);
  // desk life + the training days: 0 days 1.3 … 6 days 1.7
  const activity = 1.3 + Math.min(6, Math.max(0, p.trainingDays)) * 0.067;
  const maintain = round(rest * activity, 10);
  const change = p.target === 'keep' ? 0 : p.target === 'lose' ? { easy: -0.1, normal: -0.2, fast: -0.25 }[p.pace] : { easy: 0.05, normal: 0.1, fast: 0.15 }[p.pace];
  // never suggest a crash diet
  const floor = p.sex === 'male' ? 1500 : 1200;
  const kcal = Math.max(floor, round(maintain * (1 + change), 10));
  return { kcal, maintain, ...macrosFor(kcal, p.weightKg, p.target, p.goalKg) };
}

/** Recommended water a day (ml) for this weight and goal: 35 ml per kg, 10% more when losing fat
 * (helps with hunger), rounded to 100 ml, between 1.5 and 5 L. */
export function waterFor(weightKg: number, goal: string): number {
  if (!weightKg || weightKg < 30) return 3000;
  const ml = weightKg * 35 * (goal === 'fat' ? 1.1 : 1);
  return Math.min(5000, Math.max(1500, Math.round(ml / 100) * 100));
}
