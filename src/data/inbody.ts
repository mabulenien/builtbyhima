// InBody scans: the numbers read off the client's InBody sheet (PDF or photo).
import { useCallback, useEffect, useState } from 'react';

import { parseInbody } from '../lib/inbodyParse';
import { textFromPdf, textFromPhoto } from '../lib/ocr';
import { supabase } from '../lib/supabase';

export type Segmental = { right_arm: number | null; left_arm: number | null; trunk: number | null; right_leg: number | null; left_leg: number | null };

export type InbodyScan = {
  id: string;
  scan_date: string;
  weight_kg: number | null;
  smm_kg: number | null;
  body_fat_kg: number | null;
  pbf: number | null;
  bmi: number | null;
  bmr_kcal: number | null;
  visceral_level: number | null;
  tbw_l: number | null;
  score: number | null;
  segmental: Segmental | null;
  source: 'pdf' | 'photo' | 'manual';
};

export type ScanFields = Omit<InbodyScan, 'id' | 'source'>;
export type FieldKey = 'weight_kg' | 'smm_kg' | 'body_fat_kg' | 'pbf' | 'visceral_level' | 'bmr_kcal' | 'bmi' | 'tbw_l' | 'score';

/** The numbers shown, in order. better = which way is good news. */
export const FIELDS: { key: FieldKey; en: string; ar: string; unit: string; better: 'up' | 'down' | 'none'; digits: number }[] = [
  { key: 'weight_kg', en: 'Weight', ar: 'الوزن', unit: 'kg', better: 'none', digits: 1 },
  { key: 'smm_kg', en: 'Skeletal muscle', ar: 'الكتلة العضلية', unit: 'kg', better: 'up', digits: 1 },
  { key: 'body_fat_kg', en: 'Body fat mass', ar: 'كتلة الدهون', unit: 'kg', better: 'down', digits: 1 },
  { key: 'pbf', en: 'Body fat', ar: 'نسبة الدهون', unit: '%', better: 'down', digits: 1 },
  { key: 'visceral_level', en: 'Visceral fat', ar: 'الدهون الحشوية', unit: '', better: 'down', digits: 0 },
  { key: 'bmr_kcal', en: 'BMR', ar: 'معدل الأيض الأساسي', unit: 'kcal', better: 'none', digits: 0 },
  { key: 'bmi', en: 'BMI', ar: 'مؤشر كتلة الجسم', unit: '', better: 'none', digits: 1 },
  { key: 'tbw_l', en: 'Body water', ar: 'ماء الجسم', unit: 'L', better: 'none', digits: 1 },
  { key: 'score', en: 'InBody score', ar: 'تقييم InBody', unit: '/100', better: 'up', digits: 0 },
];

/** Healthy ranges printed on InBody sheets (general guide, not medical advice). */
export function pbfRange(sex: 'male' | 'female') {
  return sex === 'female' ? { lo: 18, hi: 28 } : { lo: 10, hi: 20 };
}
export const VISCERAL_OK = 10;

/** Shown before the first real scan (and on the web preview). */
export const sampleScans: InbodyScan[] = [
  {
    id: 's1',
    scan_date: '2026-09-14',
    weight_kg: 86.4,
    smm_kg: 36.1,
    body_fat_kg: 21.6,
    pbf: 25.0,
    bmi: 27.3,
    bmr_kcal: 1772,
    visceral_level: 11,
    tbw_l: 47.3,
    score: 74,
    segmental: { right_arm: 3.9, left_arm: 3.8, trunk: 28.4, right_leg: 9.9, left_leg: 9.8 },
    source: 'pdf',
  },
  {
    id: 's2',
    scan_date: '2026-10-19',
    weight_kg: 83.9,
    smm_kg: 36.6,
    body_fat_kg: 18.7,
    pbf: 22.3,
    bmi: 26.5,
    bmr_kcal: 1781,
    visceral_level: 9,
    tbw_l: 47.6,
    score: 78,
    segmental: { right_arm: 4.0, left_arm: 3.9, trunk: 28.8, right_leg: 10.0, left_leg: 9.9 },
    source: 'photo',
  },
  {
    id: 's3',
    scan_date: '2026-11-30',
    weight_kg: 81.8,
    smm_kg: 37.2,
    body_fat_kg: 15.9,
    pbf: 19.4,
    bmi: 25.8,
    bmr_kcal: 1796,
    visceral_level: 7,
    tbw_l: 48.1,
    score: 82,
    segmental: { right_arm: 4.1, left_arm: 4.0, trunk: 29.3, right_leg: 10.2, left_leg: 10.1 },
    source: 'pdf',
  },
];

