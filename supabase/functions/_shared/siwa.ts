// Sign in with Apple, server side: the client secret (a short JWT signed with the owner's
// Sign in with Apple key), the code -> refresh token exchange, and the revoke Apple asks for
// when someone deletes an account they made with Apple (guideline 5.1.1(v)).
// The key: Supabase Vault secret 'apple_siwa_key' (read with rpc siwa_key, service role only); the
// function secret APPLE_SIWA_KEY wins when it holds a whole key. Key ID: APPLE_SIWA_KEY_ID or KEY_ID below.
import { createClient } from 'npm:@supabase/supabase-js@2';
const TEAM_ID = 'L5HAR7YT93';
const KEY_ID = 'HBL2PAP692';
export const CLIENT_ID = 'com.builtbyhima.app';

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const enc = (o: unknown) => b64url(new TextEncoder().encode(JSON.stringify(o)));

// the .p8 text -> its base64 body (drops BEGIN/END lines, spaces, \n typed as text, quotes)
const body64 = (pem: string) => pem.replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
let cached: string | null = null;
async function keyBody(): Promise<string | null> {
  if (cached) return cached;
  const env = body64(Deno.env.get('APPLE_SIWA_KEY') ?? '');
  if (env.length > 150) return (cached = env);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await admin.rpc('siwa_key');
  const v = body64(typeof data === 'string' ? data : '');
  return v.length > 150 ? (cached = v) : null;
}
export const siwaReady = async () => !!(await keyBody());

async function clientSecret(): Promise<string> {
  const kid = (Deno.env.get('APPLE_SIWA_KEY_ID') ?? '').trim() || KEY_ID;
  const der = Uint8Array.from(atob((await keyBody())!), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const head = enc({ alg: 'ES256', kid });
  const body = enc({ iss: TEAM_ID, iat: now, exp: now + 300, aud: 'https://appleid.apple.com', sub: CLIENT_ID });
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${head}.${body}`)));
  return `${head}.${body}.${b64url(sig)}`;
}

/** The one-time code from the app's Apple sign-in -> Apple's refresh token (null when it fails). */
export async function exchangeCode(code: string): Promise<string | null> {
  const res = await fetch('https://appleid.apple.com/auth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: await clientSecret(), code, grant_type: 'authorization_code' }),
  });
  if (!res.ok) {
    console.error('siwa token', res.status, await res.text());
    return null;
  }
  const j = await res.json();
  return typeof j.refresh_token === 'string' ? j.refresh_token : null;
}

/** Tells Apple the account is gone: the app's link to this Apple ID is removed. */
export async function revoke(refreshToken: string): Promise<boolean> {
  const res = await fetch('https://appleid.apple.com/auth/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: await clientSecret(), token: refreshToken, token_type_hint: 'refresh_token' }),
  });
  if (!res.ok) console.error('siwa revoke', res.status, await res.text());
  return res.ok;
}
