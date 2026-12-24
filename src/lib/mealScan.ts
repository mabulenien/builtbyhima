// Meal photo scan, on the phone (Dec 24). Owner: the AI lives inside the app, no outside AI company, nothing to pay.
// Two small open models run on the phone; the photo never leaves it:
//  1. Grape 1 (NommAI, 188 MB, ONNX, Open RAIL-M licence) reads the plate's calories, grams, protein, carbs and fat
//     from one photo. On 40 weighed Nutrition5k plates (official test split) half its answers were within 13% of the
//     scale and 70% within 20% (16% median through the app's own resize + JPEG path); its makers report ~27-44% median error on everyday app and home photos.
//     Five models were tested; the general chat models were far worse (Gemma 4 E2B 74% median, Qwen3-VL-2B 42%).
//  2. Gemma 4 E2B (the BBH AI chat model, src/lib/brain/model.ts) only names the foods in plain words; the app's own
//     search finds them in our food list, whose table gives their macros. The foods are scaled to Grape's total.
// The person then checks the foods and amounts in the meal sheet before saving.
//
// The native engines (onnxruntime-react-native for Grape, llama.rn for Gemma) are NOT imported here: they change
// the app's native fingerprint, so they come with the next App Store build, where a small setup file calls
// setPlateModel() and setFoodNamer(). Until then scanReady() is false and the "Snap your plate" card stays hidden,
// so this file is safe to ship by OTA.
import { decode as decodeJpeg } from 'jpeg-js';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { type Food, foodById, foodFinder } from '../data/foods';
import { norm } from '../data/search';

export type ScanItem = {
  name_en: string;
  name_ar: string;
  /** an id from the app's food list, or '' */
  food_id: string;
  /** grams; for a food counted in pieces this is pieces x 100 and kcal_100 is the kcal of one piece (used for the range only) */
  grams: number;
  grams_low: number;
  grams_high: number;
  pieces: number;
  kcal_100: number;
  protein_100: number;
  carbs_100: number;
  fat_100: number;
  confidence: 'high' | 'medium' | 'low';
};
export type Scan = {
  photo_ok: boolean;
  retake_tip_en: string;
  retake_tip_ar: string;
  items: ScanItem[];
  added_fat_g: number;
  notes_en: string;
  notes_ar: string;
};
export type ScanHints = {
  oil?: 'none' | 'little' | 'lots' | 'unknown';
  place?: 'home' | 'restaurant' | 'delivery';
  lang?: 'en' | 'ar';
};
export type ScanError = 'not_ready' | 'failed';

/** Grape 1: 1x3x224x224 pixels in, [kcal, grams, protein, carbs, fat] for the whole plate out. */
export type PlateModel = { run: (pixels: Float32Array) => Promise<number[]> };
/** The on-phone chat model looking at the photo and answering a text prompt (llama.rn multimodal). The answer must be
 *  forced to the JSON schema (llama.rn: response_format { type: 'json_schema', json_schema: { schema } }): without it
 *  Gemma 4 E2B gave no usable answer on 8 of 8 test plates; with it the names were right on about half. */
export type FoodNamer = {
  look: (photoUri: string, prompt: string, maxTokens: number, jsonSchema: object) => Promise<string>;
};

let plate: PlateModel | null = null;
let namer: FoodNamer | null = null;
export const setPlateModel = (m: PlateModel | null) => {
  plate = m;
};
export const setFoodNamer = (m: FoodNamer | null) => {
  namer = m;
};
/** True once the App Store build with the on-phone engines has loaded Grape. */
export const scanReady = () => !!plate;

/** The Grape 1 file the native setup downloads once (Hugging Face, canivel/grape-1-94m-onnx). */
export const GRAPE_FILE = {
  url: 'https://huggingface.co/canivel/grape-1-94m-onnx/resolve/main/grape-1.0-94m-fp16.onnx',
  bytes: 187_559_154,
  sha256: 'b11afe48113d474c3710319b817ed5aebcae267e5ba5571349c9531bfbe9a269',
};

const SIDE = 224;

/** Grape's input: the photo squeezed to 224 x 224 (no crop), RGB scaled to -1..1, channels first. */
type PhotoCheck = 'ok' | 'too_dark' | 'blurry' | 'no_food';

