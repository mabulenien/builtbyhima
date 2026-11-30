// The exercise list for "build my own workout": every exercise that has a live 3D demo.
// It also holds the suggested week (split) for each number of training days, so nobody starts from an empty page.

import type { Muscle } from '../components/Mannequin';
import type { Exercise, PlanDay } from './plan';
import { index, search } from './search';

/** How the list is grouped for picking (finer than the body map). */
export type Group = 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'quads' | 'hams' | 'glutes' | 'calves' | 'abs';

export type LibEx = {
  id: string;
  en: string;
  ar: string;
  group: Group;
  primary: Muscle;
  secondary?: Muscle;
  sets: number;
  reps: string;
  bodyweight?: boolean;
  /** other names it should be found by */
  alt: string;
};

export const GROUPS: { id: Group; en: string; ar: string; words: string }[] = [
  { id: 'chest', en: 'Chest', ar: 'الصدر', words: 'chest pecs صدر' },
  { id: 'back', en: 'Back', ar: 'الظهر', words: 'back lats ظهر مجانص' },
  { id: 'shoulders', en: 'Shoulders', ar: 'الأكتاف', words: 'shoulders delts كتف اكتاف' },
  { id: 'biceps', en: 'Biceps', ar: 'البايسبس', words: 'biceps arms بايسبس باي ذراع' },
  { id: 'triceps', en: 'Triceps', ar: 'الترايسبس', words: 'triceps arms ترايسبس تراي ذراع' },
  { id: 'quads', en: 'Quads', ar: 'الفخذ الأمامي', words: 'quads legs رجل ارجل فخذ امامي' },
  { id: 'hams', en: 'Hamstrings', ar: 'الفخذ الخلفي', words: 'hamstrings legs رجل ارجل فخذ خلفي' },
  { id: 'glutes', en: 'Glutes', ar: 'الأرداف', words: 'glutes butt ارداف مؤخرة' },
  { id: 'calves', en: 'Calves', ar: 'السمانة', words: 'calves legs سمانة بطة' },
  { id: 'abs', en: 'Abs', ar: 'البطن', words: 'abs core بطن معدة' },
];

type Row = [id: string, en: string, ar: string, group: Group, primary: Muscle, sets: number, reps: string, alt: string, opt?: { secondary?: Muscle; bodyweight?: boolean }];

