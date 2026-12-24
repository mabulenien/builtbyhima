// BBH AI's on-phone brain (Dec 24, owner: "an AI built inside the app itself, nothing outside").
// Step 1, works on every phone: a library of Hima's expert answers (library.ts), matched to the question
// and filled in with the person's own day (their name, plan, meals left, workout, missed days).
// Step 2, in the next App Store build: a small AI model on the phone (Gemma 4) reads the best cards and
// writes the answer in its own words; the cards stay its source of truth. Nothing leaves the phone.

export type Lang = 'en' | 'ar';

/** The person's day, as AiCoach's useToday() builds it. Every field can be missing. */
export type Day = {
  name?: string;
  sex?: string;
  age?: number;
  weightKg?: number;
  startWeightKg?: number;
  goalWeightKg?: number;
  goal?: string;
  plan?: {
    kcal?: number;
    proteinG?: number;
    carbsG?: number;
    fatG?: number;
    waterMl?: number;
    meals?: { name: string; kcal: number; proteinG: number; items?: string; eaten: boolean }[];
  };
  eatenSoFar?: { kcal: number; proteinG: number };
  waterSoFarMl?: number;
  workoutToday?: {
    rest?: boolean;
    cardio?: string;
    name?: string;
    minutes?: number;
    exercises?: string[];
    finished?: boolean;
  };
  trainingDaysInARow?: number;
  missedDaysNow?: number;
  daysSinceLastWorkout?: number;
  workoutsDone?: number;
  lastCheckin?: { weightKg?: number; waistCm?: number };
  fastingMode?: boolean;
  hour?: number;
};

export type Action =
  | 'makeup'
  | 'quick_add'
  | 'water'
  | 'today_workout'
  | 'cardio'
  | 'build_workout'
  | 'build_meals'
  | 'swap_food'
  | 'checkin'
  | 'progress'
  | 'supplements'
  | 'hima';

/** Helpers a card uses to speak to this person in this language. */
export type Ctx = {
  d: Day;
  lang: Lang;
  ar: boolean;
  female: boolean;
  /** pick the masculine or feminine Arabic form */
  g: (m: string, f: string) => string;
  /** ", Omar" / " يا عمر" or nothing */
  hi: string;
  kcalLeft: number | null;
  proteinLeft: number | null;
  mealsLeft: { name: string; kcal: number; proteinG: number; items?: string }[];
  floor: number;
  /** the question as typed */
  q: string;
};

export type Card = {
  id: string;
  /** what the card is about, for the phone AI later and for tests */
  topic: string;
  /** checked first, and wins any tie (urgent safety) */
  safety?: boolean;
  /** words and phrases that point to this card, English and Arabic, already normalized-friendly; [phrase, weight] or phrase (weight 1) */
  kw: (string | [string, number])[];
  /** if any of these appear, this card does not apply */
  not?: string[];
  answer: (c: Ctx) => string;
  actions?: Action[] | ((c: Ctx) => Action[]);
  /** follow-up questions to offer as chips: [en, ar] */
  next?: [string, string][];
};

/** Lowercase, drop Arabic diacritics and tatweel, unify letter shapes, keep letters and digits. */
export function norm(s: string): string {
  return ` ${s
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x)))
    .replace(/[’'`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `;
}

export const isArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

export function makeCtx(q: string, d: Day, lang: Lang): Ctx {
  const ar = lang === 'ar';
  // no sex on the profile: an Arabic question often says it ("أنا تعبانة", "ملتزمة", "حاسة")
  const female = d.sex ? d.sex === 'female' : /(تعبانه|تعبانة|ملتزمه|ملتزمة|حاسه|حاسة|قادره|قادرة|جعانه|جعانة|جوعانه|جوعانة|متعبه|متعبة|حامل|زعلانه|زعلانة|مرهقه|مرهقة|متوتره|متوترة|مسافره|مسافرة|كسلانه|كسلانة)/.test(q);
  const plan = d.plan ?? {};
  const mealsLeft = (plan.meals ?? []).filter((m) => !m.eaten);
  const kcalLeft = plan.kcal != null && d.eatenSoFar ? Math.max(0, plan.kcal - d.eatenSoFar.kcal) : null;
  const proteinLeft = plan.proteinG != null && d.eatenSoFar ? Math.max(0, plan.proteinG - d.eatenSoFar.proteinG) : null;
  return {
    d,
    lang,
    ar,
    female,
    g: (m, f) => (female ? f : m),
    hi: d.name ? (ar ? ` يا ${d.name}` : `, ${d.name}`) : '',
    kcalLeft,
    proteinLeft,
    mealsLeft,
    floor: female ? 1200 : 1500,
    q,
  };
}

/** Score every card against the question; best first. */
export function rank(cards: Card[], q: string): { card: Card; score: number }[] {
  const t = norm(q);
  const out: { card: Card; score: number }[] = [];
  for (const card of cards) {
    if (card.not?.some((w) => t.includes(norm(w)))) continue;
    let score = 0;
    for (const k of card.kw) {
      const [w, wt] = typeof k === 'string' ? [k, 1] : k;
      const n = norm(w);
      // whole-word match for short words, substring for phrases (Arabic words take prefixes like ال / و / ب)
      const w0 = n.trim();
      const hit =
        w0.length <= 3
          ? t.includes(n) || (/[\u0600-\u06FF]/.test(w0) && (t.includes(` ال${w0} `) || t.includes(` و${w0} `) || t.includes(` بال${w0} `)))
          : t.includes(w0);
      if (hit) score += wt;
    }
    if (score > 0) out.push({ card, score: score + (card.safety ? 100 : 0) });
  }
  return out.sort((x, y) => y.score - x.score);
}

export const n0 = (x: number) => String(Math.round(x));
