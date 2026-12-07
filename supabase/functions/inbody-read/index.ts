// Reads the numbers off an InBody result sheet (a PDF from the gym, or a photo of the
// paper sheet) and sends them back to the app as JSON. The file is not stored anywhere:
// the client checks the numbers and saves only those.
// Needs the ANTHROPIC_API_KEY secret (Supabase > Edge Functions > Secrets). Without it the
// app falls back to typing the numbers in.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const num = { type: ['number', 'null'] };
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['is_inbody', 'scan_date', 'weight_kg', 'smm_kg', 'body_fat_kg', 'pbf', 'bmi', 'bmr_kcal', 'visceral_level', 'tbw_l', 'score', 'segmental'],
  properties: {
    is_inbody: { type: 'boolean' },
    scan_date: { type: ['string', 'null'], description: 'YYYY-MM-DD' },
    weight_kg: num,
    smm_kg: num,
    body_fat_kg: num,
    pbf: num,
    bmi: num,
    bmr_kcal: num,
    visceral_level: num,
    tbw_l: num,
    score: num,
    segmental: {
      type: ['object', 'null'],
      additionalProperties: false,
      required: ['right_arm', 'left_arm', 'trunk', 'right_leg', 'left_leg'],
      properties: { right_arm: num, left_arm: num, trunk: num, right_leg: num, left_leg: num },
    },
  },
};

const PROMPT = `This is a body composition result sheet (usually InBody; it may be another brand such as Tanita).
Read the person's measured values, not the normal ranges printed beside them.
- weight_kg: body weight. smm_kg: skeletal muscle mass. body_fat_kg: body fat mass. pbf: percent body fat.
- bmi, bmr_kcal (basal metabolic rate), visceral_level (visceral fat level), tbw_l (total body water), score (InBody score out of 100).
- segmental: segmental LEAN analysis in kg for each arm, the trunk and each leg (not the fat analysis, not percentages).
- Convert pounds to kg if the sheet is in lb. scan_date is the test date in YYYY-MM-DD.
Use null for anything not on the sheet or not readable. Set is_inbody to false if this is not a body composition sheet at all.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: who } = await admin.auth.getUser(token);
  if (!who?.user) return json({ error: 'not_signed_in' }, 401);

  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return json({ error: 'not_set_up' }, 503);

  let body: { data?: string; media_type?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  const data = String(body.data ?? '');
  const type = String(body.media_type ?? '');
  if (!data || data.length > 14_000_000) return json({ error: 'too_big' }, 413);
  const file =
    type === 'application/pdf'
      ? ({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } } as const)
      : type === 'image/jpeg' || type === 'image/png' || type === 'image/webp'
        ? ({ type: 'image', source: { type: 'base64', media_type: type, data } } as const)
        : null;
  if (!file) return json({ error: 'bad_type' }, 400);

  const client = new Anthropic({ apiKey: key });
  try {
    const res = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{ role: 'user', content: [file, { type: 'text', text: PROMPT }] }],
    } as never);
    const msg = res as unknown as { stop_reason: string; content: { type: string; text?: string }[] };
    if (msg.stop_reason === 'refusal') return json({ error: 'unreadable' }, 422);
    const text = msg.content.find((b) => b.type === 'text')?.text ?? '';
    const out = JSON.parse(text);
    if (!out.is_inbody) return json({ error: 'not_inbody' }, 422);
    return json({ ok: true, scan: out });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'busy' }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: 'failed', status: e.status }, 502);
    return json({ error: 'failed' }, 500);
  }
});
