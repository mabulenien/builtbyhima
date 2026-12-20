// "Paste a plan": turns a plan written as a plain text message into the app's workout week and meal plan.
// No AI and no internet: it reads a simple, forgiving format (see PLAN_EXAMPLE), in English or Arabic.
//
//   WORKOUT
//   Day 1: Push / دفع | 75 min
//   - Barbell bench press | 4 x 6-8 | rest 120 | note: last set to failure
//   Abs:
//   - Hanging leg raise | 3 x 12
//   Cardio: 30 min | Incline walk
//   Day 2: Rest | Cardio: 30 min walk
//
//   MEALS
//   Target: 2300 kcal | P 200 | C 220 | F 70 | Water 3 L
//   Meal 1: Breakfast / الإفطار | 08:00 | 680 kcal | P 37 | C 60 | F 25
//   EN: 4 whole eggs, 2 slices brown toast
//   AR: 4 بيضات، شريحتا توست أسمر

import type { Muscle } from '../components/Mannequin';
import type { MealPlan } from '../state/data';
import { foodById, foodFinder, macros as foodMacros, type Food } from './foods';
import { GROUPS, library, type LibEx } from './library';
import type { Exercise, PlanDay } from './plan';
import type { Meal } from './sample';
import { norm } from './search';

export type Warn = { en: string; ar: string };
export type Parsed = {
  days: PlanDay[] | null;
  meals: MealPlan | null;
  warnings: Warn[];
  /** exercises that are not in the 3D list: they are left out (Hima, 30 Nov: plans use only exercises with a 3D demo) */
  custom: string[];
};

const AR = /[؀-ۿ]/;
const digits = (s: string) => s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

