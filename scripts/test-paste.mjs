// "Paste my plan" (Coach yourself): checks the reader on messy client text. The rule under test:
// a name is matched for certain ONLY when it is right; anything else is shown to be checked or picked,
// never swapped in silently.
// Run: npx -y esbuild scripts/test-paste.mjs --bundle --platform=node --format=esm --outfile=/tmp/tpaste.mjs --loader:.png=empty --loader:.jpg=empty --external:react-native --external:react && node /tmp/tpaste.mjs
import fs from 'node:fs';
import { matchInfo, mealFoods, readPlan } from '../src/data/planText.ts';

let bad = 0;
const fail = (msg) => {
  bad++;
  console.log('✗ ' + msg);
};
const AR = /[؀-ۿ]/;

// ---- 1. exercise names: [written, the right id] ('-' = not in the app; then it must not be "sure")
const EX = [
  ['Bench press', 'bench'], ['Flat bench', 'bench'], ['Benchpress', 'bench'], ['Barbell bench press', 'bench'], ['bench', 'bench'],
  ['Incline DB press', 'incline-db'], ['Incline dumbbell press', 'incline-db'], ['Inclin dumbbel press', 'incline-db'],
  ['Pec deck', 'pecdeck'], ['Pec dec', 'pecdeck'], ['Cable flys', 'chilo'], ['Cable crossover', 'chilo'],
  ['Dips', 'dips'], ['Push ups', 'pushup'], ['Pushups', 'pushup'], ['Diamond push ups', 'diamondpush'],
  ['Deadlift', 'deadlift'], ['Deadlifts', 'deadlift'], ['Dead lift', 'deadlift'], ['RDL', 'rdl'], ['Romanian deadlift', 'rdl'], ['Romanian dead lift', 'rdl'], ['Sumo deadlift', 'sumo'],
  ['Pull ups', 'pullup'], ['Pullups', 'pullup'], ['Chin ups', 'chinup'], ['Lat pulldown', 'lat-pulldown'], ['Lat pull down', 'lat-pulldown'], ['Lat pulldwon', 'lat-pulldown'],
  ['Seated row', 'cable-row'], ['Seated cable row', 'cable-row'], ['Barbell row', 'bb-row'], ['Barbell rows', 'bb-row'], ['One arm dumbbell row', 'onearmrow'],
  ['Face pulls', 'face-pull'], ['Face pull', 'face-pull'], ['Shrugs', 'shrug'],
  ['Military press', 'ohp'], ['OHP', 'ohp'], ['Arnold press', 'arnold'], ['Lateral raises', 'dblateral'], ['Lateral raise', 'dblateral'], ['Side laterals', 'dblateral'], ['Cable lateral raise', 'cable-lateral'],
  ['Barbell curl', 'bb-curl'], ['Barbel curls', 'bb-curl'], ['EZ bar curl', 'ez-curl'], ['Hammer curls', 'hammer'], ['Preacher curl', 'preacher'], ['Incline DB curl', 'incline-curl'],
  ['Tricep pushdown', 'pushdown'], ['Tricep push down', 'pushdown'], ['Rope pushdowns', 'ropepush'], ['Tricep pushdown rope', 'ropepush'], ['Skull crushers', 'skull'], ['Skullcrushers', 'skull'],
  ['Squats', 'squat'], ['Squat', 'squat'], ['Back squat', 'squat'], ['Front squat', 'frontsquat'], ['Goblet squat', 'goblet'], ['Bulgarian split squats', 'bulgarian'],
  ['Leg press', 'lp45'], ['Leg extensions', 'leg-ext'], ['Leg extentions', 'leg-ext'], ['Lying leg curls', 'lying-curl'], ['Seated leg curl', 'seated-curl'],
  ['Hip thrusts', 'hipthrust'], ['Walking lunges', 'lunge'], ['Calf raises', 'calf'], ['Seated calf', 'seated-calf'], ['Standing calf raise', 'calf'],
  ['Plank', 'plank'], ['Crunches', 'crunch'], ['Hanging leg raises', 'leg-raise'], ['Hanging knee raises', 'hkr'], ['Russian twists', 'russian'], ['Bicycle crunch', 'bicycle'],
  ['Abductor machine', 'abductor'], ['Hip abduction', 'abductor'], ['Back extension', 'backext'],
  ['Hip adduction', 'adductor'], ['Chinups', 'chinup'], ['Dumbbell bench press', 'dbbench'], ['Smith bench', 'smithbench'], ['Machine shoulder press', 'mcshoulder'], ['Seated DB shoulder press', 'shoulder-press'],
  ['Standing DB shoulder press', '-'], ['Rear delt machine', 'revdeck'], ['DB shrugs', 'dbshrug'], ['Cable shrugs', 'cshrug'], ['Close grip pulldown', 'cgpulldown'], ['Straight arm pulldown', 'sapd'],
  ['Single arm cable row', 'sarow'], ['Assisted pull up', 'asspullup'], ['Bench dips', 'benchdip'], ['Rope hammer curl', 'ropehammer'], ['Reverse curls', 'reversecurl'], ['DB skull crusher', 'dbskull'],
  ['Tricep kickback', 'kickback'], ['Pendulum squat', 'pendulum'], ['Jump squats', 'jumpsquat'], ['Reverse lunges', 'bwrevlunge'], ['DB RDL', 'dbrdl'], ['SLDL', 'stiffleg'], ['Good mornings', 'goodmorning'],
  ['Glute bridges', 'bwglutebridge'], ['Single leg glute bridge', 'slglutebridge'], ['Cable kickback', 'cablekick'], ['Kickback machine', 'kickbackmc'], ['Nordic curls', 'nordic'],
  ['Inner thigh machine', 'adductor'], ['Outer thigh machine', 'abductor'], ['Cable crunches', 'cable-crunch'], ['Lying leg raises', 'legraise'], ['Dead bugs', 'deadbug'], ['Kettlebell swings', 'kbswing'],
  ['Incline fly', 'incfly'], ['Decline DB press', 'dbdecline'], ['Neutral grip pull ups', 'ngpullup'], ['Leg curl seated', 'seated-curl'],
  ['رفرفة أمامي', 'dbfront'], ['تجديف بالبار', 'bb-row'], ['بايسبس دمبل', 'dbcurl'], ['بايسبس كابل', 'cablecurl'], ['ليج اكستنشن', 'leg-ext'], ['هيب ثرست', 'hipthrust'], ['فراشة', 'pecdeck'], ['سمانة جالس', 'seated-calf'],
  // not in the app: may be a guess to check, never "sure"
  ['Towel curl', '-'], ['Zercher squat', '-'], ['Landmine twist', '-'], ['Jefferson curl', '-'], ['Cossack squat', '-'],
  // Arabic
  ['بنش برس', 'bench'], ['بنش', 'bench'], ['تجميع دمبل', 'dbfly'], ['ضغط كتف دمبل', 'shoulder-press'], ['رفرفة جانبي', 'dblateral'], ['رفرفة خلفي جهاز', 'revdeck'],
  ['سحب عالي', 'lat-pulldown'], ['سحب أرضي', 'cable-row'], ['تجديف كابل', 'cable-row'], ['ديدليفت', 'deadlift'], ['ديدلفت', 'deadlift'], ['سكوات', 'squat'],
  ['ليج برس', 'lp45'], ['ترايسبس حبل', 'ropepush'], ['بايسبس بار', 'bb-curl'], ['هامر', 'hammer'], ['بلانك', 'plank'], ['كرانش', 'crunch'], ['عقلة', 'pullup'], ['متوازي', 'dips'],
];
let sure = 0;
for (const [w, want] of EX) {
  const h = matchInfo(AR.test(w) ? { en: '', ar: w } : { en: w, ar: w });
  if (h?.sure) {
    sure++;
    if (h.e.id !== want) fail(`"${w}" was matched for certain to ${h.e.id}, should be ${want}`);
  } else if (want !== '-' && h?.e.id !== want) console.log(`  (to check) "${w}" -> ${h?.e.id ?? 'not found'}, right one is ${want}`);
}
console.log(`Exercise names: ${sure}/${EX.filter((x) => x[1] !== '-').length} matched for certain, 0 wrong allowed`);

