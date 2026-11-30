// Turns scripts/viewer3d.html into src/data/viewer3d.ts (the page the app shows the 3D character in).
// Run: node scripts/build-viewer3d.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const html = readFileSync(new URL('./viewer3d.html', import.meta.url), 'utf8');
const [head, tail] = html.split('<!--SPLIT-->\n');
writeFileSync(
  new URL('../src/data/viewer3d.ts', import.meta.url),
  `// The live 3D viewer page (three.js r128): the character plays its exercise and can be
// dragged to any angle. The app sets window.__BBH = { model, look, rtl, loading, hint, views, offline, failed }
// between the two halves. Generated from scripts/viewer3d.html by scripts/build-viewer3d.mjs: edit that file.

export const VIEWER_HEAD = ${JSON.stringify(head)};
export const VIEWER_TAIL = ${JSON.stringify(tail)};
`,
);