/** One clean line: Western digits, no markdown, no bullet. `bullet` says whether it had one. */
function clean(raw: string): { text: string; bullet: boolean } {
  // "3*12" keeps its star (sets x reps); markdown stars and marks go
  let s = digits(raw).replace(/&amp;/gi, '&').replace(/(\d)\s*\*\s*(\d)/g, '$1x$2').replace(/[*_`#>]/g, '').replace(/‏|‎/g, '').trim();
  const m = s.match(/^(?:[-•–—·▪◦]|\d{1,2}[.)])\s+(.*)$/);
  const bullet = !!m;
  if (m) s = m[1].trim();
  return { text: s, bullet };
}

/** "Push / دفع" → both names. One language given → the same text for both. */
function names(s: string): { en: string; ar: string } {
  const parts = s.split(/\s+\/\s+|\s*\/\s*(?=[؀-ۿ])|(?<=[؀-ۿ])\s*\/\s*/).map((x) => x.trim()).filter(Boolean);
  let en = parts.find((p) => !AR.test(p)) ?? '';
  let ar = parts.find((p) => AR.test(p)) ?? '';
  if (!en && !ar) en = ar = s.trim();
  return { en: en || ar, ar: ar || en };
}

const num = (s: string | undefined) => (s ? Number(s.replace(/,/g, '')) : NaN);

// ---------- exercises ----------

const STOP = new Set(['the', 'a', 'with', 'on', 'or', 'and', 'of', 'ال', 'على', 'مع', 'او']);
const words = (s: string) => norm(s).split(' ').filter((w) => w && !STOP.has(w));
const lib = library.map((e) => ({ e, en: words(e.en), ar: words(e.ar), all: new Set([...words(e.en), ...words(e.ar), ...words(e.alt)]) }));
/** one letter added, dropped or changed ("lateral" / "latteral", "pushdown" / "pushdwn") */
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, miss = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) (i++, j++);
    else {
      if (++miss > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else (i++, j++);
    }
  }
  return miss + (a.length - i) + (b.length - j) <= 1;
}
const same = (a: string, b: string) =>
  a === b ||
  (a.length >= 3 && b.length >= 3 && (a === b + 's' || b === a + 's' || a === b + 'es' || b === a + 'es')) ||
  // one letter off: long English words, or Arabic words of 4+ letters ("دمبل" / "دمبلز")
  (Math.min(a.length, b.length) >= (AR.test(a) ? 4 : 5) && near(a, b));

/** gym shorthand written out, so "Incline DB press" and "Lat pull down" find their exercise */
function expand(s: string) {
  return s
    .replace(/\bdbs?\b/gi, 'dumbbell')
    .replace(/\bbb\b/gi, 'barbell')
    .replace(/\bkb\b/gi, 'kettlebell')
    .replace(/\bohp\b/gi, 'overhead press')
    .replace(/\brdls?\b/gi, 'romanian deadlift')
    .replace(/\bsldl\b/gi, 'stiff leg deadlift')
    .replace(/\bext\b\.?/gi, 'extension')
    .replace(/\bpull\s*-?\s*downs?\b/gi, 'pulldown')
    .replace(/\bpush\s*-?\s*downs?\b/gi, 'pushdown')
    .replace(/\bpull\s*-?\s*ups?\b/gi, 'pull-ups')
    .replace(/\bchin\s*-?\s*ups?\b/gi, 'chin-ups')
    .replace(/\bpush\s*-?\s*ups?\b/gi, 'push-ups')
    .replace(/\btricep\b/gi, 'triceps')
    .replace(/\bbicep\b/gi, 'biceps')
    .replace(/\bt\s*-?\s*bar\b/gi, 't-bar')
    .replace(/\bez\s*-?\s*bar\b/gi, 'ez-bar');
}

/** The library exercise this name means, or nothing when it is not clearly one of them. */
// a plain name means the everyday version of the exercise (most coaches write it this way)
const PLAIN: Record<string, string> = {
  'leg press': 'lp45',
  'lateral raise': 'dblateral',
  'side lateral raise': 'dblateral',
  'skull crusher': 'skull',
  'preacher curl': 'preacher',
  'ليج برس': 'lp45',
  'تجديف كابل': 'cable-row',
  // common names that the word match gets wrong or misses (checked by scripts/test-coverage.mjs)
  'push up': 'pushup',
  'push ups': 'pushup',
  'sit ups': 'declinesitup',
  'step ups': 'boxstepup',
  'chin ups': 'pullup',
  pushup: 'pushup',
  'chest dip': 'dips',
  dip: 'dips',
  'step up': 'boxstepup',
  'sit up': 'declinesitup',
  situp: 'declinesitup',
  hyperextension: 'backext',
  'back extension': 'backext',
  'dumbbell curl': 'dbcurl',
  'db curl': 'dbcurl',
  'bicep curl': 'dbcurl',
  'hip abduction machine': 'abductor',
  'hip abduction': 'abductor',
  'tricep pushdown': 'pushdown',
  'triceps pushdown': 'pushdown',
  plank: 'plank',
  crunch: 'crunch',
  'chin up': 'pullup',
  'ديدليفت': 'deadlift',
  'بلانك': 'plank',
  'كرانش': 'crunch',
  'ترايسبس حبل': 'ropepush',
  'ضغط كتف': 'shoulder-press',
  'ضغط اكتاف': 'shoulder-press',
  'ضغط': 'pushup',
  'بوش اب': 'pushup',
  'متوازي': 'dips',
  'عقلة': 'pullup',
};
const singular = (w: string) => (w.length > 4 && w.endsWith('es') && !w.endsWith('ses') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

export function match(name: { en: string; ar: string }): LibEx | undefined {
  const plain = PLAIN[words(expand(name.en)).map(singular).join(' ')] ?? PLAIN[name.ar.trim().replace(/\s+/g, ' ')];
  if (plain) {
    const e = library.find((x) => x.id === plain);
    if (e) return e;
  }
  let best: { e: LibEx; score: number } | undefined;
  for (const q of [expand(name.en), name.ar]) {
    const qw = words(q);
    if (!qw.length) continue;
    for (const x of lib) {
      for (const own of [x.en, x.ar]) {
        if (!own.length) continue;
        const inOwn = qw.filter((w) => own.some((o) => same(o, w))).length;
        const exact = inOwn === qw.length && qw.length === own.length;
        // every typed word is one of this exercise's words, and it names most of the exercise
        const knownN = qw.filter((w) => [...x.all].some((o) => same(o, w))).length;
        const known = knownN === qw.length;
        const cover = inOwn / own.length;
        // one clear word ("squats") or another known name ("skull crushers") is enough; a longer name may
        // carry one extra word ("Tricep pushdown rope" is the rope pushdown), at a lower score
        const score = exact
          ? 100
          : known && (inOwn >= 1 || qw.length >= 2)
            ? 40 + cover * 40 + Math.min(qw.length, 3)
            : qw.length >= 3 && knownN === qw.length - 1 && inOwn >= 2
              ? 20 + cover * 20 + knownN
              : known && qw.length === 1
                ? // one word known only by another name ("سكوات"): the exercise with the fewest other names
                  30 - Math.min(9, words(x.e.alt).length) / 10
                : 0;
        if (score && (!best || score > best.score)) best = { e: x.e, score };
      }
    }
  }
  return best?.e;
}

const MUSCLE_WORDS: [Muscle, string][] = [
  ['chest', 'chest pec bench fly صدر'],
  ['back', 'back lat row pull pulldown deadlift ظهر سحب تجديف عقله'],
  ['delts', 'shoulder delt lateral overhead raise كتف اكتاف رفرفه'],
  ['arms', 'bicep biceps tricep triceps curl pushdown arm بايسبس ترايسبس ذراع'],
  ['quads', 'quad squat leg lunge extension فخذ قرفصاء رجل ارجل طعن'],
  ['hams', 'hamstring ham rdl خلفي'],
  ['glutes', 'glute hip thrust bridge ارداف ورك'],
  ['calves', 'calf calves سمانه'],
  ['abs', 'abs ab core crunch plank بطن بلانك'],
];
function muscleOf(text: string): Muscle | undefined {
  const w = words(text);
  for (const g of GROUPS) if (g.id !== 'full' && w.some((x) => words(`${g.en} ${g.ar}`).includes(x))) return (g.id === 'shoulders' ? 'delts' : g.id === 'biceps' || g.id === 'triceps' ? 'arms' : g.id) as Muscle;
  for (const [m, list] of MUSCLE_WORDS) if (w.some((x) => list.split(' ').some((k) => same(k, x)))) return m;
  return undefined;
}

// "4 x 8", "4x8-10", "4 × 8 to 10", "3 sets of 12 reps", "3 sets x 8", "4 مجموعات × 10", "3 x 30s" (a hold)
const SETS = /(\d{1,2})\s*(?:x|×|✕|\*|sets?\s*(?:of|x|×)?|مجموعات?\s*(?:من|في|×|x)?|مجموعه\s*(?:من|في|×|x)?)\s*(\d{1,3}(?:\s*(?:[-–—]|to|الى|إلى)\s*\d{1,3})?)\s*(s\b|sec\b|secs\b|seconds\b|ث\b|ثانيه|ثانية|ثوان)?/i;
/** "8 - 10", "8 to 10", "8 إلى 10" -> "8–10"; a hold in seconds gets an "s". */
const repsText = (m: RegExpMatchArray) => m[2].replace(/\s*(?:[-–—]|to|الى|إلى)\s*/i, '–') + (m[3] ? 's' : '');
const REST = /(?:rest|راحه|راحة)\s*:?\s*(\d+(?:\.\d+)?)\s*(s|sec|secs|seconds|ث|ثانيه|ثانية|m|min|mins|minutes|د|دقيقه|دقيقة|دقائق)?/i;

function exercise(line: string, inAbs: boolean, used: Set<string>, out: Parsed): Exercise | null {
  const parts = line.split('|').map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  let head = parts[0];
  let sets: number | undefined;
  let reps: string | undefined;
  let rest: number | undefined;
  let note: string | undefined;
  let muscle: Muscle | undefined;
  parts.forEach((p, i) => {
    const noteM = p.match(/^(?:note|notes|ملاحظه|ملاحظة)\s*:?\s*(.+)$/i);
    if (noteM) {
      note = noteM[1];
      return;
    }
    const r = p.match(REST);
    if (r) {
      const v = Number(r[1]);
      rest = Math.round(/^(m|د)/i.test(r[2] ?? '') ? v * 60 : v);
    }
    const s = p.match(SETS);
    if (s && sets == null) {
      sets = Number(s[1]);
      reps = repsText(s);
      if (i === 0) {
        head = p.slice(0, s.index).replace(/[:,\-–—\s]+$/, '');
        // "4x10 Bench press": the name comes after the sets
        if (!head.trim()) head = p.slice((s.index ?? 0) + s[0].length).replace(/^[\s:,\-–—]*(?:reps?\b|تكرار(?:ات)?)?[\s:,\-–—]*/i, '');
      }
    }
    if (i > 0 && !r && !s) muscle = muscle ?? muscleOf(p);
  });
  const name = names(head);
  if (!name.en) return null;
  const hit = match(name);
  let id: string;
  if (hit && !used.has(hit.id)) id = hit.id;
  else {
    const base = 'c-' + (norm(name.en).replace(/ /g, '-').slice(0, 40) || 'x');
    id = base;
    for (let i = 2; used.has(id); i++) id = `${base}-${i}`;
    if (!hit) {
      out.custom.push(name.en);
      out.warnings.push({ en: `"${name.en}" has no 3D demo, so it was left out. Use an exercise from the app's list.`, ar: `«${name.ar}» بلا عرض ثلاثي الأبعاد فتُرك. استخدم تمريناً من قائمة التطبيق.` });
      return null;
    }
    out.warnings.push({ en: `"${hit.en}" is written twice in one day. The second one was left out.`, ar: `«${hit.ar}» مكتوب مرتين في اليوم نفسه. تُرك الثاني.` });
    return null;
  }
  used.add(id);
  const ex: Exercise = {
    id,
    en: hit ? hit.en : name.en,
    ar: hit ? hit.ar : name.ar,
    sets: Math.min(10, Math.max(1, sets ?? hit?.sets ?? 3)),
    reps: reps ?? hit?.reps ?? '12',
    primary: hit?.primary ?? muscle ?? muscleOf(`${name.en} ${name.ar}`) ?? (inAbs ? 'abs' : 'chest'),
    rest: Math.min(600, Math.max(15, rest ?? 90)),
    last: [],
  };
  if (hit?.secondary) ex.secondary = hit.secondary;
  if (hit?.bodyweight) ex.bodyweight = true;
  if (note) ex.note = names(note);
  return ex;
}

