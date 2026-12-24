// Uploads the store pictures to App Store Connect, for the version that is being prepared.
//   node scripts/appstore/shots.mjs          only reads: shows the version, languages and pictures at Apple
//   node scripts/appstore/shots.mjs upload   replaces the pictures of each set we have files for
// Files: scripts/appstore/shots/{en,ar}_*.png (iPhone 6.9") and watch_{en,ar}_*.png (Apple Watch 46 mm), in name order.
// Needs ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8 (the App Store Connect key). Never submits anything for review.
import { createHash, sign } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ascKey } from './key.mjs';

const APP = '6844201783';
const DIR = join(dirname(fileURLToPath(import.meta.url)), 'shots');
const SETS = [
  { type: 'APP_IPHONE_67', prefix: '', size: '1320x2868' },
  { type: 'APP_WATCH_SERIES_10', prefix: 'watch_', size: '416x496' },
];
const upload = process.argv[2] === 'upload';
const { ASC_KEY_ID, ASC_ISSUER_ID } = process.env;
const { key } = ascKey();

function token() {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = `${b({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' })}.${b({ iss: ASC_ISSUER_ID, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' })}`;
  return `${body}.${sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}

async function api(method, path, data) {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: data && JSON.stringify({ data }),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : {};
}

const pngSize = (buf) => `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const versions = (await api('GET', `apps/${APP}/appStoreVersions?filter[platform]=IOS&limit=5`)).data;
for (const v of versions) console.log(`At Apple: ${v.attributes.versionString} ${v.attributes.appVersionState ?? v.attributes.appStoreState}`);
if (!upload)
  for (const r of (await api('GET', `reviewSubmissions?filter[app]=${APP}&limit=5`)).data) console.log(`Review: ${r.attributes.state}, sent ${r.attributes.submittedDate}`);
const version = versions.find((v) => ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED'].includes(v.attributes.appStoreState));
if (!version && !upload) process.exit(0);
if (!version) throw new Error(`No version can be edited: ${versions.map((v) => v.attributes.versionString + ' ' + v.attributes.appStoreState)}`);
console.log(`Version ${version.attributes.versionString} (${version.attributes.appStoreState})`);

for (const loc of (await api('GET', `appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data) {
  const lang = loc.attributes.locale.slice(0, 2);
  const sets = (await api('GET', `appStoreVersionLocalizations/${loc.id}/appScreenshotSets?include=appScreenshots&limit=50`)).data;
  for (const s of sets) console.log(`${loc.attributes.locale} ${s.attributes.screenshotDisplayType}: ${s.relationships.appScreenshots.data?.length ?? 0} at Apple`);
  if (!upload) continue;

  for (const want of SETS) {
    const files = readdirSync(DIR).filter((f) => f.startsWith(`${want.prefix}${lang}_`) && f.endsWith('.png')).sort();
    if (!files.length) continue;
    const bufs = files.map((f) => readFileSync(join(DIR, f)));
    bufs.forEach((b, i) => {
      if (pngSize(b) !== want.size) throw new Error(`${files[i]} is ${pngSize(b)}, not ${want.size}`);
    });
    let set = sets.find((s) => s.attributes.screenshotDisplayType === want.type);
    if (!set) {
      set = (await api('POST', 'appScreenshotSets', {
        type: 'appScreenshotSets',
        attributes: { screenshotDisplayType: want.type },
        relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: loc.id } } },
      })).data;
    }
    for (const old of (await api('GET', `appScreenshotSets/${set.id}/appScreenshots?limit=50`)).data) await api('DELETE', `appScreenshots/${old.id}`);

    const ids = [];
    for (const [i, buf] of bufs.entries()) {
      const shot = (await api('POST', 'appScreenshots', {
        type: 'appScreenshots',
        attributes: { fileName: files[i], fileSize: buf.length },
        relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } },
      })).data;
      for (const op of shot.attributes.uploadOperations) {
        const r = await fetch(op.url, {
          method: op.method,
          headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])),
          body: buf.subarray(op.offset, op.offset + op.length),
        });
        if (!r.ok) throw new Error(`${files[i]}: upload ${r.status}`);
      }
      await api('PATCH', `appScreenshots/${shot.id}`, {
        type: 'appScreenshots', id: shot.id,
        attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(buf).digest('hex') },
      });
      ids.push(shot.id);
    }
    // Apple checks each picture after the upload
    for (const [i, id] of ids.entries()) {
      for (let n = 0; ; n++) {
        const st = (await api('GET', `appScreenshots/${id}`)).data.attributes.assetDeliveryState;
        if (st.state === 'COMPLETE') break;
        if (st.state === 'FAILED' || n > 40) throw new Error(`${files[i]}: ${JSON.stringify(st)}`);
        await sleep(3000);
      }
      console.log(`${loc.attributes.locale} ${want.type}: ${files[i]} ok`);
    }
  }
}