const rows: Row[] = [
  // chest
  ['bench', 'Barbell bench press', 'ضغط الصدر بالبار', 'chest', 'chest', 4, '6–8', 'bench press flat بنش برس بنش مستوي', { secondary: 'arms' }],
  ['incline-bb', 'Incline barbell press', 'ضغط الصدر العلوي بالبار', 'chest', 'chest', 4, '8', 'incline bench بنش عالي مائل', { secondary: 'delts' }],
  ['incline-db', 'Incline dumbbell press', 'ضغط الصدر العلوي بالدمبل', 'chest', 'chest', 3, '8–10', 'incline dumbbell دمبلز عالي مائل', { secondary: 'delts' }],
  ['machine-press', 'Machine chest press', 'ضغط الصدر على الجهاز', 'chest', 'chest', 3, '12', 'chest press machine جهاز صدر', { secondary: 'arms' }],
  ['dips', 'Dips', 'المتوازي', 'chest', 'chest', 3, '8–10', 'dip parallel bars متوازي ديبس', { secondary: 'arms' }],
  // back
  ['deadlift', 'Deadlift', 'الرفعة الميتة', 'back', 'back', 3, '5', 'dead lift ديدليفت رفعة مميتة', { secondary: 'hams' }],
  ['pullup', 'Pull-ups', 'العقلة', 'back', 'back', 3, '6–8', 'pull up chin up عقلة بول اب', { secondary: 'arms' }],
  ['lat-pulldown', 'Lat pulldown', 'السحب العلوي', 'back', 'back', 4, '10', 'pull down lats سحب عالي بول داون', { secondary: 'arms' }],
  ['bb-row', 'Barbell row', 'التجديف بالبار', 'back', 'back', 3, '8', 'bent over row تجديف منحني رو', { secondary: 'arms' }],
  ['chest-row', 'Chest-supported row', 'التجديف مع إسناد الصدر', 'back', 'back', 3, '10–12', 't-bar row تجديف تي بار'],
  ['cable-row', 'Seated cable row', 'التجديف بالكابل جالساً', 'back', 'back', 3, '12', 'low row سحب ارضي تجديف', { secondary: 'arms' }],
  // shoulders
  ['shoulder-press', 'Seated dumbbell shoulder press', 'ضغط الكتف بالدمبل جالساً', 'shoulders', 'delts', 3, '8–10', 'overhead press military ضغط اكتاف دمبلز', { secondary: 'arms' }],
  ['arnold', 'Arnold press', 'ضغط أرنولد', 'shoulders', 'delts', 3, '10', 'arnold ارنولد', { secondary: 'arms' }],
  ['cable-lateral', 'Cable lateral raise', 'الرفرفة الجانبية بالكابل', 'shoulders', 'delts', 3, '12–15', 'side raise lateral رفرفة جانبي'],
  ['face-pull', 'Face pulls', 'سحب الحبل نحو الوجه', 'shoulders', 'delts', 3, '15', 'rear delt face pull كتف خلفي فيس بول', { secondary: 'back' }],
  // biceps
  ['bb-curl', 'Barbell curl', 'ثني الذراعين بالبار', 'biceps', 'arms', 3, '8–10', 'bicep curl بايسبس بار كيرل'],
  ['ez-curl', 'EZ-bar curl', 'ثني الذراعين بالبار المتعرّج', 'biceps', 'arms', 3, '12', 'ez curl بار زجزاج كيرل'],
  ['incline-curl', 'Incline dumbbell curl', 'ثني الذراعين بالدمبل على مقعد مائل', 'biceps', 'arms', 3, '12', 'dumbbell curl دمبلز بايسبس كيرل'],
  // triceps
  ['pushdown', 'Cable pushdown', 'دفع الترايسبس بالكابل', 'triceps', 'arms', 3, '12', 'triceps pushdown press down ترايسبس كابل بوش داون'],
  ['rope-ext', 'Overhead rope triceps extension', 'تمديد الترايسبس بالحبل فوق الرأس', 'triceps', 'arms', 3, '12', 'overhead extension skull crusher ترايسبس حبل خلف الراس'],
  // legs
  ['squat', 'Back squat', 'القرفصاء الخلفية بالبار', 'quads', 'quads', 4, '6–8', 'squat سكوات قرفصاء', { secondary: 'glutes' }],
  ['legpress', 'Hack squat or leg press', 'قرفصاء الهاك أو مكبس الأرجل', 'quads', 'quads', 4, '10–12', 'leg press hack ليج برس هاك سكوات مكبس', { secondary: 'glutes' }],
  ['bulgarian', 'Bulgarian split squat', 'القرفصاء البلغارية', 'quads', 'quads', 3, '10', 'split squat بلغاري', { secondary: 'glutes' }],
  ['lunge', 'Walking lunges', 'الطعنات مشياً', 'quads', 'quads', 3, '12', 'lunges طعن لانجز', { secondary: 'glutes' }],
  ['leg-ext', 'Leg extension', 'تمديد الساقين', 'quads', 'quads', 3, '12–15', 'leg extensions رفرفة رجل امامي ليج اكستنشن'],
  ['adductor', 'Adductor machine', 'جهاز ضمّ الفخذين', 'quads', 'quads', 3, '15', 'inner thigh ضم داخلي'],
  ['rdl', 'Romanian deadlift', 'الرفعة الرومانية', 'hams', 'hams', 3, '8–10', 'rdl stiff leg ديدليفت روماني', { secondary: 'glutes' }],
  ['lying-curl', 'Lying leg curl', 'ثني الساقين مستلقياً', 'hams', 'hams', 3, '12', 'hamstring curl رجل خلفي ليج كيرل'],
  ['seated-curl', 'Seated leg curl', 'ثني الساقين جالساً', 'hams', 'hams', 3, '12', 'hamstring curl رجل خلفي ليج كيرل'],
  ['hipthrust', 'Hip thrust', 'دفع الورك', 'glutes', 'glutes', 4, '8–10', 'glute bridge هيب ثرست ارداف', { secondary: 'hams' }],
  ['calf', 'Standing calf raise', 'رفع السمانة واقفاً', 'calves', 'calves', 4, '10–12', 'calf raises سمانة واقف'],
  ['seated-calf', 'Seated calf raise', 'رفع السمانة جالساً', 'calves', 'calves', 3, '15', 'calf raises سمانة جالس'],
  // abs
  ['leg-raise', 'Hanging leg raise', 'رفع الساقين معلّقاً', 'abs', 'abs', 3, '12–15', 'leg raises بطن سفلي', { bodyweight: true }],
  ['cable-crunch', 'Cable crunch', 'الكرنش بالكابل', 'abs', 'abs', 3, '15', 'crunches كرانش بطن'],
  ['ab-wheel', 'Ab wheel rollout', 'عجلة البطن', 'abs', 'abs', 3, '10', 'roller عجلة'],
  ['side-plank', 'Side plank (seconds)', 'البلانك الجانبي (بالثواني)', 'abs', 'abs', 3, '45', 'plank بلانك خواصر', { bodyweight: true }],
];