// ---------- the reader ----------

const DAY = /^(?:day|اليوم|يوم)\s*(\d{1,2})\s*[:\-–—.)]?\s*(.*)$/i;
// "Day One: Push", "اليوم الأول: دفع", "Monday: Legs", "السبت - صدر": also a day header
const ORD = 'one|two|three|four|five|six|seven|first|second|third|fourth|fifth|sixth|seventh|الأول|الاول|الثاني|الثالث|الرابع|الخامس|السادس|السابع';
const DAY_WORD = new RegExp(`^(?:(?:day|اليوم|يوم)\\s+(?:${ORD})|(?:${ORD})\\s+day|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|(?:يوم\\s+)?(?:السبت|الأحد|الاحد|الإثنين|الاثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|الجمعه))\\s*(?:[:\\-–—.)]\\s*(.*)|$)`, 'i');
/** A day header line: the text after it ("Push | 70 min"), or null when the line is not one. */
function dayHead(text: string): string | null {
  const m = text.match(DAY);
  if (m) return m[2];
  const w = text.match(DAY_WORD);
  return w ? (w[1] ?? '') : null;
}
/** A line of its own that adds to the exercise above it: "Rest 60s", "Note: slow on the way down". */
const NOTE_LINE = /^(?:note|notes|ملاحظه|ملاحظة|ملاحظات)\s*[:\-–—]?\s*(.+)$/i;
const REST_LINE = /^(?:rest|راحه|راحة)\s*[:\-–—]?\s*\d/i;
const MEAL = /^(?:meal|الوجبه|الوجبة|وجبه|وجبة)\s*(\d{1,2})\s*[:\-–—.)]?\s*(.*)$/i;
const CARDIO = /^(?:cardio|كارديو|الكارديو)\s*[:\-–—]?\s*(.*)$/i;
const ABS = /^(?:abs|core|abs circuit|البطن|بطن|تمارين البطن)\s*:?\s*$/i;
const RESTDAY = /^(?:rest|rest day|off|راحه|راحة|يوم راحه|يوم راحة)(?![a-z])/i;
const TARGET = /^(?:target|targets|daily|daily target|total|الهدف|المجموع|الهدف اليومي)\s*[:\-–—]\s*(.*)$/i;
const MIN = /(\d{1,3})\s*(?:min|mins|minutes|m\b|د\b|دقيقه|دقيقة|دقائق)/i;
// a meal named by its time of day, without "Meal 1:" ("Breakfast:", "Snack 2", "الغداء")
const MEAL_WORD = /^((?:breakfast|brunch|lunch|dinner|supper|snack(?:\s*\d)?|pre[\s-]?workout(?:\s*meal)?|post[\s-]?workout(?:\s*meal)?|before bed|suhoor|suhur|iftar|الفطار|فطار|الفطور|فطور|الإفطار|الافطار|افطار|إفطار|الغداء|غداء|العشاء|عشاء|سناك|وجبه خفيفه|وجبة خفيفة|السحور|سحور|قبل التمرين|بعد التمرين|قبل النوم))\s*(?:[:\-–—|(]\s*(.*)|$)/i;
// words that name a workout day ("Push day", "Chest & triceps", "Upper body", "يوم الصدر")
const DAY_WORDS = /\b(?:day|push|pull|legs?|upper|lower|full\s*body|chest|back|shoulders?|arms|glutes?|delts|hamstrings?|quads?|biceps|triceps|cardio day|rest)\b|يوم|دفع|سحب|رجل|ارجل|أرجل|صدر|ظهر|اكتاف|أكتاف|كتف|ذراع|باي|تراي/i;

const CARDIO_AR: Record<string, string> = { walk: 'مشي', walking: 'مشي', 'incline walk': 'مشي بميل', treadmill: 'المشاية', bike: 'الدراجة', cycling: 'الدراجة', stairmaster: 'جهاز الدرج', elliptical: 'الإليبتيكال', 'outdoor walk': 'مشي في الخارج', run: 'جري', running: 'جري', swimming: 'سباحة' };

function cardio(text: string): PlanDay['cardio'] {
  const m = text.match(MIN);
  const minutes = m ? Number(m[1]) : 0;
  const what = text.replace(MIN, '').replace(/^[\s|:,\-–—]+|[\s|:,\-–—]+$/g, '').replace(/\s*\|\s*/g, ' · ');
  const n = what ? names(what) : { en: 'Cardio · steady pace', ar: 'كارديو · وتيرة ثابتة' };
  if (n.ar === n.en && !AR.test(n.ar)) n.ar = CARDIO_AR[n.en.toLowerCase()] ?? n.ar;
  return { minutes: minutes || 20, en: n.en, ar: n.ar };
}

function macros(text: string) {
  const t = text.replace(/,(?=\d{3})/g, '');
  const pick = (re: RegExp) => {
    const m = t.match(re);
    return m ? Number(m[1] ?? m[2]) : undefined;
  };
  const water = t.match(/(\d+(?:\.\d+)?)\s*(ml|مل|l\b|liters?|litres?|لتر)/i);
  return {
    kcal: pick(/(\d{2,5})\s*(?:kcal|cal|calories|سعره|سعرة|سعرات)/i),
    protein: pick(/(?:\bp(?:rotein)?|بروتين)\s*:?\s*(\d{1,3})|(\d{1,3})\s*g?\s*(?:protein|بروتين)/i),
    carbs: pick(/(?:\bc(?:arbs?)?|كارب|كربوهيدرات|نشويات)\s*:?\s*(\d{1,3})|(\d{1,3})\s*g?\s*(?:carbs?|كارب|كربوهيدرات)/i),
    fat: pick(/(?:\bf(?:ats?)?|دهون)\s*:?\s*(\d{1,3})|(\d{1,3})\s*g?\s*(?:fats?|دهون)/i),
    water: water ? Math.round(/^(ml|مل)/i.test(water[2]) ? Number(water[1]) : Number(water[1]) * 1000) : undefined,
  };
}

const restDay = (i: number): PlanDay => ({ id: `d${i + 1}`, en: 'Rest day', ar: 'يوم راحة', minutes: 0, rest: true, exercises: [], abs: [], cardio: { minutes: 0, en: '', ar: '' } });

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// a meal header in either language gets both names ("الغداء" -> Lunch / الغداء)
const MEAL_NAMES: [RegExp, string, string][] = [
  [/breakfast|فطار|فطور|افطار|إفطار/i, 'Breakfast', 'الإفطار'],
  [/brunch/i, 'Brunch', 'وجبة الضحى'],
  [/lunch|غداء/i, 'Lunch', 'الغداء'],
  [/dinner|supper|عشاء/i, 'Dinner', 'العشاء'],
  [/pre[\s-]?workout|قبل التمرين/i, 'Pre-workout', 'قبل التمرين'],
  [/post[\s-]?workout|بعد التمرين/i, 'Post-workout', 'بعد التمرين'],
  [/before bed|قبل النوم/i, 'Before bed', 'قبل النوم'],
  [/suhoor|suhur|سحور/i, 'Suhoor', 'السحور'],
  [/iftar/i, 'Iftar', 'الإفطار'],
  [/snack|سناك|خفيف/i, 'Snack', 'وجبة خفيفة'],
];
function mealName(word: string) {
  const hit = MEAL_NAMES.find(([re]) => re.test(word));
  if (!hit) return names(word);
  const num = word.match(/\d/)?.[0];
  return { en: num ? `${hit[1]} ${num}` : hit[1], ar: num ? `${hit[2]} ${num}` : hit[2] };
}

// day headers written as weekdays ("Monday - Upper", "السبت: صدر"): the gaps between them are rest days
const WEEKDAYS: [RegExp, number][] = [
  [/\b(?:monday|mon)\b|الاثنين|الإثنين/i, 0],
  [/\b(?:tuesday|tue|tues)\b|الثلاثاء/i, 1],
  [/\b(?:wednesday|wed)\b|الاربعاء|الأربعاء/i, 2],
  [/\b(?:thursday|thu|thur|thurs)\b|الخميس/i, 3],
  [/\b(?:friday|fri)\b|الجمعه|الجمعة/i, 4],
  [/\b(?:saturday|sat)\b|السبت/i, 5],
  [/\b(?:sunday|sun)\b|الاحد|الأحد/i, 6],
];
const weekdayOf = (line: string) => WEEKDAYS.find(([re]) => re.test(line))?.[1];

const finder = { en: foodFinder([], 'en'), ar: foodFinder([], 'ar') };
// plain words in a plan mean the everyday food, not the first search hit ("rice" is cooked white rice, not rice cakes)
const FOOD_ALIAS: Record<string, string> = {
  rice: 'white-rice', 'white rice': 'white-rice', 'brown rice': 'brown-rice', basmati: 'basmati', 'basmati rice': 'basmati',
  vegetables: 'mixed-veg', veggies: 'mixed-veg', veg: 'mixed-veg', 'mixed vegetables': 'mixed-veg', 'green vegetables': 'mixed-veg',
  salad: 'salad', 'green salad': 'salad', bread: 'brown-toast', 'brown bread': 'brown-toast', toast: 'brown-toast',
  رز: 'white-rice', ارز: 'white-rice', 'رز ابيض': 'white-rice', خضار: 'mixed-veg', خضروات: 'mixed-veg', سلطه: 'salad', 'سلطه خضراء': 'salad', توست: 'brown-toast',
};
const UNIT_G = /^(?:g|gm|gms|gr|grams?|جم|جرام|غ|غرام|ml|مل)$/i;
/** "200g chicken breast", "3 eggs", "Greek yogurt 200g", "2 slices brown bread", "salad": calories and macros */
function estimate(items: string) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const raw of items.split(/[·,،+\n]|\band\b|\sو\s/)) {
    const piece = digits(raw).trim();
    if (!piece) continue;
    const q = piece.match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|gr|grams?|ml|l|جم|جرام|غ|غرام|مل|كجم)?\b/i);
    const name = piece
      .replace(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|gr|grams?|ml|l|جم|جرام|غ|غرام|مل|كجم)?\b/i, ' ')
      .replace(/\b(?:slices?|pieces?|pcs?|cups?|tbsp|tsp|scoops?|whole|large|medium|small|of)\b|شرائح|شريحه|شريحة|حبات|حبه|حبة|كوب|ملعقه|ملعقة/gi, ' ')
      .trim();
    if (!name) continue;
    const alias = FOOD_ALIAS[norm(name)];
    const f: Food | undefined = (alias ? foodById(alias) : undefined) ?? (AR.test(name) ? finder.ar : finder.en)(name, 1)[0];
    if (!f) continue;
    let qty = f.serving;
    if (q) {
      const v = Number(q[1]);
      const unit = q[2] ?? '';
      if (/^(kg|كجم)$/i.test(unit)) qty = f.unit === 'pc' ? f.serving : v * 1000;
      else if (/^l$/i.test(unit)) qty = f.unit === 'pc' ? f.serving : v * 1000;
      else if (UNIT_G.test(unit)) qty = f.unit === 'pc' ? f.serving : v;
      else qty = f.unit === 'pc' ? v : v <= 10 ? v * f.serving : v;
    }
    const m = foodMacros(f, qty);
    t.kcal += m.kcal;
    t.protein += m.protein;
    t.carbs += m.carbs;
    t.fat += m.fat;
  }
  return { kcal: Math.round(t.kcal), protein: Math.round(t.protein), carbs: Math.round(t.carbs), fat: Math.round(t.fat) };
}

