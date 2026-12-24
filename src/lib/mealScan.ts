// Meal photo scan, on the phone (Dec 24). Owner: the AI lives inside the app, no outside AI company, nothing to pay.
// Two small open models run on the phone; the photo never leaves it:
//  1. Grape 1 (NommAI, 188 MB, ONNX, Open RAIL-M licence) reads the plate's calories, grams, protein, carbs and fat
//     from one photo. On 40 weighed Nutrition5k plates (official test split) half its answers were within 13% of the
//     scale and 70% within 20% (16% median through the app's own resize + JPEG path); its makers report ~27-44% median error on everyday app and home photos.
//     Five models were tested; the general chat models were far worse (Gemma 4 E2B 74% median, Qwen3-VL-2B 42%).
//  2. Gemma 4 E2B (the BBH AI chat model, src/lib/brain/model.ts) only names the foods, as ids from the app's own
//     food list. The app's food table gives each food's macros, and the foods are scaled to Grape's plate total.
// The person then checks the foods and amounts in the meal sheet before saving.
//
// The native engines (onnxruntime-react-native for Grape, llama.rn for Gemma) are NOT imported here: they change
// the app's native fingerprint, so they come with the next App Store build, where a small setup file calls
// setPlateModel() and setFoodNamer(). Until then scanReady() is false and the "Snap your plate" card stays hidden,
// so this file is safe to ship by OTA.
import { decode as decodeJpeg } from 'jpeg-js';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { type Food, foods } from '../data/foods';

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
export type ScanHints = { oil?: 'none' | 'little' | 'lots' | 'unknown'; place?: 'home' | 'restaurant' | 'delivery'; lang?: 'en' | 'ar' };
export type ScanError = 'not_ready' | 'failed';

/** Grape 1: 1x3x224x224 pixels in, [kcal, grams, protein, carbs, fat] for the whole plate out. */
export type PlateModel = { run: (pixels: Float32Array) => Promise<number[]> };
/** The on-phone chat model looking at the photo and answering a text prompt (llama.rn multimodal). The answer must be
 *  forced to the JSON schema (llama.rn: response_format { type: 'json_schema', json_schema: { schema } }): without it
 *  Gemma 4 E2B gave no usable answer on 8 of 8 test plates; with it the names were right on about half. */
export type FoodNamer = { look: (photoUri: string, prompt: string, maxTokens: number, jsonSchema: object) => Promise<string> };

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
async function platePixels(uri: string): Promise<Float32Array> {
  const ctx = ImageManipulator.manipulate(uri);
  let img: Awaited<ReturnType<typeof ctx.renderAsync>> | undefined;
  let b64: string | undefined;
  try {
    img = await ctx.resize({ width: SIDE, height: SIDE }).renderAsync();
    b64 = (await img.saveAsync({ compress: 1, format: SaveFormat.JPEG, base64: true })).base64;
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
  const { data, width, height } = decodeJpeg(bytes, { useTArray: true, formatAsRGBA: true });
  if (width !== SIDE || height !== SIDE) throw new Error('bad size');
  const n = SIDE * SIDE;
  const out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    out[i] = data[i * 4] / 127.5 - 1;
    out[n + i] = data[i * 4 + 1] / 127.5 - 1;
    out[2 * n + i] = data[i * 4 + 2] / 127.5 - 1;
  }
  return out;
}

const NAMEABLE = foods.filter((f) => f.cat !== 'drinks');
const FOOD_LINES = NAMEABLE.map((f) => `${f.id} = ${f.en}${f.unit === 'pc' ? ` (count ${f.piece?.en ?? 'pieces'})` : ''}`)
  .join('\n');

const NAME_PROMPT = `Look at this meal photo. Which foods from the list below are on the plate?
Use only ids from the list, pick the closest one, at most 6 foods, biggest first. share = that food's part of the plate's weight (0 to 1). count = number of pieces, only for foods marked count, else 1.
Example answer: {"foods":[{"id":"white-rice","share":0.5,"count":1},{"id":"chicken-breast","share":0.4,"count":1}]}
List:
${FOOD_LINES}`;

const NAME_SCHEMA = {
  type: 'object',
  properties: {
    foods: {
      type: 'array',
      maxItems: 6,
      items: { type: 'object', properties: { id: { enum: NAMEABLE.map((f) => f.id) }, share: { type: 'number' }, count: { type: 'integer' } }, required: ['id', 'share', 'count'] },
    },
  },
  required: ['foods'],
};

type Named = { food: Food; share: number; count: number };

