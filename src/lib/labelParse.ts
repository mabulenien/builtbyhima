// Reads a food's Nutrition Facts label from text (the phone's own text recognition, free, nothing uploaded).
// Handles US "Nutrition Facts" (per serving, with "Serving size 1 cup (240g)") and EU / Gulf / Egypt
// labels with a "per 100 g" column, in English or Arabic. Returns the numbers per 100 g (or ml) and the
// serving size when the label prints one. The person checks the numbers and says how much they ate.
//
// Phone text reading (Apple Vision / ML Kit) does not give the label back as neat rows. On a table with a
// wide gap between name and number it often returns every name first and every number after them
// ("Total Fat", "Saturated Fat", ..., "8.9g", "3.9g", ...), or a name with its number on the next line
// ("Calories" / "280 Kcal"). So every name on the label is found (also the ones we don't keep, like
// sodium, so the order stays right), and each name without a number on its own line takes the next free
// number with a fitting unit, in order. Then the numbers are checked against each other (fat, carbs and
// protein must add up to about the calories and fit inside the serving) to undo common misreads such as
// "8.9g" read as "89g" or "0.8g" read as "0.89".

export type LabelRead = {
  per100: { kcal: number; protein: number; carbs: number; fat: number };
  /** grams (or ml) in one serving, when printed */
  serving: number | null;
  unit: 'g' | 'ml';
  /** how many of the 4 numbers were read (the rest are 0) */
  found: number;
};

type Key = 'kcal' | 'fat' | 'carbs' | 'protein' | 'other';
type Macro = 'fat' | 'carbs' | 'protein';
type Unit = 'kcal' | 'kj' | 'g' | 'mg' | 'mcg' | 'ml' | '%' | '';
type Val = { v: number; unit: Unit; raw: string };

const ARABIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';