export const library: LibEx[] = rows.map(([id, en, ar, group, primary, sets, reps, alt, opt]) => ({ id, en, ar, group, primary, sets, reps, alt, ...opt }));
export const libById = (id: string) => library.find((e) => e.id === id);
export const isAbs = (e: LibEx) => e.group === 'abs';

/** A library exercise as a plan exercise (1.5 min rest, Hima's rule). */
export const toExercise = (e: LibEx): Exercise => ({
  id: e.id,
  en: e.en,
  ar: e.ar,
  sets: e.sets,
  reps: e.reps,
  primary: e.primary,
  secondary: e.secondary,
  bodyweight: e.bodyweight,
  rest: 90,
  last: [],
});

/** A ready-to-search exercise list. `only` keeps weights or abs. */
export function exerciseFinder(lang: 'en' | 'ar', only: 'weights' | 'abs') {
  const list = index(
    library.filter((e) => isAbs(e) === (only === 'abs')),
    (e) => (lang === 'ar' ? `${e.ar} ${e.en}` : `${e.en} ${e.ar}`),
    (e) => {
      const g = GROUPS.find((x) => x.id === e.group)!;
      return `${e.alt} ${g.en} ${g.ar} ${g.words}`;
    },
  );
  return (q: string, limit?: number) => search(list, q, limit);
}

// ---------- suggested weeks ----------

export type DayKind = 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full' | 'rest';

export const KINDS: Record<DayKind, { en: string; ar: string; groups: Group[]; picks: string[] }> = {
  push: { en: 'Push', ar: 'دفع', groups: ['chest', 'shoulders', 'triceps'], picks: ['bench', 'incline-db', 'shoulder-press', 'cable-lateral', 'pushdown'] },
  pull: { en: 'Pull', ar: 'سحب', groups: ['back', 'biceps'], picks: ['lat-pulldown', 'bb-row', 'cable-row', 'face-pull', 'bb-curl'] },
  legs: { en: 'Legs', ar: 'أرجل', groups: ['quads', 'hams', 'glutes', 'calves'], picks: ['squat', 'rdl', 'legpress', 'lying-curl', 'calf'] },
  upper: { en: 'Upper body', ar: 'الجزء العلوي', groups: ['chest', 'back', 'shoulders', 'biceps', 'triceps'], picks: ['incline-bb', 'lat-pulldown', 'shoulder-press', 'cable-row', 'ez-curl', 'pushdown'] },
  lower: { en: 'Lower body', ar: 'الجزء السفلي', groups: ['quads', 'hams', 'glutes', 'calves'], picks: ['legpress', 'rdl', 'lunge', 'seated-curl', 'seated-calf'] },
  full: { en: 'Full body', ar: 'الجسم كاملاً', groups: ['chest', 'back', 'shoulders', 'quads', 'hams', 'biceps', 'triceps', 'glutes', 'calves'], picks: ['squat', 'bench', 'lat-pulldown', 'shoulder-press', 'rdl', 'bb-curl'] },
  rest: { en: 'Rest day', ar: 'يوم راحة', groups: [], picks: [] },
};

/** The week suggested for each number of training days (always 7 slots). */
export const SPLITS: Record<number, DayKind[]> = {
  2: ['full', 'rest', 'rest', 'full', 'rest', 'rest', 'rest'],
  3: ['push', 'rest', 'pull', 'rest', 'legs', 'rest', 'rest'],
  4: ['upper', 'lower', 'rest', 'upper', 'lower', 'rest', 'rest'],
  5: ['push', 'pull', 'legs', 'rest', 'upper', 'lower', 'rest'],
  6: ['push', 'pull', 'legs', 'push', 'pull', 'legs', 'rest'],
};

export type CardioKind = 'treadmill' | 'stair' | 'elliptical' | 'bike' | 'walk';
export const CARDIO: Record<CardioKind, { en: string; ar: string; lineEn: string; lineAr: string }> = {
  treadmill: { en: 'Treadmill', ar: 'المشاية', lineEn: 'Incline walk on the treadmill · steady pace', lineAr: 'مشي على المشاية بميل · وتيرة ثابتة' },
  stair: { en: 'StairMaster', ar: 'جهاز الدرج', lineEn: 'StairMaster · steady pace', lineAr: 'جهاز الدرج · وتيرة ثابتة' },
  elliptical: { en: 'Elliptical', ar: 'الإليبتيكال', lineEn: 'Elliptical · steady pace', lineAr: 'جهاز الإليبتيكال · وتيرة ثابتة' },
  bike: { en: 'Bike', ar: 'الدراجة', lineEn: 'Bike · steady pace', lineAr: 'الدراجة · وتيرة ثابتة' },
  walk: { en: 'Outdoor walk', ar: 'مشي في الخارج', lineEn: 'Easy walk outdoors', lineAr: 'مشي هادئ في الهواء الطلق' },
};

