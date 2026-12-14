// Reads a food's Nutrition Facts label from text (the phone's own text recognition, free, nothing uploaded).
// Handles US "Nutrition Facts" (per serving, with "Serving size 1 cup (240g)") and EU / Gulf / Egypt
// labels with a "per 100 g" column, in English or Arabic. Returns the numbers per 100 g (or ml) and the
// serving size when the label prints one. The person checks the numbers and says how much they ate.

export type LabelRead = {
  per100: { kcal: number; protein: number; carbs: number; fat: number };
  /** grams (or ml) in one serving, when printed */
  serving: number | null;
  unit: 'g' | 'ml';
  /** how many of the 4 numbers were read (the rest are 0) */
  found: number;
};

const ARABIC = '٠١٢٣٤٥٦٧٨٩';
function clean(raw: string) {
  return raw
    .replace(/[٠-٩]/g, (d) => String(ARABIC.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/(\d)\s*[oO](?=\s*(g|mg|kcal)\b)/g, '$10')
    .replace(/\r/g, '\n');
}

type Spec = { re: RegExp; max: number };
const NUT: Record<'kcal' | 'protein' | 'carbs' | 'fat', Spec[]> = {
  kcal: [
    { re: /(?:calories|energy|السعرات(?:\s*الحرارية)?|الطاقة|سعرات)[^\d\n]{0,30}?(?:\d+\s*kj\s*[/|(]?\s*)?(\d+(?:\.\d+)?)\s*(?:kcal|cal|سعرة|ك\.?\s*سعر)?/i, max: 950 },
  ],
  protein: [{ re: /(?:protein|البروتين|بروتين)[^\d\n]{0,20}(\d+(?:\.\d+)?)\s*(?:g|غ|جم|جرام)?/i, max: 100 }],
  carbs: [
    { re: /(?:total\s*carbohydrates?|carbohydrates?|total\s*carbs?|carbs|الكربوهيدرات(?:\s*الكلية)?|كربوهيدرات|النشويات)[^\d\n]{0,20}(\d+(?:\.\d+)?)\s*(?:g|غ|جم|جرام)?/i, max: 100 },
  ],
  fat: [{ re: /(?:total\s*fat|fat|الدهون(?:\s*الكلية)?|دهون)(?!\s*(?:saturated|trans|مشبعة|متحولة))[^\d\n]{0,20}(\d+(?:\.\d+)?)\s*(?:g|غ|جم|جرام)?/i, max: 100 }],
};

function first(t: string, specs: Spec[]): number | null {
  for (const s of specs) {
    const m = s.re.exec(t);
    if (m) {
      const v = parseFloat(m[1]);
      if (!Number.isNaN(v) && v <= s.max) return v;
    }
  }
  return null;
}

/** "Serving size 1 cup (240g)", "Serving size 30 g", "حجم الحصة 30 جم" */
function servingOf(t: string): { g: number; unit: 'g' | 'ml' } | null {
  const m = /(?:serving\s*size|per\s*serving|حجم\s*الحصة|الحصة)[^\n]{0,40}?\(?\s*(\d+(?:\.\d+)?)\s*(g|ml|غ|جم|جرام|مل)\b/i.exec(t);
  if (!m) return null;
  const g = parseFloat(m[1]);
  if (!(g > 0 && g < 2000)) return null;
  return { g, unit: /ml|مل/i.test(m[2]) ? 'ml' : 'g' };
}

export function parseLabel(raw: string): LabelRead | null {
  const t = clean(raw);
  // a "per 100 g" column: read from where it starts
  const at = /(?:per|\/)\s*100\s*(?:g|ml|غ|جم|مل)|لكل\s*100\s*(?:غ|جم|جرام|مل|g|ml)/i.exec(t);
  const serving = servingOf(t);
  const read = (s: string) => ({ kcal: first(s, NUT.kcal), protein: first(s, NUT.protein), carbs: first(s, NUT.carbs), fat: first(s, NUT.fat) });
  let v = read(t);
  let per100 = !!at && !serving;
  // a label with both columns (per 100 g | per serving): the per-100 numbers come first on most labels
  if (at && serving) per100 = /per\s*100|لكل\s*100/i.test(t.slice(0, (t.search(/calories|energy|الطاقة|السعرات/i) + 1 || t.length)));
  if (at && !per100 && !serving) v = read(t.slice(at.index));
  const found = (['kcal', 'protein', 'carbs', 'fat'] as const).filter((k) => v[k] != null).length;
  if (found < 2) return null;
  // kJ only: 1 kcal = 4.184 kJ
  let kcal = v.kcal ?? 0;
  if (!/kcal|calorie|سعر/i.test(t) && /kj/i.test(t) && kcal > 0) kcal = kcal / 4.184;
  // no calories read: work them out from the macros
  if (!kcal) kcal = (v.protein ?? 0) * 4 + (v.carbs ?? 0) * 4 + (v.fat ?? 0) * 9;
  const k = per100 || !serving ? 1 : 100 / serving.g;
  const r = (x: number) => Math.round(x * 10) / 10;
  return {
    per100: { kcal: Math.round(kcal * k), protein: r((v.protein ?? 0) * k), carbs: r((v.carbs ?? 0) * k), fat: r((v.fat ?? 0) * k) },
    serving: serving?.g ?? null,
    unit: serving?.unit ?? (/100\s*ml|100\s*مل/i.test(t) ? 'ml' : 'g'),
    found,
  };
}
