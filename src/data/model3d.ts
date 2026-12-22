// Keeps the 3D exercise files ready in memory, so the character shows the moment an exercise opens.
// Each exercise is a small glTF file (movement + equipment); the character itself is a separate, shared file
// that many exercises use. Both are read once (from the phone, or from the dev server while testing) and handed
// to the viewer page. Today's exercises are fetched in the background when the app starts.

import { Asset } from 'expo-asset';

import { chars as charsM, files3d as filesM } from './files3d';
import { chars as charsF, files3d as filesF } from './files3dF';

/** Which character: the user's sex from onboarding. */
export type Body = 'male' | 'female';
const pick = (body: Body) => (body === 'female' ? { files: filesF, chars: charsF, k: 'f:' } : { files: filesM, chars: charsM, k: 'm:' });

export type Model3D = { gltf: string; char: string };

async function readAsset(mod: number, as: 'text' | 'dataurl'): Promise<string> {
  const asset = Asset.fromModule(mod);
  await asset.downloadAsync();
  const res = await fetch(asset.localUri ?? asset.uri);
  if (!res.ok && res.status !== 0) throw new Error(`3d ${res.status}`);
  if (as === 'text') return res.text();
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^;,]*/, 'data:application/octet-stream'));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

function cached<T>(map: Map<string, Promise<T>>, keep: number, key: string, make: () => Promise<T>, done?: Map<string, T>): Promise<T> {
  let p = map.get(key);
  if (p) {
    map.delete(key); // most recently used goes to the end
    map.set(key, p);
    return p;
  }
  p = make();
  p.then(
    (v) => done?.set(key, v),
    () => {
      map.delete(key);
      done?.delete(key);
    },
  );
  map.set(key, p);
  while (map.size > keep) {
    const oldest = map.keys().next().value as string;
    map.delete(oldest);
    done?.delete(oldest);
  }
  return p;
}

const charP = new Map<string, Promise<string>>();
const charDone = new Map<string, string>();
const exP = new Map<string, Promise<string>>();
const exDone = new Map<string, string>();

/** The exercise (viewer file id, e.g. 'backsquat') with the male or female character. */
export async function modelData(file: string, body: Body = 'male'): Promise<Model3D> {
  const { files, chars, k } = pick(body);
  const f = files[file];
  if (!f) throw new Error(`no 3d file ${file}`);
  const [gltf, char] = await Promise.all([
    cached(exP, 24, k + file, () => readAsset(f[0], 'text'), exDone),
    cached(charP, 2, k + f[1], () => readAsset(chars[f[1]], 'dataurl'), charDone), // about 8 MB each in memory: keep 2 (Dec 22 crash fix)
  ]);
  return { gltf, char };
}

/** Already in memory: use it straight away, no waiting. */
export function modelReady(file: string, body: Body = 'male'): Model3D | undefined {
  const { files, k } = pick(body);
  const f = files[file];
  const gltf = exDone.get(k + file);
  const char = f && charDone.get(k + f[1]);
  return gltf && char ? { gltf, char } : undefined;
}

/** Fetch these one after another in the background. */
export async function prefetch3d(files: string[], body: Body = 'male') {
  // after the screen has opened and settled: reading the files on the first frames made Home stutter (Dec 22)
  await new Promise((r) => setTimeout(r, 1500));
  for (const m of files) {
    try {
      await modelData(m, body);
    } catch {
      // try again when the exercise is opened
    }
  }
}
