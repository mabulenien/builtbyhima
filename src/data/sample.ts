// Sample data for the first test version. It is replaced by real data
// (Supabase) in the logins/database part of the build.

export { todayWorkout, type Exercise } from './plan';

/** What is on the plate for one meal (or one day's version of it). */
export type MealDish = {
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

export type Meal = MealDish & {
  id: string;
  /** label in the round box: the meal number or a time */
  time: string;
  /** self-built meals: the foods and amounts picked, so the meal can be edited again */
  foods?: { id: string; qty: number; /** swaps for this food (src/data/foodSwap.ts) */ alts?: { id: string; qty: number }[] }[];
  /** a meal that changes through the week: each option lists its days (0 = Saturday … 6 = Friday) */
  options?: (MealDish & { days: number[] })[];
};

// Hima's Lean Cut plan (BuiltByHima Coach, 2026): 4 meals, about 2,335 kcal and 200 g protein a day.
// Lunch and dinner rotate through the week (Sat–Fri), exactly as in the PDF.
const bowl = '200 g chicken · 130 g rice · salad';
const bowlAr = '200 جم دجاج · 130 جم أرز · سلطة';
const chicken = {
  peri: { en: 'Peri-peri chicken & rice', ar: 'دجاج بيري بيري مع الأرز', kcal: 560, protein: 67, carbs: 44, fat: 10, itemsEn: `${bowl} · smoky, lemony peri-peri sauce`, itemsAr: `${bowlAr} · صلصة بيري بيري مدخّنة بالليمون` },
  shawarma: { en: 'Chicken shawarma bowl', ar: 'طبق شاورما الدجاج', kcal: 605, protein: 74, carbs: 46, fat: 12, itemsEn: `${bowl} · pickles · light garlic toum (Greek yogurt)`, itemsAr: `${bowlAr} · مخلل · ثومية خفيفة بالزبادي اليوناني` },
  tikka: { en: 'Chicken tikka masala', ar: 'دجاج تكا ماسالا', kcal: 640, protein: 75, carbs: 56, fat: 12, itemsEn: '200 g chicken · 130 g basmati · tomato curry made with yogurt, not cream', itemsAr: '200 جم دجاج · 130 جم أرز بسمتي · صلصة كاري بالطماطم والزبادي بدلاً من الكريمة' },
};
const beefFish = {
  kofta: { en: 'Beef kofta & tahini', ar: 'كفتة لحم بالطحينة', kcal: 565, protein: 55, carbs: 48, fat: 16, itemsEn: '180 g lean beef (cooked) · rice · tahini-yogurt sauce · salad baladi', itemsAr: '180 جم لحم قليل الدهن (مطهو) · أرز · صلصة الطحينة بالزبادي · سلطة بلدي' },
  korean: { en: 'Korean beef bowl', ar: 'طبق اللحم الكوري', kcal: 575, protein: 54, carbs: 50, fat: 17, itemsEn: '180 g lean beef (cooked) · rice · garlic, ginger & soy · cucumber pickles · sesame', itemsAr: '180 جم لحم قليل الدهن (مطهو) · أرز · ثوم وزنجبيل وصويا · مخلل خيار · سمسم' },
  sayadeya: { en: 'Fish sayadeya', ar: 'صيادية السمك', kcal: 515, protein: 63, carbs: 45, fat: 9, itemsEn: '220 g white fish (cooked) · caramelised-onion brown rice · cumin', itemsAr: '220 جم سمك أبيض (مطهو) · أرز بني بالبصل المكرمل · كمون' },
};
const SAT = 0, SUN = 1, MON = 2, TUE = 3, WED = 4, THU = 5, FRI = 6;

export const mealPlan = {
  kcal: 2335,
  protein: 200,
  carbs: 220,
  fat: 73,
  meals: [
    {
      id: 'm1', time: '1', en: 'Shakshuka & toast', ar: 'شكشوكة مع التوست', kcal: 680, protein: 37, carbs: 64, fat: 33,
      itemsEn: '4 whole eggs in tomato-pepper sauce (½ tsp oil) · 2 slices brown toast · green apple · 15 g nuts',
      itemsAr: '4 بيضات في صلصة الطماطم والفلفل (½ ملعقة صغيرة زيت) · شريحتا توست أسمر · تفاحة خضراء · 15 جم مكسرات',
    },
    {
      id: 'm2', time: '2', ...chicken.peri,
      options: [
        { ...chicken.peri, days: [SAT, MON, THU] },
        { ...chicken.shawarma, days: [SUN, TUE, FRI] },
        { ...chicken.tikka, days: [WED] },
      ],
    },
    {
      id: 'm3', time: '3', ...beefFish.kofta,
      options: [
        { ...beefFish.kofta, days: [SAT, WED] },
        { ...chicken.tikka, days: [SUN] },
        { ...beefFish.sayadeya, days: [MON, THU] },
        { ...beefFish.korean, days: [TUE, FRI] },
      ],
    },
    {
      id: 'm4', time: '4', en: 'Tiramisu oats & yogurt cream', ar: 'شوفان التيراميسو مع كريمة الزبادي', kcal: 500, protein: 33, carbs: 62, fat: 15,
      itemsEn: '50 g oats soaked in 250 ml milk with coffee, cocoa & 1 tsp honey · 170 g low-fat Greek yogurt whipped with vanilla',
      itemsAr: '50 جم شوفان منقوع في 250 مل حليب مع القهوة والكاكاو وملعقة صغيرة عسل · 170 جم زبادي يوناني قليل الدسم مخفوق بالفانيليا',
    },
  ] as Meal[],
};

/** Today's version of each meal (lunch and dinner rotate by weekday). The day's targets stay the coach's targets. */
export function mealsFor<P extends { kcal: number; protein: number; carbs: number; fat: number; meals: Meal[] }>(plan: P, date = new Date()): P {
  const day = (date.getDay() + 1) % 7; // Saturday = 0
  // a malformed plan from the server must not crash every screen
  const list = Array.isArray(plan.meals) ? plan.meals.filter((m) => m && typeof m === 'object') : [];
  const meals = list.map((m) => {
    const pick = m.options?.find((o) => o.days.includes(day));
    if (!pick) return m;
    const { days: _days, ...dish } = pick;
    return { ...m, ...dish };
  });
  // only the dishes change: the calorie and macro targets are the plan's, set by the coach
  return { ...plan, meals };
}

/** The other dishes a meal can be (from the coach's weekly rotation); `mealSwap` holds an index into this list. */
export function alternatives(raw: Meal | undefined): MealDish[] {
  if (!raw?.options?.length) return [];
  const seen = new Set<string>();
  const out: MealDish[] = [];
  for (const o of raw.options) {
    if (seen.has(o.en)) continue;
    seen.add(o.en);
    const { days: _d, ...dish } = o;
    out.push(dish);
  }
  return out.length > 1 ? out : [];
}

/** A whole number with thousands commas, the same everywhere: 2552 -> "2,552". */
export const grouped = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** Ramadan names for the meals, by how many meals the plan has (Food tab and reminders use the same names). */
export function ramadanNames(count: number, ar: boolean, month = true): string[] {
  const iftar = ar ? 'الإفطار' : 'Iftar';
  const suhoor = ar ? 'السحور' : 'Suhoor';
  // outside Ramadan (fasting mode) there is no Taraweeh: the second meal is the evening meal
  const after = month ? (ar ? 'بعد التراويح' : 'After Taraweeh') : ar ? 'وجبة المساء' : 'Evening meal';
  const late = ar ? 'وجبة متأخرة' : 'Late meal';
  if (count <= 1) return [iftar];
  if (count === 2) return [iftar, suhoor];
  if (count === 3) return [iftar, after, suhoor];
  // 4+: Iftar, After Taraweeh, Late meal, then snacks numbered from 1, then Suhoor
  const mid = Array.from({ length: count - 3 }, (_, i) => (i === 0 ? late : `${ar ? 'وجبة خفيفة' : 'Snack'} ${i}`));
  return [iftar, after, ...mid, suhoor];
}

/** Weekly weigh-ins, week 1 to 8. */
export const weights = [86.0, 85.2, 84.8, 83.8, 83.3, 82.9, 82.6, 81.8];
export const goalWeight = 78;

export const quotes: { en: string; ar: string }[] = [
  { en: 'Hima is watching your cravings. Stay sharp.', ar: 'هيما يتابع رغبتك في الحلويات. ابقَ منتبهاً.' },
  { en: 'Nobody is coming to do your reps for you.', ar: 'لن يؤدي أحد التكرارات نيابةً عنك.' },
  { en: 'Tired is a feeling. Done is a decision.', ar: 'التعب شعور، والإنجاز قرار.' },
  { en: 'One bad meal is a meal. Two is a habit. Get back on it.', ar: 'وجبة خارج الخطة مجرد وجبة، ووجبتان عادة. عُد إلى خطتك.' },
  { en: "Drink your water. I'm not asking twice.", ar: 'اشرب كمية الماء المطلوبة. لن أذكّرك مرتين.' },
  { en: 'The scale moves slow. Your discipline moves first.', ar: 'الميزان يتحرك ببطء، لكن الالتزام يسبقه دائماً.' },
  { en: 'You showed up yesterday. Do it again today.', ar: 'حضرت بالأمس. كرّرها اليوم.' },
];

/** Tips for people training on their own (no coach voice). */
export const selfTips: { en: string; ar: string }[] = [
  { en: 'Add a little weight or one more rep than last time. That is the whole game.', ar: 'أضف وزناً بسيطاً أو تكراراً واحداً عن المرة السابقة. هذا هو سرّ التقدّم.' },
  { en: 'Protein at every meal. Your muscles are built in the kitchen too.', ar: 'بروتين في كل وجبة، فالعضلات تُبنى في المطبخ أيضاً.' },
  { en: 'Missed a day? Do not chase it. Just show up for the next one.', ar: 'فاتك يوم؟ لا تحاول تعويضه، المهم أن تحضر في اليوم التالي.' },
  { en: 'Sleep is training. Seven hours or more tonight.', ar: 'النوم جزء من التمرين. 7 ساعات أو أكثر الليلة.' },
];

export const watch = { steps: 8412, bpm: 62, sleep: '7h 10m', sleepAr: '7 س 10 د' };

export const profileSample = {
  week: 4,
  totalWeeks: 12,
  daysLeft: 47,
  streak: 12,
};
