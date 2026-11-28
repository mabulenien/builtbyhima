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

const COMPOUND = 150; // 2–3 min
const ISOLATION = 75; // 60–90 sec

type Opt = { secondary?: Muscle; bodyweight?: boolean; note?: { en: string; ar: string } };

/** One exercise. `kg` and the low end of the rep range make the sample "last time" rows. */
function ex(id: string, en: string, ar: string, sets: number, reps: string, primary: Muscle, kg: number, rest: number, o: Opt = {}): Exercise {
  const low = parseInt(reps, 10) || 10;
  return { id, en, ar, sets, reps, primary, rest, ...o, last: Array.from({ length: sets }, () => ({ kg, reps: low })) };
}

const toFailure = { en: 'Last set to failure.', ar: 'آخر جولة لحد ما تقف.' };

const abs = (): Exercise[] => [
  ex('leg-raise', 'Hanging leg raise', 'رفع رجل معلّق', 3, '12–15', 'abs', 0, 30, { bodyweight: true }),
  ex('cable-crunch', 'Cable crunch', 'كرانش كابل', 3, '15', 'abs', 25, 30),
  ex('ab-wheel', 'Ab wheel rollout', 'عجلة البطن', 3, '10', 'abs', 0, 30, { bodyweight: true }),
  ex('side-plank', 'Side plank (seconds)', 'بلانك جانبي (بالثواني)', 3, '45', 'abs', 0, 30, {
    bodyweight: true,
    note: { en: '45 seconds each side.', ar: '45 ثانية لكل جنب.' },
  }),
];

const walk = { minutes: 30, en: 'Incline walk · 10–12% · 5–6 km/h · easy pace you can talk at', ar: 'مشي على ميل 10–12% · سرعة 5–6 كم/س · بنَفَس مرتاح' };
const steady = { minutes: 30, en: 'Bike or StairMaster · steady pace', ar: 'عجلة أو سلالم · رتم ثابت' };

