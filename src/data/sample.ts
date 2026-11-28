// Sample data for the first test version. It is replaced by real data
// (Supabase) in the logins/database part of the build.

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
  last: { kg: number; reps: number }[];
};

export const todayWorkout = {
  en: 'Lower Body Power',
  ar: 'قوة الجزء السفلي',
  minutes: 50,
  exercises: [
    {
      id: 'squat',
      en: 'Barbell back squat',
      ar: 'سكوات بالبار',
      sets: 4,
      reps: '6–8',
      primary: 'quads',
      secondary: 'glutes',
      last: [
        { kg: 60, reps: 8 },
        { kg: 60, reps: 8 },
        { kg: 60, reps: 7 },
        { kg: 60, reps: 6 },
      ],
    },
    {
      id: 'rdl',
      en: 'Romanian deadlift',
      ar: 'ديدلفت روماني',
      sets: 3,
      reps: '10',
      primary: 'glutes',
      secondary: 'quads',
      last: [
        { kg: 50, reps: 10 },
        { kg: 50, reps: 10 },
        { kg: 50, reps: 9 },
      ],
    },
    {
      id: 'lunge',
      en: 'Walking lunges',
      ar: 'لانجز',
      sets: 3,
      reps: '12',
      primary: 'quads',
      secondary: 'glutes',
      last: [
        { kg: 12, reps: 12 },
        { kg: 12, reps: 12 },
        { kg: 12, reps: 10 },
      ],
    },
    {
      id: 'legpress',
      en: 'Leg press',
      ar: 'ليج برس',
      sets: 3,
      reps: '12',
      primary: 'quads',
      last: [
        { kg: 120, reps: 12 },
        { kg: 120, reps: 12 },
        { kg: 120, reps: 11 },
      ],
    },
    {
      id: 'hipthrust',
      en: 'Hip thrust',
      ar: 'هيب ثرست',
      sets: 3,
      reps: '10',
      primary: 'glutes',
      last: [
        { kg: 70, reps: 10 },
        { kg: 70, reps: 10 },
        { kg: 70, reps: 9 },
      ],
    },
    {
      id: 'calf',
      en: 'Standing calf raise',
      ar: 'سمانة واقف',
      sets: 4,
      reps: '15',
      primary: 'calves',
      last: [
        { kg: 40, reps: 15 },
        { kg: 40, reps: 15 },
        { kg: 40, reps: 14 },
        { kg: 40, reps: 12 },
      ],
    },
  ] as Exercise[],
  // Abs block: only on the days the plan sets it.
  abs: [
    {
      id: 'cable-crunch',
      en: 'Cable crunch',
      ar: 'كرانش كابل',
      sets: 3,
      reps: '15',
      primary: 'abs',
      last: [
        { kg: 25, reps: 15 },
        { kg: 25, reps: 14 },
        { kg: 25, reps: 12 },
      ],
    },
    {
      id: 'leg-raise',
      en: 'Hanging leg raise',
      ar: 'رفع رجل معلّق',
      sets: 3,
      reps: '12',
      primary: 'abs',
      bodyweight: true,
      last: [
        { kg: 0, reps: 12 },
        { kg: 0, reps: 10 },
        { kg: 0, reps: 9 },
      ],
    },
    {
      id: 'plank',
      en: 'Plank (seconds)',
      ar: 'بلانك (بالثواني)',
      sets: 3,
      reps: '45',
      primary: 'abs',
      bodyweight: true,
      last: [
        { kg: 0, reps: 45 },
        { kg: 0, reps: 40 },
        { kg: 0, reps: 35 },
      ],
    },
  ] as Exercise[],
  // Cardio block: minutes come from the plan, the user picks the machine.
  cardio: { minutes: 20 },
};

/** Everything logged set by set today, in order: strength first, then abs. */
export const todayList: Exercise[] = [...todayWorkout.exercises, ...todayWorkout.abs];

export type Meal = {
  id: string;
  time: string;
  en: string;
  ar: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** what is on the plate, with amounts */
  itemsEn: string;
  itemsAr: string;
};

