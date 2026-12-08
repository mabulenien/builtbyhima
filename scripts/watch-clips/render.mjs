// Renders a short looping clip (16 frames) of every 3D exercise for the Apple Watch:
// node scripts/watch-clips/render.mjs <out dir> <m|f> [first] [count]
// Each exercise -> <out>/<sex>/<file>/NN.jpg; sheet.py then packs them into one picture per exercise.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const [out, sex = 'm', first = '0', count = '9999'] = process.argv.slice(2);
const dir = path.join(root, 'assets/3d', sex === 'f' ? 'f' : '');
const ts = fs.readFileSync(path.join(root, `src/data/${sex === 'f' ? 'files3dF' : 'files3d'}.ts`), 'utf8');
const files = [...ts.matchAll(/^  '([^']+)': \[require\('[^']+'\), '([^']+)'\]/gm)].map((m) => ({ id: m[1], char: m[2] }));
const v = fs.readFileSync(path.join(root, 'src/data/viewer3d.ts'), 'utf8');
const pick = (name) => JSON.parse(v.match(new RegExp(`export const ${name} = ("(?:[^"\\\\]|\\\\.)*");`))[1]);
let HEAD = pick('VIEWER_HEAD');
let TAIL = pick('VIEWER_TAIL').replace(
  'mixer.clipAction(gltf.animations[0]).play();',
  'mixer.clipAction(gltf.animations[0]).play(); window.__dur = gltf.animations[0].duration;',
);
if (!TAIL.includes('window.__dur')) throw new Error('viewer changed: cannot find the animation start');
const FRAMES = 16;
const SIZE = 240;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/page') {
    const f = files.find((x) => x.id === u.searchParams.get('id'));
    const setup = {
      model: fs.readFileSync(path.join(dir, `${f.id}.bbh`), 'utf8'),
      char: `/char/${f.char}.bin`,
      look: 'clean', rtl: false, hero: true, bg: '#000000',
      loading: '', hint: '', views: ['', '', '', ''], offline: 'offline', failed: 'failed',
    };
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(`${HEAD}<script>window.__BBH=${JSON.stringify(setup).replace(/</g, '\\u003c')};</script>${TAIL}`);
  } else if (u.pathname.startsWith('/char/')) {
    res.end(fs.readFileSync(path.join(dir, path.basename(u.pathname))));
  } else {
    res.statusCode = 404;
    res.end();
  }
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
const list = files.slice(Number(first), Number(first) + Number(count));
for (const f of list) {
  const o = path.join(out, sex, f.id);
  if (fs.existsSync(path.join(o, `${String(FRAMES - 1).padStart(2, '0')}.jpg`))) continue;
  fs.mkdirSync(o, { recursive: true });
  try {
    await page.goto(`http://127.0.0.1:${port}/page?id=${encodeURIComponent(f.id)}`);
    await page.waitForFunction(() => window.__bbh && window.__bbh.ready() && window.__dur > 0, null, { timeout: 60000 });
    const dur = await page.evaluate(() => window.__dur);
    for (let i = 0; i < FRAMES; i++) {
      await page.evaluate((t) => window.__bbh.seek(t), (dur * i) / FRAMES);
      await page.waitForTimeout(60);
      await page.screenshot({ path: path.join(o, `${String(i).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 85 });
    }
    console.log('ok', sex, f.id, dur.toFixed(2));
  } catch (e) {
    console.log('FAIL', sex, f.id, String(e).slice(0, 120));
  }
}
await browser.close();
server.close();