// The plate model gives a meal for any photo (about 600 kcal for a blank wall), so plain pixel checks come first.
// Set on 78 good test meal photos (darkest mean 58, least sharp 187) and bad ones (dark 8, blurred 2, blank wall 0).
export function photoCheck(rgba: Uint8Array): PhotoCheck {
  const n = SIDE * SIDE;
  const g = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += g[i] = rgba[i * 4] * 0.299 + rgba[i * 4 + 1] * 0.587 + rgba[i * 4 + 2] * 0.114;
  const mean = sum / n;
  let v = 0;
  for (let i = 0; i < n; i++) v += (g[i] - mean) ** 2;
  if (mean < 35) return 'too_dark';
  if (Math.sqrt(v / n) < 12) return 'no_food';
  let ls = 0;
  let ls2 = 0;
  let m = 0;
  for (let y = 1; y < SIDE - 1; y++)
    for (let x = 1; x < SIDE - 1; x++) {
      const i = y * SIDE + x;
      const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - SIDE] - g[i + SIDE];
      ls += l;
      ls2 += l * l;
      m++;
    }
  return ls2 / m - (ls / m) ** 2 < 60 ? 'blurry' : 'ok';
}

async function platePixels(uri: string): Promise<{ px: Float32Array; check: PhotoCheck }> {
  const ctx = ImageManipulator.manipulate(uri);
  let img: Awaited<ReturnType<typeof ctx.renderAsync>> | undefined;
  let b64: string | undefined;
  try {
    img = await ctx.resize({ width: SIDE, height: SIDE }).renderAsync();
    b64 = (
      await img.saveAsync({
        compress: 1,
        format: SaveFormat.JPEG,
        base64: true,
      })
    ).base64;
  } finally {
    try {
      img?.release();
      ctx.release();
    } catch {
      // already freed
    }
  }
  if (!b64) throw new Error('no photo');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const { data, width, height } = decodeJpeg(bytes, {
    useTArray: true,
    formatAsRGBA: true,
  });
  if (width !== SIDE || height !== SIDE) throw new Error('bad size');
  const n = SIDE * SIDE;
  const out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    out[i] = data[i * 4] / 127.5 - 1;
    out[n + i] = data[i * 4 + 1] / 127.5 - 1;
    out[2 * n + i] = data[i * 4 + 2] / 127.5 - 1;
  }
  return { px: out, check: photoCheck(data) };
}

// Food names, step 1: the chat model says what it sees in plain words (with the Arabic name). Asked to pick ids
// from our list it guessed badly (egg whites -> "potato", yam -> "burger"); in plain words it named eggs, bacon,
// broccoli, apple, carrots and greens right. Example food names in the prompt made it add those foods ("white rice"
// on 5 of 8 plates), so the prompt has none. The answer is forced to this JSON shape (llama.rn json_schema).
const NAME_PROMPT = `Look at this photo. First say if it is a usable photo of a meal: "ok", "no_food" (no food in it, for example a person, a screen or an empty plate), "too_dark", "blurry", or "too_close" (the plate is cut off so you cannot see all of it). Then name each different food you can see on the plate, in plain words (1 to 3 words each), and the same name in Modern Standard Arabic. Only foods you can clearly see; do not add foods that are not visible. Biggest first, at most 6. For each, say what share of the plate's food weight it is (0 to 1). If there is no food, give an empty list.`;

const NAME_SCHEMA = {
  type: 'object',
  properties: {
    // Without this first question the model named "rice, chicken" on a blank wall and on a person's photo.
    photo: { type: 'string', enum: ['ok', 'no_food', 'too_dark', 'blurry', 'too_close'] },
    foods: {
      type: 'array',
      maxItems: 6,
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          name_ar: { type: 'string' },
          share: { type: 'number' },
        },
        required: ['name', 'name_ar', 'share'],
      },
    },
  },
  required: ['photo', 'foods'],
};

export type Named = {
  name: string;
  name_ar: string;
  share: number;
  food?: Food;
};

