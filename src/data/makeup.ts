// "Make it up" (رجّعها): the person says they slipped today, picks (or spins for) one make-up,
// and it is applied to tomorrow by itself. Kept on the phone (app state `makeups`).
//
// Safety rules (agreed with the owner):
// - carbs are cut by 25% at most, protein never changes, calories never go under a safe floor
// - no calorie cut two days in a row (a carbs make-up is not offered when today already had one)
// - fasting / Ramadan: no carbs cut and no extra cardio
// - goal "build muscle": no carbs cut

export type SlipKind = 'workout' | 'food' | 'both';
export type MakeUpPick = 'cardio' | 'carbs' | 'steps' | 'sets' | 'redo';
export type MakeUp = {
  id: string;
  /** the day they slipped (yyyy-mm-dd) */
  made: string;
  /** the day the make-up is for (the next day) */
  day: string;
  slip: SlipKind;
  pick: MakeUpPick;
  /** picked by the wheel ("Hima's choice") */
  spun?: boolean;
  /** the missed workout, for "redo" */
  redo?: { id: string; en: string; ar: string };
  /** the person said they did it */
  done?: boolean;
};

export const CARDIO_EXTRA = 30;
export const STEPS_EXTRA = 4000;
export const CARB_CUT = 0.25;

type Text = { en: string; ar: string };
type IconKey = 'heart' | 'food' | 'steps' | 'train' | 'refresh' | 'flag';
export const PICKS: Record<MakeUpPick, { icon: IconKey; title: Text; desc: Text; today: Text; todayD: Text }> = {
  cardio: {
    icon: 'heart',
    title: { en: `+${CARDIO_EXTRA} min cardio`, ar: `\u2066+${CARDIO_EXTRA}\u2069 دقيقة كارديو` },
    desc: { en: 'Added to tomorrow’s workout. A fast walk or incline is enough.', ar: 'تُضاف إلى تمرين الغد. مشي سريع أو مشي على ميل يكفي.' },
    today: { en: `+${CARDIO_EXTRA} min cardio today`, ar: `\u2066+${CARDIO_EXTRA}\u2069 دقيقة كارديو اليوم` },
    todayD: { en: 'Already added to today’s workout.', ar: 'أُضيفت إلى تمرين اليوم.' },
  },
  carbs: {
    icon: 'food',
    title: { en: 'Carbs −25%', ar: 'النشويات \u2066−25%\u2069' },
    desc: { en: 'Tomorrow’s rice, bread, oats and pasta are cut by a quarter. Protein stays the same.', ar: 'يقلّ أرز الغد وخبزه وشوفانه ومعكرونته بمقدار الربع. البروتين كما هو.' },
    today: { en: 'Carbs −25% today', ar: 'النشويات \u2066−25%\u2069 اليوم' },
    todayD: { en: 'Today’s meals are already adjusted. Protein stays the same.', ar: 'وجبات اليوم معدّلة. البروتين كما هو.' },
  },
  steps: {
    icon: 'steps',
    title: { en: `+${STEPS_EXTRA.toLocaleString('en-US')} steps`, ar: `\u2066+${STEPS_EXTRA.toLocaleString('en-US')}\u2069 خطوة` },
    desc: { en: 'On top of your usual day. A 30–40 minute walk does it.', ar: 'فوق خطواتك المعتادة. مشي 30–40 دقيقة يكفي.' },
    today: { en: `+${STEPS_EXTRA.toLocaleString('en-US')} steps today`, ar: `\u2066+${STEPS_EXTRA.toLocaleString('en-US')}\u2069 خطوة اليوم` },
    todayD: { en: 'On top of your usual day. A 30–40 minute walk does it.', ar: 'فوق خطواتك المعتادة. مشي 30–40 دقيقة يكفي.' },
  },
  sets: {
    icon: 'train',
    title: { en: '+1 set on every exercise', ar: 'مجموعة إضافية لكل تمرين' },
    desc: { en: 'Tomorrow’s workout gets one more set on each exercise.', ar: 'يزيد تمرين الغد مجموعة واحدة في كل تمرين.' },
    today: { en: '+1 set on every exercise today', ar: 'مجموعة إضافية لكل تمرين اليوم' },
    todayD: { en: 'Already added to today’s workout.', ar: 'أُضيفت إلى تمرين اليوم.' },
  },
  redo: {
    icon: 'refresh',
    title: { en: 'The missed workout comes back', ar: 'التمرين الفائت يعود' },
    desc: { en: 'Tomorrow you do the workout you missed, short version: its first 3 exercises.', ar: 'غدًا تؤدي التمرين الذي فاتك بنسخة قصيرة: أول 3 تمارين منه.' },
    today: { en: 'Your missed workout today', ar: 'تمرينك الفائت اليوم' },
    todayD: { en: 'Short version: its first 3 exercises.', ar: 'نسخة قصيرة: أول 3 تمارين منه.' },
  },
};