const LINE_NOT_FOOD = new Set(['sauce', 'pickle', 'pickles', 'pickled', 'dressing', 'صلصه', 'مخلل', 'مخللات', 'تتبيله']);
// words that describe a food rather than name it ("green" apple, "white" rice)
const NOT_HEAD = new Set(['green', 'white', 'brown', 'red', 'light', 'lean', 'mixed', 'sweet', 'plain', 'whole', 'low', 'full', 'dark', 'milk']);
/**
 * The built-in food one line of a meal is about ("200 g chicken" -> chicken breast), for its photo.
 * Strict on purpose: a wrong photo is worse than none, so the food's own name or one of its
 * other names has to be a word of the line ("smoky peri-peri sauce" finds nothing).
 */
export function foodOfLine(line: string): Food | undefined {
  const name = digits(line)
    .replace(/\(.*?\)/g, ' ')
    .replace(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|gr|grams?|ml|l)?\b/gi, ' ')
    .replace(/(^|\s)(?:جم|جرام|غ|غرام|مل|كجم)(?=\s|$)/g, ' ')
    .replace(/\b(?:slices?|pieces?|pcs?|cups?|tbsp|tsp|scoops?|whole|large|medium|small|of)\b|شرائح|شريحه|شريحة|حبات|حبه|حبة|كوب|ملعقه|ملعقة/gi, ' ')
    .trim();
  if (!name) return undefined;
  const alias = FOOD_ALIAS[norm(name)];
  if (alias) return foodById(alias);
  const all = norm(name).split(' ').filter(Boolean);
  // a long line describes a dish or a way of cooking, and a sauce or pickle is not the food it is made of
  if (all.length > 3 || all.some((w) => LINE_NOT_FOOD.has(w))) return undefined;
  const words = new Set(all);
  let best: Food | undefined;
  let top = 0;
  for (const f of (AR.test(name) ? finder.ar : finder.en)(name, 6)) {
    let score = 0;
    for (const full of [f.en, f.ar]) {
      const fw = norm(full.replace(/\(.*?\)/g, ' ')).split(' ').filter(Boolean);
      const head = fw.find((w) => !NOT_HEAD.has(w));
      if (fw.length && fw.every((w) => words.has(w))) score = Math.max(score, 4);
      else if (head && head === all[0]) score = Math.max(score, 3);
      else if (head && words.has(head)) score = Math.max(score, 2);
    }
    // other names count only when the line is just the food ("دجاج", "berries")
    if (!score && all.length <= 2 && norm(f.alt.replace(/[\^_]/g, ' ')).split(' ').some((w) => w.length >= 3 && words.has(w))) score = 1;
    if (score > top) [best, top] = [f, score];
  }
  return best;
}