// ---- 2. food lines: [written, the right id, grams/pieces or null when any amount is fine]
const FD = [
  ['3 eggs', 'egg', 3], ['3 boiled eggs', 'egg', 3], ['2 slices brown toast', 'brown-toast', 2], ['1 banana', 'banana', 1], ['banana', 'banana', 1], ['1 apple', 'apple', 1],
  ['200g chicken breast', 'chicken-breast', 200], ['200 g grilled chicken', 'chicken-breast', 200], ['chicken 200g', 'chicken-breast', 200], ['150g rice', 'white-rice', 150],
  ['150 g basmati rice', 'basmati', 150], ['200 g sweet potato', 'sweet-potato', 200], ['potatos 250 g', 'potato', 250], ['150g salmon', 'salmon', 150],
  ['250g greek yogurt', 'greek-yogurt', 250], ['30g almonds', 'almonds', 30], ['oats 60g', 'oats', 60], ['1 scoop whey', 'whey', 1], ['protein shake', 'whey', 1],
  ['peanut butter 1 tbsp', 'peanut-butter', 1], ['salad', 'salad', null], ['vegetables', 'mixed-veg', null], ['1 tbsp olive oil', 'olive-oil', 1],
  ['3 بيض', 'egg', 3], ['200 جم صدور دجاج', 'chicken-breast', 200], ['150 جرام رز', 'white-rice', 150], ['سلطة خضراء', 'salad', null], ['زبادي يوناني', 'greek-yogurt', null],
  ['علبة تونة', 'tuna-can', null], ['2 عيش بلدي', 'baladi-bread', 2], ['تفاحة', 'apple', 1], ['موزة', 'banana', 1], ['شوفان 50 جم', 'oats', 50], ['٢٠٠ جم لحم', 'lean-beef', 200],
  ['koshari', 'koshari', null], ['black coffee', 'coffee-black', null],
  ['2 boiled eggs', 'egg', 2], ['4 egg whites', 'egg-white', 4], ['30 g feta', 'feta', 30], ['150g tuna', 'tuna-can', 150], ['falafel 3 pieces', 'falafel', 3], ['pizza 2 slices', 'pizza', 2],
  ['كفتة', 'kofta', null], ['ملوخية', 'molokhia', null], ['تمر 3', 'dates', 3], ['200g lean minced beef', 'minced-beef', 200], ['quinoa 100g', 'quinoa', 100],
  // not in the food list (or not clearly one food): never matched for certain
  ['green tea', '-', null], ['بسبوسة', '-', null], ['kofta 150g', 'kofta', 150],
];
let fsure = 0;
for (const [w, want, qty] of FD) {
  const [l] = mealFoods(w);
  if (!l) {
    fail(`"${w}" gave no line`);
    continue;
  }
  if (l.status === 'ok') {
    fsure++;
    if (want === '-') {
      fail(`"${w}" was matched for certain to ${l.food?.id}, but it is not in the list`);
      continue;
    }
    if (l.food?.id !== want) fail(`"${w}" was matched for certain to ${l.food?.id}, should be ${want}`);
    else if (qty != null && l.qty !== qty) fail(`"${w}" amount ${l.qty}, should be ${qty}`);
  } else console.log(`  (to check) "${w}" -> ${l.food?.id ?? 'not found'}, right one is ${want}`);
}
console.log(`Food lines: ${fsure}/${FD.filter((x) => x[1] !== '-').length} matched for certain, 0 wrong allowed`);
// a line with two foods joined by "و" / "and" is two lines
const two = mealFoods('خيار وطماطم, rice and chicken');
if (two.map((l) => l.food?.id).join() !== 'cucumber,tomato,white-rice,chicken-breast') fail(`split: ${two.map((l) => l.food?.id).join()}`);
// "or" = a swap for the food before it, never one more food on the plate: [text, foods ("|" = or), amounts]
for (const [t, want, qty] of [
  ['Grilled chicken, fish or lean beef (180 g cooked)', 'chicken-breast|white-fish|lean-beef', '180|180|180'],
  ['1.5 cups cooked rice, or a similar portion of potatoes or pasta', 'white-rice|potato|pasta', '240|360|200'],
  ['200 g chicken, rice or pasta', 'chicken-breast,white-rice|pasta', null], ['3 eggs, toast or baladi bread', 'egg,brown-toast|baladi-bread', null],
  ['200 g chicken/fish with 150 g rice', 'chicken-breast|white-fish,white-rice', '200|200,150'], ['potato (boiled or baked) 200 g', 'potato', '200'],
  ['grilled or boiled chicken 200g', 'chicken-breast', '200'], ['2 eggs · or 100 g cottage cheese', 'egg|cottage', '2|100'], ['salad, chicken or fish 150 g', 'salad,chicken-breast|white-fish', null],
  ['200 جم دجاج أو سمك، 150 جم رز أو مكرونة', 'chicken-breast|white-fish,white-rice|pasta', '200|200,150|120'],
]) {
  const l = mealFoods(t);
  const join = (f) => l.map((x, i) => (i ? (x.or ? '|' : ',') : '') + f(x)).join('');
  if (join((x) => x.food?.id) !== want) fail(`"${t}": ${join((x) => x.food?.id)}, should be ${want}`);
  else if (qty && join((x) => x.qty) !== qty) fail(`"${t}": amounts ${join((x) => x.qty)}, should be ${qty}`);
}
// something that is not a food is never matched for certain
for (const w of ['smoky peri-peri sauce', 'pickles', 'gym', 'سلطة الطحينة بالزبادي والليمون والثوم']) if (mealFoods(w).some((l) => l.status === 'ok' && !/tahini|salad|yogurt/.test(l.food?.id ?? ''))) fail(`"${w}" matched for certain`);

