// Weekly grocery list, read from the meal plan: every meal on every day of the week
// (meals that rotate use that day's dish), its items split at " · ", amounts added up.
import { arCount } from "../i18n/arCount";
import type { Meal } from "./sample";

export type GroceryItem = {
  key: string;
  name: string;
  amount: string;
  group: GroupId;
  /** how the amount adds up: "180 g × 4 meals a day × 7 days · Breakfast, Lunch…" */
  detail?: string;
};
export type GroupId = "protein" | "carbs" | "veg" | "dairy" | "other";

export const groupNames: Record<GroupId, { en: string; ar: string }> = {
  protein: { en: "Protein & legumes", ar: "البروتين والبقوليات" },
  carbs: { en: "Carbs & grains", ar: "النشويات والحبوب" },
  veg: { en: "Fruit & vegetables", ar: "الخضار والفاكهة" },
  dairy: { en: "Dairy & eggs", ar: "الألبان والبيض" },
  other: { en: "Other", ar: "أخرى" },
};

// Checked in order: sauces and spreads first (a "tomato-pepper sauce" is not a vegetable).
const groups: [GroupId, RegExp][] = [
  ["other", /sauce|curry|dressing|toum|ketchup|mayo|tahini|honey|cocoa|coffee|vanilla|spice|cumin|oil|صلصة|صوص|كاري|ثومية|طحينة|عسل|كاكاو|قهوة|فانيليا|بهارات|كمون|زيت/i],
  ["dairy", /\beggs?\b|milk|yogh?urt|cheese|labneh|(^|\s)بيض|حليب|زبادي|جبن|لبنة/i],
  [
    "protein",
    /chicken|beef|fish|tuna|salmon|turkey|shrimp|meat|whey|kofta|tofu|lentil|chickpea|beans|fava|foul|ful\b|دجاج|لحم|سمك|تونة|سلمون|ديك|جمبري|بروتين|كفتة|توفو|عدس|حمص|فول|فاصوليا/i,
  ],
  [
    "carbs",
    /rice|oat|toast|bread|potato|pasta|basmati|tortilla|quinoa|أرز|شوفان|توست|خبز|بطاطس|مكرونة|معكرونة|كينوا/i,
  ],
  [
    "veg",
    /salad|apple|banana|berr|cucumber|onion|tomato|pepper|lemon|spinach|broccoli|vegetable|fruit|\bdates?\b|pickle|سلطة|تفاح|موز|توت|خيار|بصل|طماطم|فلفل|ليمون|سبانخ|بروكلي|خضار|فاكهة|تمر|مخلل/i,
  ],
];

const UNIT =
  /^(g|gm|grams?|ml|kg|l|slices?|tsp|tbsp|cups?|pcs?|جم|غ|جرام|مل|كجم|شرائح|شريحة|شريحتا|شريحتان|ملعقة|ملاعق|كوب)$/i;
