// Keeps the 3D exercise files ready in memory, so the character shows the moment an exercise opens.
// Each file is read once (from the phone, or from the dev server while testing) and handed to the
// viewer page as a data URL. Today's exercises are fetched in the background when the app starts.

import { Asset } from 'expo-asset';

const cache = new Map<number, Promise<string>>();
const ready = new Map<number, string>();
const KEEP = 16; // about 1 MB each

function read(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** The exercise file as a data URL (cached). */
export function modelData(mod: number): Promise<string> {
  let p = cache.get(mod);
  if (p) return p;
  p = (async () => {
    const asset = Asset.fromModule(mod);
    await asset.downloadAsync();
    const res = await fetch(asset.localUri ?? asset.uri);
    if (!res.ok && res.status !== 0) throw new Error(`3d ${res.status}`);
    const url = await read(await res.blob());
    ready.set(mod, url);
    return url;
  })();
  p.catch(() => {
    cache.delete(mod);
    ready.delete(mod);
  });
  cache.set(mod, p);
  while (cache.size > KEEP) {
    const oldest = cache.keys().next().value as number;
    cache.delete(oldest);
    ready.delete(oldest);
  }
  return p;
}

/** Already in memory: use it straight away, no waiting. */
export const modelReady = (mod: number) => ready.get(mod);

/** Fetch these one after another in the background. */
export async function prefetch3d(mods: number[]) {
  for (const m of mods) {
    try {
      await modelData(m);
    } catch {
      // try again when the exercise is opened
    }
  }
}