// ---- 3. whole plans, the way clients paste them
const read = (f, meals) => {
  const t = fs.readFileSync(`scripts/paste-samples/${f}`, 'utf8');
  return readPlan(meals ? `MEALS\n${t}` : t, { keep: true });
};
const plan = (f, want) => {
  const r = read(f);
  const flag = new Map(r.checks.map((c) => [c.ex, c.status]));
  const days = (r.days ?? []).filter((d) => !d.rest);
  const ex = days.flatMap((d) => [...d.exercises, ...d.abs]);
  const errs = [];
  if (days.length !== want.days) errs.push(`training days ${days.length}, want ${want.days}`);
  if (ex.length !== want.ex) errs.push(`exercises ${ex.length}, want ${want.ex}`);
  const missing = ex.filter((e) => flag.get(e) === 'missing').map((e) => e.en);
  if ((want.missing ?? []).join() !== missing.join()) errs.push(`not found: ${missing.join(', ') || 'none'}, want ${(want.missing ?? []).join(', ') || 'none'}`);
  if (want.names && want.names.join() !== days.map((d) => d.en).join()) errs.push(`day names ${days.map((d) => d.en).join(' / ')}`);
  if (want.cardio && want.cardio.join() !== days.map((d) => d.cardio.minutes).join()) errs.push(`cardio ${days.map((d) => d.cardio.minutes).join()}`);
  if (want.each && ex.filter((e) => /each side/.test(e.note?.en ?? '')).length !== want.each) errs.push('each side notes');
  if (errs.length) fail(`${f}: ${errs.join('; ')}`);
  else console.log(`✓ ${f}: ${days.length} days, ${ex.length} exercises, ${r.checks.filter((c) => c.status === 'check').length} to check, ${missing.length} not found`);
};
plan('w1.txt', { days: 3, ex: 12, missing: ['Towel curl'], names: ['Push', 'Pull', 'Legs'], cardio: [15, 0, 20], each: 2 });
plan('w2.txt', { days: 3, ex: 16, names: ['CHEST & TRIS', 'BACK & BIS', 'LEGS & SHOULDERS'] });
plan('w3.txt', { days: 3, ex: 13, cardio: [0, 0, 20] });
plan('w4.txt', { days: 4, ex: 20, names: ['Upper A', 'Lower A', 'Upper B', 'Lower B'], each: 1 });
plan('w5.txt', { days: 3, ex: 15, cardio: [0, 0, 25] });
plan('w6.txt', { days: 3, ex: 14, cardio: [45, 0, 15] });
plan('messy1.txt', { days: 3, ex: 21 });
plan('messy2.txt', { days: 3, ex: 10 });
plan('messy3.txt', { days: 3, ex: 15 });

