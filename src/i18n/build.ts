// Text for the "coach yourself" builders (workout and meals), in English and Modern Standard Arabic.
// Kept apart from strings.ts so the two builders can grow without touching the rest of the app.

import { useApp } from '../state/app';

const text = {
  // shared
  next: ['Next', 'التالي'],
  back: ['Back', 'رجوع'],
  save: ['Save my plan', 'حفظ خطتي'],
  saving: ['Saving…', 'جارٍ الحفظ…'],
  saved: ['Saved. Your plan is ready.', 'تم الحفظ. خطتك جاهزة.'],
  failed: ['Could not save. Check your internet and try again.', 'تعذّر الحفظ. تحقّق من الاتصال وحاول مجدداً.'],
  step: ['Step {a} of {b}', 'الخطوة {a} من {b}'],
  add: ['Add', 'إضافة'],
  added: ['Added', 'تمت الإضافة'],
  remove: ['Remove', 'حذف'],
  done: ['Done', 'تم'],
  change: ['Change', 'تغيير'],
  search: ['Search', 'بحث'],
  all: ['All', 'الكل'],
  suggested: ['Suggested', 'مقترح'],
  recent: ['Recent', 'الأخيرة'],
  results: ['Results', 'النتائج'],
  nothing: ['Nothing found for "{q}"', 'لا توجد نتائج لـ "{q}"'],
  tryOther: ['Try another word, in Arabic or English.', 'جرّب كلمة أخرى بالعربية أو الإنجليزية.'],
  kcal: ['kcal', 'سعرة'],
  protein: ['Protein', 'البروتين'],
  carbs: ['Carbs', 'النشويات'],
  fat: ['Fat', 'الدهون'],
  g: ['g', 'جم'],
  min: ['min', 'دقيقة'],
  day: ['Day {n}', 'اليوم {n}'],

  // hub (Plans tab)
  hubTitle: ['Build your own plan', 'ابنِ خطتك بنفسك'],
  hubSub: ['We guide you step by step. It takes about 3 minutes each.', 'نرشدك خطوة بخطوة. كل خطة تستغرق نحو 3 دقائق.'],
  hubWorkout: ['Build my workout', 'ابنِ تمريني'],
  hubWorkoutD: ['Days, exercises, abs and cardio', 'الأيام والتمارين والبطن والكارديو'],
  hubMeals: ['Build my meals', 'ابنِ وجباتي'],
  hubMealsD: ['Calories for your goal, then each meal', 'السعرات المناسبة لهدفك، ثم كل وجبة'],
  hubEdit: ['Edit', 'تعديل'],
  loadMore: ['Load more', 'عرض المزيد'],
  hubStart: ['Start', 'ابدأ'],

  // workout: days
  wTitle: ['My workout', 'تمريني'],
  wDaysQ: ['How many days a week do you train?', 'كم يوماً تتمرّن في الأسبوع؟'],
  wDaysHint: ['This is the week we suggest. Tap a day to change it.', 'هذا هو الأسبوع الذي نقترحه. اضغط على أي يوم لتغييره.'],
  wDaysN: ['{n} days', '{n} أيام'],
  // workout: exercises
  wExQ: ['Pick your exercises', 'اختر تمارينك'],
  wExHint: ['We filled each day with good choices. Keep them, remove them or add your own.', 'ملأنا كل يوم باختيارات مناسبة. أبقِها أو احذفها أو أضف ما تريد.'],
  wAddEx: ['Add exercise', 'إضافة تمرين'],
  wSets: ['Sets', 'المجموعات'],
  wReps: ['Reps', 'التكرارات'],
  wRest: ['Rest 1:30 between sets', 'راحة 1:30 بين المجموعات'],
  wNoEx: ['No exercises yet. Add your first one.', 'لا توجد تمارين بعد. أضف تمرينك الأول.'],
  wSearchEx: ['Search exercises: chest, bench, سحب…', 'ابحث عن تمرين: صدر، بنش، pull…'],
  wDemo: ['Watch', 'شاهد'],
  wNeedEx: ['Add at least one exercise to {day}.', 'أضف تمريناً واحداً على الأقل إلى {day}.'],
  // workout: abs
  wAbsQ: ['Abs: which days?', 'البطن: في أي الأيام؟'],
  wAbsHint: ['2 to 3 days a week is enough. Abs come after your weights.', 'يكفي من يومين إلى ثلاثة في الأسبوع. تمارين البطن بعد الأوزان.'],
  wAbsList: ['Your abs exercises', 'تمارين البطن'],
  wAddAbs: ['Add abs exercise', 'إضافة تمرين بطن'],
  wSearchAbs: ['Search abs exercises', 'ابحث عن تمرين بطن'],
  wNoAbs: ['No abs this week', 'بدون تمارين بطن هذا الأسبوع'],
  // workout: cardio
  wCardioQ: ['Cardio: which days?', 'الكارديو: في أي الأيام؟'],
  wCardioHint: ['Cardio comes after weights, or on a rest day.', 'الكارديو بعد الأوزان، أو في يوم الراحة.'],
  wCardioWhat: ['On what?', 'على أي جهاز؟'],
  wCardioMin: ['Minutes each time', 'عدد الدقائق في كل مرة'],
  wCardioFor: ['Suggested for your goal: {m} minutes', 'المقترح لهدفك: {m} دقيقة'],
  // workout: review
  wReviewQ: ['Your week', 'أسبوعك'],
  wReviewHint: ['It starts today with day 1. You can change it any time.', 'يبدأ اليوم باليوم الأول. يمكنك تعديله في أي وقت.'],
  wExCount: ['{n} exercises', '{n} تمارين'],
  wAbs: ['Abs', 'البطن'],
  wCardio: ['Cardio {m} min', 'كارديو {m} دقيقة'],
  wRestDay: ['Rest', 'راحة'],

  // meals: count
  mTitle: ['My meals', 'وجباتي'],
  mCountQ: ['How many meals a day?', 'كم وجبة في اليوم؟'],
  mCountHint: ['Pick what fits your day. The total calories stay the same.', 'اختر ما يناسب يومك. إجمالي السعرات لا يتغيّر.'],
  mCountN: ['{n} meals', '{n} وجبات'],
  // meals: target
  mTargetQ: ['What is your target?', 'ما هدفك؟'],
  lose: ['Lose fat', 'خسارة الدهون'],
  keep: ['Stay the same', 'الحفاظ على الوزن'],
  gain: ['Build muscle', 'بناء العضلات'],
  mPace: ['How fast?', 'بأي سرعة؟'],
  easy: ['Easy', 'هادئة'],
  normal: ['Normal', 'متوسطة'],
  fast: ['Fast', 'سريعة'],
  mAbout: ['About you', 'بياناتك'],
  mAge: ['Age', 'العمر'],
  mWeight: ['Weight (kg)', 'الوزن (كجم)'],
  mHeight: ['Height (cm)', 'الطول (سم)'],
  mTrain: ['Training days', 'أيام التمرين'],
  mNeedAge: ['Enter your age so we can work out your calories.', 'أدخل عمرك لنحسب سعراتك.'],
  // meals: calories
  mKcalQ: ['Your daily calories', 'سعراتك اليومية'],
  mKcalHint: ['Worked out from your body, your training days and your target. Change it if you need more or less.', 'محسوبة من بيانات جسمك وأيام تمرينك وهدفك. عدّلها إن احتجت أكثر أو أقل.'],
  mMaintain: ['You burn about {n} kcal a day', 'تحرق نحو {n} سعرة في اليوم'],
  mRecommended: ['Recommended: {n}', 'المقترح: {n}'],
  mReset: ['Back to recommended', 'العودة إلى المقترح'],
  // meals: build
  mMeal: ['Meal {n}', 'الوجبة {n}'],
  mBreakfast: ['Breakfast', 'الإفطار'],
  mBuildQ: ['Build {meal}', 'كوّن {meal}'],
  mLeft: ['Left for the day', 'المتبقي لليوم'],
  mOver: ['Over by {n} kcal', 'زيادة بمقدار {n} سعرة'],
  mAim: ['Aim for about {k} kcal and {p} g protein in this meal', 'استهدف نحو {k} سعرة و {p} جم بروتين في هذه الوجبة'],
  mAddFood: ['Add food', 'إضافة طعام'],
  mNoFood: ['Nothing in this meal yet.', 'لا يوجد شيء في هذه الوجبة بعد.'],
  mSearchFood: ['Search or scan a food', 'ابحث عن طعام أو امسحه'],
  mMealTotal: ['This meal', 'هذه الوجبة'],
  mNeedFood: ['Add at least one food to {meal}.', 'أضف طعاماً واحداً على الأقل إلى {meal}.'],
  mAddOwn: ['Add your own food', 'أضف طعامك الخاص'],
  mOwnName: ['Food name', 'اسم الطعام'],
  mOwnPer: ['Numbers for 100 g', 'القيم لكل 100 جم'],
  mOwnSave: ['Save food', 'حفظ الطعام'],
  mOwnNeed: ['Enter a name and the calories.', 'أدخل الاسم والسعرات.'],
  scanBtn: ['Scan the barcode', 'امسح الباركود'],
  scanBtnSub: ['Point the camera at the pack and we fill in the numbers', 'وجّه الكاميرا إلى العبوة ونملأ القيم لك'],
  scanTitle: ['Scan the barcode', 'امسح الباركود'],
  scanHint: ['Hold the barcode inside the frame', 'ضع الباركود داخل الإطار'],
  scanLooking: ['Looking it up…', 'جارٍ البحث…'],
  scanAsk: ['Allow the camera to scan the barcode on the pack.', 'اسمح باستخدام الكاميرا لمسح الباركود على العبوة.'],
  scanBlocked: ['The camera is turned off for this app. Turn it on in Settings, or type the number below.', 'الكاميرا مغلقة لهذا التطبيق. فعّلها من الإعدادات أو اكتب الرقم في الأسفل.'],
  scanAllow: ['Allow camera', 'السماح بالكاميرا'],
  scanSettings: ['Open Settings', 'فتح الإعدادات'],
  scanType: ['Or type the number under the barcode', 'أو اكتب الرقم الموجود تحت الباركود'],
  scanFind: ['Find', 'بحث'],
  scanAdded: ['Added: {name}', 'تمت الإضافة: {name}'],
  scanMissing: ['We do not have this product yet. Type its numbers once and we remember it.', 'هذا المنتج غير موجود لدينا بعد. أدخل قيمه مرة واحدة وسنحفظه.'],
  scanNoNumbers: ['We found the product but not its numbers. Type them from the pack.', 'وجدنا المنتج لكن دون قيمه. أدخلها من العبوة.'],
  scanOffline: ['Could not reach the food database. Check your internet and try again.', 'تعذّر الاتصال بقاعدة بيانات الأطعمة. تحقق من الإنترنت وحاول مجدداً.'],
  scanRemember: ['Barcode {code} will be remembered for next time.', 'سيُحفظ الباركود {code} للمرة القادمة.'],
  cat_protein: ['Protein', 'بروتين'],
  cat_carbs: ['Carbs', 'نشويات'],
  cat_fats: ['Fats', 'دهون'],
  cat_dairy: ['Dairy', 'ألبان'],
  cat_fruit: ['Fruit', 'فاكهة'],
  cat_veg: ['Vegetables', 'خضار'],
  cat_dishes: ['Dishes', 'أطباق'],
  cat_snacks: ['Snacks', 'وجبات خفيفة'],
  cat_drinks: ['Drinks', 'مشروبات'],
  cat_mine: ['Mine', 'خاصتي'],
  // meals: review
  mReviewQ: ['Your day of eating', 'يومك الغذائي'],
  mTotal: ['Total', 'الإجمالي'],
  mTargetLine: ['Target {n} kcal', 'الهدف {n} سعرة'],
  mClose: ['You are on target.', 'أنت ضمن الهدف.'],
  mUnder: ['You are {n} kcal under your target. Add a little more, or save as it is.', 'ينقصك {n} سعرة عن هدفك. أضف القليل أو احفظ كما هو.'],
  mOverT: ['You are {n} kcal over your target. Lower an amount, or save as it is.', 'تجاوزت هدفك بمقدار {n} سعرة. خفّف كمية أو احفظ كما هو.'],
} as const;

export type BuildKey = keyof typeof text;

/** The builder's own t(): b('step', { a: 1, b: 5 }). */
export function useB() {
  const { lang } = useApp();
  return (key: BuildKey, vars?: Record<string, string | number>) => {
    let s: string = text[key][lang === 'ar' ? 1 : 0];
    if (vars) for (const k of Object.keys(vars)) s = s.replace(`{${k}}`, String(vars[k]));
    return s;
  };
}
