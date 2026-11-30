// Looks a packaged food up by its barcode in Open Food Facts (a free public database).
// Not every product is in it, so the caller always has the "add your own food" form to fall back on.

export type Scanned = {
  code: string;
  name: string;
  nameAr: string;
  /** numbers per 100 g / ml; kcal is 0 when the database has the product but not its energy */
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** one serving in g / ml, when the pack says so */
  serving: number;
  unit: 'g' | 'ml';
};

/** Barcodes on food are 8, 12 or 13 digits (some long packs use 14). */
export const cleanCode = (raw: string) => {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 14 ? digits : '';
};

export const foodIdFor = (code: string) => `bc-${code}`;

const num = (v: unknown) => {
  const x = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(x) && x >= 0 ? x : 0;
};
const r1 = (x: number) => Math.round(x * 10) / 10;

/** 'found' with the numbers, 'missing' when the database does not know it, 'offline' when we could not ask. */
export async function lookup(code: string): Promise<{ state: 'found'; food: Scanned } | { state: 'missing' } | { state: 'offline' }> {
  const fields = 'product_name,product_name_en,product_name_ar,generic_name,brands,nutriments,serving_quantity,serving_quantity_unit,quantity';
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${fields}`, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (res.status === 404) return { state: 'missing' };
    if (!res.ok) return { state: 'offline' };
    const json = await res.json();
    const p = json?.product;
    if (!p || json.status === 0) return { state: 'missing' };
    const n = p.nutriments ?? {};
    // energy is sometimes only given in kJ
    const kcal = num(n['energy-kcal_100g']) || num(n['energy_100g']) / 4.184;
    const brand = String(p.brands ?? '').split(',')[0].trim();
    const base = String(p.product_name_en || p.product_name || p.generic_name || '').trim();
    const baseAr = String(p.product_name_ar || '').trim();
    const withBrand = (s: string) => (s && brand && brand.length <= 18 && !s.toLowerCase().includes(brand.toLowerCase()) ? `${s} (${brand})` : s);
    const name = withBrand(base) || withBrand(baseAr) || brand;
    if (!name) return { state: 'missing' };
    const liquid = /ml|cl|l\b/i.test(String(p.serving_quantity_unit || '')) || /\d\s*(ml|cl|l)\b/i.test(String(p.quantity || ''));
    const serving = Math.round(num(p.serving_quantity));
    return {
      state: 'found',
      food: {
        code,
        name: name.slice(0, 60),
        nameAr: (withBrand(baseAr) || name).slice(0, 60),
        kcal: Math.round(kcal),
        protein: r1(num(n.proteins_100g)),
        carbs: r1(num(n.carbohydrates_100g)),
        fat: r1(num(n.fat_100g)),
        serving: serving >= 5 && serving <= 1000 ? serving : 100,
        unit: liquid ? 'ml' : 'g',
      },
    };
  } catch {
    return { state: 'offline' };
  } finally {
    clearTimeout(timer);
  }
}
