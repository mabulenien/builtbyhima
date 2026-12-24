// Accuracy test for the meal photo scan, against meals that were really weighed (Nutrition5k, Google Research,
// CC BY 4.0: cafeteria plates photographed from above, every ingredient weighed, calories and macros from USDA).
// It sends each photo through exactly the app's instructions (supabase/functions/meal-scan/prompt.ts) and compares.
//
//   ANTHROPIC_API_KEY=... deno run -A scripts/meal-scan-bench.ts [count] [model] [effort]
//
// Prints each meal (estimate vs weighed) and the average error for weight, calories and macros.
import { askClaude } from '../supabase/functions/_shared/claude.ts';
import { FOOD_IDS } from '../supabase/functions/meal-scan/foods.ts';
import { SCHEMA, SYSTEM, clean, totals, userText, type Scan } from '../supabase/functions/meal-scan/prompt.ts';

const BASE = 'https://storage.googleapis.com/nutrition5k_dataset/nutrition5k_dataset';
const ids = (await Deno.readTextFile(new URL('./meal-scan-bench-ids.txt', import.meta.url))).split(/\s+/).filter(Boolean);
const count = Number(Deno.args[0] ?? ids.length);
const model = Deno.args[1] ?? 'claude-opus-5-6';
const effort = (Deno.args[2] ?? 'medium') as 'low' | 'medium' | 'high';

// dish_id, kcal, grams, fat, carbs, protein, ...ingredients
const csv = await (await fetch(`${BASE}/metadata/dish_metadata_cafe1.csv`)).text();
const truth = new Map(csv.split('\n').filter(Boolean).map((l) => {
  const c = l.split(',');
  return [c[0], { kcal: +c[1], grams: +c[2], fat: +c[3], carbs: +c[4], protein: +c[5] }] as const;
}));

const b64 = (buf: ArrayBuffer) => {
  let s = '';
  const u = new Uint8Array(buf);
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};

type Row = { id: string; est: ReturnType<typeof totals>; real: { kcal: number; grams: number; fat: number; carbs: number; protein: number }; tokens: { input: number; output: number } };
const rows: Row[] = [];
async function one(id: string) {
  const real = truth.get(id);
  if (!real) return;
  const png = await (await fetch(`${BASE}/imagery/realsense_overhead/${id}/rgb.png`)).arrayBuffer();
  const res = await askClaude({
    model,
    effort,
    maxTokens: 8000,
    system: SYSTEM,
    schema: SCHEMA as unknown as Record<string, unknown>,
    messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: b64(png) } }, { type: 'text', text: userText({}) }] }],
  });
  if (!res.ok) return console.log(id, 'failed', res.why);
  const scan = clean(res.json as Scan, FOOD_IDS);
  const est = totals(scan);
  rows.push({ id, est, real, tokens: res.usage });
  console.log(`${id}  g ${Math.round(est.grams)}/${Math.round(real.grams)}  kcal ${Math.round(est.kcal)}/${Math.round(real.kcal)}  P ${Math.round(est.protein)}/${Math.round(real.protein)}  C ${Math.round(est.carbs)}/${Math.round(real.carbs)}  F ${Math.round(est.fat)}/${Math.round(real.fat)}  | ${scan.items.map((i) => `${i.name_en} ${Math.round(i.grams)}g`).join(', ')}`);
}
// four at a time
const todo = ids.slice(0, count);
await Promise.all(Array.from({ length: 4 }, async () => {
  while (todo.length) await one(todo.shift()!);
}));

const mean = (f: (r: Row) => number) => rows.reduce((a, r) => a + f(r), 0) / rows.length;
const pct = (a: number, b: number) => Math.abs(a - b) / b;
const median = (v: number[]) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
console.log(`\n${rows.length} meals, ${model}, effort ${effort}`);
console.log(`weight   mean error ${(100 * mean((r) => pct(r.est.grams, r.real.grams))).toFixed(1)}%  median ${(100 * median(rows.map((r) => pct(r.est.grams, r.real.grams)))).toFixed(1)}%`);
console.log(`calories mean error ${(100 * mean((r) => pct(r.est.kcal, r.real.kcal))).toFixed(1)}%  median ${(100 * median(rows.map((r) => pct(r.est.kcal, r.real.kcal)))).toFixed(1)}%  bias ${(100 * mean((r) => (r.est.kcal - r.real.kcal) / r.real.kcal)).toFixed(1)}%`);
console.log(`protein  mean error ${mean((r) => Math.abs(r.est.protein - r.real.protein)).toFixed(1)} g, carbs ${mean((r) => Math.abs(r.est.carbs - r.real.carbs)).toFixed(1)} g, fat ${mean((r) => Math.abs(r.est.fat - r.real.fat)).toFixed(1)} g`);
console.log(`tokens per photo: in ${Math.round(mean((r) => r.tokens.input))}, out ${Math.round(mean((r) => r.tokens.output))}`);
