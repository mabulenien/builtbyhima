// BBH AI on-phone library: checks that every test question finds the right answer card.
// Questions: scripts/brain-routes.txt ("question | card"). Run: npx -y tsx scripts/test-brain.ts
import { readFileSync } from 'node:fs';

import { pick } from '../src/lib/brain';

const lines = readFileSync(new URL('./brain-routes.txt', import.meta.url), 'utf8')
  .split('\n')
  .filter((l) => l.trim() && !l.startsWith('#'));
let ok = 0;
const bad: string[] = [];
for (const l of lines) {
  const [q, want] = l.split('|').map((x) => x.trim());
  const got = pick(q)[0].id;
  if (got === want) ok++;
  else bad.push(`  ${q}  ->  ${got}  (want ${want})`);
}
console.log(`${ok}/${lines.length} questions find the right answer`);
if (bad.length) console.log(bad.join('\n'));
process.exitCode = bad.length ? 1 : 0;
