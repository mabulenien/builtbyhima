// node --experimental-strip-types scripts/test-label-parse.mjs
// Checks the Nutrition Facts reader against sample texts (phone OCR shapes: rows, names-then-numbers columns, noisy OCR).
import fs from 'node:fs';
import path from 'node:path';
import { parseLabel } from '../src/lib/labelParse.ts';

const dir = new URL('./label-samples/', import.meta.url).pathname;
// numbers per 100 g. Balance crackers (owner's photo, Dec 21): 280 kcal, 8.9 fat, 38 carbs, 16.3 protein per 70 g
const bal = { kcal: 400, fat: 12.7, carbs: 54.3, protein: 23.3, serving: 70 };
const expect = {
  'balance-vision-columns.txt': bal,
  'balance-vision-rows.txt': bal,
  // real Tesseract read of the photo (much noisier than Apple Vision): "70g" read as "709", "8.9g" as "89g", carbs and protein lines lost
  'balance-tesseract.txt': { kcal: 400, fat: 12.7, serving: 70 },
  'eu-per100.txt': { kcal: 460, fat: 22, carbs: 56, protein: 7, serving: 30 },
  'arabic-only.txt': { kcal: 380, fat: 12.5, carbs: 58, protein: 8, serving: null },
};
let bad = 0;
for (const [file, want] of Object.entries(expect)) {
  const r = parseLabel(fs.readFileSync(path.join(dir, file), 'utf8'));
  const got = r ? { ...r.per100, serving: r.serving } : {};
  const wrong = Object.entries(want).filter(([k, v]) => got[k] !== v).map(([k, v]) => `${k}: got ${got[k]}, want ${v}`);
  bad += wrong.length;
  console.log(wrong.length ? '✗' : '✓', file, r ? `${r.found}/4` : 'not read', wrong.join('; '));
}
process.exit(bad ? 1 : 0);