// Food names, step 2: find each name in our food list with the app's own search. Only a sure match counts: every
// real word of the name must be in the food's names (so "green leafy vegetables" is not "green peas"). Cooking
// words are dropped first. A food not in our list stays under the model's own name, with the plate's average values.
const FILLER = new Set([
  'cooked',
  'fried',
  'grilled',
  'boiled',
  'steamed',
  'roasted',
  'baked',
  'scrambled',
  'mashed',
  'poached',
  'sauteed',
  'plain',
  'fresh',
  'sliced',
  'chopped',
  'small',
  'big',
  'large',
  'pieces',
  'piece',
  'of',
  'some',
  'with',
  'and',
  'a',
  'the',
]);
const finder = foodFinder([], 'en');
// too vague to pick one of our foods ("meat" is not chicken shawarma): kept under the model's own name
// Not a food, or only a shape / colour / garnish: the model says these when it doesn't know (Arab test photos:
// falafel -> "brown balls", molokhia -> "green sauce", kunafa -> "food"). Dropped; the client adds the real food.
const NOT_FOOD = new Set([
  'plate',
  'bowl',
  'dish',
  'food',
  'table',
  'balls',
  'ball',
  'garnish',
  'spice',
  'spices',
  'herb',
  'herbs',
  'brown',
  'green',
  'white',
  'red',
  'yellow',
  'orange',
]);
const notFood = (name: string) =>
  norm(name)
    .split(' ')
    .filter(Boolean)
    .every((w) => NOT_FOOD.has(w) || FILLER.has(w) || w === 'sauce');
