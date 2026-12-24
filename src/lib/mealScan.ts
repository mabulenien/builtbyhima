// Meal photo scan (Dec 24): sends one or two photos of a plate to the meal-scan server function, which asks the AI
// what is on it, how many grams of each food, and the calories and macros. Photos are made small first (~1280 px)
// so the upload is quick on mobile data; nothing is stored on the server.
import { shrinkPhoto } from './shrink';
import { supabase } from './supabase';

export type ScanItem = {
  name_en: string;
  name_ar: string;
  /** an id from the app's food list, or '' */
  food_id: string;
  grams: number;
  grams_low: number;
  grams_high: number;
  pieces: number;
  kcal_100: number;
  protein_100: number;
  carbs_100: number;
  fat_100: number;
  confidence: 'high' | 'medium' | 'low';
};
export type Scan = {
  photo_ok: boolean;
  retake_tip_en: string;
  retake_tip_ar: string;
  scale_ref: string;
  plate_cm: number;
  items: ScanItem[];
  added_fat_g: number;
  notes_en: string;
  notes_ar: string;
};
export type ScanHints = { oil?: 'none' | 'little' | 'lots' | 'unknown'; place?: 'home' | 'restaurant' | 'delivery'; note?: string; lang?: 'en' | 'ar' };
export type ScanError = 'not_ready' | 'not_allowed' | 'limit' | 'offline' | 'auth' | 'failed';

/** A ~1280 px upright JPEG of the photo, as base64. */
async function small(uri: string) {
  const out = await shrinkPhoto(uri, { width: 1280, compress: 0.8, base64: true });
  if (!out.base64) throw new Error('no base64');
  return out.base64;
}

export async function scanMeal(uris: string[], hints: ScanHints): Promise<{ scan: Scan } | { error: ScanError }> {
  let photos: string[];
  try {
    photos = [];
    for (const u of uris.slice(0, 2)) photos.push(await small(u));
  } catch {
    return { error: 'failed' };
  }
  const { data, error } = await supabase.functions.invoke('meal-scan', { body: { photos, hints } });
  if (data?.ok && data.scan) return { scan: data.scan as Scan };
  // a non-2xx answer: read the reason the function gave
  let reason: string | undefined = data?.error;
  const ctx = (error as { context?: Response } | null)?.context;
  if (!reason && ctx && typeof ctx.json === 'function') reason = (await ctx.json().catch(() => null))?.error;
  if (reason === 'not_ready') return { error: 'not_ready' };
  if (reason === 'limit') return { error: 'limit' };
  if (reason === 'not_allowed') return { error: 'not_allowed' };
  if (reason === 'auth') return { error: 'auth' };
  if (error && !ctx) return { error: 'offline' };
  return { error: 'failed' };
}

/** Totals of a scan as the client edited it (added fat = pure fat, 9 kcal per gram). */
export function scanTotals(s: Scan) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, low: 0, high: 0 };
  for (const i of s.items) {
    const per = i.kcal_100 / 100;
    t.kcal += per * i.grams;
    t.low += per * i.grams_low;
    t.high += per * i.grams_high;
    t.protein += (i.protein_100 * i.grams) / 100;
    t.carbs += (i.carbs_100 * i.grams) / 100;
    t.fat += (i.fat_100 * i.grams) / 100;
  }
  t.kcal += s.added_fat_g * 9;
  t.low += s.added_fat_g * 9 * 0.5;
  t.high += s.added_fat_g * 9 * 1.6;
  t.fat += s.added_fat_g;
  return t;
}
