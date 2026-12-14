// Checks "Paste a plan" on free-written plans (the way coaches really write them).
// Run: npx -y esbuild scripts/test-plan-parse.mjs --bundle --platform=node --format=esm --outfile=/tmp/tpp.mjs --loader:.png=empty --loader:.jpg=empty --external:react-native --external:react && node /tmp/tpp.mjs
import fs from 'node:fs';
import { readPlan, PLAN_EXAMPLE } from '../src/data/planText.ts';

const dir = 'scripts/plan-samples/'; // run from the repo folder
const expect = {
  'messy1.txt': { exercises: 21, meals: 4, days: ['Push Day', 'Pull Day', 'Leg Day'] },
  'messy2.txt': { exercises: 10, meals: 3 },
  'messy3.txt': { exercises: 15, meals: 0, restAt: [1, 3, 5, 6] },
};
let bad = 0;
const check = (name, r, want) => {
  const ex = (r.days ?? []).reduce((s, d) => s + d.exercises.length + d.abs.length, 0);
  const errs = [];
  if (ex !== want.exercises) errs.push(`exercises ${ex}, want ${want.exercises}`);
  if ((r.meals?.meals.length ?? 0) !== want.meals) errs.push(`meals ${r.meals?.meals.length ?? 0}, want ${want.meals}`);
  if (want.days && want.days.some((d, i) => r.days?.[i]?.en !== d)) errs.push(`days ${r.days?.slice(0, 3).map((d) => d.en)}`);
  if (want.restAt && want.restAt.some((i) => !r.days?.[i]?.rest)) errs.push('weekday rest days');
  bad += errs.length;
  console.log(errs.length ? '✗' : '✓', name, errs.join('; '));
};
for (const [f, want] of Object.entries(expect)) check(f, readPlan(fs.readFileSync(dir + f, 'utf8')), want);
check('PLAN_EXAMPLE', readPlan(PLAN_EXAMPLE), { exercises: 26, meals: 4 });
process.exit(bad ? 1 : 0);
