// Turns scripts/viewer3d.html into src/data/viewer3d.ts (the page the app shows the 3D character in).
// Run: node scripts/build-viewer3d.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const html = readFileSync(new URL('./viewer3d.html', import.meta.url), 'utf8');
const [head, rawTail] = html.split('<!--SPLIT-->\n');
// three.js r128 and its loaders are put inside the page (scripts/vendor), so nothing is fetched from the internet
// and the viewer opens straight away. The Draco decoder (wasm) is handed over from memory too.
const v = (f) => readFileSync(new URL(`./vendor/${f}`, import.meta.url));
const wasm = v('draco_decoder.wasm').toString('base64');
const libs = [v('three.min.js'), v('GLTFLoader.js'), v('DRACOLoader.js'), v('OrbitControls.js')].map(String).join('\n;\n') +
  `\n;(function(){var W=${JSON.stringify(String(v('draco_wasm_wrapper.js')))},B=${JSON.stringify(wasm)};` +
  `THREE.DRACOLoader.prototype._loadLibrary=function(u){if(u==='draco_wasm_wrapper.js')return Promise.resolve(W);` +
  `if(u==='draco_decoder.wasm'){var s=atob(B),a=new Uint8Array(s.length);for(var i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return Promise.resolve(a.buffer);}` +
  `return Promise.reject(new Error('missing '+u));};})();`;
if (libs.includes('</script')) throw new Error('library text would close the script tag');
const tail = rawTail.replace('<!--LIBS-->', () => `<script>${libs}</script>`);
writeFileSync(
  new URL('../src/data/viewer3d.ts', import.meta.url),
  `// The live 3D viewer page (three.js r128): the character plays its exercise and can be
// dragged to any angle. three.js and the Draco decoder are inside the page (no internet needed). The app sets window.__BBH = { model, look, rtl, loading, hint, views, offline, failed }
// between the two halves. Generated from scripts/viewer3d.html by scripts/build-viewer3d.mjs: edit that file.

export const VIEWER_HEAD = ${JSON.stringify(head)};
export const VIEWER_TAIL = ${JSON.stringify(tail)};
`,
);
