// Meal photo scan (owner, Dec 24): the client photographs a plate (eating out, no label to scan); Claude names each
// food, estimates its grams from the plate size and height, and gives calories and macros. The app shows the result
// as an editable list (the client can fix any amount) before it counts. Uses the shared AI setup in _shared/claude.ts.
//
// POST { photos: [base64 JPEG, base64 JPEG?], hints?: { oil, place, plate_cm, note, lang, side } }
// -> { ok: true, scan } | { ok: false, error }
import { adminClient, askClaude, caller, countUse, cors, hasKey, json, usedToday } from '../_shared/claude.ts';
import { FOOD_IDS } from './foods.ts';
import { SCHEMA, SYSTEM, clean, userText, type Hints, type Scan } from './prompt.ts';

/** Scans per person per day (each costs real money). Can be changed without an app update. */
const DAILY = Number(Deno.env.get('MEAL_SCAN_DAILY') ?? 15);
const MODEL = Deno.env.get('MEAL_SCAN_MODEL') ?? 'claude-opus-5-6';
const EFFORT = (Deno.env.get('MEAL_SCAN_EFFORT') ?? 'medium') as 'low' | 'medium' | 'high';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  if (!hasKey()) return json({ ok: false, error: 'not_ready' }, 503);
  const admin = adminClient();
  const uid = await caller(req, admin);
  if (!uid) return json({ ok: false, error: 'auth' }, 401);
  const { data: allowed } = await admin.rpc('meal_scan_allowed', { uid });
  if (!allowed) return json({ ok: false, error: 'not_allowed' }, 403);

  const body = await req.json().catch(() => ({}));
  const photos: string[] = (Array.isArray(body.photos) ? body.photos : [])
    .filter((p: unknown) => typeof p === 'string' && p.length > 1000)
    .map((p: string) => p.replace(/^data:image\/\w+;base64,/, ''))
    .slice(0, 2);
  if (!photos.length) return json({ ok: false, error: 'no_photo' }, 400);
  // about 1.5 MB of picture each is plenty (the app sends ~1280 px JPEGs of ~200-400 KB)
  if (photos.some((p) => p.length > 2_000_000)) return json({ ok: false, error: 'too_big' }, 413);

  if ((await usedToday(admin, uid, 'meal_scan')) >= DAILY) return json({ ok: false, error: 'limit', limit: DAILY }, 429);

  const h: Hints = body.hints && typeof body.hints === 'object' ? body.hints : {};
  h.side = photos.length > 1;
  const res = await askClaude({
    model: MODEL,
    effort: EFFORT,
    maxTokens: 8000,
    system: SYSTEM,
    schema: SCHEMA as unknown as Record<string, unknown>,
    messages: [
      {
        role: 'user',
        content: [
          ...photos.map((data) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data } })),
          { type: 'text' as const, text: userText(h) },
        ],
      },
    ],
  });
  // a failed call costs too, so it is counted
  await countUse(admin, uid, 'meal_scan', res.usage);
  if (!res.ok || !res.json) return json({ ok: false, error: res.why ?? 'error' }, 502);
  return json({ ok: true, scan: clean(res.json as Scan, FOOD_IDS), model: res.model });
});