/** What the builder edits: one entry per slot of the week. */
export type DraftDay = { kind: DayKind; name?: string; exercises: Exercise[]; abs: boolean; cardio: boolean };
export type Draft = { days: DraftDay[]; absList: Exercise[]; cardioKind: CardioKind; cardioMin: number };

export const suggestedDay = (kind: DayKind): DraftDay => ({
  kind,
  exercises: KINDS[kind].picks.map((id) => toExercise(libById(id)!)),
  abs: false,
  cardio: false,
});

/** A full suggested week for this many training days and this goal. */
export function suggestedDraft(count: number, goal: 'fat' | 'muscle' | 'fit'): Draft {
  const days = (SPLITS[count] ?? SPLITS[4]).map(suggestedDay);
  const training = days.map((d, i) => (d.kind === 'rest' ? -1 : i)).filter((i) => i >= 0);
  // abs on every other training day; cardio by goal
  training.forEach((i, k) => {
    days[i].abs = k % 2 === 0;
    days[i].cardio = goal === 'fat' ? true : goal === 'fit' ? k % 2 === 0 : k % 3 === 0;
  });
  return {
    days,
    absList: ['leg-raise', 'cable-crunch', 'side-plank'].map((id) => toExercise(libById(id)!)),
    cardioKind: 'treadmill',
    cardioMin: goal === 'fat' ? 30 : goal === 'fit' ? 20 : 15,
  };
}

/** Rough length of a session: about 2.5 minutes a set, plus cardio. */
const minutesFor = (d: DraftDay, absSets: number, cardioMin: number) => {
  const sets = d.exercises.reduce((s, e) => s + e.sets, 0) + (d.abs ? absSets : 0);
  return Math.max(10, Math.round((sets * 2.5 + (d.cardio ? cardioMin : 0)) / 5) * 5);
};

/** The draft as the 7-day plan the rest of the app reads. */
export function draftToPlan(draft: Draft): PlanDay[] {
  const absSets = draft.absList.reduce((s, e) => s + e.sets, 0);
  const seen: Record<string, number> = {};
  const c = CARDIO[draft.cardioKind];
  return draft.days.map((d) => {
    const k = KINDS[d.kind];
    const n = (seen[d.kind] = (seen[d.kind] ?? 0) + 1);
    const rest = d.kind === 'rest';
    const absOn = d.abs && !rest && draft.absList.length > 0;
    return {
      id: n > 1 ? `${d.kind}${n}` : d.kind,
      en: (d.name?.trim() || k.en) + (absOn ? ' + Abs' : ''),
      ar: (d.name?.trim() || k.ar) + (absOn ? ' + البطن' : ''),
      minutes: rest ? (d.cardio ? draft.cardioMin : 0) : minutesFor(d, absSets, draft.cardioMin),
      rest,
      exercises: rest ? [] : d.exercises.map((e) => ({ ...e, last: [] })),
      abs: absOn ? draft.absList.map((e) => ({ ...e, last: [] })) : [],
      cardio: d.cardio ? { minutes: draft.cardioMin, en: c.lineEn, ar: c.lineAr } : { minutes: 0, en: '', ar: '' },
    };
  });
}

/** Read a saved plan back into a draft, so it can be edited again. */
export function planToDraft(days: PlanDay[]): Draft | null {
  if (!Array.isArray(days) || days.length !== 7) return null;
  const kindOf = (d: PlanDay): DayKind => (d.rest ? 'rest' : ((Object.keys(KINDS) as DayKind[]).find((k) => d.id.replace(/\d+$/, '') === k) ?? 'full'));
  const withCardio = days.find((d) => d.cardio?.minutes > 0);
  const kind = (Object.keys(CARDIO) as CardioKind[]).find((k) => CARDIO[k].lineEn === withCardio?.cardio.en) ?? 'treadmill';
  const absDay = days.find((d) => d.abs.length > 0);
  return {
    days: days.map((d) => {
      const k = kindOf(d);
      const base = d.en.replace(/ \+ Abs$/, '');
      return { kind: k, name: base === KINDS[k].en ? undefined : base, exercises: d.exercises, abs: d.abs.length > 0, cardio: (d.cardio?.minutes ?? 0) > 0 };
    }),
    absList: absDay?.abs ?? ['leg-raise', 'cable-crunch', 'side-plank'].map((id) => toExercise(libById(id)!)),
    cardioKind: kind,
    cardioMin: withCardio?.cardio.minutes ?? 20,
  };
}
