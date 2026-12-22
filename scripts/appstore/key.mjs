// The Apple key from the secret ASC_KEY_P8, repaired if the paste lost its line breaks or its first and last line.
//   node scripts/appstore/key.mjs <file>   writes the key to a private file
import { createPrivateKey } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function ascKey() {
  const raw = process.env.ASC_KEY_P8 ?? '';
  if (!raw.trim()) throw new Error('The secret ASC_KEY_P8 is missing.');
  const body = raw.replace(/\\n/g, '\n').replace(/-+\s*(BEGIN|END)[^-]*-+/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
  const pem = `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g)?.join('\n') ?? ''}\n-----END PRIVATE KEY-----\n`;
  try {
    const key = createPrivateKey(pem);
    if (key.asymmetricKeyType !== 'ec') throw new Error(`type ${key.asymmetricKeyType}`);
    return { key, pem };
  } catch (e) {
    // only the shape, never the text
    throw new Error(`ASC_KEY_P8 is not an Apple key (${raw.length} characters, ${raw.trim().split('\n').length} lines, first line ${/BEGIN/.test(raw) ? 'there' : 'missing'}, last line ${/END/.test(raw) ? 'there' : 'missing'}, ${body.length} key characters, normally 200): ${e.message}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(process.argv[2], ascKey().pem, { mode: 0o600 });
