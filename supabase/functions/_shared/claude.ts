// One AI setup for the whole app (Dec 24): the Coach yourself AI chat (ai-coach) and the meal photo scan
// (meal-scan) both call Claude through this file. The key lives only on the server, in the Edge Function
// secret ANTHROPIC_API_KEY; the app never sees it. Every call is counted per user, per day and per kind in
// public.ai_usage, so a daily limit keeps the cost in check and the owner can see what the AI costs.
import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

export const adminClient = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** The signed-in caller (from the app's login token), or null. */
export async function caller(req: Request, admin: SupabaseClient): Promise<string | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  return data?.user?.id ?? null;
}

export type AiKind = 'chat' | 'meal_scan';

/** Today's count for this user and kind (UTC day). */
export async function usedToday(admin: SupabaseClient, uid: string, kind: AiKind): Promise<number> {
  const { data } = await admin
    .from('ai_usage')
    .select('count')
    .eq('user_id', uid)
    .eq('kind', kind)
    .eq('day', new Date().toISOString().slice(0, 10))
    .maybeSingle();
  return data?.count ?? 0;
}

/** Adds one call and its tokens to today's row. */
export async function countUse(admin: SupabaseClient, uid: string, kind: AiKind, usage?: { input: number; output: number }) {
  await admin.rpc('ai_count', {
    p_user: uid,
    p_kind: kind,
    p_in: usage?.input ?? 0,
    p_out: usage?.output ?? 0,
  });
}

export const hasKey = () => !!Deno.env.get('ANTHROPIC_API_KEY');

let client: Anthropic | null = null;
const ai = () => (client ??= new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY'), maxRetries: 2, timeout: 60_000 }));

export type AskInput = {
  /** default claude-opus-5-6 */ model?: string;
  /** default 2000 */ maxTokens?: number;
  /** default 'low' (chat answers and food estimates don't need long thinking) */ effort?: 'low' | 'medium' | 'high';
  /** stable instructions first, so they are cached between calls */ system: string;
  /** may hold image blocks: { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } } */
  messages: Anthropic.Beta.BetaMessageParam[];
  /** a JSON schema: the answer comes back as JSON that fits it */ schema?: Record<string, unknown>;
};

export type AskResult = {
  ok: boolean;
  /** 'refusal' | 'schema' | 'max_tokens' | 'error' when ok is false */ why?: string;
  text: string;
  json?: unknown;
  usage: { input: number; output: number };
  model: string;
};

/** One call to Claude. Never throws: a failure comes back as ok=false with a reason. */
export async function askClaude(input: AskInput): Promise<AskResult> {
  const model = input.model ?? 'claude-opus-5-6';
  try {
    const res = await ai().beta.messages.create({
      model,
      max_tokens: input.maxTokens ?? 2000,
      // a declined answer is re-run on a fallback model inside the same call
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: {
        effort: input.effort ?? 'low',
        ...(input.schema ? { format: { type: 'json_schema', schema: input.schema } } : {}),
      },
      cache_control: { type: 'ephemeral' },
      system: input.system,
      messages: input.messages,
    } as Anthropic.Beta.MessageCreateParamsNonStreaming);
    const u = res.usage;
    const usage = {
      input: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
      output: u.output_tokens ?? 0,
    };
    const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
    const stop = res.stop_reason as string;
    if (stop === 'refusal') return { ok: false, why: 'refusal', text, usage, model: res.model };
    if (stop === 'schema_enforcement_failed') return { ok: false, why: 'schema', text, usage, model: res.model };
    if (stop === 'max_tokens') return { ok: false, why: 'max_tokens', text, usage, model: res.model };
    let parsed: unknown;
    if (input.schema) {
      try {
        parsed = JSON.parse(text);
      } catch {
        return { ok: false, why: 'schema', text, usage, model: res.model };
      }
    }
    return { ok: true, text, json: parsed, usage, model: res.model };
  } catch (e) {
    console.error('claude', e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : String(e));
    return { ok: false, why: 'error', text: '', usage: { input: 0, output: 0 }, model };
  }
}