export const mealPlan = {
  kcal: 2100,
  protein: 160,
  carbs: 220,
  fat: 65,
  meals: [
    { id: 'b', time: '8:30', en: 'Breakfast · Ful & eggs', ar: 'فطار · فول وبيض', kcal: 520, protein: 34, carbs: 52, fat: 18, itemsEn: '200 g ful · 2 eggs · 1 baladi bread', itemsAr: '200 جم فول · 2 بيضة · رغيف بلدي' },
    { id: 'l', time: '1:30', en: 'Lunch · Grilled chicken, rice', ar: 'غدا · فراخ مشوية ورز', kcal: 640, protein: 48, carbs: 70, fat: 14, itemsEn: '180 g chicken breast · 150 g rice · salad', itemsAr: '180 جم صدور فراخ · 150 جم رز · سلطة' },
    { id: 's', time: '4:30', en: 'Snack · Greek yogurt, oats', ar: 'سناك · زبادي يوناني وشوفان', kcal: 310, protein: 24, carbs: 38, fat: 6, itemsEn: '200 g Greek yogurt · 40 g oats · 1 banana', itemsAr: '200 جم زبادي يوناني · 40 جم شوفان · موزة' },
    { id: 'd', time: '8:00', en: 'Dinner · Tuna salad', ar: 'عشا · سلطة تونة', kcal: 420, protein: 40, carbs: 18, fat: 16, itemsEn: '1 can tuna · big salad · 1 tbsp olive oil', itemsAr: 'علبة تونة · سلطة كبيرة · معلقة زيت زيتون' },
    { id: 'n', time: '10:30', en: 'Before bed · Cottage cheese', ar: 'قبل النوم · جبنة قريش', kcal: 180, protein: 22, carbs: 8, fat: 5, itemsEn: '200 g cottage cheese · cucumber', itemsAr: '200 جم جبنة قريش · خيار' },
  ] as Meal[],
};

/** Weekly weigh-ins, week 1 to 8. */
export const weights = [86.0, 85.2, 84.8, 83.8, 83.3, 82.9, 82.6, 81.8];
export const goalWeight = 78;

export const quotes: { en: string; ar: string }[] = [
  { en: 'Hima is watching your cravings. Stay sharp.', ar: 'هيما شايف نفسك في الحلو. خليك صاحي.' },
  { en: 'Nobody is coming to do your reps for you.', ar: 'محدش هييجي يلعب العدّات بدالك.' },
  { en: 'Tired is a feeling. Done is a decision.', ar: 'التعب إحساس، إنك تخلّص قرار.' },
  { en: 'One bad meal is a meal. Two is a habit. Get back on it.', ar: 'وجبة وحشة وجبة. اتنين عادة. ارجع على الخطة.' },
  { en: "Drink your water. I'm not asking twice.", ar: 'اشرب ميتك. مش هقولها تاني.' },
  { en: 'The scale moves slow. Your discipline moves first.', ar: 'الميزان بيتحرك ببطء. الالتزام بيتحرك الأول.' },
  { en: 'You showed up yesterday. Do it again today.', ar: 'جيت امبارح. اعملها تاني النهارده.' },
];

/** Tips for people training on their own (no coach voice). */
export const selfTips: { en: string; ar: string }[] = [
  { en: 'Add a little weight or one more rep than last time. That is the whole game.', ar: 'زوّد وزن بسيط أو عدّة واحدة عن آخر مرة. هي دي اللعبة كلها.' },
  { en: 'Protein at every meal. Your muscles are built in the kitchen too.', ar: 'بروتين في كل وجبة. العضل بيتبني في المطبخ كمان.' },
  { en: 'Missed a day? Do not chase it. Just show up for the next one.', ar: 'فوّتّ يوم؟ ما تجريش وراه. المهم تيجي اللي بعده.' },
  { en: 'Sleep is training. Seven hours or more tonight.', ar: 'النوم تمرين. 7 ساعات أو أكتر الليلة.' },
];

export const watch = { steps: 8412, bpm: 62, sleep: '7h 10m', sleepAr: '7 س 10 د' };

export const profileSample = {
  week: 4,
  totalWeeks: 12,
  daysLeft: 47,
  streak: 12,
};
