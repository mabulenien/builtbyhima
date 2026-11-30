// The calorie and macro suggestion for people who coach themselves.
// Mifflin-St Jeor for the resting need, an activity factor from the training days,
// then the goal moves it down or up. The person can always change the result.

export type Target = 'lose' | 'keep' | 'gain';
export type Pace = 'easy' | 'normal' | 'fast';

export type Need = { kcal: number; protein: number; carbs: number; fat: number; maintain: number };

const round = (v: number, to: number) => Math.round(v / to) * to;

/** Carbs fill what is left after protein and fat. */
export function macrosFor(kcal: number, weightKg: number, target: Target): { protein: number; carbs: number; fat: number } {
  const protein = round(weightKg * (target === 'lose' ? 2.2 : 2), 5);
  const fat = Math.max(round(weightKg * 0.8, 5), round((kcal * 0.2) / 9, 5));
  const carbs = Math.max(50, round((kcal - protein * 4 - fat * 9) / 4, 5));
  return { protein, carbs, fat };
}

export function needs(p: { sex: 'male' | 'female'; weightKg: number; heightCm: number; age: number; trainingDays: number; target: Target; pace: Pace }): Need {
  const rest = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);
  // desk life + the training days: 0 days 1.3 … 6 days 1.7
  const activity = 1.3 + Math.min(6, Math.max(0, p.trainingDays)) * 0.067;
  const maintain = round(rest * activity, 10);
  const change = p.target === 'keep' ? 0 : p.target === 'lose' ? { easy: -0.1, normal: -0.2, fast: -0.25 }[p.pace] : { easy: 0.05, normal: 0.1, fast: 0.15 }[p.pace];
  // never suggest a crash diet
  const floor = p.sex === 'male' ? 1500 : 1200;
  const kcal = Math.max(floor, round(maintain * (1 + change), 10));
  return { kcal, maintain, ...macrosFor(kcal, p.weightKg, p.target) };
}
