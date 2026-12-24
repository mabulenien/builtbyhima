// The Coach yourself AI chat (Dec 24). The app sends the new message plus a small snapshot of the person's
// day (plan, meals eaten, today's workout, streak); this function adds the recent conversation and what the
// AI remembers about them, asks Claude, saves both messages and returns the answer with up to 2 app buttons
// and 2-3 follow-up questions. Only for a running Coach yourself (and the coach, to try it). Daily limit.
import { ACTIONS, SCHEMA, SYSTEM } from './prompt.ts';
import { adminClient, askClaude, caller, countUse, cors, hasKey, json, usedToday } from '../_shared/claude.ts';

const DAILY_LIMIT = 40;
const HISTORY = 16; // earlier messages sent along (8 back-and-forths)
const MAX_FACTS = 20;

type Row = { role: 'user' | 'ai'; body: string; created_at: string };

const clip = (s: unknown, n: number) => (typeof s === 'string' ? s.slice(0, n) : '');

/** The snapshot from the phone, kept small and plain (only numbers and short texts get through). */
function cleanToday(raw: unknown): string {
  if (!raw || typeof raw !== 'object') return '{}';
  const text = JSON.stringify(raw, (_k, v) => (typeof v === 'string' ? v.slice(0, 160) : v));
  return text.length > 6000 ? text.slice(0, 6000) : text;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const admin = adminClient();
  const uid = await caller(req, admin);
  if (!uid) return json({ error: 'auth' }, 401);

  const { data: allowed } = await admin.rpc('ai_allowed', { uid });
  if (!allowed) return json({ error: 'not_allowed' }, 403);

  const body = await req.json().catch(() => ({}));
  const message = clip(body.message, 1000).trim();
  if (!message) return json({ error: 'empty' }, 400);
  if (!hasKey()) return json({ error: 'not_ready' }, 503);

  const used = await usedToday(admin, uid, 'chat');
  if (used >= DAILY_LIMIT) return json({ error: 'limit', limit: DAILY_LIMIT }, 429);

  const [{ data: past }, { data: mem }] = await Promise.all([
    admin.from('ai_messages').select('role, body, created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(HISTORY),
    admin.from('ai_memory').select('facts').eq('user_id', uid).maybeSingle(),
  ]);
  const facts: string[] = Array.isArray(mem?.facts) ? (mem!.facts as unknown[]).filter((f): f is string => typeof f === 'string') : [];

  // the conversation so far, oldest first, starting with the person (the API wants user first, turns alternating)
  const history = ((past ?? []) as Row[]).reverse();
  while (history.length && history[0].role !== 'user') history.shift();
  const messages: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const m of history) {
    const role = m.role === 'user' ? 'user' : 'assistant';
    const last = messages[messages.length - 1];
    if (last && last.role === role) last.content += '\n\n' + m.body;
    else messages.push({ role, content: m.body });
  }

  const now = clip(body.localTime, 40);
  const turn =
      `<today>${cleanToday(body.today)}</today>\n` +
      `<remembered>${facts.length ? facts.map((f) => '- ' + f).join('\n') : 'nothing yet'}</remembered>\n` +
      (now ? `<local_time>${now}</local_time>\n` : '') +
      `<message>${message}</message>`;
  const last = messages[messages.length - 1];
  if (last && last.role === 'user') last.content += '\n\n' + turn;
  else messages.push({ role: 'user', content: turn });

  const res = await askClaude({ system: SYSTEM, messages, schema: SCHEMA as unknown as Record<string, unknown>, maxTokens: 3000, effort: 'low' });
  await countUse(admin, uid, 'chat', res.usage);

  const ar = /[\u0600-\u06FF]/.test(message);
  if (!res.ok) {
    // a declined or broken answer: a calm line, not an error screen (not saved, so it can be asked again)
    const reply =
      res.why === 'refusal'
        ? ar
          ? 'لا أستطيع المساعدة في هذا. اسألني عن التمرين أو الأكل أو خطتك.'
          : "I can't help with that one. Ask me about your training, food or plan."
        : ar
          ? 'حدث خطأ بسيط. أرسل رسالتك مرة أخرى.'
          : 'Something went wrong on my side. Please send that again.';
    return json({ reply, actions: [], suggestions: [], failed: true, left: Math.max(0, DAILY_LIMIT - used - 1) });
  }

  const out = res.json as { reply?: string; actions?: string[]; suggestions?: string[]; remember?: string[] };
  const reply = clip(out.reply, 3900).trim() || (ar ? 'أعد صياغة سؤالك من فضلك.' : 'Could you say that another way?');
  const actions = (out.actions ?? []).filter((a): a is (typeof ACTIONS)[number] => (ACTIONS as readonly string[]).includes(a)).slice(0, 2);
  const suggestions = (out.suggestions ?? []).map((s) => clip(s, 60).trim()).filter(Boolean).slice(0, 3);
  const fresh = (out.remember ?? []).map((s) => clip(s, 140).trim()).filter((s) => s && !facts.includes(s)).slice(0, 3);

  const t0 = Date.now();
  await admin.from('ai_messages').insert([
    { user_id: uid, role: 'user', body: message, created_at: new Date(t0).toISOString() },
    { user_id: uid, role: 'ai', body: reply, actions, created_at: new Date(t0 + 1).toISOString() },
  ]);
  if (fresh.length) {
    await admin.from('ai_memory').upsert({ user_id: uid, facts: [...facts, ...fresh].slice(-MAX_FACTS), updated_at: new Date().toISOString() });
  }
  return json({ reply, actions, suggestions, left: Math.max(0, DAILY_LIMIT - used - 1) });
});