/** Ask the chat model which of our foods are on the plate. Any problem gives an empty list. */
async function nameFoods(uri: string): Promise<Named[]> {
  if (!namer) return [];
  try {
    const raw = await Promise.race([namer.look(uri, NAME_PROMPT, 250, NAME_SCHEMA), new Promise<string>((_, no) => setTimeout(() => no(new Error('slow')), 30_000))]);
    const m = raw.match(/\{[\s\S]*\}/);
    const list = m ? (JSON.parse(m[0]) as { foods?: { id?: string; share?: number; count?: number }[] }).foods : [];
    const seen = new Set<string>();
    const out: Named[] = [];
    for (const x of list ?? []) {
      const food = foods.find((f) => f.id === x.id);
      if (!food || seen.has(food.id)) continue;
      seen.add(food.id);
      out.push({ food, share: Math.min(1, Math.max(0.02, Number(x.share) || 0.2)), count: Math.min(12, Math.max(1, Math.round(Number(x.count) || 1))) });
      if (out.length >= 6) break;
    }
    return out;
  } catch {
    return [];
  }
}

/** Fat the photo can't see (oil, butter, sauce), from the person's answer. Grape also tends to read big restaurant plates low. */
function hiddenFat(h: ScanHints) {
  if (h.oil === 'none') return 0;
  if (h.oil === 'little') return 5;
  if (h.oil === 'lots') return 15;
  return h.place === 'home' ? 3 : 8;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

export async function scanMeal(uri: string, hints: ScanHints): Promise<{ scan: Scan } | { error: ScanError }> {
  if (!plate) return { error: 'not_ready' };
  let total: number[];
  let named: Named[];
  try {
    const px = await platePixels(uri);
    [total, named] = await Promise.all([plate.run(px), nameFoods(uri)]);
  } catch {
    return { error: 'failed' };
  }
  const [kcal, grams, protein, carbs, fat] = total.map((v) => Math.max(0, Number(v) || 0));
  if (kcal < 15 || grams < 10) {
    return {
      scan: {
        photo_ok: false,
        retake_tip_en: 'BBH AI could not find a meal in this photo. Take it from above with the whole plate in the circle.',
        retake_tip_ar: 'لم يجد BBH AI وجبة في هذه الصورة. التقطها من الأعلى والطبق كله داخل الدائرة.',
        items: [],
        added_fat_g: 0,
        notes_en: '',
        notes_ar: '',
      },
    };
  }
  const items: ScanItem[] = [];
  const pcs = named.filter((x) => x.food.unit === 'pc');
  const byWeight = named.filter((x) => x.food.unit !== 'pc');
  const pcKcal = pcs.reduce((s, x) => s + x.food.kcal * x.count, 0);
  if (byWeight.length) {
    // split Grape's grams by the shares, then scale so the plate's calories match Grape's total
    const shareSum = byWeight.reduce((s, x) => s + x.share, 0) || 1;
    const raw = byWeight.map((x) => ({ x, g: (grams * x.share) / shareSum }));
    const rawKcal = raw.reduce((s, { x, g }) => s + (x.food.kcal * g) / 100, 0) || 1;
    const k = Math.min(2, Math.max(0.5, Math.max(kcal - pcKcal, kcal * 0.3) / rawKcal));
    for (const { x, g } of raw) {
      const gg = Math.max(5, g * k);
      items.push({ name_en: x.food.en, name_ar: x.food.ar, food_id: x.food.id, grams: gg, grams_low: gg * 0.75, grams_high: gg * 1.35, pieces: 0, kcal_100: x.food.kcal, protein_100: x.food.protein, carbs_100: x.food.carbs, fat_100: x.food.fat, confidence: 'medium' });
    }
  }
  for (const x of pcs) {
    const g = x.count * 100;
    items.push({ name_en: x.food.en, name_ar: x.food.ar, food_id: x.food.id, grams: g, grams_low: g * 0.75, grams_high: g * 1.35, pieces: x.count, kcal_100: x.food.kcal, protein_100: x.food.protein, carbs_100: x.food.carbs, fat_100: x.food.fat, confidence: 'medium' });
  }
  if (!byWeight.length) {
    // no food names: the whole plate as one line, with Grape's own numbers (what remains after any counted pieces)
    const left = Math.max(0, kcal - pcKcal) / kcal;
    if (left > 0.15) {
      const g = grams * left;
      items.push({ name_en: 'My plate (photo)', name_ar: 'طبقي (صورة)', food_id: '', grams: g, grams_low: g * 0.75, grams_high: g * 1.35, pieces: 0, kcal_100: (kcal / grams) * 100, protein_100: (protein / grams) * 100, carbs_100: (carbs / grams) * 100, fat_100: (fat / grams) * 100, confidence: 'low' });
    }
  }
  return {
    scan: {
      photo_ok: true,
      retake_tip_en: '',
      retake_tip_ar: '',
      items,
      added_fat_g: hiddenFat(hints),
      notes_en: byWeight.length ? `Estimated on your phone from the photo: about ${Math.round(kcal)} kcal on the plate.` : `Estimated on your phone from the photo: about ${Math.round(kcal)} kcal. Add the foods below if you want them by name.`,
      notes_ar: byWeight.length ? `تقدير على هاتفك من الصورة: نحو ${Math.round(kcal)} سعرة في الطبق.` : `تقدير على هاتفك من الصورة: نحو ${Math.round(kcal)} سعرة. أضف الأطعمة بأسمائها أدناه إن أردت.`,
    },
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
