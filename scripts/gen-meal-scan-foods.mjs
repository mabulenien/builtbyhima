// Writes supabase/functions/meal-scan/foods.ts: the app's food list (id, English name, unit, numbers) for the
// meal photo scan, so the AI can match what it sees to our own checked numbers. Run after foods.ts changes:
//   node --experimental-strip-types scripts/gen-meal-scan-foods.mjs
import { writeFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
// the rows of foods.ts: ['id', 'English', 'Arabic', 'unit', serving, kcal, protein, carbs, fat, ...]
const src = readFileSync(new URL('../src/data/foods.ts', import.meta.url), 'utf8');
const row = /\[\s*'([a-z0-9-]+)',\s*'((?:[^'\\]|\\.)*)',\s*'(?:[^'\\]|\\.)*',\s*'([a-z]+)',\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)/g;
const foods = [...src.matchAll(row)].map((m) => ({ id: m[1], en: m[2].replace(/\\'/g, "'"), unit: m[3], kcal: +m[5], protein: +m[6], carbs: +m[7], fat: +m[8] }));
if (foods.length < 100) throw new Error(`only ${foods.length} foods read from foods.ts`);
const lines = foods.map((f) => {
  const unit = f.unit === 'g' || f.unit === 'ml' ? `per 100 ${f.unit}` : `per ${f.unit === 'pc' ? 'piece' : f.unit}`;
  return `${f.id} | ${f.en} | ${unit}: ${f.kcal} kcal, P ${f.protein}, C ${f.carbs}, F ${f.fat}`;
});
const out = `// Made by scripts/gen-meal-scan-foods.mjs from src/data/foods.ts. Do not edit by hand.\nexport const FOOD_LIST = ${JSON.stringify(lines.join('\n'))};\nexport const FOOD_IDS = new Set(${JSON.stringify(foods.map((f) => f.id))});\n`;
writeFileSync(new URL('../supabase/functions/meal-scan/foods.ts', import.meta.url), out);
console.log(`${foods.length} foods written`);