export function readPlan(message: string): Parsed {
  const out: Parsed = { days: null, meals: null, warnings: [], custom: [] };
  const days: PlanDay[] = [];
  const meals: Meal[] = [];
  const given = new Map<PlanDay, number>(); // minutes written for a day
  const wd: (number | undefined)[] = []; // the weekday a day header named
  let target: ReturnType<typeof macros> | null = null;
  let mode: 'none' | 'workout' | 'meals' = 'none';
  let day: PlanDay | null = null;
  let meal: Meal | null = null;
  let inAbs = false;
  let used = new Set<string>();
  const skipped: string[] = [];

  for (const raw of message.split(/\r?\n/)) {
    const { text, bullet } = clean(raw);
    if (!text || /^[-=_\s]+$/.test(text)) continue;
    const bare = text.replace(/[:\s]+$/, '');
    if (/^(?:bbh plan|plan)$/i.test(bare)) continue;
    if (/^(?:workout|workouts|workout plan|training|training plan|التمرين|التمارين|خطه التمرين|خطة التمرين|برنامج التمرين)$/i.test(bare)) {
      mode = 'workout';
      continue;
    }
    if (/^(?:meals|meal plan|nutrition|nutrition plan|diet|food|الوجبات|التغذيه|التغذية|نظام الوجبات|النظام الغذائي)$/i.test(bare)) {
      mode = 'meals';
      day = null;
      continue;
    }

    const startDay = (dh: string) => {
      mode = 'workout';
      meal = null;
      inAbs = false;
      used = new Set();
      const parts = dh.split('|').map((p) => p.trim()).filter(Boolean);
      // "Push Day (Chest, Shoulders, Triceps)" -> "Push Day"
      const head = (parts[0] ?? '').replace(/\s*\(.*$/, '').replace(/[:\-–—\s]+$/, '').trim() || (parts[0] ?? '').trim();
      const isRest = RESTDAY.test(head) || !head;
      const n = isRest ? { en: 'Rest day', ar: 'يوم راحة' } : names(head);
      const d: PlanDay = { id: `d${days.length + 1}`, en: n.en, ar: n.ar, minutes: 0, rest: isRest && !!head ? true : undefined, exercises: [], abs: [], cardio: { minutes: 0, en: '', ar: '' } };
      for (const p of parts.slice(1)) {
        const cm = p.match(CARDIO);
        if (cm) d.cardio = cardio(cm[1]);
        else if (MIN.test(p)) given.set(d, Number(p.match(MIN)![1]));
      }
      days.push(d);
      day = d;
      return d;
    };
    const dh = bullet ? null : dayHead(text);
    if (dh != null) {
      wd[days.length] = weekdayOf(text);
      day = startDay(dh);
      mode = 'workout';
      continue;
    }

    const mm = !bullet && text.match(MEAL);
    if (mm) {
      mode = 'meals';
      day = null;
      const parts = mm[2].split('|').map((p) => p.trim()).filter(Boolean);
      const time = parts.find((p) => /^\d{1,2}[:.]\d{2}\s*(?:am|pm|ص|م)?$/i.test(p));
      const head = parts[0] && parts[0] !== time && !/\d\s*(?:kcal|cal|سعر)/i.test(parts[0]) ? parts[0] : '';
      const n = head ? names(head) : { en: `Meal ${mm[1]}`, ar: `الوجبة ${mm[1]}` };
      const m = macros(parts.slice(head ? 1 : 0).join(' | '));
      meal = { id: `m${meals.length + 1}`, time: time ?? String(meals.length + 1), en: n.en, ar: n.ar, kcal: m.kcal ?? 0, protein: m.protein ?? 0, carbs: m.carbs ?? 0, fat: m.fat ?? 0, itemsEn: '', itemsAr: '' };
      if (m.kcal == null) out.warnings.push({ en: `${n.en}: no calories written.`, ar: `${n.ar}: لم تُكتب السعرات.` });
      meals.push(meal);
      continue;
    }

    // "Breakfast:", "Lunch - 650 kcal", "الغداء": a meal header without "Meal 1"
    const mw = !bullet && !SETS.test(text) ? text.match(MEAL_WORD) : null;
    if (mw) {
      mode = 'meals';
      day = null;
      const rest = (mw[2] ?? '').replace(/\)\s*$/, '').trim();
      const n = mealName(mw[1]);
      const m = macros(rest);
      const hasNums = m.kcal != null || m.protein != null;
      meal = { id: `m${meals.length + 1}`, time: String(meals.length + 1), en: cap(n.en), ar: n.ar, kcal: m.kcal ?? 0, protein: m.protein ?? 0, carbs: m.carbs ?? 0, fat: m.fat ?? 0, itemsEn: '', itemsAr: '' };
      // "Lunch: 200 g chicken, rice": the foods written on the same line
      if (rest && !hasNums) meal[AR.test(rest) ? 'itemsAr' : 'itemsEn'] = rest;
      meals.push(meal);
      continue;
    }

    const tm = text.match(TARGET);
    if (tm && mode !== 'workout') {
      mode = 'meals';
      target = macros(tm[1]);
      continue;
    }

    // free-written plans: a short line that names a workout day ("Push Day (Chest, Shoulders)", "Leg day",
    // "Upper body") starts a day even without "Day 1:"; any line naming one of our exercises is an exercise
    if (mode !== 'meals' && !bullet && !SETS.test(text) && !ABS.test(text) && !CARDIO.test(text) && !NOTE_LINE.test(text) && !REST_LINE.test(text)
        && text.length <= 60 && DAY_WORDS.test(norm(text) + ' ' + text) && !match(names(text.replace(/\(.*\)/, '')))) {
      day = startDay(text);
      mode = 'workout';
      continue;
    }
    if (mode !== 'meals' && !day && (bullet || SETS.test(text) || ABS.test(text) || !!match(names(text.split('|')[0])))) {
      // exercises before any day header: they are day 1
      day = startDay('Workout / تمرين');
      mode = 'workout';
    }

    if (mode === 'workout' && day) {
      if (ABS.test(text)) {
        inAbs = true;
        continue;
      }
      const cm = text.match(CARDIO);
      if (cm) {
        day.cardio = cardio(cm[1]);
        continue;
      }
      // a rest or a note written on its own line belongs to the exercise just above it
      const list = inAbs ? day.abs : day.exercises;
      const last = list[list.length - 1];
      const nm = text.match(NOTE_LINE);
      if (last && nm) {
        const add = names(nm[1]);
        last.note = last.note ? { en: `${last.note.en} · ${add.en}`, ar: `${last.note.ar} · ${add.ar}` } : add;
        continue;
      }
      const rm = REST_LINE.test(text) && text.match(REST);
      if (last && rm) {
        const v = Number(rm[1]);
        last.rest = Math.min(600, Math.max(15, Math.round(/^(m|د)/i.test(rm[2] ?? '') ? v * 60 : v)));
        continue;
      }
      if (bullet || SETS.test(text) || !!match(names(text.split('|')[0]))) {
        const ex = exercise(text, inAbs, used, out);
        if (ex) {
          (inAbs ? day.abs : day.exercises).push(ex);
          day.rest = undefined;
        }
        continue;
      }
    }

    if (mode === 'meals' && meal) {
      const lm = text.match(/^(en|english|ar|arabic|عربي|انجليزي|إنجليزي)\s*[:\-–—]\s*(.+)$/i);
      const body = lm ? lm[2] : text;
      const toAr = lm ? /^(ar|arabic|عربي)$/i.test(lm[1]) : AR.test(body);
      const key = toAr ? 'itemsAr' : 'itemsEn';
      meal[key] = meal[key] ? `${meal[key]} · ${body}` : body;
      continue;
    }

    skipped.push(text);
  }

  // ---- workout: always a week of 7 ----
  if (days.length) {
    let list = days;
    // weekdays given for every day (and each once): put them on their weekdays, rest days in between
    const named = days.map((_, i) => wd[i]);
    if (days.length > 1 && days.length < 7 && named.every((x) => x != null) && new Set(named).size === named.length) {
      const start = named[0]!;
      list = Array.from({ length: 7 }, (_, k) => {
        const at = named.indexOf((start + k) % 7);
        return at >= 0 ? days[at] : restDay(k);
      });
      list.forEach((d, i) => (d.id = `d${i + 1}`));
    }
    if (list.length > 7) {
      out.warnings.push({ en: `The message has ${list.length} days. Only the first 7 are used.`, ar: `في الرسالة ${list.length} أيام. استُخدمت أول 7 فقط.` });
      list = list.slice(0, 7);
    } else if (list.length < 7) {
      out.warnings.push({ en: `The message has ${list.length} ${list.length === 1 ? 'day' : 'days'}. The other ${7 - list.length} were made rest days.`, ar: `في الرسالة ${list.length} أيام. جُعلت الأيام ${7 - list.length} الباقية راحة.` });
      list = [...list, ...Array.from({ length: 7 - list.length }, (_, i) => restDay(days.length + i))];
    }
    list.forEach((d, i) => {
      const empty = !d.exercises.length && !d.abs.length;
      if (empty) {
        if (!d.rest && d.en !== 'Rest day') out.warnings.push({ en: `Day ${i + 1} (${d.en}) has no exercises. It was made a rest day.`, ar: `اليوم ${i + 1} (${d.ar}) بلا تمارين. جُعل يوم راحة.` });
        d.rest = true;
        d.minutes = d.cardio.minutes;
      } else {
        d.rest = undefined;
        const sets = [...d.exercises, ...d.abs].reduce((s, e) => s + e.sets, 0);
        const secs = [...d.exercises, ...d.abs].reduce((s, e) => s + e.sets * ((e.rest ?? 90) + 45), 0);
        d.minutes = given.get(d) ?? Math.max(20, Math.round((secs / 60 + d.cardio.minutes + 5) / 5) * 5);
        if (sets > 40) out.warnings.push({ en: `Day ${i + 1} has ${sets} sets. Check that this is what you want.`, ar: `اليوم ${i + 1} فيه ${sets} مجموعة. تأكد أن هذا ما تريده.` });
      }
    });
    if (list.every((d) => d.rest)) out.warnings.push({ en: 'No exercises were found in the workout part.', ar: 'لم يُعثر على تمارين في جزء التمرين.' });
    else out.days = list;
  }

  // ---- meals ----
  if (meals.length) {
    // no numbers written for a meal: worked out from its foods with the app's food list
    const guessed: string[] = [];
    for (const m of meals) {
      if (m.kcal) continue;
      const g = estimate(m.itemsEn || m.itemsAr);
      if (g.kcal > 0) {
        Object.assign(m, g);
        guessed.push(m.en);
      }
    }
    if (guessed.length)
      out.warnings.push({ en: `Calories for ${guessed.join(', ')} were worked out from the foods. Check them.`, ar: `حُسبت سعرات ${guessed.length} وجبات من الأطعمة المكتوبة. راجعها.` });
    const sum = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => meals.reduce((s, m) => s + m[k], 0);
    for (const m of meals) {
      if (!m.itemsEn && !m.itemsAr) out.warnings.push({ en: `${m.en}: no foods listed.`, ar: `${m.ar}: لم تُذكر الأطعمة.` });
      m.itemsEn = m.itemsEn || m.itemsAr;
      m.itemsAr = m.itemsAr || m.itemsEn;
    }
    const total = { kcal: target?.kcal ?? sum('kcal'), protein: target?.protein ?? sum('protein'), carbs: target?.carbs ?? sum('carbs'), fat: target?.fat ?? sum('fat') };
    if (target?.kcal && sum('kcal') && Math.abs(sum('kcal') - target.kcal) > target.kcal * 0.1) {
      out.warnings.push({ en: `The meals add up to ${sum('kcal')} kcal but the target says ${target.kcal}.`, ar: `مجموع الوجبات ${sum('kcal')} سعرة، والهدف المكتوب ${target.kcal}.` });
    }
    out.meals = { ...total, water: target?.water ?? 3000, meals };
  }

  if (skipped.length && (out.days || out.meals)) {
    const shown = skipped.slice(0, 3).map((s) => (s.length > 40 ? s.slice(0, 40) + '…' : s)).join(' / ');
    out.warnings.push({ en: `${skipped.length === 1 ? '1 line was' : `${skipped.length} lines were`} not understood and left out: ${shown}`, ar: `لم تُفهم ${skipped.length} أسطر وتُركت: ${shown}` });
  }
  return out;
}

