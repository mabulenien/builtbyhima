// node --experimental-strip-types scripts/test-inbody-parse.mjs
// Checks the InBody sheet reader against sample texts (InBody's own example sheets, read by OCR, plus a clean PDF text layer).
import fs from 'node:fs';
import path from 'node:path';
import { parseInbody } from '../src/lib/inbodyParse.ts';

const dir = new URL('./inbody-samples/', import.meta.url).pathname;
const expect = {
  'inbody270s-ocr.txt': { weight_kg: 59.1, smm_kg: 20.4, body_fat_kg: 20.8, bmi: 24, bmr_kcal: 1197, visceral_level: 11, tbw_l: 28.1, score: 69, scan_date: '2021-05-30' },
  'inbody770s-ocr.txt': { weight_kg: 59.1, smm_kg: 19.9, body_fat_kg: 21.4, bmr_kcal: 1185, tbw_l: 27.8, score: 69, scan_date: '2025-05-30' },
  'inbody270-lbs-columns.txt': { weight_kg: 59.1, body_fat_kg: 22.1, tbw_l: 27.2 },
  // owner's real InBody 270 (LA7 gym, Dec 14), labels and numbers read as separate columns
  'inbody270-la7-vision.txt': { weight_kg: 93.1, smm_kg: 42.4, body_fat_kg: 19.4, pbf: 20.8, bmi: 28.7, bmr_kcal: 1962, visceral_level: 8, tbw_l: 54.2, score: 87, scan_date: '2026-06-28' },
  'inbody570-textlayer.txt': { weight_kg: 84.1, smm_kg: 37.9, body_fat_kg: 19.6, pbf: 23.3, bmi: 26.5, bmr_kcal: 1788, visceral_level: 8, tbw_l: 47.3, score: 78, scan_date: '2026-11-28' },
};
let bad = 0;
for (const [file, want] of Object.entries(expect)) {
  const { scan, found } = parseInbody(fs.readFileSync(path.join(dir, file), 'utf8'));
  const wrong = Object.entries(want).filter(([k, v]) => scan[k] !== v).map(([k, v]) => `${k}: got ${scan[k]}, want ${v}`);
  bad += wrong.length;
  console.log(wrong.length ? '✗' : '✓', file, `${found}/9`, wrong.join('; '));
}
process.exit(bad ? 1 : 0);