export const week: PlanDay[] = [
  {
    id: 'push',
    en: 'Push (heavy) + Abs',
    ar: 'دفع تقيل + بطن',
    minutes: 75,
    exercises: [
      ex('bench', 'Barbell bench press', 'بنش بريس بالبار', 4, '5–6', 'chest', 80, COMPOUND, { secondary: 'arms' }),
      ex('incline-db', 'Incline dumbbell press', 'ضغط عالي بالدمبل', 4, '8–10', 'chest', 30, COMPOUND, { secondary: 'delts' }),
      ex('shoulder-press', 'Seated dumbbell shoulder press', 'ضغط كتف بالدمبل قاعد', 3, '8–10', 'delts', 22.5, COMPOUND, { secondary: 'arms' }),
      ex('cable-lateral', 'Cable lateral raise', 'رفرفة جانبي كابل', 4, '12–15', 'delts', 7.5, ISOLATION, {
        note: { en: 'Drop set on the last set: lower the weight and keep going.', ar: 'آخر جولة دروب سيت: نزّل الوزن وكمّل.' },
      }),
      ex('dips', 'Weighted dips', 'متوازي بوزن', 3, '8–10', 'chest', 15, COMPOUND, { secondary: 'arms' }),
      ex('rope-ext', 'Overhead rope triceps extension', 'ترايسبس حبل فوق الراس', 3, '12', 'arms', 20, ISOLATION, { note: toFailure }),
    ],
    abs: abs(),
    cardio: walk,
  },
  {
    id: 'pull',
    en: 'Pull (heavy)',
    ar: 'سحب تقيل',
    minutes: 80,
    exercises: [
      ex('deadlift', 'Deadlift', 'ديدلفت', 4, '4–5', 'back', 120, COMPOUND, { secondary: 'hams' }),
      ex('pullup', 'Weighted pull-ups', 'عقلة بوزن', 4, '6–8', 'back', 10, COMPOUND, { secondary: 'arms' }),
      ex('bb-row', 'Barbell row', 'سحب بار منحني', 3, '8', 'back', 70, COMPOUND, { secondary: 'arms' }),
      ex('chest-row', 'Chest-supported row', 'سحب وصدرك مسنود', 3, '10–12', 'back', 50, COMPOUND),
      ex('face-pull', 'Face pulls', 'فيس بول', 3, '15', 'delts', 20, ISOLATION, { secondary: 'back', note: toFailure }),
      ex('bb-curl', 'Barbell curl', 'بايسبس بالبار', 3, '8–10', 'arms', 30, ISOLATION, {
        note: { en: 'Then go straight to the incline dumbbell curl.', ar: 'وبعده على طول بايسبس الدمبل على العالي.' },
      }),
      ex('incline-curl', 'Incline dumbbell curl', 'بايسبس دمبل على العالي', 3, '12', 'arms', 10, ISOLATION, { note: toFailure }),
    ],
    abs: [],
    cardio: steady,
  },
  {
    id: 'legs',
    en: 'Legs + Abs',
    ar: 'رجل + بطن',
    minutes: 75,
    exercises: [
      ex('squat', 'Back squat', 'سكوات بالبار', 4, '5–6', 'quads', 100, COMPOUND, { secondary: 'glutes' }),
      ex('rdl', 'Romanian deadlift', 'ديدلفت روماني', 4, '8', 'hams', 90, COMPOUND, { secondary: 'glutes' }),
      ex('bulgarian', 'Bulgarian split squat', 'سكوات بلغاري', 3, '10', 'quads', 20, COMPOUND, {
        secondary: 'glutes',
        note: { en: '10 reps each leg.', ar: '10 عدّات لكل رجل.' },
      }),
      ex('leg-ext', 'Leg extension', 'ليج إكستنشن', 3, '12–15', 'quads', 50, ISOLATION, {
        note: { en: 'Rest-pause on the last set: stop, breathe 15 seconds, then squeeze out more reps.', ar: 'آخر جولة ريست بوز: اقف، خد نَفَسك 15 ثانية، وطلّع عدّات كمان.' },
      }),
      ex('lying-curl', 'Lying leg curl', 'ليج كيرل نايم', 3, '12', 'hams', 40, ISOLATION, { note: toFailure }),
      ex('calf', 'Standing calf raise', 'سمانة واقف', 4, '10–12', 'calves', 80, ISOLATION, { note: toFailure }),
    ],
    abs: abs(),
    cardio: { minutes: 30, en: 'Any machine · steady pace · only after your leg work, never before', ar: 'أي جهاز · رتم ثابت · بعد الرجل، مش قبلها أبداً' },
  },
  {
    id: 'rest-hiit',
    en: 'Rest day · HIIT',
    ar: 'راحة · هيت',
    minutes: 20,
    rest: true,
    exercises: [],
    abs: [],
    cardio: { minutes: 20, en: 'HIIT: 10 rounds of 30 seconds hard, then 90 seconds easy', ar: 'هيت: 10 جولات، 30 ثانية بأقصى مجهود وبعدها 90 ثانية هادي' },
  },
  {
    id: 'upper',
    en: 'Upper (volume)',
    ar: 'جزء علوي (حجم)',
    minutes: 75,
    exercises: [
      ex('incline-bb', 'Incline barbell press', 'ضغط عالي بالبار', 4, '8', 'chest', 65, COMPOUND, { secondary: 'delts' }),
      ex('lat-pulldown', 'Lat pulldown', 'سحب عالي', 4, '10', 'back', 65, COMPOUND, { secondary: 'arms' }),
      ex('machine-press', 'Machine chest press', 'ضغط صدر على الجهاز', 3, '12', 'chest', 60, COMPOUND, { secondary: 'arms' }),
      ex('cable-row', 'Seated cable row', 'سحب أرضي كابل', 3, '12', 'back', 60, COMPOUND, { secondary: 'arms' }),
      ex('arnold', 'Arnold press', 'أرنولد بريس', 3, '10', 'delts', 18, COMPOUND, { secondary: 'arms' }),
      ex('ez-curl', 'EZ-bar curl', 'بايسبس بار زجزاج', 3, '12', 'arms', 30, 0, {
        note: { en: 'Superset: go straight to the cable pushdown, then rest.', ar: 'سوبر سيت: ادخل على ترايسبس الكابل على طول، وبعدين ارتاح.' },
      }),
      ex('pushdown', 'Cable pushdown', 'ترايسبس كابل لتحت', 3, '12', 'arms', 30, ISOLATION, {
        note: { en: 'Superset with the EZ-bar curl. Last set to failure.', ar: 'سوبر سيت مع بايسبس الزجزاج. آخر جولة لحد ما تقف.' },
      }),
    ],
    abs: [],
    cardio: walk,
  },
  {
    id: 'lower',
    en: 'Lower (volume) + Abs',
    ar: 'جزء سفلي (حجم) + بطن',
    minutes: 80,
    exercises: [
      ex('legpress', 'Hack squat or leg press', 'هاك سكوات أو ليج برس', 4, '10–12', 'quads', 160, COMPOUND, { secondary: 'glutes' }),
      ex('hipthrust', 'Hip thrust', 'هيب ثرست', 4, '8–10', 'glutes', 100, COMPOUND, { secondary: 'hams' }),
      ex('lunge', 'Walking lunges', 'لانجز مشي', 3, '12', 'quads', 16, COMPOUND, {
        secondary: 'glutes',
        note: { en: '12 steps each leg.', ar: '12 خطوة لكل رجل.' },
      }),
      ex('seated-curl', 'Seated leg curl', 'ليج كيرل قاعد', 4, '12', 'hams', 45, ISOLATION, { note: toFailure }),
      ex('adductor', 'Adductor machine', 'جهاز الضم', 3, '15', 'quads', 50, ISOLATION, { note: toFailure }),
      ex('seated-calf', 'Seated calf raise', 'سمانة قاعد', 4, '15', 'calves', 40, ISOLATION, { note: toFailure }),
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
    cardio: { minutes: 30, en: 'Easy walk outdoors', ar: 'مشي هادي في الهوا' },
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