/** A full message in the format, shown as the example and used by the tests. */
export const PLAN_EXAMPLE = `BBH PLAN

WORKOUT
Day 1: Push / دفع | 70 min
- Barbell bench press | 4 x 6-8 | rest 120
- Incline dumbbell press | 3 x 8-10
- Seated dumbbell shoulder press | 3 x 8-10
- Cable lateral raise | 3 x 12-15 | note: slow on the way down / انزل ببطء
- Cable pushdown | 3 x 12
Abs:
- Hanging leg raise | 3 x 12
- Cable crunch | 3 x 15
Cardio: 20 min | Incline walk / مشي بميل

Day 2: Pull / سحب
- Lat pulldown | 4 x 10
- Barbell row | 3 x 8
- Seated cable row | 3 x 12
- Face pulls | 3 x 15
- Barbell curl | 3 x 8-10

Day 3: Legs / أرجل
- Back squat | 4 x 6-8 | rest 150
- Romanian deadlift | 3 x 8-10
- Leg extension | 3 x 12-15
- Lying leg curl | 3 x 12
- Standing calf raise | 4 x 10-12

Day 4: Rest | Cardio: 30 min walk

Day 5: Upper / علوي
- Incline barbell press | 4 x 8
- Pull-ups | 3 x 6-8
- Arnold press | 3 x 10
- EZ-bar curl | 3 x 12
- Overhead rope triceps extension | 3 x 12

Day 6: Lower / سفلي
- Hack squat or leg press | 4 x 10-12
- Hip thrust | 4 x 8-10
- Walking lunges | 3 x 12
- Seated calf raise | 3 x 15

Day 7: Rest

MEALS
Target: 2300 kcal | P 200 | C 220 | F 70 | Water 3 L

Meal 1: Breakfast / الإفطار | 08:00 | 620 kcal | P 40 | C 55 | F 26
EN: 4 whole eggs, 2 slices brown toast, 1 apple
AR: 4 بيضات، شريحتا توست أسمر، تفاحة

Meal 2: Lunch / الغداء | 14:00 | 650 kcal | P 65 | C 70 | F 12
EN: 200 g grilled chicken, 150 g rice, salad
AR: 200 جم دجاج مشوي، 150 جم أرز، سلطة

Meal 3: Dinner / العشاء | 19:00 | 600 kcal | P 55 | C 55 | F 18
EN: 180 g lean beef, 200 g potatoes, vegetables
AR: 180 جم لحم قليل الدهن، 200 جم بطاطس، خضار

Meal 4: Before bed / قبل النوم | 22:00 | 430 kcal | P 40 | C 40 | F 14
EN: 250 g Greek yogurt, 40 g oats, 15 g nuts
AR: 250 جم زبادي يوناني، 40 جم شوفان، 15 جم مكسرات
`;
