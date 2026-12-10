// "Make it up" (رجّعها): the person says they slipped today, picks (or spins for) one make-up,
// and it is applied to tomorrow by itself. Kept on the phone (app state `makeups`).
//
// Safety rules (agreed with the owner):
// - carbs are cut by 25% at most, protein never changes, calories never go under a safe floor
// - no calorie cut two days in a row (a carbs make-up is not offered when today already had one)
// - fasting / Ramadan: no carbs cut and no extra cardio (steps, no sweets or the missed workout only)
// - goal "build muscle": no carbs cut

export type SlipKind = 'workout' | 'food' | 'both';
export type MakeUpPick = 'cardio' | 'carbs' | 'steps' | 'sweets' | 'redo';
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
export const PICKS: Record<MakeUpPick, { emoji: string; title: Text; desc: Text; today: Text; todayD: Text }> = {
  cardio: {
    emoji: '🏃',
    title: { en: `+${CARDIO_EXTRA} min cardio`, ar: `\u2066+${CARDIO_EXTRA}\u2069 دقيقة كارديو` },
    desc: { en: 'Added to tomorrow’s cardio. A fast walk or incline is enough.', ar: 'تُضاف إلى كارديو الغد. مشي سريع أو مشي على ميل يكفي.' },
    todayD: { en: 'Already added to today’s cardio. A fast walk or incline is enough.', ar: 'أُضيفت إلى كارديو اليوم. مشي سريع أو مشي على ميل يكفي.' },
    today: { en: `Today: +${CARDIO_EXTRA} min cardio`, ar: `اليوم: \u2066+${CARDIO_EXTRA}\u2069 دقيقة كارديو` },
  },
  carbs: {
    emoji: '🍞',
    title: { en: 'Carbs −25%', ar: 'النشويات \u2066−25%\u2069' },
    desc: { en: 'Tomorrow: ¾ of the rice, bread or pasta in each meal. Protein stays the same.', ar: 'غدًا: ثلاثة أرباع الأرز أو الخبز أو المعكرونة في كل وجبة. البروتين كما هو.' },
    todayD: { en: '¾ of the rice, bread or pasta in each meal. Protein stays the same.', ar: 'ثلاثة أرباع الأرز أو الخبز أو المعكرونة في كل وجبة. البروتين كما هو.' },
    today: { en: 'Today: carbs −25%', ar: 'اليوم: النشويات \u2066−25%\u2069' },
  },
  steps: {
    emoji: '👟',
    title: { en: `+${STEPS_EXTRA.toLocaleString('en-US')} steps`, ar: `\u2066+${STEPS_EXTRA.toLocaleString('en-US')}\u2069 خطوة` },
    desc: { en: 'On top of your usual day. A 30–40 minute walk does it.', ar: 'فوق خطواتك المعتادة. مشي 30–40 دقيقة يكفي.' },
    todayD: { en: 'On top of your usual day. A 30–40 minute walk does it.', ar: 'فوق خطواتك المعتادة. مشي 30–40 دقيقة يكفي.' },
    today: { en: `Today: +${STEPS_EXTRA.toLocaleString('en-US')} steps`, ar: `اليوم: \u2066+${STEPS_EXTRA.toLocaleString('en-US')}\u2069 خطوة` },
  },
  sweets: {
    emoji: '🍫',
    title: { en: '48 h no sweets', ar: '48 ساعة بلا حلويات' },
    desc: { en: 'No sweets or snacks tomorrow and the day after. Fruit is fine.', ar: 'بلا حلويات ولا سناكات غدًا وبعد غد. الفاكهة مسموحة.' },
    todayD: { en: 'Today and tomorrow. Fruit is fine.', ar: 'اليوم وغدًا. الفاكهة مسموحة.' },
    today: { en: 'No sweets or snacks (48 h)', ar: 'بلا حلويات ولا سناكات لمدة 48 ساعة' },
  },
  redo: {
    emoji: '🔁',
    title: { en: 'The missed workout comes back', ar: 'التمرين الفائت يعود' },
    desc: { en: 'A short version tomorrow: its first 3 exercises.', ar: 'نسخة قصيرة غدًا: أول 3 تمارين منه.' },
    todayD: { en: 'A short version: its first 3 exercises.', ar: 'نسخة قصيرة: أول 3 تمارين منه.' },
    today: { en: 'Today: your missed workout (short)', ar: 'اليوم: تمرينك الفائت (نسخة قصيرة)' },
  },
};

export const SLIPS: Record<SlipKind, { emoji: string; title: Text }> = {
  workout: { emoji: '🏋️', title: { en: 'Skipped my workout', ar: 'فاتني التمرين' } },
  food: { emoji: '🍔', title: { en: 'Ate off plan', ar: 'أكلت خارج الخطة' } },
  both: { emoji: '😅', title: { en: 'Both', ar: 'الاثنان' } },
};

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
    slip === 'workout' ? ['redo', 'cardio', 'steps'] : slip === 'food' ? ['cardio', 'carbs', 'steps', 'sweets'] : ['cardio', 'carbs', 'steps', 'sweets', 'redo'];
  return base.filter((p) => {
    if (p === 'redo' && !ctx.canRedo) return false;
    if (p === 'carbs' && (ctx.fasting || ctx.goal === 'muscle' || ctx.carbsToday)) return false;
    if (p === 'cardio' && ctx.fasting) return false;
    return true;
  });
}

/** The make-up that applies on `day`: the one set for it, or a "no sweets" from the day before (48 h). */
export function makeUpOn(list: MakeUp[] | undefined, day: string): MakeUp | null {
  const l = list ?? [];
  return l.find((m) => m.day === day) ?? l.find((m) => m.pick === 'sweets' && addDays(m.day, 1) === day) ?? null;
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
