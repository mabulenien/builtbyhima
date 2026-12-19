// The exercise list for "build my own workout": every exercise that has a live 3D demo.
// It also holds the suggested week (split) for each number of training days, so nobody starts from an empty page.

import type { Muscle } from '../components/Mannequin';
import type { Exercise, PlanDay } from './plan';
import { index, search } from './search';

/** How the list is grouped for picking (finer than the body map). */
export type Group = 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'quads' | 'hams' | 'glutes' | 'calves' | 'abs' | 'full';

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
  /** its live 3D file (assets/3d/<file>.bbh), for exercises added with the 184-exercise 3D library */
  file?: string;
  /** where it can be done: 'home' (home kit: dumbbells, bands, mini band, sliders/towel), 'gym' or 'both' */
  where?: 'home' | 'gym' | 'both';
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
  { id: 'full', en: 'Full body & cardio', ar: 'الجسم كاملاً والكارديو', words: 'full body cardio conditioning كارديو جسم كامل لياقة' },
];

type Row = [id: string, en: string, ar: string, group: Group, primary: Muscle, sets: number, reps: string, alt: string, opt?: { secondary?: Muscle; bodyweight?: boolean; file?: string; where?: 'home' | 'gym' | 'both' }];

const rows: Row[] = [
  // chest
  ['bench', 'Barbell bench press', 'ضغط الصدر بالبار', 'chest', 'chest', 4, '6–8', 'bench press flat بنش برس بنش مستوي', { secondary: 'arms' }],
  ['incline-bb', 'Incline barbell press', 'ضغط الصدر العلوي بالبار', 'chest', 'chest', 4, '8', 'incline bench بنش عالي مائل', { secondary: 'delts' }],
  ['incline-db', 'Incline dumbbell press', 'ضغط الصدر العلوي بالدمبل', 'chest', 'chest', 3, '8–10', 'incline dumbbell دمبلز عالي مائل بنش عالي دمبل', { secondary: 'delts' }],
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
  // the rest of the 184 exercises in the live 3D library (6 Dec)
  ['air-squat', 'Air squat', 'القرفصاء بوزن الجسم', 'quads', 'quads', 3, '15', 'air squat bodyweight squat سكوات بدون وزن', { secondary: 'glutes', bodyweight: true, file: 'squat' }],
  ['ohp', 'Standing overhead press', 'الضغط العسكري واقفاً', 'shoulders', 'delts', 4, '6–8', 'overhead press military press ضغط اكتاف بار واقف', { secondary: 'arms', file: 'ohp' }],
  ['frontsquat', 'Front squat (cross-arm)', 'القرفصاء الأمامية', 'quads', 'quads', 4, '6–8', 'front squat فرونت سكوات', { secondary: 'glutes', file: 'frontsquat' }],
  ['sumo', 'Sumo deadlift', 'الرفعة الميتة سومو', 'glutes', 'glutes', 3, '5', 'sumo deadlift سومو ديدليفت', { secondary: 'quads', file: 'sumo' }],
  ['closegrip', 'Close-grip bench press', 'ضغط البنش بقبضة ضيقة', 'triceps', 'arms', 3, '8', 'close grip bench ترايسبس بنش ضيق', { secondary: 'chest', file: 'closegrip' }],
  ['pushpress', 'Push press', 'الضغط الدفعي', 'shoulders', 'delts', 3, '6', 'push press بوش برس', { secondary: 'arms', file: 'pushpress' }],
  ['shrug', 'Barbell shrug', 'رفع الأكتاف بالبار', 'back', 'back', 3, '12', 'barbell shrug traps ترابيس شراجز', { file: 'shrug' }],
  ['pendlay', 'Pendlay row', 'تجديف بندلاي', 'back', 'back', 3, '6–8', 'pendlay row تجديف بار', { secondary: 'arms', file: 'pendlay' }],
  ['goodmorning', 'Good morning', 'تمرين صباح الخير', 'hams', 'hams', 3, '10', 'good morning جود مورنينج', { secondary: 'back', file: 'goodmorning' }],
  ['reverselunge', 'Barbell reverse lunge', 'الطعن الخلفي بالبار', 'quads', 'quads', 3, '10', 'barbell reverse lunge لانجز خلفي', { secondary: 'glutes', file: 'reverselunge' }],
  ['skull', 'EZ-bar skull crusher', 'تمديد الترايسبس مستلقياً بالبار المتعرّج', 'triceps', 'arms', 3, '10', 'skull crusher ez سكال كراشر ترايسبس', { file: 'skull' }],
  ['decline', 'Decline bench press', 'ضغط الصدر المنحدر بالبار', 'chest', 'chest', 3, '8', 'decline bench صدر سفلي', { secondary: 'arms', file: 'decline' }],
  ['preacher', 'EZ-bar preacher curl', 'ثني الذراعين على مقعد الواعظ', 'biceps', 'arms', 3, '10', 'preacher curl ez بريتشر بايسبس', { file: 'preacher' }],
  ['trapbar', 'Trap bar deadlift', 'الرفعة الميتة بالبار السداسي', 'quads', 'quads', 3, '6', 'trap bar hex bar deadlift تراب بار', { secondary: 'glutes', file: 'trapbar' }],
  ['stiffleg', 'Stiff-leg deadlift', 'الرفعة الميتة بأرجل مستقيمة', 'hams', 'hams', 3, '8', 'stiff leg deadlift ستيف ليج', { secondary: 'glutes', file: 'stiffleg' }],
  ['reversecurl', 'Reverse-grip curl', 'ثني الذراعين بقبضة عكسية', 'biceps', 'arms', 3, '12', 'reverse curl ساعد ريفرس كيرل', { file: 'reversecurl' }],
  ['uprightrow', 'Upright row', 'التجديف العمودي بالبار', 'shoulders', 'delts', 3, '12', 'upright row ابرايت رو', { secondary: 'back', file: 'uprightrow' }],
  ['rackpull', 'Rack pull', 'السحب من الحامل', 'back', 'back', 3, '5', 'rack pull راك بول', { secondary: 'glutes', file: 'rackpull' }],
  ['boxsquat', 'Box squat', 'القرفصاء على الصندوق', 'glutes', 'glutes', 3, '8', 'box squat بوكس سكوات', { secondary: 'quads', file: 'boxsquat' }],
  ['floorpress', 'Floor press', 'الضغط من الأرض بالبار', 'triceps', 'arms', 3, '8', 'floor press فلور برس', { secondary: 'chest', file: 'floorpress' }],
  ['dbbench', 'Flat DB bench press', 'ضغط الصدر بالدمبل', 'chest', 'chest', 3, '8–10', 'dumbbell bench press دمبلز صدر مستوي', { secondary: 'arms', file: 'dbbench' }],
  ['glutebridge', 'Barbell glute bridge', 'جسر الأرداف بالبار', 'glutes', 'glutes', 3, '10', 'barbell glute bridge جلوت بريدج', { secondary: 'hams', file: 'glutebridge' }],
  ['tbarrow', 'T-bar (landmine) row', 'تجديف التي بار', 'back', 'back', 3, '10', 't-bar row landmine row تي بار', { secondary: 'arms', file: 'tbarrow' }],
  ['landminepress', 'Landmine press', 'ضغط اللاندماين', 'shoulders', 'delts', 3, '10', 'landmine press لاندماين', { secondary: 'chest', file: 'landminepress' }],
  ['dbcurl', 'Standing DB curl', 'ثني الذراعين بالدمبل واقفاً', 'biceps', 'arms', 3, '10–12', 'dumbbell curl دمبل بايسبس', { file: 'dbcurl' }],
  ['hammer', 'Hammer curl', 'ثني المطرقة', 'biceps', 'arms', 3, '12', 'hammer curl هامر كيرل', { file: 'hammer' }],
  ['dblateral', 'DB lateral raise', 'الرفرفة الجانبية بالدمبل', 'shoulders', 'delts', 3, '12–15', 'lateral raise side raise رفرفة جانبي دمبل', { file: 'dblateral' }],
  ['dbfront', 'DB front raise', 'الرفرفة الأمامية بالدمبل', 'shoulders', 'delts', 3, '12', 'front raise رفرفة امامي', { secondary: 'chest', file: 'dbfront' }],
  ['dbshrug', 'DB shrug', 'رفع الأكتاف بالدمبل', 'back', 'back', 3, '12–15', 'dumbbell shrug traps ترابيس', { file: 'dbshrug' }],
  ['dbrdl', 'DB Romanian deadlift', 'الرفعة الرومانية بالدمبل', 'hams', 'hams', 3, '10', 'dumbbell rdl روماني دمبل', { secondary: 'glutes', file: 'dbrdl' }],
  ['reardelt', 'Bent-over rear-delt fly', 'الرفرفة الخلفية منحنياً', 'shoulders', 'delts', 3, '15', 'rear delt fly bent over كتف خلفي', { secondary: 'back', file: 'reardelt' }],
  ['kickback', 'DB triceps kickback', 'ركلة الترايسبس بالدمبل', 'triceps', 'arms', 3, '12', 'triceps kickback كيك باك ترايسبس', { file: 'kickback' }],
  ['dbfly', 'DB chest fly', 'التفتيح بالدمبل', 'chest', 'chest', 3, '12', 'dumbbell fly flyes تفتيح صدر', { secondary: 'delts', file: 'dbfly' }],
  ['incfly', 'Incline DB fly', 'التفتيح بالدمبل على مقعد مائل', 'chest', 'chest', 3, '12', 'incline fly تفتيح عالي', { secondary: 'delts', file: 'incfly' }],
  ['dbskull', 'DB skull crusher', 'تمديد الترايسبس مستلقياً بالدمبل', 'triceps', 'arms', 3, '12', 'dumbbell skull crusher ترايسبس دمبل', { file: 'dbskull' }],
  ['pullover', 'DB pullover', 'البول أوفر بالدمبل', 'back', 'back', 3, '12', 'dumbbell pullover بول اوفر', { secondary: 'chest', file: 'pullover' }],
  ['goblet', 'Goblet squat', 'قرفصاء الكأس', 'quads', 'quads', 3, '12', 'goblet squat جوبلت سكوات', { secondary: 'glutes', file: 'goblet' }],
  ['dblunge', 'DB reverse lunge', 'الطعن الخلفي بالدمبل', 'quads', 'quads', 3, '10', 'dumbbell reverse lunge لانجز دمبل', { secondary: 'glutes', file: 'dblunge' }],
  ['ohdbext', 'One-arm overhead DB extension', 'تمديد الترايسبس فوق الرأس بذراع واحدة', 'triceps', 'arms', 3, '12', 'overhead dumbbell extension ترايسبس فوق الراس', { file: 'ohdbext' }],
  ['conccurl', 'Standing concentration curl', 'ثني التركيز واقفاً', 'biceps', 'arms', 3, '12', 'concentration curl كونسنتريشن', { file: 'conccurl' }],
  ['onearmrow', 'One-arm DB row', 'التجديف بالدمبل بذراع واحدة', 'back', 'back', 3, '10', 'one arm dumbbell row تجديف دمبل', { secondary: 'arms', file: 'onearmrow' }],
  ['dbstepup', 'DB step-up', 'الصعود على الصندوق بالدمبل', 'quads', 'quads', 3, '10', 'step up ستيب اب', { secondary: 'glutes', file: 'dbstepup' }],
  ['farmerwalk', 'Farmer\'s walk (seconds)', 'مشية المزارع (بالثواني)', 'full', 'back', 3, '30', 'farmer walk carry مشية الفلاح حمل', { secondary: 'glutes', file: 'farmerwalk' }],
  ['dbsplit', 'DB split squat', 'القرفصاء المنقسمة بالدمبل', 'quads', 'quads', 3, '10', 'split squat سبليت سكوات', { secondary: 'glutes', file: 'dbsplit' }],
  ['dblatlunge', 'DB lateral lunge', 'الطعن الجانبي بالدمبل', 'quads', 'quads', 3, '10', 'lateral lunge side lunge لانجز جانبي', { secondary: 'glutes', file: 'dblatlunge' }],
  ['dbdecline', 'Decline DB press', 'ضغط الصدر المنحدر بالدمبل', 'chest', 'chest', 3, '10', 'decline dumbbell press صدر سفلي دمبل', { secondary: 'arms', file: 'dbdecline' }],
  ['dbfloorpress', 'DB floor press', 'الضغط من الأرض بالدمبل', 'chest', 'chest', 3, '10', 'dumbbell floor press فلور برس دمبل', { secondary: 'arms', file: 'dbfloorpress' }],
  ['dbdeadlift', 'DB deadlift', 'الرفعة الميتة بالدمبل', 'glutes', 'glutes', 3, '10', 'dumbbell deadlift ديدليفت دمبل', { secondary: 'hams', file: 'dbdeadlift' }],
  ['zottman', 'Zottman curl', 'ثني زوتمان', 'biceps', 'arms', 3, '10', 'zottman curl زوتمان', { file: 'zottman' }],
  ['slcalf', 'Single-leg DB calf raise', 'رفع السمانة برجل واحدة بالدمبل', 'calves', 'calves', 3, '12', 'single leg calf raise سمانة رجل واحدة', { file: 'slcalf' }],
  ['renegade', 'Renegade row', 'تجديف رينيجيد', 'back', 'back', 3, '8', 'renegade row رينيجيد', { secondary: 'abs', file: 'renegade' }],
  ['ropepush', 'Rope pushdown', 'دفع الترايسبس بالحبل', 'triceps', 'arms', 3, '12', 'rope pushdown حبل ترايسبس', { file: 'ropepush' }],
  ['sapush', 'Single-arm cable pushdown', 'دفع الترايسبس بالكابل بذراع واحدة', 'triceps', 'arms', 3, '12', 'single arm pushdown ترايسبس ذراع واحدة', { file: 'sapush' }],
  ['cablecurl', 'Cable curl', 'ثني الذراعين بالكابل', 'biceps', 'arms', 3, '12', 'cable curl بايسبس كابل', { file: 'cablecurl' }],
  ['cgpulldown', 'Close-grip lat pulldown', 'السحب العلوي بقبضة ضيقة', 'back', 'back', 3, '10', 'close grip pulldown سحب ضيق', { secondary: 'arms', file: 'cgpulldown' }],
  ['rgpulldown', 'Reverse-grip lat pulldown', 'السحب العلوي بقبضة عكسية', 'back', 'back', 3, '10', 'reverse grip pulldown سحب عكسي', { secondary: 'arms', file: 'rgpulldown' }],
  ['sapd', 'Straight-arm cable pulldown', 'السحب بأذرع مستقيمة بالكابل', 'back', 'back', 3, '12', 'straight arm pulldown pullover سحب ذراع مستقيم', { file: 'sapd' }],
  ['sarow', 'Single-arm cable row', 'التجديف بالكابل بذراع واحدة', 'back', 'back', 3, '12', 'single arm cable row تجديف كابل ذراع واحدة', { secondary: 'arms', file: 'sarow' }],
  ['chilo', 'Cable crossover (high to low)', 'الكروس أوفر من أعلى لأسفل', 'chest', 'chest', 3, '12', 'cable crossover high to low كروس اوفر', { secondary: 'delts', file: 'chilo' }],
  ['clohi', 'Low-to-high cable fly', 'التفتيح بالكابل من أسفل لأعلى', 'chest', 'chest', 3, '12', 'low to high cable fly تفتيح كابل صدر علوي', { secondary: 'delts', file: 'clohi' }],
  ['creardelt', 'Cable rear delt fly', 'الرفرفة الخلفية بالكابل', 'shoulders', 'delts', 3, '15', 'cable rear delt fly كتف خلفي كابل', { secondary: 'back', file: 'creardelt' }],
  ['cableupright', 'Cable upright row', 'التجديف العمودي بالكابل', 'shoulders', 'delts', 3, '12', 'cable upright row ابرايت رو كابل', { secondary: 'back', file: 'cableupright' }],
  ['cfront', 'Cable front raise', 'الرفرفة الأمامية بالكابل', 'shoulders', 'delts', 3, '12', 'cable front raise رفرفة امامي كابل', { file: 'cfront' }],
  ['cshrug', 'Cable shrug', 'رفع الأكتاف بالكابل', 'back', 'back', 3, '15', 'cable shrug ترابيس كابل', { file: 'cshrug' }],
  ['pullthrough', 'Cable pull-through', 'السحب بين الرجلين بالكابل', 'glutes', 'glutes', 3, '12', 'cable pull through بول ثرو', { secondary: 'hams', file: 'pullthrough' }],
  ['cablekick', 'Cable glute kickback', 'ركلة الأرداف بالكابل', 'glutes', 'glutes', 3, '12', 'cable kickback glute كيك باك ارداف', { secondary: 'hams', file: 'cablekick' }],
  ['woodchop', 'Cable woodchop', 'قطع الخشب بالكابل', 'abs', 'abs', 3, '12', 'woodchop wood chop وود تشوب خواصر', { file: 'woodchop' }],
  ['pallof', 'Pallof press', 'ضغط بالوف', 'abs', 'abs', 3, '10', 'pallof press بالوف', { file: 'pallof' }],
  ['salpd', 'Single-arm lat pulldown', 'السحب العلوي بذراع واحدة', 'back', 'back', 3, '12', 'single arm lat pulldown سحب ذراع واحدة', { secondary: 'arms', file: 'salpd' }],
  ['hipabd', 'Cable hip abduction', 'إبعاد الورك بالكابل', 'glutes', 'glutes', 3, '15', 'cable hip abduction ابعاد جانبي', { file: 'hipabd' }],
  ['cyraise', 'Cable Y-raise', 'رفرفة Y بالكابل', 'shoulders', 'delts', 3, '12', 'cable y raise واي ريز', { secondary: 'back', file: 'cyraise' }],
  ['chinup', 'Chin-up', 'العقلة بقبضة عكسية', 'back', 'back', 3, '6–8', 'chin up شين اب عقلة', { secondary: 'arms', bodyweight: true, file: 'chinup' }],
  ['ngpullup', 'Neutral-grip pull-up', 'العقلة بقبضة متوازية', 'back', 'back', 3, '6–8', 'neutral grip pull up عقلة متوازي', { secondary: 'arms', bodyweight: true, file: 'ngpullup' }],
  ['hkr', 'Hanging knee raise', 'رفع الركبتين معلّقاً', 'abs', 'abs', 3, '12–15', 'hanging knee raise رفع ركب', { bodyweight: true, file: 'hkr' }],
  ['ttb', 'Toes-to-bar', 'رفع القدمين إلى العقلة', 'abs', 'abs', 3, '10', 'toes to bar توز تو بار', { bodyweight: true, file: 'ttb' }],
  ['pushup', 'Push-up', 'الضغط', 'chest', 'chest', 3, '12–15', 'push up pushups ضغط بوش اب', { secondary: 'arms', bodyweight: true, file: 'pushup' }],
  ['diamondpush', 'Diamond push-up', 'الضغط الماسي', 'triceps', 'arms', 3, '10–12', 'diamond push up ضغط ضيق ماسي', { secondary: 'chest', bodyweight: true, file: 'diamondpush' }],
  ['pikepush', 'Pike push-up', 'ضغط البايك', 'shoulders', 'delts', 3, '10', 'pike push up بايك', { secondary: 'arms', bodyweight: true, file: 'pikepush' }],
  ['climber', 'Mountain climber (seconds)', 'متسلق الجبل (بالثواني)', 'abs', 'abs', 3, '30', 'mountain climber ماونتن كلايمبر', { bodyweight: true, file: 'climber' }],
  ['crunch', 'Crunch', 'الكرنش', 'abs', 'abs', 3, '15–20', 'crunch كرانش بطن', { bodyweight: true, file: 'crunch' }],
  ['bicycle', 'Bicycle crunch', 'كرنش الدراجة', 'abs', 'abs', 3, '20', 'bicycle crunch دراجة خواصر', { bodyweight: true, file: 'bicycle' }],
  ['revcrunch', 'Reverse crunch', 'الكرنش العكسي', 'abs', 'abs', 3, '15', 'reverse crunch كرانش عكسي بطن سفلي', { bodyweight: true, file: 'revcrunch' }],
  ['legraise', 'Lying leg raise', 'رفع الساقين مستلقياً', 'abs', 'abs', 3, '15', 'lying leg raise رفع رجل بطن سفلي', { bodyweight: true, file: 'legraise' }],
  ['flutter', 'Flutter kicks (seconds)', 'ركلات الرفرفة (بالثواني)', 'abs', 'abs', 3, '30', 'flutter kicks فلاتر كيك', { bodyweight: true, file: 'flutter' }],
  ['hollow', 'Hollow hold (seconds)', 'الثبات المجوّف (بالثواني)', 'abs', 'abs', 3, '30', 'hollow hold هولو', { bodyweight: true, file: 'hollow' }],
  ['vup', 'V-up', 'تمرين V-up', 'abs', 'abs', 3, '12', 'v up في اب', { bodyweight: true, file: 'vup' }],
  ['russian', 'Russian twist', 'اللفة الروسية', 'abs', 'abs', 3, '20', 'russian twist رشن تويست خواصر', { bodyweight: true, file: 'russian' }],
  ['bwglutebridge', 'Glute bridge', 'جسر الأرداف', 'glutes', 'glutes', 3, '15', 'glute bridge جلوت بريدج', { secondary: 'hams', bodyweight: true, file: 'bwglutebridge' }],
  ['slglutebridge', 'Single-leg glute bridge', 'جسر الأرداف برجل واحدة', 'glutes', 'glutes', 3, '12', 'single leg glute bridge جلوت بريدج رجل واحدة', { secondary: 'hams', bodyweight: true, file: 'slglutebridge' }],
  ['boxstepup', 'Box step-up', 'الصعود على الصندوق', 'quads', 'quads', 3, '12', 'box step up ستيب اب', { secondary: 'glutes', bodyweight: true, file: 'boxstepup' }],
  ['bwrevlunge', 'Reverse lunge', 'الطعن الخلفي', 'quads', 'quads', 3, '12', 'reverse lunge لانجز خلفي', { secondary: 'glutes', bodyweight: true, file: 'bwrevlunge' }],
  ['lphoriz', 'Horizontal leg press', 'مكبس الأرجل الأفقي', 'quads', 'quads', 3, '12', 'horizontal leg press seated leg press ليج برس', { secondary: 'glutes', file: 'lphoriz' }],
  ['smithbench', 'Smith machine bench press', 'ضغط الصدر على جهاز السميث', 'chest', 'chest', 3, '10', 'smith bench سميث صدر', { secondary: 'arms', file: 'smithbench' }],
  ['smithrdl', 'Smith machine Romanian deadlift', 'الرفعة الرومانية على السميث', 'hams', 'hams', 3, '10', 'smith rdl سميث روماني', { secondary: 'glutes', file: 'smithrdl' }],
  ['smithsquat', 'Smith machine squat', 'القرفصاء على جهاز السميث', 'quads', 'quads', 3, '10', 'smith squat سميث سكوات', { secondary: 'glutes', file: 'smithsquat' }],
  ['suitcase', 'Suitcase carry (seconds)', 'حمل الحقيبة (بالثواني)', 'abs', 'abs', 3, '30', 'suitcase carry حمل جانبي', { file: 'suitcase' }],
  ['htmachine', 'Hip thrust machine', 'جهاز دفع الورك', 'glutes', 'glutes', 3, '12', 'hip thrust machine هيب ثرست جهاز', { secondary: 'hams', file: 'htmachine' }],
  ['isochest', 'Iso-lateral chest press', 'ضغط الصدر المنفصل على الجهاز', 'chest', 'chest', 3, '10', 'iso lateral chest press hammer strength صدر جهاز', { secondary: 'arms', file: 'isochest' }],
  ['kbgoblet', 'Kettlebell goblet squat', 'قرفصاء الكأس بالكيتل بل', 'quads', 'quads', 3, '12', 'kettlebell goblet squat كيتل بل سكوات', { secondary: 'glutes', file: 'kbgoblet' }],
  ['kbswing', 'Kettlebell swing', 'أرجحة الكيتل بل', 'glutes', 'glutes', 3, '15', 'kettlebell swing سوينج كيتل بل', { secondary: 'hams', file: 'kbswing' }],
  ['mcshoulder', 'Machine shoulder press', 'ضغط الكتف على الجهاز', 'shoulders', 'delts', 3, '10', 'machine shoulder press جهاز اكتاف', { secondary: 'arms', file: 'mcshoulder' }],
  ['pecdeck', 'Pec deck', 'جهاز التفتيح (بيك دك)', 'chest', 'chest', 3, '12–15', 'pec deck butterfly fly machine بيك دك فراشة', { secondary: 'delts', file: 'pecdeck' }],
  ['revdeck', 'Reverse pec deck', 'التفتيح العكسي على الجهاز', 'shoulders', 'delts', 3, '15', 'reverse pec deck rear delt machine كتف خلفي جهاز', { secondary: 'back', file: 'revdeck' }],
  ['highrow', 'High row machine', 'جهاز التجديف العالي', 'back', 'back', 3, '10', 'high row machine تجديف عالي', { secondary: 'arms', file: 'highrow' }],
  ['isorow', 'Iso-lateral row', 'التجديف المنفصل على الجهاز', 'back', 'back', 3, '10', 'iso lateral row hammer strength row تجديف جهاز', { secondary: 'arms', file: 'isorow' }],
  ['kbclean', 'Kettlebell clean', 'كلين بالكيتل بل', 'full', 'glutes', 3, '8', 'kettlebell clean كلين', { secondary: 'back', file: 'kbclean' }],
  ['kbpress', 'Kettlebell press', 'ضغط الكتف بالكيتل بل', 'shoulders', 'delts', 3, '8', 'kettlebell press ضغط كيتل بل', { secondary: 'arms', file: 'kbpress' }],
  ['kbsnatch', 'Kettlebell snatch', 'خطف الكيتل بل', 'full', 'glutes', 3, '8', 'kettlebell snatch سناتش', { secondary: 'delts', file: 'kbsnatch' }],
  ['pendulum', 'Pendulum squat', 'قرفصاء البندول', 'quads', 'quads', 3, '10', 'pendulum squat بندولم سكوات', { secondary: 'glutes', file: 'pendulum' }],
  ['vsquat', 'V-squat machine', 'جهاز القرفصاء V', 'quads', 'quads', 3, '10', 'v squat machine في سكوات', { secondary: 'glutes', file: 'vsquat' }],
  ['plank', 'Plank (seconds)', 'البلانك (بالثواني)', 'abs', 'abs', 3, '45', 'plank بلانك', { bodyweight: true, file: 'plank' }],
  ['birddog', 'Bird dog', 'تمرين الطائر والكلب', 'abs', 'abs', 3, '10', 'bird dog بيرد دوج', { secondary: 'back', bodyweight: true, file: 'birddog' }],
  ['pistol', 'Pistol squat', 'قرفصاء المسدس', 'quads', 'quads', 3, '6', 'pistol squat بيستول سكوات رجل واحدة', { secondary: 'glutes', bodyweight: true, file: 'pistol' }],
  ['kickbackmc', 'Glute kickback machine', 'جهاز ركلة الأرداف', 'glutes', 'glutes', 3, '12', 'glute kickback machine كيك باك جهاز', { secondary: 'hams', file: 'kickbackmc' }],
  ['lp45', '45-degree leg press', 'مكبس الأرجل 45 درجة', 'quads', 'quads', 4, '10–12', '45 leg press ليج برس مكبس', { secondary: 'glutes', file: 'lp45' }],
  ['benchdip', 'Bench dip', 'الغطس على المقعد', 'triceps', 'arms', 3, '12', 'bench dip ديبس مقعد', { secondary: 'chest', bodyweight: true, file: 'benchdip' }],
  ['invrow', 'Inverted row', 'التجديف المقلوب', 'back', 'back', 3, '10', 'inverted row australian pull up تجديف مقلوب', { secondary: 'arms', bodyweight: true, file: 'invrow' }],
  ['jumpsquat', 'Jump squat', 'القرفصاء بالقفز', 'quads', 'quads', 3, '12', 'jump squat سكوات قفز', { secondary: 'glutes', bodyweight: true, file: 'jumpsquat' }],
  ['lpcalf', 'Leg press calf raise', 'رفع السمانة على مكبس الأرجل', 'calves', 'calves', 3, '15', 'leg press calf raise سمانة ليج برس', { file: 'lpcalf' }],
  ['lpsingle', 'Single-leg leg press', 'مكبس الأرجل برجل واحدة', 'quads', 'quads', 3, '10', 'single leg press ليج برس رجل واحدة', { secondary: 'glutes', file: 'lpsingle' }],
  ['ropehammer', 'Rope hammer curl', 'ثني المطرقة بالحبل', 'biceps', 'arms', 3, '12', 'rope hammer curl هامر حبل', { file: 'ropehammer' }],
  ['treadmill', 'Incline treadmill walk (minutes)', 'المشي المائل على المشاية (بالدقائق)', 'full', 'glutes', 1, '20', 'incline treadmill walk مشاية كارديو', { secondary: 'calves', bodyweight: true, file: 'treadmill' }],
  ['declinesitup', 'Decline sit-up', 'الجلوس على مقعد منحدر', 'abs', 'abs', 3, '12', 'decline sit up سيت اب', { bodyweight: true, file: 'declinesitup' }],
  ['copenhagen', 'Copenhagen plank (seconds)', 'بلانك كوبنهاجن (بالثواني)', 'abs', 'quads', 3, '20', 'copenhagen plank adductor كوبنهاجن', { secondary: 'abs', bodyweight: true, file: 'copenhagen' }],
  ['abductor', 'Hip abductor machine', 'جهاز إبعاد الفخذين', 'glutes', 'glutes', 3, '15', 'hip abductor machine outer thigh ابعاد خارجي', { file: 'abductor' }],
  ['assdip', 'Assisted dip machine', 'المتوازي المساعَد على الجهاز', 'chest', 'chest', 3, '10', 'assisted dip machine ديبس مساعد', { secondary: 'arms', file: 'assdip' }],
  ['asspullup', 'Assisted pull-up machine', 'العقلة المساعَدة على الجهاز', 'back', 'back', 3, '10', 'assisted pull up machine عقلة مساعدة', { secondary: 'arms', file: 'asspullup' }],
  ['backext', '45-degree back extension', 'تمديد الظهر 45 درجة', 'back', 'back', 3, '12', 'back extension hyperextension قطنية', { secondary: 'glutes', bodyweight: true, file: 'backext' }],
  ['beltsquat', 'Belt squat', 'قرفصاء الحزام', 'quads', 'quads', 3, '10', 'belt squat بيلت سكوات', { secondary: 'glutes', file: 'beltsquat' }],
  ['bike', 'Stationary bike (minutes)', 'الدراجة الثابتة (بالدقائق)', 'full', 'quads', 1, '20', 'stationary bike cycling دراجة كارديو', { bodyweight: true, file: 'bike' }],
  ['donkeycalf', 'Donkey calf raise', 'رفع السمانة دونكي', 'calves', 'calves', 3, '15', 'donkey calf raise دونكي سمانة', { file: 'donkeycalf' }],
  ['jumprope', 'Jump rope (minutes)', 'نط الحبل (بالدقائق)', 'full', 'calves', 3, '2', 'jump rope skipping نط الحبل', { bodyweight: true, file: 'jumprope' }],
  ['mcpreacher', 'Machine preacher curl', 'ثني الذراعين على جهاز الواعظ', 'biceps', 'arms', 3, '12', 'machine preacher curl بريتشر جهاز', { file: 'mcpreacher' }],
  ['revhyper', 'Reverse hyperextension', 'التمديد العكسي للورك', 'glutes', 'glutes', 3, '12', 'reverse hyper ريفرس هايبر', { secondary: 'hams', file: 'revhyper' }],
  ['seatdip', 'Seated dip machine', 'جهاز الغطس جالساً', 'triceps', 'arms', 3, '12', 'seated dip machine ديبس جهاز', { secondary: 'chest', file: 'seatdip' }],
  ['sled', 'Sled push', 'دفع الزلاجة', 'full', 'quads', 4, '20', 'sled push سليد', { secondary: 'glutes', file: 'sled' }],
  ['nordic', 'Nordic hamstring curl', 'ثني الساق النوردي', 'hams', 'hams', 3, '5', 'nordic hamstring curl نورديك', { bodyweight: true, file: 'nordic' }],
  ['deadbug', 'Dead bug', 'تمرين الحشرة الميتة', 'abs', 'abs', 3, '10', 'dead bug ديد باج', { bodyweight: true, file: 'deadbug' }],
  ['burpee', 'Burpee', 'البيربي', 'full', 'chest', 3, '10', 'burpee بيربي', { secondary: 'quads', bodyweight: true, file: 'burpee' }],
  ['rower', 'Rowing machine (minutes)', 'جهاز التجديف (بالدقائق)', 'full', 'back', 1, '10', 'rowing machine rower تجديف كارديو', { secondary: 'quads', bodyweight: true, file: 'rower' }],
  ['abcrunch', 'Ab crunch machine', 'جهاز الكرنش', 'abs', 'abs', 3, '15', 'ab crunch machine كرانش جهاز', { file: 'abcrunch' }],
  ['mcpullover', 'Pullover machine', 'جهاز البول أوفر', 'back', 'back', 3, '12', 'pullover machine بول اوفر جهاز', { secondary: 'chest', file: 'mcpullover' }],
  ['rotary', 'Rotary torso machine', 'جهاز لف الجذع', 'abs', 'abs', 3, '12', 'rotary torso machine خواصر جهاز', { file: 'rotary' }],
  ['skierg', 'Ski erg (minutes)', 'جهاز التزلج (بالدقائق)', 'full', 'back', 1, '10', 'ski erg سكي ارج كارديو', { secondary: 'arms', bodyweight: true, file: 'skierg' }],
  ['tbarmach', 'T-bar row machine', 'جهاز تجديف التي بار', 'back', 'back', 3, '10', 't-bar row machine تي بار جهاز', { secondary: 'arms', file: 'tbarmach' }],
  ['stair', 'Stairmaster (minutes)', 'جهاز الدرج (بالدقائق)', 'full', 'glutes', 1, '20', 'stairmaster stair climber سلالم درج كارديو', { secondary: 'quads', bodyweight: true, file: 'stair' }],
  ['elliptical', 'Elliptical (minutes)', 'الإليبتيكال (بالدقائق)', 'full', 'quads', 1, '20', 'elliptical cross trainer اليبتيكال كارديو', { bodyweight: true, file: 'elliptical' }],
  ['ropes', 'Battle ropes (seconds)', 'الحبال القتالية (بالثواني)', 'full', 'delts', 4, '30', 'battle ropes حبال باتل روب', { secondary: 'arms', bodyweight: true, file: 'ropes' }],
  // Wave 1 (2026-12-16): home + gym additions; where = 'home' (home kit: dumbbells, bands, mini band, sliders/towel), 'gym' or 'both'
  ['db-hip-thrust', 'Dumbbell hip thrust', 'دفع الورك بالدمبل', 'glutes', 'glutes', 4, '10–12', 'db hip thrust dumbbell glute هيب ثرست دمبل ارداف', { secondary: 'hams', file: 'dbhipthrust', where: 'both' }],
  ['sl-hip-thrust', 'Single-leg hip thrust', 'دفع الورك برجل واحدة', 'glutes', 'glutes', 3, '10', 'single leg hip thrust هيب ثرست رجل واحدة', { secondary: 'hams', bodyweight: true, file: 'slhipthrust', where: 'home' }],
  ['frog-pump', 'Frog pump', 'تمرين الضفدع للأرداف', 'glutes', 'glutes', 3, '20', 'frog pump فروج بامب ارداف', { bodyweight: true, file: 'frogpump', where: 'home' }],
  ['sl-rdl-db', 'Dumbbell single-leg RDL', 'الرفعة الرومانية برجل واحدة بالدمبل', 'hams', 'hams', 3, '8–10', 'single leg rdl romanian deadlift dumbbell رومانيان رجل واحدة', { secondary: 'glutes', file: 'slrdl', where: 'both' }],
  ['bstance-rdl', 'B-stance RDL (dumbbells)', 'الرفعة الرومانية بوقفة B بالدمبل', 'hams', 'hams', 3, '10', 'b stance rdl kickstand romanian بي ستانس', { secondary: 'glutes', file: 'bstancerdl', where: 'both' }],
  ['curtsy-lunge', 'Curtsy lunge', 'الطعنة المتقاطعة', 'glutes', 'glutes', 3, '10', 'curtsy lunge كيرتسي لانج طعن', { secondary: 'quads', bodyweight: true, file: 'curtsy', where: 'home' }],
  ['db-sumo-squat', 'Dumbbell sumo squat', 'قرفصاء السومو بالدمبل', 'glutes', 'glutes', 3, '12', 'sumo squat dumbbell سومو سكوات دمبل', { secondary: 'quads', file: 'dbsumo', where: 'both' }],
  ['cossack-squat', 'Cossack squat', 'قرفصاء القوزاق', 'quads', 'quads', 3, '8', 'cossack squat side squat كوزاك سكوات', { secondary: 'glutes', bodyweight: true, file: 'cossack', where: 'home' }],
  ['db-lateral-stepup', 'Dumbbell lateral step-up', 'الصعود الجانبي على الصندوق بالدمبل', 'quads', 'quads', 3, '10', 'lateral step up box dumbbell ستيب اب جانبي', { secondary: 'glutes', file: 'latstepup', where: 'both' }],
  ['sliding-leg-curl', 'Sliding leg curl', 'ثني الرجل بالانزلاق على الأرض', 'hams', 'hams', 3, '10', 'slider leg curl towel hamstring curl سلايدر منشفة', { secondary: 'glutes', bodyweight: true, file: 'slidecurl', where: 'home' }],
  ['smith-hip-thrust', 'Smith machine hip thrust', 'دفع الورك على جهاز السميث', 'glutes', 'glutes', 4, '8–10', 'smith hip thrust سميث هيب ثرست', { secondary: 'hams', file: 'smithhipthrust', where: 'gym' }],
  ['clamshell', 'Clamshell (mini band)', 'تمرين الصدفة بالمطاط', 'glutes', 'glutes', 3, '15', 'clamshell clam mini band كلام شل مطاط', { bodyweight: true, file: 'clamshell', where: 'home' }],
  ['side-leg-raise', 'Side-lying leg raise', 'رفع الرجل جانبياً مستلقياً', 'glutes', 'glutes', 3, '15', 'side lying leg raise abduction رفع رجل جانبي', { bodyweight: true, file: 'sidelegraise', where: 'home' }],
  ['band-lateral-walk', 'Band lateral walk', 'المشي الجانبي بالمطاط', 'glutes', 'glutes', 3, '12', 'band walk lateral monster walk mini band مشي جانبي مطاط', { bodyweight: true, file: 'bandwalk', where: 'home' }],
  ['band-glute-bridge', 'Band glute bridge', 'جسر الأرداف بالمطاط', 'glutes', 'glutes', 3, '15', 'banded glute bridge mini band جسر ارداف مطاط', { secondary: 'hams', bodyweight: true, file: 'bandbridge', where: 'home' }],
  ['band-kickback', 'Band standing glute kickback', 'ركلة الأرداف للخلف بالمطاط', 'glutes', 'glutes', 3, '15', 'band kickback standing glute kick back مطاط ركلة', { bodyweight: true, file: 'bandkick', where: 'home' }],
  ['standing-db-press', 'Standing dumbbell shoulder press', 'ضغط الكتف بالدمبل واقفاً', 'shoulders', 'delts', 3, '8–10', 'standing dumbbell press overhead ضغط اكتاف دمبل واقف', { secondary: 'arms', file: 'standpress', where: 'both' }],
  ['db-row-2arm', 'Dumbbell bent-over row', 'التجديف المنحني بالدمبل', 'back', 'back', 3, '10', 'dumbbell bent over row two arm تجديف دمبل منحني', { secondary: 'arms', file: 'dbrow2', where: 'both' }],
  ['band-pull-apart', 'Band pull-apart', 'فتح المطاط للخلف', 'shoulders', 'delts', 3, '15', 'band pull apart rear delt مطاط فتح', { secondary: 'back', bodyweight: true, file: 'bandpullapart', where: 'home' }],
  ['band-face-pull', 'Band face pull', 'سحب المطاط للوجه', 'shoulders', 'delts', 3, '15', 'band face pull فيس بول مطاط', { secondary: 'back', bodyweight: true, file: 'bandfacepull', where: 'home' }],
  ['band-seated-row', 'Band seated row', 'التجديف جالساً بالمطاط', 'back', 'back', 3, '12', 'band seated row low row مطاط تجديف جالس', { secondary: 'arms', bodyweight: true, file: 'bandseatedrow', where: 'home' }],
  ['band-lat-pulldown', 'Band lat pulldown (kneeling)', 'السحب العلوي بالمطاط', 'back', 'back', 3, '12', 'band lat pulldown kneeling مطاط سحب عالي', { secondary: 'arms', bodyweight: true, file: 'bandlatpd', where: 'home' }],
  ['band-chest-press', 'Band chest press', 'ضغط الصدر بالمطاط', 'chest', 'chest', 3, '12', 'band chest press standing مطاط ضغط صدر', { secondary: 'arms', bodyweight: true, file: 'bandpress', where: 'home' }],
  ['band-curl', 'Band curl', 'ثني الذراع بالمطاط', 'biceps', 'arms', 3, '12–15', 'band bicep curl مطاط بايسبس', { bodyweight: true, file: 'bandcurl', where: 'home' }],
  ['band-pushdown', 'Band triceps pushdown', 'دفع الترايسبس بالمطاط', 'triceps', 'arms', 3, '15', 'band tricep pushdown مطاط ترايسبس', { bodyweight: true, file: 'bandpushdown', where: 'home' }],
  ['knee-pushup', 'Knee push-up', 'الضغط على الركبتين', 'chest', 'chest', 3, '10', 'knee push up modified pushup ضغط ركب', { secondary: 'arms', bodyweight: true, file: 'kneepushup', where: 'both' }],
  ['incline-pushup', 'Incline push-up', 'الضغط المائل على بنش', 'chest', 'chest', 3, '10', 'incline push up bench table ضغط مائل', { secondary: 'arms', bodyweight: true, file: 'inclinepushup', where: 'both' }],
  ['negative-pullup', 'Negative pull-up', 'العقلة السلبية', 'back', 'back', 3, '5', 'negative pull up eccentric slow lower عقلة نزول بطيء', { secondary: 'arms', bodyweight: true, file: 'negpullup', where: 'both' }],
  ['band-pallof', 'Band Pallof press', 'ضغط بالوف بالمطاط', 'abs', 'abs', 3, '10', 'pallof press band anti rotation بالوف مطاط', { bodyweight: true, file: 'bandpallof', where: 'home' }],
  ['bear-hold', 'Bear hold (seconds)', 'ثبات الدب (بالثواني)', 'abs', 'abs', 3, '30', 'bear hold bear plank بير هولد', { bodyweight: true, file: 'bearhold', where: 'both' }],
  ['shoulder-tap', 'Plank shoulder tap', 'لمس الكتف في البلانك', 'abs', 'abs', 3, '20', 'plank shoulder taps بلانك لمس كتف', { secondary: 'delts', bodyweight: true, file: 'shouldertap', where: 'both' }],
  ['knee-side-plank', 'Knee side plank (seconds)', 'البلانك الجانبي على الركبة (بالثواني)', 'abs', 'abs', 3, '30', 'knee side plank modified بلانك جانبي ركبة', { bodyweight: true, file: 'kneesideplank', where: 'both' }],
  // warm-ups
  ['cat-cow', 'Cat-cow (warm-up)', 'القطة والبقرة (إحماء)', 'full', 'back', 1, '10', 'cat cow warm up mobility إحماء قطة بقرة', { bodyweight: true, file: 'catcow', where: 'both' }],
  ['worlds-greatest', "World's greatest stretch (warm-up)", 'أفضل تمرين إطالة (إحماء)', 'full', 'glutes', 1, '5', 'worlds greatest stretch warm up إحماء إطالة', { secondary: 'back', bodyweight: true, file: 'wgs', where: 'both' }],
  ['hip-flexor-stretch', 'Half-kneeling hip flexor stretch (seconds)', 'إطالة عضلات الحوض نصف ركوع (بالثواني)', 'full', 'quads', 1, '30', 'hip flexor stretch half kneeling إحماء إطالة', { bodyweight: true, file: 'hkstretch', where: 'both' }],
  ['ninety-ninety', '90/90 hip switch (warm-up)', 'تبديل 90/90 للحوض (إحماء)', 'full', 'glutes', 1, '8', '90 90 hip switch windshield wipers mobility إحماء', { bodyweight: true, file: 'ninety', where: 'both' }],
  ['open-book', 'Open book (warm-up)', 'فتح الكتاب (إحماء)', 'full', 'back', 1, '8', 'open book thoracic rotation warm up إحماء', { bodyweight: true, file: 'openbook', where: 'both' }],
  ['leg-swings', 'Leg swings (warm-up)', 'أرجحة الرجل (إحماء)', 'full', 'glutes', 1, '10', 'leg swings warm up إحماء أرجحة', { bodyweight: true, file: 'legswings', where: 'both' }],
  ['arm-circles', 'Arm circles (warm-up)', 'دوائر الذراعين (إحماء)', 'full', 'delts', 1, '15', 'arm circles warm up إحماء دوائر', { bodyweight: true, file: 'armcircles', where: 'both' }],
  // Wave 2 (2026-12-17): gym + home + home cardio; where = 'home', 'gym' or 'both'
  ['fire-hydrant', 'Fire hydrant', 'رفع الرجل الجانبي على الأربع', 'glutes', 'glutes', 3, '15', 'fire hydrant فاير هايدرانت ارداف جانبي', { bodyweight: true, file: 'hydrant', where: 'home' }],
  ['donkey-kick', 'Donkey kick', 'ركلة الحمار للأرداف', 'glutes', 'glutes', 3, '15', 'donkey kick دونكي كيك ارداف', { secondary: 'hams', bodyweight: true, file: 'donkey', where: 'home' }],
  ['inner-thigh-raise', 'Side-lying inner-thigh raise', 'رفع الفخذ الداخلي على الجنب', 'quads', 'quads', 3, '15', 'inner thigh adductor raise side lying ضامة داخلية', { bodyweight: true, file: 'innerthigh', where: 'home' }],
  ['standing-abduction', 'Standing side leg raise', 'رفع الرجل للجانب واقفاً', 'glutes', 'glutes', 3, '15', 'standing hip abduction side leg raise رفع جانبي واقف', { bodyweight: true, file: 'standabd', where: 'home' }],
  ['bridge-march', 'Glute bridge march', 'الجسر مع المشي', 'glutes', 'glutes', 3, '10', 'glute bridge march جسر ارداف مشي', { secondary: 'abs', bodyweight: true, file: 'bridgemarch', where: 'home' }],
  ['monster-walk', 'Band monster walk', 'مشية الوحش بالحبل المطاطي', 'glutes', 'glutes', 3, '12', 'monster walk band mini band مونستر ووك باند', { file: 'monsterwalk', where: 'both' }],
  ['band-seated-abduction', 'Band seated hip abduction', 'فتح الورك جالساً بالحبل المطاطي', 'glutes', 'glutes', 3, '20', 'seated band abduction mini band فتح جالس باند', { file: 'bandseatabd', where: 'both' }],
  ['band-squat', 'Band squat (mini band)', 'القرفصاء بالحبل المطاطي', 'quads', 'quads', 3, '15', 'mini band squat سكوات باند', { secondary: 'glutes', file: 'bandsquat', where: 'both' }],
  ['db-front-squat', 'Dumbbell front squat', 'القرفصاء الأمامية بالدمبل', 'quads', 'quads', 3, '10', 'dumbbell front squat فرونت سكوات دمبل', { secondary: 'glutes', file: 'dbfrontsquat', where: 'both' }],
  ['db-thruster', 'Dumbbell thruster', 'الثراستر بالدمبل', 'full', 'quads', 3, '10', 'dumbbell thruster squat press ثراستر', { secondary: 'delts', file: 'thruster', where: 'both' }],
  ['band-rdl', 'Band Romanian deadlift', 'الرفعة الرومانية بالحبل المطاطي', 'hams', 'hams', 3, '12', 'band rdl romanian deadlift رومانيان باند', { secondary: 'glutes', file: 'bandrdl', where: 'home' }],
  ['smith-split-squat', 'Smith machine split squat', 'الطعنة الثابتة على السميث', 'quads', 'quads', 3, '10', 'smith split squat سبليت سكوات سميث', { secondary: 'glutes', file: 'smithsplit', where: 'gym' }],
  ['step-down', 'Step-down (heel tap)', 'النزول من الصندوق بلمس الكعب', 'quads', 'quads', 3, '10', 'step down heel tap ستيب داون', { secondary: 'glutes', bodyweight: true, file: 'stepdown', where: 'both' }],
  ['landmine-squat', 'Landmine squat', 'قرفصاء اللاندماين', 'quads', 'quads', 3, '10', 'landmine squat لاندماين سكوات', { secondary: 'glutes', file: 'landminesquat', where: 'gym' }],
  ['hack-squat', 'Hack squat', 'قرفصاء الهاك', 'quads', 'quads', 4, '10', 'hack squat machine هاك سكوات', { secondary: 'glutes', file: 'hacksquat', where: 'gym' }],
  ['cable-fly-mid', 'Cable chest-height fly', 'تفتيح الصدر بالكابل في المنتصف', 'chest', 'chest', 3, '12', 'cable fly crossover mid كابل فلاي', { file: 'cablefly', where: 'gym' }],
  ['bayesian-curl', 'Bayesian cable curl', 'الكيرل البايزي بالكابل', 'biceps', 'arms', 3, '12', 'bayesian cable curl بايزيان كيرل', { file: 'bayescurl', where: 'gym' }],
  ['cable-ext-rotation', 'Cable external rotation', 'التدوير الخارجي بالكابل', 'shoulders', 'delts', 3, '15', 'cable external rotation rotator cuff تدوير خارجي', { file: 'cableextrot', where: 'gym' }],
  ['cable-hip-adduction', 'Cable standing hip adduction', 'ضم الورك واقفاً بالكابل', 'quads', 'quads', 3, '12', 'cable hip adduction inner thigh ضامة كابل', { file: 'hipadd', where: 'gym' }],
  ['machine-row-chest', 'Machine seated row (chest pad)', 'السحب جالساً على الجهاز مع سند الصدر', 'back', 'back', 3, '10–12', 'machine row chest supported سحب جهاز', { secondary: 'arms', file: 'machrow', where: 'gym' }],
  ['machine-lateral', 'Machine lateral raise', 'الرفرفة الجانبية على الجهاز', 'shoulders', 'delts', 3, '12–15', 'machine lateral raise رفرفة جانبي جهاز', { file: 'machlat', where: 'gym' }],
  ['glute-ham-raise', 'Glute-ham raise', 'رفعة الأرداف والخلفية', 'hams', 'hams', 3, '6–8', 'glute ham raise ghr نورديك', { secondary: 'glutes', file: 'ghr', where: 'gym' }],
  ['sissy-squat', 'Sissy squat', 'قرفصاء سيسي', 'quads', 'quads', 3, '10', 'sissy squat سيسي سكوات', { bodyweight: true, file: 'sissy', where: 'both' }],
  ['kb-deadlift', 'Kettlebell deadlift', 'الرفعة المميتة بالكيتل بل', 'hams', 'glutes', 3, '10', 'kettlebell deadlift ديدلفت كيتل بل', { secondary: 'hams', file: 'kbdl', where: 'both' }],
  ['db-upright-row', 'Dumbbell upright row', 'السحب العمودي بالدمبل', 'shoulders', 'delts', 3, '12', 'dumbbell upright row ابرايت رو دمبل', { secondary: 'back', file: 'dbupright', where: 'both' }],
  ['band-lateral', 'Band lateral raise', 'الرفرفة الجانبية بالحبل المطاطي', 'shoulders', 'delts', 3, '15', 'band lateral raise رفرفة جانبي باند', { file: 'bandlateral', where: 'home' }],
  ['band-ohp', 'Band overhead press', 'ضغط الكتف فوق الرأس بالحبل المطاطي', 'shoulders', 'delts', 3, '12', 'band overhead press ضغط اكتاف باند', { secondary: 'arms', file: 'bandohp', where: 'home' }],
  ['db-squeeze-press', 'Dumbbell squeeze press', 'ضغط الدمبل مع الضم', 'chest', 'chest', 3, '10–12', 'dumbbell squeeze press crush press سكويز برس', { secondary: 'arms', file: 'dbsqueeze', where: 'both' }],
  ['side-lying-ext-rotation', 'Side-lying dumbbell external rotation', 'التدوير الخارجي بالدمبل على الجنب', 'shoulders', 'delts', 3, '12', 'side lying external rotation rotator cuff تدوير خارجي دمبل', { file: 'sideext', where: 'both' }],
  ['db-clean-press', 'Dumbbell clean and press', 'كلين وضغط بالدمبل', 'full', 'delts', 3, '8', 'dumbbell clean and press كلين اند برس دمبل', { secondary: 'glutes', file: 'dbcleanpress', where: 'both' }],
  ['doorframe-row', 'Doorframe row', 'السحب على إطار الباب', 'back', 'back', 3, '12', 'doorframe row door row سحب باب منزلي', { secondary: 'arms', bodyweight: true, file: 'doorrow', where: 'home' }],
  ['towel-row', 'Towel row', 'السحب بالمنشفة', 'back', 'back', 3, '12', 'towel row سحب منشفة منزلي', { secondary: 'arms', bodyweight: true, file: 'towelrow', where: 'home' }],
  ['jumping-jacks', 'Jumping jacks (seconds)', 'القفز المفتوح (بالثواني)', 'full', 'calves', 3, '40', 'jumping jacks جمبنج جاك كارديو', { secondary: 'delts', bodyweight: true, file: 'jacks', where: 'home' }],
  ['step-jacks', 'Step jacks, low impact (seconds)', 'جاك بالخطوة بدون قفز (بالثواني)', 'full', 'calves', 3, '40', 'step jacks low impact ستيب جاك كارديو', { secondary: 'delts', bodyweight: true, file: 'stepjack', where: 'home' }],
  ['high-knees', 'High knees (seconds)', 'رفع الركبتين عالياً (بالثواني)', 'full', 'quads', 3, '30', 'high knees هاي نيز كارديو', { secondary: 'abs', bodyweight: true, file: 'highknees', where: 'home' }],
  ['butt-kicks', 'Butt kicks (seconds)', 'ركل الكعب للخلف (بالثواني)', 'full', 'hams', 3, '30', 'butt kicks بت كيكس كارديو', { secondary: 'calves', bodyweight: true, file: 'buttkicks', where: 'home' }],
  ['skater-jumps', 'Skater jumps', 'قفزات المتزلج', 'full', 'glutes', 3, '12', 'skater jumps سكيتر قفز جانبي', { secondary: 'quads', bodyweight: true, file: 'skater', where: 'home' }],
  ['squat-thrust', 'Squat thrust', 'السكوات ثراست', 'full', 'quads', 3, '10', 'squat thrust half burpee سكوات ثراست', { secondary: 'abs', bodyweight: true, file: 'squatthrust', where: 'home' }],
  ['plank-jacks', 'Plank jacks (seconds)', 'بلانك جاك (بالثواني)', 'full', 'abs', 3, '30', 'plank jacks بلانك جاك كارديو', { secondary: 'delts', bodyweight: true, file: 'plankjack', where: 'home' }],
  ['lateral-shuffle', 'Lateral shuffle (seconds)', 'الانتقال الجانبي السريع (بالثواني)', 'full', 'quads', 3, '30', 'lateral shuffle side shuffle شافل جانبي', { secondary: 'glutes', bodyweight: true, file: 'shuffle', where: 'home' }],
  ['shadow-boxing', 'Shadow boxing (seconds)', 'الملاكمة في الهواء (بالثواني)', 'full', 'delts', 3, '60', 'shadow boxing ملاكمة كارديو', { secondary: 'abs', bodyweight: true, file: 'boxing', where: 'home' }],
  ['lunge-knee-drive', 'Reverse lunge knee drive', 'الطعنة الخلفية مع رفع الركبة', 'full', 'glutes', 3, '10', 'reverse lunge knee drive طعن خلفي ركبة', { secondary: 'quads', bodyweight: true, file: 'lungedrive', where: 'home' }],
  ['box-jump', 'Box jump', 'القفز على الصندوق', 'full', 'quads', 3, '8', 'box jump بوكس جمب قفز', { secondary: 'glutes', bodyweight: true, file: 'boxjump', where: 'both' }],
  ['air-bike', 'Air bike (minutes)', 'دراجة الهواء (بالدقائق)', 'full', 'quads', 1, '10', 'air bike assault bike fan bike دراجة هوائية كارديو', { secondary: 'arms', file: 'airbike', where: 'gym' }],
  // Wave 3 (2026-12-17): after pregnancy, beginners, stretches + small muscles; where = 'home', 'gym' or 'both'
  ['breathing-360', '360 breathing with pelvic floor lift', 'تنفس 360 مع رفع قاع الحوض', 'abs', 'abs', 2, '8', 'breathing 360 pelvic floor postnatal after pregnancy تنفس قاع الحوض بعد الولادة', { bodyweight: true, file: 'breath360', where: 'home' }],
  ['pelvic-tilt', 'Pelvic tilt', 'إمالة الحوض', 'abs', 'abs', 2, '12', 'pelvic tilt postnatal core إمالة الحوض بعد الولادة', { secondary: 'glutes', bodyweight: true, file: 'pelvictilt', where: 'home' }],
  ['heel-slide', 'Heel slides', 'سحب الكعب على الأرض', 'abs', 'abs', 2, '10', 'heel slide postnatal core سحب الكعب بعد الولادة', { bodyweight: true, file: 'heelslide', where: 'home' }],
  ['bent-knee-fallout', 'Bent-knee fallout', 'فتح الركبة للجانب مستلقياً', 'abs', 'abs', 2, '10', 'bent knee fallout postnatal core فتح الركبة بعد الولادة', { bodyweight: true, file: 'kneefallout', where: 'home' }],
  ['toe-tap', 'Toe taps (lying)', 'لمس الأرض بالقدم مستلقياً', 'abs', 'abs', 3, '10', 'toe tap dead bug postnatal core توتاب بعد الولادة', { bodyweight: true, file: 'toetap', where: 'home' }],
  ['ball-bridge', 'Glute bridge with ball squeeze', 'الجسر مع ضغط الكرة', 'glutes', 'glutes', 3, '12', 'glute bridge ball squeeze adductor postnatal جسر كرة بعد الولادة', { secondary: 'hams', file: 'ballbridge', where: 'home' }],
  ['incline-plank', 'Incline plank, hands on bench (seconds)', 'البلانك المائل على البنش (بالثواني)', 'abs', 'abs', 3, '30', 'incline plank bench beginner postnatal بلانك مائل مبتدئ', { secondary: 'delts', bodyweight: true, file: 'inclineplank', where: 'both' }],
  ['wall-sit-ball', 'Wall sit with ball squeeze (seconds)', 'الجلوس على الحائط مع ضغط الكرة (بالثواني)', 'quads', 'quads', 3, '30', 'wall sit ball squeeze adductor postnatal وول سيت كرة', { secondary: 'glutes', file: 'wallsitball', where: 'home' }],
  ['band-woodchop', 'Band woodchop', 'حركة الحطاب بالحبل المطاطي', 'abs', 'abs', 3, '12', 'band woodchop obliques rotation حطاب باند خواصر', { secondary: 'delts', file: 'bandchop', where: 'home' }],
  ['band-overhead-extension', 'Band overhead triceps extension', 'تمديد الترايسبس فوق الرأس بالحبل المطاطي', 'triceps', 'arms', 3, '12', 'band overhead triceps extension ترايسبس باند فوق الرأس', { file: 'bandohext', where: 'home' }],
  ['wall-push-up', 'Wall push-up', 'الضغط على الحائط', 'chest', 'chest', 3, '12', 'wall push up beginner ضغط حائط مبتدئ', { secondary: 'arms', bodyweight: true, file: 'wallpushup', where: 'home' }],
  ['sit-to-stand', 'Sit-to-stand (chair)', 'الجلوس والوقوف من الكرسي', 'quads', 'quads', 3, '10', 'sit to stand chair squat beginner senior جلوس وقوف كرسي مبتدئ', { secondary: 'glutes', bodyweight: true, file: 'sitstand', where: 'home' }],
  ['wall-sit', 'Wall sit (seconds)', 'الجلوس على الحائط (بالثواني)', 'quads', 'quads', 3, '30', 'wall sit وول سيت', { secondary: 'glutes', bodyweight: true, file: 'wallsit', where: 'both' }],
  ['bodyweight-calf-raise', 'Bodyweight calf raise', 'رفع السمانة بوزن الجسم', 'calves', 'calves', 3, '15', 'calf raise bodyweight standing سمانة بطن الرجل', { bodyweight: true, file: 'calfraise', where: 'home' }],
  ['standing-march', 'Standing march', 'المشي في المكان', 'full', 'abs', 2, '20', 'standing march beginner balance senior مشي في المكان', { bodyweight: true, file: 'march', where: 'home' }],
  ['single-leg-balance', 'Single-leg balance (seconds)', 'التوازن على رجل واحدة (بالثواني)', 'full', 'glutes', 2, '30', 'single leg balance senior beginner توازن رجل واحدة', { bodyweight: true, file: 'slbalance', where: 'home' }],
  ['heel-to-toe-walk', 'Heel-to-toe walk', 'المشي كعب أمام أصابع', 'full', 'calves', 2, '10', 'tandem walk heel to toe balance senior مشي توازن', { bodyweight: true, file: 'tandemwalk', where: 'home' }],
  ['supported-split-squat', 'Supported split squat', 'الطعن الثابت مع الاستناد', 'quads', 'quads', 3, '10', 'supported split squat chair beginner سبليت سكوات كرسي مبتدئ', { secondary: 'glutes', bodyweight: true, file: 'splitsupport', where: 'home' }],
  ['hip-hinge-drill', 'Hip hinge drill (stick)', 'تمرين ثني الورك بالعصا', 'hams', 'hams', 2, '10', 'hip hinge drill dowel stick beginner هينج عصا مبتدئ', { secondary: 'glutes', file: 'hingedrill', where: 'both' }],
  ['prone-ytw', 'Prone Y-T-W raise', 'رفع Y-T-W منبطحاً', 'back', 'back', 2, '6', 'ytw prone raise posture rear delt وضعية ظهر', { secondary: 'delts', bodyweight: true, file: 'ytw', where: 'home' }],
  ['superman', 'Superman', 'السوبرمان', 'back', 'back', 3, '10', 'superman lower back سوبرمان أسفل الظهر', { secondary: 'glutes', bodyweight: true, file: 'superman', where: 'home' }],
  ['child-pose', "Child's pose (seconds)", 'وضعية الطفل (بالثواني)', 'full', 'back', 1, '30', 'child pose stretch yoga إطالة وضعية الطفل', { bodyweight: true, file: 'childpose', where: 'both' }],
  ['pigeon-stretch', 'Pigeon stretch (seconds)', 'إطالة الحمامة (بالثواني)', 'full', 'glutes', 1, '30', 'pigeon stretch glute hip إطالة الحمامة', { bodyweight: true, file: 'pigeon', where: 'both' }],
  ['downward-dog', 'Downward dog (seconds)', 'وضعية الكلب المقلوب (بالثواني)', 'full', 'hams', 1, '30', 'downward dog stretch yoga إطالة الكلب', { secondary: 'calves', bodyweight: true, file: 'downdog', where: 'both' }],
  ['cobra-stretch', 'Cobra stretch', 'إطالة الكوبرا', 'full', 'abs', 1, '8', 'cobra stretch back extension إطالة الكوبرا', { secondary: 'back', bodyweight: true, file: 'cobra', where: 'both' }],
  ['figure-4-stretch', 'Figure-4 glute stretch (seconds)', 'إطالة الأرداف بوضعية 4 (بالثواني)', 'full', 'glutes', 1, '30', 'figure 4 glute stretch piriformis إطالة أرداف', { bodyweight: true, file: 'fig4stretch', where: 'both' }],
  ['doorway-chest-stretch', 'Doorway chest stretch (seconds)', 'إطالة الصدر على الباب (بالثواني)', 'full', 'chest', 1, '30', 'doorway chest stretch pec إطالة صدر باب', { secondary: 'delts', bodyweight: true, file: 'doorchest', where: 'home' }],
  ['lying-hamstring-stretch', 'Lying hamstring stretch (seconds)', 'إطالة الخلفية مستلقياً (بالثواني)', 'full', 'hams', 1, '30', 'lying hamstring stretch إطالة الخلفية', { secondary: 'calves', bodyweight: true, file: 'hamstretch', where: 'both' }],
  ['calf-stretch', 'Wall calf stretch (seconds)', 'إطالة السمانة على الحائط (بالثواني)', 'full', 'calves', 1, '30', 'calf stretch wall إطالة السمانة', { bodyweight: true, file: 'calfstretch', where: 'both' }],
  ['knee-to-wall', 'Knee-to-wall ankle stretch', 'إطالة الكاحل بالركبة للحائط', 'full', 'calves', 1, '10', 'knee to wall ankle mobility dorsiflexion كاحل حائط', { bodyweight: true, file: 'kneewall', where: 'both' }],
  ['band-pass-through', 'Band shoulder pass-through', 'تمرير الحبل المطاطي فوق الكتف', 'full', 'delts', 1, '10', 'band pass through shoulder dislocate mobility إحماء كتف باند', { secondary: 'chest', file: 'passthrough', where: 'both' }],
  ['db-wrist-curl', 'Dumbbell wrist curl', 'ثني الرسغ بالدمبل', 'biceps', 'arms', 3, '15', 'wrist curl forearm grip dumbbell ساعد رسغ دمبل', { file: 'wristcurl', where: 'both' }],
  ['tibialis-raise', 'Tibialis raise (wall)', 'رفع مقدمة القدم على الحائط', 'calves', 'calves', 3, '15', 'tibialis raise shin wall knee health قصبة الساق', { bodyweight: true, file: 'tibraise', where: 'home' }],
  // Wave 4 (2026-12-18): everyday gym moves; where = 'home', 'gym' or 'both'
  ['dead-hang', 'Dead hang', 'التعلق الحر على العقلة', 'back', 'back', 3, '30', 'dead hang grip pull-up bar تعلق عقلة قبضة', { bodyweight: true, file: 'deadhang', where: 'both' }],
  ['scapular-pull-up', 'Scapular pull-up', 'سحب لوح الكتف على العقلة', 'back', 'back', 3, '10', 'scapular pull up scap shrug hang سكابيولار عقلة', { bodyweight: true, file: 'scappullup', where: 'both' }],
  ['hanging-windshield-wiper', 'Hanging windshield wiper', 'ماسحات الزجاج معلقاً', 'abs', 'abs', 3, '8', 'hanging windshield wiper obliques ويندشيلد معلق', { bodyweight: true, file: 'windshield', where: 'both' }],
  ['seal-row', 'Dumbbell seal row', 'التجديف المستلقي على البنش (سيل رو)', 'back', 'back', 3, '10', 'seal row dumbbell bench chest supported سيل رو', { secondary: 'delts', file: 'sealrow', where: 'gym' }],
  ['meadows-row', 'Meadows row', 'تجديف ميدوز', 'back', 'back', 3, '10', 'meadows row landmine one arm ميدوز رو لاندماين', { secondary: 'delts', file: 'meadowsrow', where: 'gym' }],
  ['kneeling-high-pulley-row', 'Kneeling one-arm high-pulley row', 'السحب بذراع واحدة من البكرة العالية جاثياً', 'back', 'back', 3, '12', 'kneeling one arm high cable row lat سحب كابل جاثي', { file: 'kneelhprow', where: 'gym' }],
  ['smith-overhead-press', 'Smith machine overhead press', 'الضغط فوق الرأس على السميث', 'shoulders', 'delts', 3, '10', 'smith overhead shoulder press seated سميث ضغط أكتاف', { secondary: 'arms', file: 'smithohp', where: 'gym' }],
  ['smith-row', 'Smith machine bent-over row', 'التجديف على السميث', 'back', 'back', 3, '10', 'smith bent over row سميث تجديف', { secondary: 'arms', file: 'smithrow', where: 'gym' }],
  ['smith-incline-press', 'Smith machine incline press', 'ضغط الصدر المائل على السميث', 'chest', 'chest', 3, '10', 'smith incline bench press upper chest سميث مائل', { secondary: 'delts', file: 'smithincline', where: 'gym' }],
  ['jm-press', 'JM press', 'جي إم برس', 'triceps', 'arms', 3, '8', 'jm press triceps barbell جي ام برس ترايسبس', { file: 'jmpress', where: 'gym' }],
  ['tate-press', 'Dumbbell Tate press', 'تيت برس بالدمبل', 'triceps', 'arms', 3, '12', 'tate press dumbbell triceps تيت برس', { file: 'tatepress', where: 'both' }],
  ['incline-machine-press', 'Incline machine chest press', 'جهاز ضغط الصدر المائل', 'chest', 'chest', 3, '12', 'incline machine chest press upper chest جهاز صدر مائل', { secondary: 'delts', file: 'incmachpress', where: 'gym' }],
  ['standing-cable-chest-press', 'Standing cable chest press', 'ضغط الصدر بالكابل وقوفاً', 'chest', 'chest', 3, '12', 'standing cable chest press كابل صدر وقوف', { secondary: 'arms', file: 'cablechestpress', where: 'gym' }],
  ['plate-front-pulldown', 'Plate-loaded front pulldown', 'السحب الأمامي على جهاز الأوزان الحرة', 'back', 'back', 3, '12', 'plate loaded front pulldown lat machine سحب أمامي جهاز', { secondary: 'arms', file: 'platepd', where: 'gym' }],
  ['reverse-wrist-curl', 'Reverse wrist curl', 'ثني الرسغ العكسي', 'biceps', 'arms', 3, '15', 'reverse wrist curl forearm extensors ساعد رسغ عكسي', { file: 'revwristcurl', where: 'both' }],
  ['drag-curl', 'Barbell drag curl', 'دراغ كيرل بالبار', 'biceps', 'arms', 3, '10', 'drag curl barbell biceps دراج كيرل', { file: 'dragcurl', where: 'gym' }],
  ['spider-curl', 'Dumbbell spider curl', 'سبايدر كيرل بالدمبل', 'biceps', 'arms', 3, '12', 'spider curl incline bench dumbbell سبايدر كيرل', { file: 'spidercurl', where: 'gym' }],
  ['db-preacher-curl', 'Dumbbell preacher curl', 'بريتشر كيرل بالدمبل', 'biceps', 'arms', 3, '12', 'dumbbell preacher curl بريتشر دمبل', { file: 'dbpreacher', where: 'gym' }],
  ['cable-preacher-curl', 'Cable preacher curl', 'بريتشر كيرل بالكابل', 'biceps', 'arms', 3, '12', 'cable preacher curl بريتشر كابل', { file: 'cablepreacher', where: 'gym' }],
  ['db-side-bend', 'Dumbbell side bend', 'الميل الجانبي بالدمبل', 'abs', 'abs', 3, '12', 'dumbbell side bend obliques ميل جانبي دمبل خواصر', { file: 'sidebend', where: 'both' }],
  ['standing-leg-curl', 'Standing leg curl machine', 'جهاز ثني الساق وقوفاً', 'hams', 'hams', 3, '12', 'standing leg curl machine hamstring جهاز خلفية وقوف', { file: 'standlegcurl', where: 'gym' }],
  ['cable-triceps-kickback', 'Cable triceps kickback', 'الكيك باك بالكابل', 'triceps', 'arms', 3, '12', 'cable triceps kickback كيك باك كابل', { file: 'cabletrikick', where: 'gym' }],
  ['overhead-cable-curl', 'Overhead cable curl', 'الكيرل العالي بالكابل', 'biceps', 'arms', 3, '12', 'overhead high cable curl double biceps كيرل كابل عالي', { file: 'ohcablecurl', where: 'gym' }],
  ['wrist-roller', 'Wrist roller', 'لفافة الرسغ', 'biceps', 'arms', 3, '3', 'wrist roller forearm grip لفافة رسغ ساعد', { file: 'wristroller', where: 'both' }],
  ['ball-crunch', 'Stability ball crunch', 'الكرانش على كرة التوازن', 'abs', 'abs', 3, '15', 'stability ball crunch swiss ball كرانش كرة', { file: 'ballcrunch', where: 'both' }],
  ['ball-knee-tuck', 'Stability ball knee tuck', 'سحب الركبتين على كرة التوازن', 'abs', 'abs', 3, '12', 'stability ball knee tuck swiss ball سحب ركب كرة', { file: 'balltuck', where: 'both' }],
  ['ball-hamstring-curl', 'Stability ball hamstring curl', 'ثني الساق على كرة التوازن', 'hams', 'hams', 3, '12', 'stability ball hamstring leg curl swiss ball خلفية كرة', { secondary: 'glutes', file: 'ballhamcurl', where: 'both' }],
  ['machine-triceps-extension', 'Machine triceps extension', 'جهاز مد الترايسبس', 'triceps', 'arms', 3, '12', 'machine triceps extension seated جهاز ترايسبس', { file: 'machtriext', where: 'gym' }],
  ['cable-reverse-crunch', 'Cable reverse crunch', 'الكرانش العكسي بالكابل', 'abs', 'abs', 3, '12', 'cable reverse crunch ankle strap كرانش عكسي كابل', { file: 'cablerevcrunch', where: 'gym' }],
  ['kettlebell-halo', 'Kettlebell halo', 'هالو بالكيتل بل حول الرأس', 'shoulders', 'delts', 3, '8', 'kettlebell halo shoulder mobility circle around head هالو كيتل بل كتف', { secondary: 'abs', file: 'kbhalo', where: 'both' }],
  ['two-hand-db-overhead-ext', 'Two-hand dumbbell overhead extension', 'تمديد الترايسبس فوق الرأس بدمبل باليدين', 'triceps', 'arms', 3, '12', 'two hand dumbbell overhead triceps extension standing ترايسبس دمبل فوق الراس باليدين', { file: 'dbohext2', where: 'both' }],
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

export type DayKind =
  | 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full'
  | 'chest' | 'back' | 'shoulders' | 'arms' | 'glutes' | 'chestback' | 'chesttri' | 'backbi' | 'shoulderarms'
  | 'rest';

export const KINDS: Record<DayKind, { en: string; ar: string; groups: Group[]; picks: string[] }> = {
  push: { en: 'Push', ar: 'دفع', groups: ['chest', 'shoulders', 'triceps'], picks: ['bench', 'incline-db', 'shoulder-press', 'cable-lateral', 'pushdown'] },
  pull: { en: 'Pull', ar: 'سحب', groups: ['back', 'biceps'], picks: ['lat-pulldown', 'bb-row', 'cable-row', 'face-pull', 'bb-curl'] },
  legs: { en: 'Legs', ar: 'أرجل', groups: ['quads', 'hams', 'glutes', 'calves'], picks: ['squat', 'rdl', 'legpress', 'lying-curl', 'calf'] },
  upper: { en: 'Upper body', ar: 'الجزء العلوي', groups: ['chest', 'back', 'shoulders', 'biceps', 'triceps'], picks: ['incline-bb', 'lat-pulldown', 'shoulder-press', 'cable-row', 'ez-curl', 'pushdown'] },
  lower: { en: 'Lower body', ar: 'الجزء السفلي', groups: ['quads', 'hams', 'glutes', 'calves'], picks: ['legpress', 'rdl', 'lunge', 'seated-curl', 'seated-calf'] },
  full: { en: 'Full body', ar: 'الجسم كاملاً', groups: ['chest', 'back', 'shoulders', 'quads', 'hams', 'biceps', 'triceps', 'glutes', 'calves'], picks: ['squat', 'bench', 'lat-pulldown', 'shoulder-press', 'rdl', 'bb-curl'] },
  // one or two muscle groups a day
  chest: { en: 'Chest', ar: 'الصدر', groups: ['chest'], picks: ['bench', 'incline-db', 'machine-press', 'pecdeck'] },
  back: { en: 'Back', ar: 'الظهر', groups: ['back'], picks: ['lat-pulldown', 'bb-row', 'cable-row', 'chest-row', 'backext'] },
  shoulders: { en: 'Shoulders', ar: 'الأكتاف', groups: ['shoulders'], picks: ['shoulder-press', 'cable-lateral', 'reardelt', 'face-pull'] },
  arms: { en: 'Arms', ar: 'الذراعان', groups: ['biceps', 'triceps'], picks: ['bb-curl', 'pushdown', 'hammer', 'rope-ext', 'incline-curl'] },
  glutes: { en: 'Glutes & hamstrings', ar: 'الأرداف والفخذ الخلفي', groups: ['glutes', 'hams'], picks: ['hipthrust', 'rdl', 'bulgarian', 'cablekick', 'abductor'] },
  chestback: { en: 'Chest & back', ar: 'الصدر والظهر', groups: ['chest', 'back'], picks: ['bench', 'lat-pulldown', 'incline-db', 'cable-row', 'pecdeck'] },
  chesttri: { en: 'Chest & triceps', ar: 'الصدر والترايسبس', groups: ['chest', 'triceps'], picks: ['bench', 'incline-db', 'pecdeck', 'pushdown', 'rope-ext'] },
  backbi: { en: 'Back & biceps', ar: 'الظهر والبايسبس', groups: ['back', 'biceps'], picks: ['lat-pulldown', 'bb-row', 'cable-row', 'bb-curl', 'hammer'] },
  shoulderarms: { en: 'Shoulders & arms', ar: 'الأكتاف والذراعان', groups: ['shoulders', 'biceps', 'triceps'], picks: ['shoulder-press', 'cable-lateral', 'ez-curl', 'pushdown', 'hammer'] },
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
export type DraftDay = {
  kind: DayKind;
  name?: string;
  exercises: Exercise[];
  abs: boolean;
  cardio: boolean;
  /**
   * Read back from a saved plan (a pasted one too): what the builder has no field for, kept as it
   * was so that saving again without touching it does not rewrite the plan (day id, Arabic name,
   * this day's own abs list and cardio line, the written length).
   */
  src?: { id: string; kind: DayKind; en: string; ar: string; minutes: number; exercises: Exercise[]; abs: Exercise[]; cardio: PlanDay['cardio'] };
};
export type Draft = {
  days: DraftDay[];
  absList: Exercise[];
  cardioKind: CardioKind;
  cardioMin: number;
  /** the shared abs list and cardio settings as read back (changed in the builder: they apply to every day again) */
  src?: { absList: Exercise[]; cardioKind: CardioKind; cardioMin: number };
};

export const suggestedDay = (kind: DayKind): DraftDay => ({
  kind,
  // only 3 to start, as an example: the person adds the rest from search
  exercises: KINDS[kind].picks.slice(0, 3).map((id) => toExercise(libById(id)!)),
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
  const seen: Record<string, number> = {};
  const c = CARDIO[draft.cardioKind];
  // the shared abs list / cardio settings were changed in the builder: they win over each day's own
  const absShared = !draft.src || draft.absList !== draft.src.absList;
  const cardioShared = !draft.src || draft.cardioKind !== draft.src.cardioKind || draft.cardioMin !== draft.src.cardioMin;
  const ids = new Set(draft.days.map((d) => (d.src && d.src.kind === d.kind ? d.src.id : '')).filter(Boolean));
  return draft.days.map((d) => {
    const k = KINDS[d.kind];
    const src = d.src && d.src.kind === d.kind ? d.src : undefined;
    let n = (seen[d.kind] = (seen[d.kind] ?? 0) + 1);
    let id = n > 1 ? `${d.kind}${n}` : d.kind;
    if (src) id = src.id;
    else while (ids.has(id)) id = `${d.kind}${(n = seen[d.kind] = n + 1)}`;
    const rest = d.kind === 'rest';
    const ownAbs = !absShared && src && src.abs.length ? src.abs : null;
    const absList = ownAbs ?? draft.absList;
    const absOn = d.abs && !rest && absList.length > 0;
    const ownCardio = !cardioShared && src && src.cardio.minutes > 0 ? src.cardio : null;
    const name = d.name?.trim();
    // a name read back unchanged keeps its Arabic; a new name (typed in one language) is used for both
    const sameName = src && name && name === src.en.replace(/ \+ Abs$/, '');
    const arName = sameName ? src!.ar.replace(/ \+ البطن$/, '') : name;
    const absCount = absList.reduce((s, e) => s + e.sets, 0);
    const minutesNow = rest ? (d.cardio ? ownCardio?.minutes ?? draft.cardioMin : 0) : minutesFor(d, absCount, ownCardio?.minutes ?? draft.cardioMin);
    // nothing changed on this day: keep the length that was written for it
    const untouched = src && d.exercises === src.exercises && d.abs === src.abs.length > 0 && d.cardio === src.cardio.minutes > 0 && (!d.abs || absList === src.abs) && (!d.cardio || !!ownCardio);
    return {
      id,
      // an untouched day keeps its names exactly as written (a pasted plan has no " + Abs")
      en: untouched && sameName ? src!.en : (name || k.en) + (absOn ? ' + Abs' : ''),
      ar: untouched && sameName ? src!.ar : (arName || k.ar) + (absOn ? ' + البطن' : ''),
      minutes: untouched ? src!.minutes : minutesNow,
      rest,
      exercises: rest ? [] : d.exercises.map((e) => ({ ...e, last: [] })),
      abs: absOn ? absList.map((e) => ({ ...e, last: [] })) : [],
      cardio: d.cardio ? (ownCardio ?? { minutes: draft.cardioMin, en: c.lineEn, ar: c.lineAr }) : { minutes: 0, en: '', ar: '' },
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
  const absList = absDay?.abs ?? ['leg-raise', 'cable-crunch', 'side-plank'].map((id) => toExercise(libById(id)!));
  const cardioMin = withCardio?.cardio.minutes ?? 20;
  return {
    days: days.map((d) => {
      const k = kindOf(d);
      const base = d.en.replace(/ \+ Abs$/, '');
      const abs = d.abs ?? [];
      const cardio = d.cardio ?? { minutes: 0, en: '', ar: '' };
      return {
        kind: k,
        name: base === KINDS[k].en ? undefined : base,
        exercises: d.exercises ?? [],
        abs: abs.length > 0,
        cardio: (cardio.minutes ?? 0) > 0,
        src: { id: d.id, kind: k, en: d.en, ar: d.ar, minutes: d.minutes, exercises: d.exercises ?? [], abs, cardio },
      };
    }),
    absList,
    cardioKind: kind,
    cardioMin,
    src: { absList, cardioKind: kind, cardioMin },
  };
}
