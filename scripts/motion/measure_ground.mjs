// Measures, on the real shoe skin, how far each foot is from the ground on every frame of the walking and running files,
// and writes ground.json for gait.py. Order: delete ground.json, gait.py, this, restore the source files, gait.py again.
//   node scripts/motion/measure_ground.mjs [--check]      (needs playwright)
import { createRequire } from 'node:module';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');
const at = (p) => new URL(p, import.meta.url);
const src = readFileSync(at('../../src/data/viewer3d.ts'), 'utf8');
const HEAD = JSON.parse(src.match(/export const VIEWER_HEAD = (".*");\n/)[1]);
const TAIL = JSON.parse(src.match(/export const VIEWER_TAIL = (".*");\s*$/m)[1]).replace('try { LIFE = makeLife(', 'window.__root = gltf.scene; window.__mx = mixer; try { LIFE = makeLife(');
const out = {};
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const jobs = ['', 'f/'].flatMap((g) => [['run', 0.212, 0], ['treadmill', 0.295, 0.1418], ['farmerwalk', 0, 0], ['suitcase', 0, 0]].map(([f, y, k]) => [g, f, y, k]));
await Promise.all(jobs.map(async ([g, f, y0, slope], i) => {
  const p = await b.newPage();
  await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  const model = readFileSync(at(`../../assets/3d/${g}${f}.bbh`), 'utf8');
  const bin = JSON.parse(model).buffers[1].uri.replace('.json', '.bin');
  const char = [at(`../../assets/3d/${g}${bin}`), at(`../../assets/3d/${bin}`)].find(existsSync);
  const page = `${tmpdir()}/ground-${i}.html`;
  const set = { model, id: '-', char: 'data:application/octet-stream;base64,' + readFileSync(char).toString('base64'), look: 'shaded', views: ['', '', '', ''] };
  writeFileSync(page, `${HEAD}<script>window.__BBH=${JSON.stringify(set).replace(/</g, '\\u003c')};</script>${TAIL}`);
  await p.goto('file://' + page);
  await p.waitForFunction(() => window.__mx, null, { polling: 100, timeout: 30000 });
  unlinkSync(page);
  out[g + f] = await p.evaluate(([y0, slope]) => {
    let m;
    __root.traverse((o) => { if (o.isSkinnedMesh && (!m || o.geometry.attributes.position.count > m.geometry.attributes.position.count)) m = o; });
    const A = m.geometry.attributes, v = new THREE.Vector3(), names = m.skeleton.bones.map((x) => x.name), t = __mx._actions[0].getClip().tracks.reduce((a, x) => (x.times.length > a.length ? x.times : a), []);
    const r = {};
    for (const s of ['Left', 'Right']) {
      const ids = [];
      for (let k = 0; k < A.position.count; k++) if (new RegExp('^' + s + '(Foot|Toe)').test(names[A.skinIndex.getX(k)])) ids.push(k);
      r[s] = Array.from(t, (x) => {
        __mx.setTime(Math.min(x, t[t.length - 1] - 1e-4)); __root.updateMatrixWorld(true); m.skeleton.update();
        let low = 9;
        for (const k of ids) { v.fromBufferAttribute(A.position, k); m.boneTransform(k, v); m.localToWorld(v); low = Math.min(low, v.y - y0 - slope * v.z); }
        return +low.toFixed(4);
      });
    }
    return r;
  }, [y0, slope]);
}));
await b.close();
for (const k in out) { const lo = out[k].Left.map((x, i) => Math.round(1000 * Math.min(x, out[k].Right[i]))); console.log(k, 'lowest shoe point (mm):', lo.join(' ')); }
if (!process.argv.includes('--check')) writeFileSync(at('./ground.json'), JSON.stringify(out));
