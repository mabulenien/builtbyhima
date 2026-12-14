// Checks that the names coaches use most find the right exercise / food in the app.
// Run: npx -y esbuild scripts/test-coverage.mjs --bundle --platform=node --format=esm --outfile=/tmp/tcov.mjs --loader:.png=empty --loader:.jpg=empty --external:react-native --external:react && node /tmp/tcov.mjs
import fs from 'node:fs';
import { match } from '../src/data/planText.ts';
import { foodFinder } from '../src/data/foods.ts';

const read = (f) => fs.readFileSync(`scripts/coverage/${f}`, 'utf8').trim().split('\n');
const ex = read('exercises.txt');
let hit = 0;
const missEx = [];
for (const l of ex) {
  const e = match(/[؀-ۿ]/.test(l) ? { en: '', ar: l } : { en: l, ar: '' });
  if (e) { hit++; console.log(`  ${l} -> ${e.en}`); } else missEx.push(l);
}
console.log(`Exercises: ${hit}/${ex.length} (${Math.round((hit / ex.length) * 100)}%). Not in the library: ${missEx.join(', ')}\n`);
const find = foodFinder([], 'en');
const fd = read('foods.txt');
let fh = 0;
const missF = [];
for (const l of fd) {
  const f = find(l, 1)[0];
  if (f?.en) { fh++; console.log(`  ${l} -> ${f.en}`); } else missF.push(l);
}
console.log(`Foods: ${fh}/${fd.length}. Missing: ${missF.join(', ')}`);
