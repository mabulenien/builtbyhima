// Checks an Apple-signed JWS (StoreKit 2 transaction, renewal info, server notification) with
// WebCrypto only: the leaf certificate is signed by Apple's intermediate, the intermediate by an
// Apple root we downloaded ourselves, both carry Apple's marker OIDs, and the JWS is signed by the
// leaf. Used when the official library can't run its checks on this runtime.
import * as x509 from 'npm:@peculiar/x509@1.12.3';

const LEAF_OID = '1.2.840.113635.100.6.11.1';
const INTERMEDIATE_OID = '1.2.840.113635.100.6.2.1';

const b64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

export async function verifyAppleJws<T = Record<string, unknown>>(jws: string, roots: Uint8Array[]): Promise<T> {
  const parts = jws.split('.');
  if (parts.length !== 3) throw new Error('jws_format');
  const header = JSON.parse(new TextDecoder().decode(b64u(parts[0]))) as { alg?: string; x5c?: string[] };
  if (header.alg !== 'ES256' || !Array.isArray(header.x5c) || header.x5c.length !== 3) throw new Error('jws_header');
  const [leafDer, interDer, rootDer] = header.x5c.map(b64);
  if (!roots.some((r) => same(r, rootDer))) throw new Error('unknown_root');
  const leaf = new x509.X509Certificate(leafDer);
  const inter = new x509.X509Certificate(interDer);
  const root = new x509.X509Certificate(rootDer);
  const payload = JSON.parse(new TextDecoder().decode(b64u(parts[1]))) as T & { signedDate?: number };
  // certificates valid at the time Apple signed it (or now when no date is given)
  const at = new Date(typeof payload.signedDate === 'number' ? payload.signedDate : Date.now());
  for (const c of [leaf, inter, root]) if (at < c.notBefore || at > c.notAfter) throw new Error('cert_dates');
  if (!leaf.getExtension(LEAF_OID)) throw new Error('leaf_oid');
  if (!inter.getExtension(INTERMEDIATE_OID)) throw new Error('intermediate_oid');
  if (!(await inter.verify({ publicKey: root, signatureOnly: true }))) throw new Error('intermediate_sig');
  if (!(await leaf.verify({ publicKey: inter, signatureOnly: true }))) throw new Error('leaf_sig');
  const key = await crypto.subtle.importKey('spki', leaf.publicKey.rawData, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64u(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw new Error('jws_sig');
  return payload;
}