const meals = (f, want) => {
  const r = read(f, true);
  const m = r.meals?.meals ?? [];
  const lines = m.flatMap((x) => mealFoods(x.itemsEn || x.itemsAr));
  const errs = [];
  if (m.length !== want.meals) errs.push(`meals ${m.length}, want ${want.meals} (${m.map((x) => x.en).join(' / ')})`);
  if (lines.length !== want.foods) errs.push(`foods ${lines.length}, want ${want.foods}`);
  const miss = lines.filter((l) => l.status === 'missing').map((l) => l.written);
  if (miss.length !== (want.missing ?? 0)) errs.push(`not found: ${miss.join(', ')}`);
  if (want.names && want.names.join() !== m.map((x) => x.en).join()) errs.push(`names ${m.map((x) => x.en).join(' / ')}`);
  if (errs.length) fail(`${f}: ${errs.join('; ')}`);
  else console.log(`✓ ${f}: ${m.length} meals, ${lines.length} foods, ${lines.filter((l) => l.status === 'check').length} to check`);
};
meals('m1.txt', { meals: 6, foods: 15, names: ['Breakfast', 'Snack', 'Lunch', 'Pre-workout', 'Dinner', 'Before bed'] });
meals('m2.txt', { meals: 5, foods: 12 });
meals('m3.txt', { meals: 5, foods: 14 });
meals('m4.txt', { meals: 1, foods: 5 });
meals('m5.txt', { meals: 3, foods: 7 });

console.log(bad ? `\n${bad} problem(s)` : '\nAll good');
process.exit(bad ? 1 : 0);
