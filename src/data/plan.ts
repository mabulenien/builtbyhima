// The training plan: Hima's advanced 5-day Push / Pull / Legs / Upper / Lower split.
// Seven slots: five training days and two rest days. The cycle starts today
// (slot 0) until real accounts and dates arrive with the database part.

import type { Muscle } from '../components/Mannequin';

export type Exercise = {
  id: string;
  en: string;
  ar: string;
  sets: number;
  reps: string;
  primary: Muscle;
  secondary?: Muscle;
  /** no added weight: the weight box is hidden */
  bodyweight?: boolean;
  /** rest after each set, in seconds (default 90) */
  rest?: number;
  /** how to do it: drop set, each leg, superset partner... */
  note?: { en: string; ar: string };
  last: { kg: number; reps: number }[];
};

export type PlanDay = {
  id: string;
  en: string;
  ar: string;
  minutes: number;
  /** rest day: no weights, only the cardio line */
  rest?: boolean;
  exercises: Exercise[];
  /** abs circuit, only on the days the plan sets it */
  abs: Exercise[];
  cardio: { minutes: number; en: string; ar: string };
};

const COMPOUND = 90; // 1.5 min (Hima, 30 Nov)
const ISOLATION = 90; // 1.5 min

type Opt = { secondary?: Muscle; bodyweight?: boolean; note?: { en: string; ar: string } };

/** One exercise. `kg` and the low end of the rep range make the sample "last time" rows. */
function ex(id: string, en: string, ar: string, sets: number, reps: string, primary: Muscle, kg: number, rest: number, o: Opt = {}): Exercise {
  const low = parseInt(reps, 10) || 10;
  return { id, en, ar, sets, reps, primary, rest, ...o, last: Array.from({ length: sets }, () => ({ kg, reps: low })) };
}

const toFailure = { en: 'Last set to failure.', ar: 'المجموعة الأخيرة حتى الإخفاق.' };

const abs = (): Exercise[] => [
  ex('leg-raise', 'Hanging leg raise', 'رفع الساقين معلّقاً', 3, '12–15', 'abs', 0, 90, { bodyweight: true }),
  ex('cable-crunch', 'Cable crunch', 'الكرنش بالكابل', 3, '15', 'abs', 25, 90),
  ex('ab-wheel', 'Ab wheel rollout', 'عجلة البطن', 3, '10', 'abs', 0, 90, { bodyweight: true }),
  ex('side-plank', 'Side plank (seconds)', 'البلانك الجانبي (بالثواني)', 3, '45', 'abs', 0, 90, {
    bodyweight: true,
    note: { en: '45 seconds each side.', ar: '45 ثانية لكل جانب.' },
  }),
];

const walk = { minutes: 30, en: 'Incline walk · 10–12% · 5–6 km/h · easy pace you can talk at', ar: 'مشي على ميل 10–12% · سرعة 5–6 كم/س · بوتيرة تسمح لك بالتحدث' };
const steady = { minutes: 30, en: 'Bike or StairMaster · steady pace', ar: 'دراجة أو جهاز الدرج · وتيرة ثابتة' };