function clean(raw: string) {
  return raw
    .replace(/[٠-٩]/g, (d) => String(ARABIC.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(PERSIAN.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/،/g, ',')
    .replace(/(\d),(\d{3})(?!\d)/g, '$1$2') // 2,000 calories
    .replace(/(\d)\s*,\s*(\d)/g, '$1.$2') // 8,9 g
    .replace(/\b[kK]\s*[ceo]\s*a\s*[l1I|i]\b/g, 'kcal') // Keal, Kcai
    .replace(/(\d)\s*[oO](?=\s*(g|mg|mcg|kcal)\b)/g, '$10')
    .replace(/(^|[\s(])[oO](?=\s*(g|mg|mcg)\b)/g, '$10') // "Og" -> "0g"
    .replace(/\r/g, '\n');
}

// names on a label, matched at the start of a line (Latin) or anywhere in it (Arabic, read right to left)
const OTHER =
  /^(?:of\s*which|saturat|sat\.?\s*fat|trans|mono|poly|cholest|sodium|salt|dietary|fib(?:er|re)|total\s*sugars?|sugars?|added|incl|vitamin|vit\.?\s|calcium|iron|potassium|magnesium|zinc|phosph|starch|polyol|alcohol)/i;
const OTHER_AR = /مشبع|متحول|كوليسترول|كولسترول|صوديوم|ملح|ألياف|الياف|سكر|فيتامين|كالسيوم|حديد|بوتاسيوم/;
const LATIN: [Exclude<Key, 'other'>, RegExp][] = [
  ['kcal', /^(?:calories|calorie|energy|energie|energia|kcal\b)/i],
  ['fat', /^(?:total\s*fat|fat|fats|total\s*lipids?|lipids?)\b/i],
  ['carbs', /^(?:total\s*carbo?hydrates?|carbo?hydrates?|total\s*carbs?|carbs?)\b/i],
  ['protein', /^(?:proteins?|protien|protelns?)\b/i],
];
const AR: [Exclude<Key, 'other'>, RegExp][] = [
  ['kcal', /السعرات|سعرات|الطاقة|طاقة/],
  ['fat', /الدهون|دهون/],
  ['carbs', /الكربوهيدرات|كربوهيدرات|كاربوهيدرات|النشويات/],
  ['protein', /البروتين|بروتين/],
];

function keyOf(line: string): { key: Key; rest: string } | null {
  const s = line.replace(/^[^\p{L}\d]+/u, '');
  if (OTHER.test(s)) return { key: 'other', rest: s.replace(OTHER, '') };
  for (const [k, re] of LATIN) {
    const m = re.exec(s);
    if (m) return { key: k, rest: s.slice(m[0].length) };
  }
  // an Arabic name (the line may have no Latin name, or the Latin name was not read)
  if (!/^[a-z]/i.test(s)) {
    if (OTHER_AR.test(s)) return { key: 'other', rest: s };
    for (const [k, re] of AR) if (re.test(s)) return { key: k, rest: s.replace(re, ' ') };
  }
  return null;
}

const UNIT_RE = /(\d+(?:\.\d+)?)\s*(kcal|kj|cal\b|mcg|µg|μg|mg|ml|g\b|gr?\b|%|سعرة|سعر|كالوري|كالورى|كيلو\s*كالوري|ملجم|مجم|مجم|ميكرو|مل|جرام|جم|غ)?/gi;

function unitOf(u: string | undefined): Unit {
  if (!u) return '';
  const x = u.toLowerCase().replace(/\s+/g, '');
  if (x === 'kcal' || x === 'cal' || /سعر|كالور/.test(x)) return 'kcal';
  if (x === 'kj') return 'kj';
  if (x === 'mcg' || x === 'µg' || x === 'μg' || x === 'ميكرو') return 'mcg';
  if (x === 'mg' || x === 'ملجم' || x === 'مجم') return 'mg';
  if (x === 'ml' || x === 'مل') return 'ml';
  if (x === '%') return '%';
  return 'g';
}

function valsIn(s: string): Val[] {
  const out: Val[] = [];
  UNIT_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = UNIT_RE.exec(s))) {
    // not part of a word like "B12" or "D3"
    const before = s[m.index - 1];
    if (before && /[a-z]/i.test(before)) continue;
    out.push({ v: parseFloat(m[1]), unit: unitOf(m[2]), raw: m[0].trim() });
  }
  return out.filter((x) => !Number.isNaN(x.v));
}

const fits = (key: Key, u: Unit, loose: boolean) => {
  if (u === '%') return false;
  if (key === 'kcal') return u === 'kcal' || u === 'kj' || (loose && u === '');
  if (key === 'other') return u === 'g' || u === 'mg' || u === 'mcg' || (loose && u === '');
  return u === 'g' || (loose && u === '');
};

/** the calories number on a line: kcal first, else kJ (turned into kcal), else a plain number */
function energyOf(vals: Val[], loose: boolean): Val | null {
  const kc = vals.find((x) => x.unit === 'kcal');
  if (kc) return kc;
  const kj = vals.find((x) => x.unit === 'kj');
  if (kj) return { ...kj, v: kj.v / 4.184, unit: 'kcal' };
  return loose ? vals.find((x) => x.unit === '') ?? null : null;
}

/** "Serving size 1 cup (240g)", "Serving size 30 g", "حجم الحصة 30 جم" */
function servingOf(t: string): { g: number; unit: 'g' | 'ml' } | null {
  const m = /(?:serving\s*size|per\s*serving|portion|حجم\s*الحصة|الحصة|حصة)[^\n]{0,40}?\(?\s*(\d+(?:\.\d+)?)\s*(g|ml|غ|جم|جرام|مل)(?![a-z])/i.exec(t);
  const m2 = m ?? /(?:per|لكل)\s*(\d+(?:\.\d+)?)\s*(g|ml|غ|جم|مل)\s*(?:serving|portion|حصة)/i.exec(t);
  // "Serving Size (709)": the g was read as a 9
  const m3 = m2 ?? /serving\s*size[^\n]{0,20}?\(\s*(\d+)9\s*\)/i.exec(t);
  if (!m3) return null;
  const g = parseFloat(m3[1]);
  if (!(g > 0 && g < 2000)) return null;
  return { g, unit: /ml|مل/i.test(m3[2] ?? '') ? 'ml' : 'g' };
}

/** other ways a macro number may have been misread, most likely first */
function variants(x: Val, cap: number): number[] {
  const out = [x.v];
  const intOnly = /^\d+$/.test(x.raw.replace(/\s*(g|gr)$/i, ''));
  // "8.9g" read as "89g": the dot was lost
  if (intOnly && x.v >= 10) out.push(x.v / 10);
  // "0.8g" read as "0.89" / "16.3g" read as "16.39": the g was read as a 9
  if (x.unit === '' && /9$/.test(x.raw) && x.raw.length >= 2) {
    const s = x.raw.slice(0, -1);
    const v = parseFloat(s);
    if (!Number.isNaN(v)) out.push(v);
    if (/^\d{3,}$/.test(s)) out.push(parseFloat(s.slice(0, -1) + '.' + s.slice(-1)));
  }
  return [...new Set(out)].filter((v) => v <= cap);
}

export function parseLabel(raw: string): LabelRead | null {
  const t = clean(raw);
  let lines = t.split('\n').map((l) => l.trim()).filter(Boolean);
  // only the table: from its heading to the "2,000 calories a day" note under it
  const head = lines.findIndex((l) => /nutrition|nutritional|amount\s*per|typical\s*values|حقائق\s*غذائية|القيم(?:ة)?\s*الغذائية|المعلومات\s*الغذائية|معلومات\s*غذائية/i.test(l));
  if (head > 0) lines = lines.slice(head);
  const foot = lines.findIndex((l, i) => i > 3 && /2000\s*(?:k?cal|calorie)|daily\s*values?\s*(?:\(|tells|are\s*based)|ingredients\s*:/i.test(l));
  if (foot > 0) lines = lines.slice(0, foot);
  const table = lines.join('\n');

  type Name = { i: number; key: Key; val: Val | null };
  const names: Name[] = [];
  const pool: { i: number; x: Val; used: boolean }[] = [];
  lines.forEach((line, i) => {
    const k = keyOf(line);
    if (k) {
      const vals = valsIn(k.rest);
      const val = k.key === 'kcal' ? energyOf(vals, true) : vals.find((x) => fits(k.key, x.unit, true)) ?? null;
      names.push({ i, key: k.key, val });
      return;
    }
    // a line that is only a number (and its unit): "8.9g", "280 Kcal", "110 mg"
    const letters = line.replace(/kcal|kj|mcg|mg|ml|g\b|cal\b/gi, '').match(/\p{L}/gu)?.length ?? 0;
    if (letters <= 3) {
      const vals = valsIn(line);
      const x = vals.find((v) => v.unit !== '%');
      if (x && /^\D{0,3}\d/.test(line)) pool.push({ i, x, used: false });
    }
  });

  // names without a number on their line take the next free number with a fitting unit, in order
  const named = new Set(names.map((n) => n.i));
  for (const loose of [false, true]) {
    for (const n of names) {
      if (n.val) continue;
      // "Calories" / "280 Kcal ..." : the number on the next line, when that line is not another name
      if (!loose && !named.has(n.i + 1) && lines[n.i + 1]) {
        const vals = valsIn(lines[n.i + 1]);
        const x = n.key === 'kcal' ? energyOf(vals, false) : vals.find((v) => fits(n.key, v.unit, false));
        if (x && /^\D{0,3}\d/.test(lines[n.i + 1])) {
          n.val = x;
          const p = pool.find((q) => q.i === n.i + 1);
          if (p) p.used = true;
          continue;
        }
      }
      const pick = pool.find((p) => !p.used && p.i > n.i && fits(n.key, p.x.unit, loose));
      if (pick) {
        pick.used = true;
        n.val = n.key === 'kcal' && pick.x.unit === 'kj' ? { ...pick.x, v: pick.x.v / 4.184, unit: 'kcal' } : pick.x;
      }
    }
  }

  const firstOf = (k: Key) => names.find((n) => n.key === k && n.val)?.val ?? null;
  let kcalVal = firstOf('kcal');
  // the calories can stand on their own ("280 Kcal") with the name somewhere else
  if (!kcalVal) kcalVal = energyOf(valsIn(table), false);
  const mv: Record<Macro, Val | null> = { fat: firstOf('fat'), carbs: firstOf('carbs'), protein: firstOf('protein') };

  const serving = servingOf(t);
  // per 100 g, or per serving?
  const at = /(?:per|\/)\s*100\s*(?:g|ml|غ|جم|مل)|لكل\s*100\s*(?:غ|جم|جرام|مل|g|ml)/i.exec(t);
  let per100 = !!at && !serving;
  // a label with both columns (per 100 g | per serving): the per-100 numbers come first on most labels
  if (at && serving) per100 = /per\s*100|لكل\s*100/i.test(t.slice(0, t.search(/calories|energy|الطاقة|السعرات/i) + 1 || t.length));
  const cap = serving && !per100 ? serving.g : 100;
  let kcal = kcalVal && kcalVal.v > 0 && kcalVal.v < 2000 ? kcalVal.v : 0;

  // undo misreads: pick the reading of fat / carbs / protein that fits the serving and the calories best
  const keys: Macro[] = ['fat', 'carbs', 'protein'];
  const opts = keys.map((k) => (mv[k] ? variants(mv[k]!, cap) : [NaN]));
  let best: { v: number[]; score: number } | null = null;
  for (const f of opts[0])
    for (const c of opts[1])
      for (const p of opts[2]) {
        const v = [f, c, p];
        const sum = v.reduce((a, x) => a + (Number.isNaN(x) ? 0 : x), 0);
        if (sum > cap * 1.02) continue;
        const misread = v.filter((x, j) => !Number.isNaN(x) && x !== mv[keys[j]]!.v).length;
        const all = v.every((x) => !Number.isNaN(x));
        const e = 9 * (f || 0) + 4 * (c || 0) + 4 * (p || 0);
        const off = kcal && all ? Math.abs(e - kcal) / kcal : 0;
        const score = off + misread * 0.12;
        if (!best || score < best.score) best = { v, score };
      }
  const got: Record<Macro, number | null> = { fat: null, carbs: null, protein: null };
  if (best) keys.forEach((k, j) => (got[k] = Number.isNaN(best!.v[j]) ? null : best!.v[j]));

  const found = (kcal ? 1 : 0) + keys.filter((k) => got[k] != null).length;
  if (found < 2) return null;
  // no calories read: work them out from the macros
  if (!kcal) kcal = (got.protein ?? 0) * 4 + (got.carbs ?? 0) * 4 + (got.fat ?? 0) * 9;

  const k = per100 || !serving ? 1 : 100 / serving.g;
  const r = (x: number) => Math.round(x * 10) / 10;
  return {
    per100: { kcal: Math.round(kcal * k), protein: r((got.protein ?? 0) * k), carbs: r((got.carbs ?? 0) * k), fat: r((got.fat ?? 0) * k) },
    serving: serving?.g ?? null,
    unit: serving?.unit ?? (/100\s*ml|100\s*مل/i.test(t) ? 'ml' : 'g'),
    found,
  };
}
