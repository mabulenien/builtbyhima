// Weekly grocery list, read from the meal plan: every meal on every day of the week
// (meals that rotate use that day's dish), its items split at " · ", amounts added up.
import type { Meal } from "./sample";

export type GroceryItem = {
  key: string;
  name: string;
  amount: string;
  group: GroupId;
};
export type GroupId = "protein" | "carbs" | "veg" | "dairy" | "other";

export const groupNames: Record<GroupId, { en: string; ar: string }> = {
  protein: { en: "Protein", ar: "البروتين" },
  carbs: { en: "Carbs & grains", ar: "النشويات والحبوب" },
  veg: { en: "Fruit & vegetables", ar: "الخضار والفاكهة" },
  dairy: { en: "Dairy & eggs", ar: "الألبان والبيض" },
  other: { en: "Other", ar: "أخرى" },
};

const groups: [GroupId, RegExp][] = [
  ["dairy", /egg|milk|yogh?urt|cheese|labneh|(^|\s)بيض|حليب|زبادي|جبن|لبنة/i],
  [
    "protein",
    /chicken|beef|fish|tuna|salmon|turkey|shrimp|meat|whey|kofta|دجاج|لحم|سمك|تونة|سلمون|ديك|جمبري|بروتين|كفتة/i,
  ],
  [
    "carbs",
    /rice|oat|toast|bread|potato|pasta|basmati|tortilla|quinoa|أرز|شوفان|توست|خبز|بطاطس|مكرونة|معكرونة|كينوا/i,
  ],
  [
    "veg",
    /salad|apple|banana|berr|cucumber|onion|tomato|pepper|lemon|spinach|broccoli|vegetable|fruit|سلطة|تفاح|موز|توت|خيار|بصل|طماطم|فلفل|ليمون|سبانخ|بروكلي|خضار|فاكهة/i,
  ],
];

const UNIT =
  /^(g|gm|grams?|ml|kg|l|slices?|tsp|tbsp|cups?|pcs?|جم|غ|جرام|مل|كجم|شرائح|شريحة|شريحتا|ملعقة|كوب)$/i;
const CUT =
  /\s+(in|with|soaked|whipped|made|on|over|mixed|في|مع|منقوع|مخفوق|بنظام)(\s+|$)|\s*[(]/i;

const num = (s: string) => (s === "½" ? 0.5 : s === "¼" ? 0.25 : parseFloat(s));
const unitKey = (u: string) => {
  const x = u.toLowerCase();
  if (/^(g|gm|grams?|جم|غ|جرام)$/.test(x)) return "g";
  if (/^(ml|مل)$/.test(x)) return "ml";
  if (/^(kg|كجم)$/.test(x)) return "kg";
  if (/^(slices?|شرائح|شريحة|شريحتا)$/.test(x)) return "slice";
  return "";
};

function clean(name: string) {
  return name
    .split(CUT)[0]
    .replace(/[.·]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

type Acc = { name: string; qty: Record<string, number>; bare: number };

function put(acc: Map<string, Acc>, name: string, unit: string, qty: number) {
  const key = name.toLowerCase();
  const a = acc.get(key) ?? { name, qty: {}, bare: 0 };
  if (qty > 0) a.qty[unit] = (a.qty[unit] ?? 0) + qty;
  else a.bare += 1;
  acc.set(key, a);
}

function addPart(acc: Map<string, Acc>, part: string) {
  const p = part.trim();
  if (!p) return;
  // "200 g chicken", "4 whole eggs", "2 slices brown toast", "green apple"
  const m = p.match(/^(\d+(?:\.\d+)?|½|¼)\s*(\S+)?\s*(.*)$/);
  let qty = 0;
  let unit = "";
  let name = p;
  if (m) {
    qty = num(m[1]);
    if (m[2] && UNIT.test(m[2])) {
      unit = unitKey(m[2]);
      name = m[3];
    } else name = `${m[2] ?? ""} ${m[3]}`;
  }
  name = clean(name);
  if (!name || name.length > 40) return;
  if (unit === "kg") {
    unit = "g";
    qty *= 1000;
  }
  put(acc, name, unit, qty);
  // amounts tucked inside, e.g. "50 g oats soaked in 250 ml milk"
  const inner = p
    .slice(m ? m[0].length - (m[3]?.length ?? 0) : 0)
    .matchAll(
      /\s(\d+(?:\.\d+)?)\s*(g|ml|جم|مل)\s+([^\s(،,·]+(?:\s[^\s(،,·]+)?)/gi,
    );
  for (const im of inner) {
    if (p.startsWith(im[0].trim())) continue;
    const n2 = clean(im[3]);
    if (!n2) continue;
    put(acc, n2, unitKey(im[2]), parseFloat(im[1]));
  }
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
    if (unit === "slice") return ar ? `${r(q)} شريحة` : `${r(q)} slices`;
    return `× ${r(q)}`;
  });
  if (a.bare)
    parts.push(
      ar ? `${a.bare} وجبات` : `${a.bare} ${a.bare === 1 ? "meal" : "meals"}`,
    );
  return parts.join(" + ");
}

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
      const text = ar ? dish.itemsAr : dish.itemsEn;
      (text ?? "").split(/\s*·\s*/).forEach((part) => addPart(acc, part));
    }
  }
  const out = new Map<GroupId, GroceryItem[]>();
  for (const [key, a] of acc) {
    a.name = a.name.replace(/[,،]\s*$/, "");
    const group = groups.find(([, re]) => re.test(a.name))?.[0] ?? "other";
    const list = out.get(group) ?? [];
    list.push({
      key,
      name: a.name.charAt(0).toUpperCase() + a.name.slice(1),
      amount: amountText(a, ar),
      group,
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
