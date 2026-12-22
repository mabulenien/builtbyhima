// Shared by sign-up and verify-email.
import { createClient } from 'npm:@supabase/supabase-js@2';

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

export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;

/** The code is never stored, only this hash (salted with a server-only secret). */
export async function hashCode(email: string, code: string) {
  const data = new TextEncoder().encode(`${email}:${code}:${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function newCode() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return String(a[0] % 1000000).padStart(6, '0');
}

/** Most wrong guesses allowed for one emailed code (sign-up and password reset). */
export const MAX_TRIES = 5;

/**
 * Counts one wrong guess in a single step on the server (the `bump_code_attempt` SQL function),
 * so many guesses sent at the same moment can't all see the old count. Returns the new count.
 * If the function is missing, falls back to a plain update (less strict, but still counts).
 */
export async function bumpAttempt(admin: ReturnType<typeof adminClient>, email: string, current: number): Promise<number> {
  const { data, error } = await admin.rpc('bump_code_attempt', { p_email: email });
  if (!error && typeof data === 'number') return data;
  await admin.from('signup_codes').update({ attempts: current + 1 }).eq('email', email);
  return current + 1;
}

/**
 * Per-place limit (Dec 22): the caller's IP is hashed (never stored as is) and counted on the server.
 * true = too many from this place in the window. If the check itself fails, the request goes through.
 */
export async function tooMany(admin: ReturnType<typeof adminClient>, req: Request, what: string, max: number, windowS: number) {
  const ip = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  if (!ip) return false;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${what}:${ip}:${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`));
  const key = `${what}:` + Array.from(new Uint8Array(buf).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
  const { data, error } = await admin.rpc('hit_limit', { p_key: key, p_max: max, p_window_s: windowS });
  return !error && data === true;
}
