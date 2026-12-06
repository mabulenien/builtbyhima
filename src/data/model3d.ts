// Keeps the 3D exercise files ready in memory, so the character shows the moment an exercise opens.
// Each exercise is a small glTF file (movement + equipment); the character itself is a separate, shared file
// that many exercises use. Both are read once (from the phone, or from the dev server while testing) and handed
// to the viewer page. Today's exercises are fetched in the background when the app starts.

import { Asset } from 'expo-asset';

import { chars, files3d } from './files3d';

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

/** The exercise (viewer file id, e.g. 'backsquat') with its character. */
export async function modelData(file: string): Promise<Model3D> {
  const f = files3d[file];
  if (!f) throw new Error(`no 3d file ${file}`);
  const [gltf, char] = await Promise.all([
    cached(exP, 24, file, () => readAsset(f[0], 'text'), exDone),
    cached(charP, 3, f[1], () => readAsset(chars[f[1]], 'dataurl'), charDone), // about 8 MB each in memory
  ]);
  return { gltf, char };
}

/** Already in memory: use it straight away, no waiting. */
export function modelReady(file: string): Model3D | undefined {
  const f = files3d[file];
  const gltf = exDone.get(file);
  const char = f && charDone.get(f[1]);
  return gltf && char ? { gltf, char } : undefined;
}

/** Fetch these one after another in the background. */
export async function prefetch3d(files: string[]) {
  for (const m of files) {
    try {
      await modelData(m);
    } catch {
      // try again when the exercise is opened
    }
  }
}