export const week: PlanDay[] = [
  {
    id: 'push',
    en: 'Push (heavy) + Abs',
    ar: 'دفع (ثقيل) + البطن',
    minutes: 75,
    exercises: [
      ex('bench', 'Barbell bench press', 'ضغط الصدر بالبار', 4, '5–6', 'chest', 80, COMPOUND, { secondary: 'arms' }),
      ex('incline-db', 'Incline dumbbell press', 'ضغط الصدر العلوي بالدمبل', 4, '8–10', 'chest', 30, COMPOUND, { secondary: 'delts' }),
      ex('shoulder-press', 'Seated dumbbell shoulder press', 'ضغط الكتف بالدمبل جالساً', 3, '8–10', 'delts', 22.5, COMPOUND, { secondary: 'arms' }),
      ex('cable-lateral', 'Cable lateral raise', 'الرفرفة الجانبية بالكابل', 4, '12–15', 'delts', 7.5, ISOLATION, {
        note: { en: 'Drop set on the last set: lower the weight and keep going.', ar: 'المجموعة الأخيرة بنظام التنازل: خفّف الوزن وواصل.' },
      }),
      ex('dips', 'Weighted dips', 'المتوازي بأوزان إضافية', 3, '8–10', 'chest', 15, COMPOUND, { secondary: 'arms' }),
      ex('rope-ext', 'Overhead rope triceps extension', 'تمديد الترايسبس بالحبل فوق الرأس', 3, '12', 'arms', 20, ISOLATION, { note: toFailure }),
    ],
    abs: abs(),
    cardio: walk,
  },
  {
    id: 'pull',
    en: 'Pull (heavy)',
    ar: 'سحب (ثقيل)',
    minutes: 80,
    exercises: [
      ex('deadlift', 'Deadlift', 'الرفعة الميتة', 4, '4–5', 'back', 120, COMPOUND, { secondary: 'hams' }),
      ex('pullup', 'Weighted pull-ups', 'العقلة بأوزان إضافية', 4, '6–8', 'back', 10, COMPOUND, { secondary: 'arms' }),
      ex('bb-row', 'Barbell row', 'التجديف بالبار', 3, '8', 'back', 70, COMPOUND, { secondary: 'arms' }),
      ex('chest-row', 'Chest-supported row', 'التجديف مع إسناد الصدر', 3, '10–12', 'back', 50, COMPOUND),
      ex('face-pull', 'Face pulls', 'سحب الحبل نحو الوجه', 3, '15', 'delts', 20, ISOLATION, { secondary: 'back', note: toFailure }),
      ex('bb-curl', 'Barbell curl', 'ثني الذراعين بالبار', 3, '8–10', 'arms', 30, ISOLATION, {
        note: { en: 'Then go straight to the incline dumbbell curl.', ar: 'انتقل بعدها مباشرة إلى ثني الذراعين بالدمبل على مقعد مائل.' },
      }),
      ex('incline-curl', 'Incline dumbbell curl', 'ثني الذراعين بالدمبل على مقعد مائل', 3, '12', 'arms', 10, ISOLATION, { note: toFailure }),
    ],
    abs: [],
    cardio: steady,
  },
  {
    id: 'legs',
    en: 'Legs + Abs',
    ar: 'الأرجل + البطن',
    minutes: 75,
    exercises: [
      ex('squat', 'Back squat', 'القرفصاء الخلفية بالبار', 4, '5–6', 'quads', 100, COMPOUND, { secondary: 'glutes' }),
      ex('rdl', 'Romanian deadlift', 'الرفعة الرومانية', 4, '8', 'hams', 90, COMPOUND, { secondary: 'glutes' }),
      ex('bulgarian', 'Bulgarian split squat', 'القرفصاء البلغارية', 3, '10', 'quads', 20, COMPOUND, {
        secondary: 'glutes',
        note: { en: '10 reps each leg.', ar: '10 تكرارات لكل ساق.' },
      }),
      ex('leg-ext', 'Leg extension', 'تمديد الساقين', 3, '12–15', 'quads', 50, ISOLATION, {
        note: { en: 'Rest-pause on the last set: stop, breathe 15 seconds, then squeeze out more reps.', ar: 'المجموعة الأخيرة بنظام الراحة القصيرة: توقّف 15 ثانية ثم أكمل تكرارات إضافية.' },
      }),
      ex('lying-curl', 'Lying leg curl', 'ثني الساقين مستلقياً', 3, '12', 'hams', 40, ISOLATION, { note: toFailure }),
      ex('calf', 'Standing calf raise', 'رفع السمانة واقفاً', 4, '10–12', 'calves', 80, ISOLATION, { note: toFailure }),
    ],
    abs: abs(),
    cardio: { minutes: 30, en: 'Any machine · steady pace · only after your leg work, never before', ar: 'أي جهاز · وتيرة ثابتة · بعد تمرين الأرجل وليس قبله' },
  },
  {
    id: 'rest-hiit',
    en: 'Rest day · HIIT',
    ar: 'راحة · تمرين متقطّع عالي الشدة',
    minutes: 20,
    rest: true,
    exercises: [],
    abs: [],
    cardio: { minutes: 20, en: 'HIIT: 10 rounds of 30 seconds hard, then 90 seconds easy', ar: 'تمرين متقطّع: 10 جولات، 30 ثانية بأقصى جهد ثم 90 ثانية بوتيرة هادئة' },
  },
  {
    id: 'upper',
    en: 'Upper (volume)',
    ar: 'الجزء العلوي (حجم)',
    minutes: 75,
    exercises: [
      ex('incline-bb', 'Incline barbell press', 'ضغط الصدر العلوي بالبار', 4, '8', 'chest', 65, COMPOUND, { secondary: 'delts' }),
      ex('lat-pulldown', 'Lat pulldown', 'السحب العلوي', 4, '10', 'back', 65, COMPOUND, { secondary: 'arms' }),
      ex('machine-press', 'Machine chest press', 'ضغط الصدر على الجهاز', 3, '12', 'chest', 60, COMPOUND, { secondary: 'arms' }),
      ex('cable-row', 'Seated cable row', 'التجديف بالكابل جالساً', 3, '12', 'back', 60, COMPOUND, { secondary: 'arms' }),
      ex('arnold', 'Arnold press', 'ضغط أرنولد', 3, '10', 'delts', 18, COMPOUND, { secondary: 'arms' }),
      ex('ez-curl', 'EZ-bar curl', 'ثني الذراعين بالبار المتعرّج', 3, '12', 'arms', 30, 0, {
        note: { en: 'Superset: go straight to the cable pushdown, then rest.', ar: 'مجموعة مزدوجة: انتقل مباشرة إلى دفع الترايسبس بالكابل، ثم استرح.' },
      }),
      ex('pushdown', 'Cable pushdown', 'دفع الترايسبس بالكابل', 3, '12', 'arms', 30, ISOLATION, {
        note: { en: 'Superset with the EZ-bar curl. Last set to failure.', ar: 'مجموعة مزدوجة مع ثني الذراعين بالبار المتعرّج. الجولة الأخيرة حتى الإخفاق.' },
      }),
    ],
    abs: [],
    cardio: walk,
  },
  {
    id: 'lower',
    en: 'Lower (volume) + Abs',
    ar: 'الجزء السفلي (حجم) + البطن',
    minutes: 80,
    exercises: [
      ex('legpress', 'Hack squat or leg press', 'قرفصاء الهاك أو مكبس الأرجل', 4, '10–12', 'quads', 160, COMPOUND, { secondary: 'glutes' }),
      ex('hipthrust', 'Hip thrust', 'دفع الورك', 4, '8–10', 'glutes', 100, COMPOUND, { secondary: 'hams' }),
      ex('lunge', 'Walking lunges', 'الطعنات مشياً', 3, '12', 'quads', 16, COMPOUND, {
        secondary: 'glutes',
        note: { en: '12 steps each leg.', ar: '12 خطوة لكل ساق.' },
      }),
      ex('seated-curl', 'Seated leg curl', 'ثني الساقين جالساً', 4, '12', 'hams', 45, ISOLATION, { note: toFailure }),
      ex('adductor', 'Adductor machine', 'جهاز ضمّ الفخذين', 3, '15', 'quads', 50, ISOLATION, { note: toFailure }),
      ex('seated-calf', 'Seated calf raise', 'رفع السمانة جالساً', 4, '15', 'calves', 40, ISOLATION, { note: toFailure }),
    ],
    abs: abs(),
    cardio: steady,
  },
  {
    id: 'rest-walk',
    en: 'Rest day · Walk',
    ar: 'راحة · مشي',
    minutes: 30,
    rest: true,
    exercises: [],
    abs: [],
    cardio: { minutes: 30, en: 'Easy walk outdoors', ar: 'مشي هادئ في الهواء الطلق' },
  },
];

/** Today's day in the plan (the cycle starts today). */
export const todayWorkout = week[0];

/** Everything logged set by set on one day, in order: weights first, then abs. */
export const dayList = (day: PlanDay): Exercise[] => [...day.exercises, ...day.abs];

/** The day an exercise is opened from: the named day, else the first day that has it. */
export function findDay(exerciseId: string, dayId?: string): PlanDay | undefined {
  const named = week.find((d) => d.id === dayId && dayList(d).some((e) => e.id === exerciseId));
  return named ?? week.find((d) => dayList(d).some((e) => e.id === exerciseId));
}

/** The muscles a day trains, most-used first (for the body map). */
export function dayMuscles(day: PlanDay): Muscle[] {
  const count = new Map<Muscle, number>();
  for (const e of day.exercises) count.set(e.primary, (count.get(e.primary) ?? 0) + e.sets);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m);
}