const numOrNull = (v: unknown) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

function clean(r: Record<string, unknown>): InbodyScan {
  return {
    id: String(r.id),
    scan_date: String(r.scan_date),
    weight_kg: numOrNull(r.weight_kg),
    smm_kg: numOrNull(r.smm_kg),
    body_fat_kg: numOrNull(r.body_fat_kg),
    pbf: numOrNull(r.pbf),
    bmi: numOrNull(r.bmi),
    bmr_kcal: numOrNull(r.bmr_kcal),
    visceral_level: numOrNull(r.visceral_level),
    tbw_l: numOrNull(r.tbw_l),
    score: numOrNull(r.score),
    segmental: (r.segmental as Segmental) ?? null,
    source: (r.source as InbodyScan['source']) ?? 'manual',
  };
}

/** The signed-in person's scans, oldest first. sample=true only without a login (a preview): a signed-in
 *  person with no scans sees an empty state, never made-up numbers. */
export function useInbody(uid: string | null) {
  const [scans, setScans] = useState<InbodyScan[]>([]);
  const [loaded, setLoaded] = useState(false);
  const load = useCallback(async () => {
    if (!uid) {
      setLoaded(true);
      return;
    }
    const { data } = await supabase.from('inbody_scans').select('*').eq('client_id', uid).order('scan_date').order('created_at');
    setScans((data ?? []).map((r) => clean(r as Record<string, unknown>)));
    setLoaded(true);
  }, [uid]);
  useEffect(() => {
    load();
  }, [load]);
  const sample = loaded && !uid;
  return { scans: sample ? sampleScans : scans, sample, loaded, reload: load };
}

export async function saveScan(uid: string, s: ScanFields, source: InbodyScan['source']) {
  const { error } = await supabase.from('inbody_scans').insert({ client_id: uid, ...s, source });
  return error ? 'failed' : null;
}

export async function deleteScan(id: string) {
  const { error } = await supabase.from('inbody_scans').delete().eq('id', id);
  return error ? 'failed' : null;
}

/**
 * Reads the sheet on the phone itself (free, nothing uploaded) and finds the numbers.
 * Errors: unavailable (Expo Go / web), scanned (a PDF that is only a picture), not_inbody, failed.
 */
export async function readSheet(kind: 'pdf' | 'photo', uri: string): Promise<{ scan?: ScanFields; found?: number; error?: string }> {
  let text: string | null;
  try {
    text = kind === 'pdf' ? await textFromPdf(uri) : await textFromPhoto(uri);
  } catch {
    return { error: 'failed' };
  }
  if (text == null) return { error: 'unavailable' };
  if (text.trim().length < 20) return { error: kind === 'pdf' ? 'scanned' : 'failed' };
  const r = parseInbody(text);
  if (!r.looksLikeInbody || r.found === 0) return { error: 'not_inbody' };
  const p = r.scan;
  return {
    found: r.found,
    scan: { ...p, scan_date: p.scan_date ?? localDay() },
  };
}

/** Today as YYYY-MM-DD on the phone's own clock (not UTC, which is yesterday before 2-3 am in Egypt). */
export function localDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A unit as shown: kg / kcal / L in Arabic too. */
export function unitLabel(unit: string, lang: 'en' | 'ar') {
  if (lang !== 'ar') return unit;
  return unit === 'kg' ? 'كجم' : unit === 'kcal' ? 'سعرة' : unit === 'L' ? 'لتر' : unit;
}

/** Sensible ranges for a typed number: anything outside is almost surely a typo. */
export const RANGES: Record<FieldKey | 'segment', [number, number]> = {
  weight_kg: [25, 350],
  smm_kg: [5, 120],
  body_fat_kg: [1, 250],
  pbf: [2, 75],
  visceral_level: [1, 30],
  bmr_kcal: [500, 5000],
  bmi: [10, 80],
  tbw_l: [10, 120],
  score: [0, 100],
  segment: [0.1, 80],
};

export const emptyScan = (): ScanFields => ({
  scan_date: localDay(),
  weight_kg: null,
  smm_kg: null,
  body_fat_kg: null,
  pbf: null,
  bmi: null,
  bmr_kcal: null,
  visceral_level: null,
  tbw_l: null,
  score: null,
  segmental: null,
});