const VAGUE = new Set(['meat', 'vegetable', 'vegetables', 'veg', 'sauce', 'food', 'dish', 'greens', 'fruit']);
// plural to singular, roughly: tomatoes -> tomato, carrots -> carrot, eggs -> egg
const stem = (w: string) => (w.length > 5 && w.endsWith('oes') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
// One plain word means the everyday food, not the first search hit ("rice" was matched to rice cakes, "salad" to
// fattoush on the test plates).
const PLAIN: Record<string, string> = {
  rice: 'white-rice',
  salad: 'salad',
  chicken: 'chicken-breast',
  beef: 'lean-beef',
  steak: 'lean-beef',
  fish: 'white-fish',
  egg: 'egg',
  bread: 'arabic-bread',
  flatbread: 'arabic-bread',
  potato: 'potato',
  pasta: 'pasta',
  nut: 'mixed-nuts',
  yogurt: 'yogurt',
  tomato: 'tomato',
};
function ourFood(name: string): Food | undefined {
  const words = norm(name)
    .split(' ')
    .filter((w) => w.length > 1 && !FILLER.has(w));
  if (!words.length || (words.length === 1 && VAGUE.has(words[0]))) return undefined;
  const plain = words.length === 1 ? PLAIN[stem(words[0])] : undefined;
  if (plain) return foodById(plain);
  const top = finder(words.join(' '), 1)[0];
  if (!top || top.cat === 'drinks') return undefined;
  const text = norm(`${top.en} ${top.alt}`);
  return words.every((w) => text.includes(stem(w))) ? top : undefined;
}

/** Ask the chat model what is on the plate. Any problem gives an empty list. */
async function nameFoods(uri: string): Promise<Named[] | 'no_food'> {
  if (!namer) return [];
  try {
    const raw = await Promise.race([
      namer.look(uri, NAME_PROMPT, 300, NAME_SCHEMA),
      new Promise<string>((_, no) => setTimeout(() => no(new Error('slow')), 30_000)),
    ]);
    return /"photo"\s*:\s*"no_food"/.test(raw) ? 'no_food' : parseNames(raw);
  } catch {
    return [];
  }
}

/** The chat model's answer -> foods, each matched to our list when it surely is one of ours. */
export function parseNames(raw: string): Named[] {
  try {
    const m = raw.match(/\{[\s\S]*\}/);
    const list = m
      ? (
          JSON.parse(m[0]) as {
            foods?: { name?: string; name_ar?: string; share?: number }[];
          }
        ).foods
      : [];
    const out: Named[] = [];
    for (const x of list ?? []) {
      const name = String(x.name ?? '')
        .trim()
        .slice(0, 40);
      if (!name || notFood(name) || out.some((y) => y.name.toLowerCase() === name.toLowerCase())) continue;
      const food = ourFood(name);
      if (food && out.some((y) => y.food?.id === food.id)) continue;
      const ar = String(x.name_ar ?? '')
        .trim()
        .slice(0, 40);
      out.push({
        name,
        name_ar: /[\u0600-\u06FF]/.test(ar) ? ar : name,
        share: Math.min(1, Math.max(0.02, Number(x.share) || 0.2)),
        food,
      });
      if (out.length >= 6) break;
    }
    // On 20 weighed test plates most foods that weren't there came as small extras (share 0.1 or less: "avocado",
    // "bread", "basil", "fried onions"), so with 3+ foods the small ones are left out. Calories don't change: the
    // plate total comes from the photo, the names only split it.
    return out.length >= 3 ? out.filter((x, i) => i === 0 || x.share > 0.1) : out;
  } catch {
    return [];
  }
}

/** Extra fat only when the person says the food is oily or fried. The plate model already counts the usual cooking
 *  fat: on 40 weighed plates, adding a fixed amount for "a little" or "not sure" made the answer worse every time
 *  (median 13% off with nothing added; 20% with 5 g; 27% with 8 g). "A lot / fried" adds 10% of the plate's calories. */
function hiddenFat(h: ScanHints, kcal: number) {
  return h.oil === 'lots' ? Math.round((kcal * 0.1) / 9) : 0;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

export async function scanMeal(uri: string, hints: ScanHints): Promise<{ scan: Scan } | { error: ScanError }> {
  if (!plate) return { error: 'not_ready' };
  let total: number[];
  let named: Named[] | 'no_food';
  try {
    const { px, check } = await platePixels(uri);
    if (check !== 'ok') return { scan: retake(check) };
    [total, named] = await Promise.all([plate.run(px), nameFoods(uri)]);
  } catch {
    return { error: 'failed' };
  }
  if (named === 'no_food') return { scan: retake('no_food') };
  return { scan: buildScan(total, named, hints) };
}

const RETAKE: Record<Exclude<PhotoCheck, 'ok'>, [string, string]> = {
  no_food: [
    'BBH AI could not find a meal in this photo. Take it from above with the whole plate in the circle.',
    'لم يجد BBH AI وجبة في هذه الصورة. التقطها من الأعلى والطبق كله داخل الدائرة.',
  ],
  too_dark: [
    'This photo is too dark. Move to a brighter spot or turn on a light, then take it again.',
    'الصورة مظلمة جداً. انتقل إلى مكان أكثر إضاءة أو أشعل الضوء، ثم التقطها مرة أخرى.',
  ],
  blurry: ['This photo is blurry. Hold the phone still for a second and take it again.', 'الصورة غير واضحة. ثبّت الهاتف لحظة ثم التقطها مرة أخرى.'],
};
function retake(why: Exclude<PhotoCheck, 'ok'>): Scan {
  return { photo_ok: false, retake_tip_en: RETAKE[why][0], retake_tip_ar: RETAKE[why][1], items: [], added_fat_g: 0, notes_en: '', notes_ar: '' };
}

/** The plate model's totals + the named foods -> the scan the person checks. */
export function buildScan(total: number[], named: Named[], hints: ScanHints): Scan {
  const [kcal, grams, protein, carbs, fat] = total.map((v) => Math.max(0, Number(v) || 0));
  if (kcal < 15 || grams < 10) {
    return {
      photo_ok: false,
      retake_tip_en: 'BBH AI could not find a meal in this photo. Take it from above with the whole plate in the circle.',
      retake_tip_ar: 'لم يجد BBH AI وجبة في هذه الصورة. التقطها من الأعلى والطبق كله داخل الدائرة.',
      items: [],
      added_fat_g: 0,
      notes_en: '',
      notes_ar: '',
    };
  }
  // the plate's own average per 100 g, for foods that are not in our list
  const avg = {
    kcal: (kcal / grams) * 100,
    protein: (protein / grams) * 100,
    carbs: (carbs / grams) * 100,
    fat: (fat / grams) * 100,
  };
  const items: ScanItem[] = [];
  if (named.length) {
    // split the plate's grams by the shares, then scale so the calories add up to the plate model's total
    const shareSum = named.reduce((s, x) => s + x.share, 0) || 1;
    const per100 = (x: Named) => (x.food && x.food.unit !== 'pc' ? x.food.kcal : avg.kcal);
    const raw = named.map((x) => ({ x, g: (grams * x.share) / shareSum }));
    const rawKcal = raw.reduce((s, { x, g }) => s + (per100(x) * g) / 100, 0) || 1;
    const k = Math.min(2, Math.max(0.5, kcal / rawKcal));
    for (const { x, g } of raw) {
      const gg = Math.max(5, g * k);
      // a food counted in pieces: as many pieces as its share of the calories (grams = pieces x 100, see ScanItem).
      // Under 3/4 of a piece it stays in grams under its name: forcing 1 whole pizza slice onto a small share put
      // 2 test plates 60% over.
      const exact = x.food && x.food.unit === 'pc' ? (avg.kcal * gg) / 100 / x.food.kcal : 1;
      const f = exact < 0.75 ? undefined : x.food;
      if (f && f.unit === 'pc') {
        const pieces = Math.max(1, Math.round(exact));
        items.push({
          name_en: f.en,
          name_ar: f.ar,
          food_id: f.id,
          grams: pieces * 100,
          grams_low: pieces * 75,
          grams_high: pieces * 135,
          pieces,
          kcal_100: f.kcal,
          protein_100: f.protein,
          carbs_100: f.carbs,
          fat_100: f.fat,
          confidence: 'medium',
        });
      } else if (f) {
        items.push({
          name_en: f.en,
          name_ar: f.ar,
          food_id: f.id,
          grams: gg,
          grams_low: gg * 0.75,
          grams_high: gg * 1.35,
          pieces: 0,
          kcal_100: f.kcal,
          protein_100: f.protein,
          carbs_100: f.carbs,
          fat_100: f.fat,
          confidence: 'medium',
        });
      } else {
        items.push({
          name_en: x.food?.en ?? x.name,
          name_ar: x.food?.ar ?? x.name_ar,
          food_id: '',
          grams: gg,
          grams_low: gg * 0.75,
          grams_high: gg * 1.35,
          pieces: 0,
          kcal_100: avg.kcal,
          protein_100: avg.protein,
          carbs_100: avg.carbs,
          fat_100: avg.fat,
          confidence: 'low',
        });
      }
    }
    // foods not in our list take what is left of the plate model's totals, so the plate still adds up to its
    // calories and macros (on 8 test plates, giving them the plate's average made protein, carbs and fat worse)
    const own = items.filter((i) => !i.food_id);
    const ownG = own.reduce((t, i) => t + i.grams, 0);
    if (own.length && ownG > 0) {
      const ours = items.filter((i) => i.food_id);
      const used = (key: 'kcal_100' | 'protein_100' | 'carbs_100' | 'fat_100') => ours.reduce((t, i) => t + (i[key] * i.grams) / 100, 0);
      const left = (all: number, key: 'kcal_100' | 'protein_100' | 'carbs_100' | 'fat_100', floor: number) => Math.max(floor, ((all - used(key)) / ownG) * 100);
      const per = {
        kcal_100: left(kcal, 'kcal_100', avg.kcal * 0.3),
        protein_100: left(protein, 'protein_100', 0),
        carbs_100: left(carbs, 'carbs_100', 0),
        fat_100: left(fat, 'fat_100', 0),
      };
      for (const i of own) Object.assign(i, per);
    }
  } else {
    // no food names: the whole plate as one line, with the plate model's own numbers
    items.push({
      name_en: 'My plate (photo)',
      name_ar: 'طبقي (صورة)',
      food_id: '',
      grams,
      grams_low: grams * 0.75,
      grams_high: grams * 1.35,
      pieces: 0,
      kcal_100: avg.kcal,
      protein_100: avg.protein,
      carbs_100: avg.carbs,
      fat_100: avg.fat,
      confidence: 'low',
    });
  }
  return {
    photo_ok: true,
    retake_tip_en: '',
    retake_tip_ar: '',
    items,
    added_fat_g: hiddenFat(hints, kcal),
    notes_en: `Estimated on your phone from the photo: about ${Math.round(kcal)} kcal on the plate.`,
    notes_ar: `تقدير على هاتفك من الصورة: نحو ${Math.round(kcal)} سعرة في الطبق.`,
  };
}

/** Totals of a scan as shown in the range card (added fat = pure fat, 9 kcal per gram). */
export function scanTotals(s: Scan) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, low: 0, high: 0 };
  for (const i of s.items) {
    const per = i.kcal_100 / 100;
    t.kcal += per * i.grams;
    t.low += per * i.grams_low;
    t.high += per * i.grams_high;
    t.protein += (i.protein_100 * i.grams) / 100;
    t.carbs += (i.carbs_100 * i.grams) / 100;
    t.fat += (i.fat_100 * i.grams) / 100;
  }
  t.kcal += s.added_fat_g * 9;
  t.low += s.added_fat_g * 9 * 0.5;
  t.high += s.added_fat_g * 9 * 1.6;
  t.fat += s.added_fat_g;
  return { ...t, protein: r1(t.protein), carbs: r1(t.carbs), fat: r1(t.fat) };
}