export const SLIPS: Record<SlipKind, { icon: IconKey; title: Text }> = {
  workout: { icon: 'train', title: { en: 'Skipped my workout', ar: 'فاتني التمرين' } },
  food: { icon: 'food', title: { en: 'Ate off plan', ar: 'أكلت خارج الخطة' } },
  both: { icon: 'flag', title: { en: 'Both', ar: 'الاثنان' } },
};

/** Saved make-ups this version knows (an older pick that was removed is dropped). */
export const validMakeUps = (l: MakeUp[] | undefined) => (l ?? []).filter((m) => m && m.pick in PICKS);

export const ymdOf = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
export const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T12:00:00`);
  d.setDate(d.getDate() + n);
  return ymdOf(d);
};

/** The make-ups that may be offered for this slip, safest first. */
export function allowedPicks(
  slip: SlipKind,
  ctx: { fasting: boolean; goal: 'fat' | 'muscle' | 'fit'; carbsToday: boolean; canRedo: boolean },
): MakeUpPick[] {
  const base: MakeUpPick[] =
    slip === 'workout' ? ['redo', 'sets', 'cardio', 'steps'] : slip === 'food' ? ['carbs', 'cardio', 'steps'] : ['cardio', 'carbs', 'sets', 'steps', 'redo'];
  return base.filter((p) => {
    if (p === 'redo' && !ctx.canRedo) return false;
    if (p === 'carbs' && (ctx.fasting || ctx.goal === 'muscle' || ctx.carbsToday)) return false;
    if (p === 'cardio' && ctx.fasting) return false;
    return true;
  });
}

/** The make-up that applies on `day`. */
export function makeUpOn(list: MakeUp[] | undefined, day: string): MakeUp | null {
  return validMakeUps(list).find((m) => m.day === day) ?? null;
}

/** Lowest daily calories a carbs cut may bring the plan to. */
export const kcalFloor = (sex: 'male' | 'female') => (sex === 'male' ? 1500 : 1200);

/** The meal plan's targets with tomorrow's carbs cut applied (protein and fat unchanged, never under the floor). */
export function cutCarbs<T extends { kcal: number; carbs: number }>(m: T, sex: 'male' | 'female'): T {
  const room = Math.max(0, m.kcal - kcalFloor(sex));
  const cutG = Math.min(m.carbs * CARB_CUT, room / 4);
  if (cutG <= 0) return m;
  return { ...m, carbs: Math.round(m.carbs - cutG), kcal: Math.round(m.kcal - cutG * 4) };
}

/** Steps to reach on a steps make-up: their usual day (7-day average, at least 6,000) + 4,000, to the nearest 500. */
export const stepsTarget = (avg: number) => Math.round((Math.max(6000, avg) + STEPS_EXTRA) / 500) * 500;

// ---- carbs cut on the real meals ----
const EN_CARB = '(?:brown |white |basmati |wholegrain |whole-grain |cooked |boiled |baked |sweet )?(?:rice|basmati|pasta|spaghetti|oats|oatmeal|bread|toast|potato(?:es)?|couscous|bulgur|freekeh|quinoa|noodles|cereal|granola|tortilla|wrap|pita)';
const AR_CARB = '(?:أرز|الأرز|معكرونة|مكرونة|شوفان|خبز|توست|بطاطس|بطاطا|كسكس|برغل|فريكة|كينوا|نودلز|جرانولا|تورتيلا)';
const round5 = (x: number) => Math.max(5, Math.round(x / 5) * 5);
const half = (x: number, lang: 'en' | 'ar') => {
  const v = Math.max(0.5, Math.round(x * 2) / 2);
  const whole = Math.floor(v);
  if (lang === 'ar') return v % 1 ? (whole ? `${whole} ونصف` : 'نصف') : String(v);
  return v % 1 ? `${whole || ''}½` : String(v);
};

/** The plate's carb foods with amounts cut by `f` (0.25 = a quarter less). Other foods stay as they are. */
export function cutCarbText(s: string, f: number, lang: 'en' | 'ar'): string {
  if (!s || f <= 0) return s;
  const k = 1 - f;
  if (lang === 'en') {
    return s
      .replace(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(g|ml)(\\s+(?:[a-z-]+\\s){0,2}?${EN_CARB})`, 'gi'), (_m, n, u, rest) => `${round5(Number(n) * k)} ${u}${rest}`)
      .replace(new RegExp(`(\\d+)\\s+(slices?)(\\s+(?:of\\s+)?(?:[a-z]+\\s)?(?:bread|toast))`, 'gi'), (_m, n, _u, rest) => `${half(Number(n) * k, 'en')} slices${rest}`)
      .split(' · ')
      .map((seg) => (!/\d|½|¾/.test(seg) && new RegExp(EN_CARB, 'i').test(seg) ? `¾ portion of ${seg}` : seg))
      .join(' · ');
  }
  return s
    .replace(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(جم|مل)(\\s+(?:\\S+\\s){0,1}?${AR_CARB})`, 'g'), (_m, n, u, rest) => `${round5(Number(n) * k)} ${u}${rest}`)
    .replace(/شريحتا(\s+)(توست|خبز)/g, (_m, sp, w) => `شريحة ونصف${sp}${w}`)
    .replace(new RegExp(`(\\d+)\\s+(شرائح|شريحة)(\\s+(?:${AR_CARB}))`, 'g'), (_m, n, _u, rest) => `${half(Number(n) * k, 'ar')} شريحة${rest}`)
    .split(' · ')
    .map((seg) => (!/\d|½|¾|ونصف|نصف/.test(seg) && new RegExp(`^${AR_CARB}`).test(seg) ? `ثلاثة أرباع حصة ${seg}` : seg))
    .join(' · ');
}

type Dish = { kcal: number; carbs: number; itemsEn: string; itemsAr: string };
/** One dish with its carbs cut by `f`: grams of carbs, calories and the written amounts. */
export function cutDish<T extends Dish>(d: T, f: number): T {
  if (f <= 0) return d;
  const g = d.carbs * f;
  return { ...d, carbs: Math.round(d.carbs - g), kcal: Math.round(d.kcal - g * 4), itemsEn: cutCarbText(d.itemsEn, f, 'en'), itemsAr: cutCarbText(d.itemsAr, f, 'ar') };
}

/** The day's plan with the carbs cut applied to the targets AND to every meal (never under the calorie floor). */
export function cutPlan<P extends { kcal: number; carbs: number; meals: Dish[] }>(p: P, sex: 'male' | 'female'): P & { carbCut: number } {
  const t = cutCarbs(p, sex);
  const f = p.carbs > 0 ? (p.carbs - t.carbs) / p.carbs : 0;
  return { ...t, meals: p.meals.map((m) => cutDish(m, f)), carbCut: f };
}