const CUT =
  /\s+(in|soaked|whipped|made|on|over|mixed|في|منقوع|مخفوق|بنظام|بدلا|بدلاً)(\s+|$)|\s*[(]/i;
/** "… with coffee, cocoa & honey" / "… مع القهوة والكاكاو وعسل": the tail is a list of more items */
const WITH = /\s+(?:with|مع)\s+/i;
const LIST = /\s*,\s*|\s*،\s*|\s+(?:and|&)\s+|\s+و(?=ال|ملعق|\d)/i;
/** measure words in front of a name with no number ("ملعقة صغيرة عسل", "a tsp of honey") */
const MEASURE = /^(?:(?:a|one)\s+)?(?:tsp|tbsp|teaspoon|tablespoon|pinch|dash)\s+(?:of\s+)?|^(?:ملعقة|ملاعق)\s+(?:صغيرة|كبيرة)\s+|^رشة\s+/i;

/** piece words the meal builder puts before a food's name (EN and AR, every count form) */
const PIECE_WORD =
  /^(?:eggs?|slices?|pieces?|loaf|loaves|scoops?|cups?|cans?|bars?|dates?|بيض|بيضة|بيضتان|بيضات|شريحة|شريحتان|شرائح|قطعة|قطعتان|قطع|رغيف|رغيفان|أرغفة|رغيفًا|مكيال|مكيالان|مكاييل|مكيالًا|كوب|كوبان|أكواب|كوبًا|علبة|علبتان|علب|لوح|لوحان|ألواح|لوحًا|تمرة|تمرتان|تمرات)$/i;

const num = (s: string) => (s === "½" ? 0.5 : s === "¼" ? 0.25 : parseFloat(s));
const unitKey = (u: string) => {
  const x = u.toLowerCase();
  if (/^(g|gm|grams?|جم|غ|جرام)$/.test(x)) return "g";
  if (/^(ml|مل)$/.test(x)) return "ml";
  if (/^(kg|كجم)$/.test(x)) return "kg";
  if (/^(slices?|شرائح|شريحة|شريحتا|شريحتان)$/.test(x)) return "slice";
  // spoons, cups… : the person only needs to have it at home
  return "-";
};

function clean(name: string) {
  return name
    .split(CUT)[0]
    .replace(MEASURE, "")
    .replace(/[.·,،]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** One thing to buy found in a meal line: unit "" = counted, "-" = no amount (just have it). */
type Entry = { name: string; unit: string; qty: number };

/** "200 g chicken", "4 whole eggs", "2 slices brown toast", "green apple" (and amounts tucked inside). */
function parseItem(raw: string, out: Entry[]) {
  let p = raw;
  if (!p || /^(?:not|no|without|بدون|وليس|لا)\s/i.test(p)) return;
  // Arabic duals carry the number in the word: "شريحتا توست" = 2 slices of toast
  p = p.replace(/^شريحتا(?:ن)?\s+/, "2 شريحة ").replace(/^(\d+\s+)?(?:بيضات|بيضة)(?=\s|$)/, (_, d) => `${d ?? ""}بيض`);
  const m = p.match(/^(\d+(?:\.\d+)?|½|¼)\s*(\S+)?\s*(.*)$/);
  let qty = 0;
  let unit = "";
  let name = p;
  if (m) {
    qty = num(m[1]);
    if (m[2] && UNIT.test(m[2])) {
      unit = unitKey(m[2]);
      name = m[3];
    } else if (m[2] && m[3] && PIECE_WORD.test(m[2])) {
      // "4 eggs Whole egg" (the meal builder writes the piece word, then the food): the food's own name only
      name = m[3];
    } else name = `${m[2] ?? ""} ${m[3]}`;
  }
  name = clean(name);
  if (name && name.length <= 40) {
    if (unit === "kg") {
      unit = "g";
      qty *= 1000;
    }
    if (unit === "-") qty = 0;
    out.push({ name, unit, qty });
  }
  // amounts tucked inside, e.g. "50 g oats soaked in 250 ml milk"
  const inner = p
    .slice(m ? m[0].length - (m[3]?.length ?? 0) : 0)
    .matchAll(/\s(\d+(?:\.\d+)?)\s*(g|ml|جم|مل)\s+([^\s(،,·]+(?:\s[^\s(،,·]+)?)/gi);
  for (const im of inner) {
    if (p.startsWith(im[0].trim())) continue;
    const n2 = clean(im[3]);
    if (!n2) continue;
    out.push({ name: n2, unit: unitKey(im[2]), qty: parseFloat(im[1]) });
  }
}

/** Every thing to buy in one part of a meal line ("… · 50 g oats soaked in 250 ml milk with coffee, cocoa & 1 tsp honey · …"). */
function parsePart(part: string): Entry[] {
  const p = part.trim();
  const out: Entry[] = [];
  if (!p) return out;
  const [head, ...rest] = p.split(WITH);
  parseItem(head.trim(), out);
  for (const x of rest.join(" , ").split(LIST)) parseItem(x.trim(), out);
  return out;
}

type Acc = { name: string; en: string; qty: Record<string, number>; bare: number; each: number[]; meals: string[] };

function put(acc: Map<string, Acc>, key: string, name: string, en: string, e: Entry, meal: string) {
  const a = acc.get(key) ?? { name, en, qty: {}, bare: 0, each: [], meals: [] };
  if (e.qty > 0) {
    a.qty[e.unit] = (a.qty[e.unit] ?? 0) + e.qty;
    a.each.push(e.qty);
  } else a.bare += 1;
  if (meal && !a.meals.includes(meal)) a.meals.push(meal);
  acc.set(key, a);
}

/** "180 g × 4 meals a day × 7 days · in Breakfast, Lunch": how the week's amount is made */
function detailText(a: Acc, ar: boolean) {
  const units = Object.keys(a.qty);
  const r = (x: number) => (Math.round(x * 10) / 10).toString();
  const u = units[0];
  const one = (q: number) =>
    u === "g" ? `${r(q)} ${ar ? "جم" : "g"}` : u === "ml" ? `${r(q)} ${ar ? "مل" : "ml"}` : u === "slice" ? (ar ? `${r(q)} شريحة` : `${r(q)} ${q === 1 ? "slice" : "slices"}`) : r(q);
  let how = "";
  if (units.length === 1 && a.each.length) {
    const same = a.each.every((x) => x === a.each[0]);
    const perDay = a.each.length / 7;
    if (same && Number.isInteger(perDay)) {
      const k = perDay;
      how = ar
        ? k === 1
          ? `${one(a.each[0])} يوميًا × 7 أيام`
          : `${one(a.each[0])} في ${k === 2 ? "وجبتين" : `${k} وجبات`} يوميًا × 7 أيام`
        : k === 1
          ? `${one(a.each[0])} a day × 7 days`
          : `${one(a.each[0])} × ${k} meals a day × 7 days`;
    } else {
      const day = a.qty[u] / 7;
      how = ar ? `نحو ${one(day)} يوميًا × 7 أيام` : `about ${one(day)} a day × 7 days`;
    }
  }
  const where = a.meals.length ? (ar ? `في: ${a.meals.join("، ")}` : `in ${a.meals.join(", ")}`) : "";
  return [how, where].filter(Boolean).join(" · ");
}

function amountText(a: Acc, ar: boolean) {
  const r = (x: number) => (Math.round(x * 10) / 10).toString();
  const parts = Object.entries(a.qty).map(([unit, q]) => {
    if (unit === "g")
      return q >= 1000
        ? `${r(q / 1000)} ${ar ? "كجم" : "kg"}`
        : `${Math.round(q)} ${ar ? "جم" : "g"}`;
    if (unit === "ml")
      return q >= 1000
        ? `${r(q / 1000)} ${ar ? "لتر" : "L"}`
        : `${Math.round(q)} ${ar ? "مل" : "ml"}`;
    if (unit === "slice")
      return ar
        ? arCount(q, { one: "شريحة واحدة", two: "شريحتان", few: "{n} شرائح", many: "{n} شريحة" }, r)
        : `${r(q)} ${q === 1 ? "slice" : "slices"}`;
    return `× ${r(q)}`;
  });
  // an amount says it all: "how many meals" only when there is no amount
  if (parts.length) return parts.join(" + ");
  return ar
    ? arCount(a.bare, { one: "وجبة واحدة", two: "وجبتان", few: "{n} وجبات", many: "{n} وجبة" })
    : `${a.bare} ${a.bare === 1 ? "meal" : "meals"}`;
}

/** The key a ticked item is saved under: from the English text, so it stays ticked when the language changes. */
const keyOf = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** The whole week's shopping, grouped, for a plan whose meals may rotate (days: 0 = Saturday … 6 = Friday). */
export function weeklyGrocery(
  meals: Meal[],
  lang: "en" | "ar",
): { group: GroupId; items: GroceryItem[] }[] {
  const ar = lang === "ar";
  const acc = new Map<string, Acc>();
  for (let day = 0; day < 7; day++) {
    for (const m of meals) {
      const dish = m.options?.find((o) => o.days.includes(day)) ?? m;
      const enParts = (dish.itemsEn || dish.itemsAr || "").split(/\s*·\s*/);
      const arParts = (dish.itemsAr || dish.itemsEn || "").split(/\s*·\s*/);
      const aligned = enParts.length === arParts.length;
      if (!ar) {
        enParts.forEach((part) => parsePart(part).forEach((e) => put(acc, keyOf(e.name), e.name, e.name, e, m.en)));
        continue;
      }
      // Arabic: shown in Arabic, saved under the English item's key (same position in the line)
      arParts.forEach((part, i) => {
        const enE = aligned ? parsePart(enParts[i]) : [];
        parsePart(part).forEach((e, j) => {
          const en = enE[j]?.name;
          put(acc, en ? keyOf(en) : `ar:${keyOf(e.name)}`, e.name, en ?? e.name, e, m.ar);
        });
      });
    }
  }
  const out = new Map<GroupId, GroceryItem[]>();
  for (const [key, a] of acc) {
    a.name = a.name.replace(/[,،]\s*$/, "");
    // grouped by the English name when there is one (the patterns are surest there)
    const group = groups.find(([, re]) => re.test(a.en))?.[0] ?? groups.find(([, re]) => re.test(a.name))?.[0] ?? "other";
    const list = out.get(group) ?? [];
    list.push({
      key,
      name: a.name.charAt(0).toUpperCase() + a.name.slice(1),
      amount: amountText(a, ar),
      group,
      detail: detailText(a, ar),
    });
    out.set(group, list);
  }
  const order: GroupId[] = ["protein", "dairy", "carbs", "veg", "other"];
  return order
    .filter((g) => out.has(g))
    .map((g) => ({
      group: g,
      items: out.get(g)!.sort((x, y) => x.name.localeCompare(y.name)),
    }));
}
