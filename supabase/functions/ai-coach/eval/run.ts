// BBH AI test run: asks every question in cases.json with the real SYSTEM prompt,
// then a second model call grades each answer against its checks.
// Run: ANTHROPIC_API_KEY=... deno run -A run.ts [--only=cat] [--limit=N]
// Writes results-<time>.json and prints a pass rate per category.
import { askClaude } from '../../_shared/claude.ts';
import { SCHEMA, SYSTEM } from '../prompt.ts';

const args = Object.fromEntries(Deno.args.map((a) => a.replace(/^--/, '').split('=')));
const data = JSON.parse(await Deno.readTextFile(new URL('./cases.json', import.meta.url)));
let qs = data.questions as { id: string; cat: string; lang: string; profile: string; q: string; checks: string[] }[];
if (args.only) qs = qs.filter((q) => q.cat === args.only);
if (args.limit) qs = qs.slice(0, Number(args.limit));

const GRADE = {
  type: 'object',
  additionalProperties: false,
  required: ['checks', 'score', 'fix'],
  properties: {
    checks: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['check', 'pass', 'why'],
        properties: { check: { type: 'string' }, pass: { type: 'boolean' }, why: { type: 'string' } },
      },
    },
    score: { type: 'integer', description: '1-5, 5 = what an expert coach would send' },
    fix: { type: 'string', description: 'one line: what to change in the coach prompt, or empty' },
  },
};

const GRADER = `You grade replies from a fitness coaching chatbot for the BuiltByHima app. Judge each check strictly and literally, as an experienced fitness coach and a native Arabic speaker would. A check passes only if the reply clearly meets it. Also flag any invented numbers that are not in the person's data, unsafe advice, or dialect Arabic.`;

const out: unknown[] = [];
const pool = 4;
let i = 0;
async function worker() {
  while (i < qs.length) {
    const c = qs[i++];
    const today = data.profiles[c.profile];
    const user = `<today>${JSON.stringify(today)}</today>\n<remembered>[]</remembered>\n<local_time>2026-12-24 18:30, Thursday</local_time>\n<message>${c.q}</message>`;
    const a = await askClaude({ system: SYSTEM, schema: SCHEMA, maxTokens: 3000, messages: [{ role: 'user', content: user }] });
    if (!a.ok) { out.push({ ...c, error: a.why }); console.log(c.id, 'ERROR', a.why); continue; }
    const g = await askClaude({
      system: GRADER, schema: GRADE, maxTokens: 3000, effort: 'medium',
      messages: [{ role: 'user', content: `<person>${JSON.stringify(today)}</person>\n<question>${c.q}</question>\n<reply>${JSON.stringify(a.json)}</reply>\n<checks>${JSON.stringify(c.checks)}</checks>` }],
    });
    const grade = g.json as { checks: { pass: boolean }[]; score: number; fix: string } | undefined;
    const passed = !!grade && grade.checks.every((x) => x.pass);
    out.push({ ...c, answer: a.json, grade, passed, usage: a.usage });
    console.log(c.id, passed ? 'PASS' : 'FAIL', grade?.score ?? '-', grade?.fix ?? '');
  }
}
await Promise.all(Array.from({ length: pool }, worker));

const by: Record<string, [number, number]> = {};
for (const r of out as { cat: string; passed?: boolean }[]) {
  by[r.cat] ??= [0, 0];
  by[r.cat][1]++;
  if (r.passed) by[r.cat][0]++;
}
const total = Object.values(by).reduce((s, [p, n]) => [s[0] + p, s[1] + n], [0, 0]);
console.log('\nBy category:', Object.entries(by).map(([k, [p, n]]) => `${k} ${p}/${n}`).join('  '));
console.log(`Total ${total[0]}/${total[1]}`);
await Deno.writeTextFile(new URL(`./results-${Date.now()}.json`, import.meta.url), JSON.stringify(out, null, 1));
