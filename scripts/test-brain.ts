// Routes every test question in supabase/functions/ai-coach/eval/cases.json to a card of BBH AI's on-phone library.
// Run: npx -y tsx scripts/test-brain.ts
import { answer, pick } from '../src/lib/brain/index.ts';
import data from '../supabase/functions/ai-coach/eval/cases.json' with { type: 'json' };
const D: any = data;
for (const q of D.questions) {
  const r = answer(q.q, D.profiles[q.profile], D.profiles[q.profile].appLanguage);
  console.log(q.id.padEnd(12), r.cards.join('+').padEnd(26), '|', q.q.slice(0, 60));
}
