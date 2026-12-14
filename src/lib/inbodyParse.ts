// Reads the numbers off an InBody result sheet from plain text.
// The text comes from the PDF's own text layer or from the phone's built-in text recognition
// (Apple Vision / Google ML Kit), so it is free and nothing leaves the phone.
// Works with InBody 270 / 370 / 570 / 770 / 970 sheets in kg or lbs. The client checks every number before saving.

export type ParsedSegmental = { right_arm: number | null; left_arm: number | null; trunk: number | null; right_leg: number | null; left_leg: number | null };
export type ParsedScan = {
  scan_date: string | null;
  weight_kg: number | null;
  smm_kg: number | null;
  body_fat_kg: number | null;
  pbf: number | null;
  bmi: number | null;
  bmr_kcal: number | null;
  visceral_level: number | null;
  tbw_l: number | null;
  score: number | null;
  segmental: ParsedSegmental | null;
};
export type ParseResult = { scan: ParsedScan; found: number; looksLikeInbody: boolean; lbs: boolean };

type Key = 'weight' | 'smm' | 'bfm' | 'pbf' | 'bmi' | 'bmr' | 'visceral' | 'tbw' | 'score';
type Spec = { labels: RegExp[]; min: number; max: number; decimal: boolean; mass?: boolean };

// a value is searched for in the text that follows its label
const SPECS: Record<Key, Spec> = {
  weight: { labels: [/(?<!(target|ideal|standard|current)\s{0,3})\bweight\b(?!\s{0,3}control)/gi, /الوزن/g], min: 25, max: 300, decimal: true, mass: true },
  smm: { labels: [/skeletal\s*muscle\s*mass/gi, /\bSMM\b/g, /كتلة\s*العضلات\s*الهيكلية/g, /العضلات\s*الهيكلية/g], min: 8, max: 80, decimal: true, mass: true },
  bfm: { labels: [/body\s*fat\s*mass/gi, /\bBFM\b/g, /كتلة\s*الدهون/g], min: 1, max: 150, decimal: true, mass: true },
  pbf: { labels: [/percent\s*body\s*fat/gi, /\bPBF\b/g, /نسبة\s*الدهون/g], min: 2, max: 75, decimal: true },
  bmi: { labels: [/body\s*mass\s*index/gi, /\bBMI\b/g, /مؤشر\s*كتلة\s*الجسم/g], min: 10, max: 70, decimal: true },
  bmr: { labels: [/basal\s*metabolic\s*rate/gi, /\bBMR\b/g, /معدل\s*الأيض\s*الأساسي/g], min: 700, max: 4500, decimal: false },
  visceral: { labels: [/visceral\s*fat\s*level/gi, /مستوى\s*الدهون\s*الحشوية/g], min: 1, max: 20, decimal: false },
  tbw: { labels: [/total\s*body\s*water/gi, /\bTBW\b/g, /إجمالي\s*(?:ال)?ماء\s*(?:في\s*)?الجسم/g], min: 10, max: 90, decimal: true, mass: true },
  score: { labels: [/inbody\s*score/gi, /fitness\s*score/gi], min: 20, max: 120, decimal: false },
};

const SEG: { key: keyof ParsedSegmental; re: RegExp; min: number; max: number }[] = [
  { key: 'right_arm', re: /right\s*arm/gi, min: 0.6, max: 9 },
  { key: 'left_arm', re: /left\s*arm/gi, min: 0.6, max: 9 },
  { key: 'trunk', re: /\btrunk\b/gi, min: 8, max: 50 },
  { key: 'right_leg', re: /right\s*leg/gi, min: 2.5, max: 20 },
  { key: 'left_leg', re: /left\s*leg/gi, min: 2.5, max: 20 },
];

const LB = 2.20462;
const r1 = (v: number) => Math.round(v * 10) / 10;

type Num = { v: number; at: number; end: number; dec: boolean };

/** Cleans common text-recognition slips: 7O.4 → 70.4, 78,4 → 78.4, 1,702 → 1702, Arabic digits → Western. */
export function normalize(raw: string) {
  let t = raw.replace(/\r/g, '\n');
  t = t.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٫/g, '.');
  t = t.replace(/(\d)[oO](?=[\d.])/g, '$10').replace(/(?<=[\d.])[oO](\d)/g, '0$1');
  t = t.replace(/(\d),(\d{3})(?!\d)(?=\s*kcal)/gi, '$1$2'); // 1,702 kcal
  t = t.replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2"); // 78,4 and 5,23
  // the "Low 10 High" scale printed beside the visceral fat level is not the value
  t = t.replace(/low\s*10\s*high/gi, ' ');
  return t;
}

function numbersIn(t: string, from: number, to: number): Num[] {
  const out: Num[] = [];
  const re = /\d+(?:\.\d+)?/g;
  re.lastIndex = from;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) && m.index < to) {
    out.push({ v: parseFloat(m[0]), at: m.index, end: m.index + m[0].length, dec: m[0].includes('.') });
  }
  return out;
}

/** true when the number is part of a printed reference range like "(55.8 ~ 75.4)" */
function inRange(t: string, n: Num) {
  // only the same line: "54.2 (" on one line and "40.0~49.0" on the next must not make 14.6 below look like a range
  const before = t.slice(Math.max(0, n.at - 14), n.at).split('\n').pop()!;
  const after = t.slice(n.end, n.end + 4);
  const open = before.lastIndexOf('('), close = before.lastIndexOf(')');
  if (open > close) return true;
  if (/^\s*[~～]/.test(after) || /[~～]\s*$/.test(before)) return true;
  return false;
}

/** marks numbers that belong to a printed bar-chart scale (3+ rising numbers in a row) */
function scaleMarks(t: string, nums: Num[]) {
  const mark = new Array(nums.length).fill(false);
  let i = 0;
  while (i < nums.length) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1].v > nums[j].v && nums[j + 1].at - nums[j].end < 14 && !/[a-z]{3}|[~～()]/i.test(t.slice(nums[j].end, nums[j + 1].at))) j++;
    if (j - i >= 2) for (let k = i; k <= j; k++) mark[k] = true;
    i = j + 1;
  }
  return mark;
}

// other rows of the body composition table, so a column of labels lines up with its column of numbers
const OTHER_ROWS = /^(protein|minerals?|dry\s*lean\s*mass|soft\s*lean\s*mass|fat\s*free\s*mass|lean\s*body\s*mass|intracellular\s*water|extracellular\s*water|البروتين|المعادن)$/i;
const UNIT_ONLY = /^\(?\s*(kg|lbs?|l|%|kg\/m2|kg\/m²|kcal)\s*\)?$/i;

/** Some PDFs list the labels of a table first and its numbers after: "Total Body Water / Body Fat Mass / Weight / 47.3 / 19.6 / 84.1" */
function columnValues(t: string): Partial<Record<Key, number>> {
  const lines = t.split('\n').map((l) => l.trim()).filter(Boolean);
  const keyOf = (line: string): Key | 'other' | null => {
    const bare = line.replace(/\(.*?\)/g, '').trim();
    for (const k of Object.keys(SPECS) as Key[]) {
      for (const re of SPECS[k].labels) {
        re.lastIndex = 0;
        const m = re.exec(bare);
        if (m && m.index === 0 && m[0].length >= bare.length - 1) return k;
      }
    }
    return OTHER_ROWS.test(bare) ? 'other' : null;
  };
  const out: Partial<Record<Key, number>> = {};
  for (let i = 0; i < lines.length; i++) {
    const keys: (Key | 'other')[] = [];
    let j = i;
    for (; j < lines.length; j++) {
      if (UNIT_ONLY.test(lines[j])) continue;
      const k = keyOf(lines[j]);
      if (!k) break;
      keys.push(k);
    }
    if (keys.length < 3) continue;
    const vals: number[] = [];
    for (; j < lines.length && vals.length < keys.length; j++) {
      if (UNIT_ONLY.test(lines[j])) continue;
      const m = /^(\d+(?:\.\d+)?)\s*(kg|lbs?|l|%)?$/i.exec(lines[j]);
      if (!m) break;
      vals.push(parseFloat(m[1]));
    }
    if (vals.length === keys.length) {
      keys.forEach((k, x) => {
        if (k !== 'other' && out[k] == null) out[k] = vals[x];
      });
      i = j - 1;
    }
  }
  return out;
}

function candidates(t: string, spec: Spec, lbs: boolean, col?: number): number[] {
  const f = spec.mass && lbs ? LB : 1;
  const out: { v: number; order: number }[] = [];
  if (col != null && col >= spec.min * f && col <= spec.max * f) out.push({ v: col / f, order: -1 });
  let order = 0;
  for (const re of spec.labels) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t))) {
      const from = m.index + m[0].length;
      const nums = numbersIn(t, from, from + 140);
      const sc = scaleMarks(t, nums);
      let taken = 0;
      nums.forEach((n, i) => {
        if (taken >= 3 || sc[i] || inRange(t, n)) return;
        if (spec.decimal && !n.dec) return;
        if (n.v < spec.min * f || n.v > spec.max * f) return;
        out.push({ v: n.v / f, order: m!.index * 10 + taken });
        taken++;
      });
      order++;
    }
  }
  // keep document order, drop repeats
  const seen = new Set<number>();
  return out
    .sort((a, b) => a.order - b.order)
    .map((c) => r1(c.v))
    .filter((v) => (seen.has(v) ? false : (seen.add(v), true)));
}

function score(t: string): number | null {
  const m = /(\d{2,3})\s*\/\s*100\s*(?:points?|pts)?/i.exec(t);
  if (m) {
    const v = +m[1];
    if (v >= 20 && v <= 120) return v;
  }
  const c = candidates(t, SPECS.score, false);
  return c[0] ?? null;
}

function intAfter(t: string, spec: Spec, unit?: RegExp): number | null {
  // integers like "1702 kcal" or "Level 8"
  for (const re of spec.labels) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t))) {
      const from = m.index + m[0].length;
      const nums = numbersIn(t, from, from + 90);
      for (const n of nums) {
        if (inRange(t, n) || n.v < spec.min || n.v > spec.max) continue;
        if (unit && !unit.test(t.slice(n.end, n.end + 8))) continue;
        return n.v;
      }
    }
  }
  return null;
}

function dateOf(t: string): string | null {
  const today = new Date();
  const ok = (y: number, mo: number, d: number) => {
    if (y < 2000 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const s = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const when = Date.parse(`${s}T00:00:00Z`);
    if (Number.isNaN(when) || when > today.getTime() + 86400000) return null;
    return s;
  };
  let monthFirst = false;
  const pairs = /(?<![\d.])(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{2}|20\d\d)(?![\d.])/g;
  let pm: RegExpExecArray | null;
  while ((pm = pairs.exec(t))) {
    if (+pm[2] > 12 && +pm[1] <= 12) { monthFirst = true; break; }
    if (+pm[1] > 12 && +pm[2] <= 12) break;
  }
  const read = (s: string) => {
    let m = /(20\d\d)\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{1,2})/.exec(s);
    if (m) return ok(+m[1], +m[2], +m[3]);
    m = /(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(20\d\d)/.exec(s);
    if (m) {
      const a = +m[1], b = +m[2], y = +m[3];
      // 05.30.2025 is month first; 30.05.2025 is day first; when both fit, follow the other dates on the sheet, else day first
      if (b > 12) return ok(y, a, b);
      if (a > 12) return ok(y, b, a);
      return monthFirst ? ok(y, a, b) : ok(y, b, a);
    }
    return null;
  };
  const lab = /test\s*date|تاريخ\s*(?:الفحص|الاختبار)/i.exec(t);
  if (lab) {
    const d = read(t.slice(lab.index, lab.index + 120));
    if (d) return d;
  }
  // otherwise the newest full date on the sheet (older ones are the history chart)
  const all: string[] = [];
  const re = /(20\d\d\s*[./-]\s*\d{1,2}\s*[./-]\s*\d{1,2})|(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*20\d\d)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const d = read(m[0]);
    if (d) all.push(d);
  }
  return all.sort().pop() ?? null;
}

function heightCm(t: string): number | null {
  const m = /(1[2-9]\d(?:\.\d)?|2[0-2]\d(?:\.\d)?)\s*cm/i.exec(t);
  return m ? parseFloat(m[1]) : null;
}

function segmental(t: string, lbs: boolean): ParsedSegmental | null {
  const start = /segmental\s*lean|lean\s*mass\s*segment|segment(?:al)?\s*lean/i.exec(t);
  const fatAt = /segmental\s*fat/i.exec(t);
  const from = start ? start.index : -1;
  let text = t;
  if (from >= 0) {
    const end = fatAt && fatAt.index > from ? fatAt.index + 0 : from + 900;
    text = t.slice(from, Math.max(end, from + 300));
  } else if (fatAt) {
    text = t.slice(0, fatAt.index);
  }
  const f = lbs ? LB : 1;
  const out: ParsedSegmental = { right_arm: null, left_arm: null, trunk: null, right_leg: null, left_leg: null };
  let any = 0;
  for (const s of SEG) {
    s.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while (out[s.key] == null && (m = s.re.exec(text))) {
      const from2 = m.index + m[0].length;
      for (const n of numbersIn(text, from2, from2 + 40)) {
        if (!n.dec || inRange(text, n)) continue;
        if (n.v < s.min * f || n.v > s.max * f) continue;
        out[s.key] = r1(n.v / f);
        any++;
        break;
      }
    }
  }
  if (any < 2 && text !== t) return segmental(t.replace(/segmental\s*lean|lean\s*mass\s*segment|segment(?:al)?\s*lean|segmental\s*fat/gi, ' '), lbs);
  return any >= 2 ? out : null;
}


/** Every InBody sheet balances: Weight = Total Body Water + Protein + Minerals + Body Fat Mass. Text recognition
 *  often reads the labels and the numbers of that table as separate columns, so instead of trusting which
 *  number follows which label, find the numbers on the sheet that add up. Works in any reading order. */
export function balance(t: string, lbs: boolean) {
  const f = lbs ? LB : 1;
  const all = numbersIn(t, 0, t.length);
  const sc = scaleMarks(t, all);
  const vals = [...new Set(all.filter((n, i) => n.dec && !sc[i] && !inRange(t, n)).map((n) => n.v))];
  // the closest number within tol
  const has = (v: number, tol: number) => {
    let hit: number | undefined;
    for (const x of vals) if (Math.abs(x - v) <= tol && (hit == null || Math.abs(x - v) < Math.abs(hit - v))) hit = x;
    return hit;
  };
  let best: { w: number; b: number; tbw: number; p: number; m: number; pbf: number; cost: number } | null = null;
  for (const w of vals) {
    if (w < 25 * f || w > 300 * f) continue;
    for (const b of vals) {
      if (b < 2 * f || b >= w * 0.65 || b === w) continue;
      const ffm = w - b;
      for (const tbw of vals) {
        const rw = tbw / ffm;
        if (rw < 0.7 || rw > 0.77) continue;
        for (const p of vals) {
          const rp = p / tbw;
          if (rp < 0.24 || rp > 0.31) continue;
          const want = ffm - tbw - p;
          if (want < 1 * f || want > 8 * f) continue;
          const m = has(want, 0.25 * f);
          if (m == null || m === p || m === tbw || m / p < 0.25 || m / p > 0.42) continue;
          // the fat % printed on the sheet must agree too, or this is a chance match
          const pbf = has((b / w) * 100, 0.3);
          if (pbf == null || pbf < 3) continue;
          const cost = Math.abs(m - want) + Math.abs(pbf - (b / w) * 100);
          if (!best || cost < best.cost) best = { w, b, tbw, p, m, pbf, cost };
        }
      }
    }
  }
  if (!best) return null;
  const ffm = best.w - best.b;
  // skeletal muscle is about half to 62% of the fat-free mass; the value printed most often wins
  // (it is on the bar chart and in the history), then the one closest to the usual share
  const count = (v: number) => all.filter((n) => n.v === v).length;
  const smm = vals
    .filter((v) => v > ffm * 0.5 && v < ffm * 0.63 && v !== best!.tbw)
    .sort((a, b) => count(b) - count(a) || Math.abs(a / ffm - 0.57) - Math.abs(b / ffm - 0.57))[0] ?? null;
  return { weight: best.w / f, bfm: best.b / f, tbw: best.tbw / f, pbf: best.pbf, smm: smm != null ? smm / f : null, ffm: ffm / f, exact: best.cost <= 0.12 };
}

/** InBody 270 draws the body instead of writing "Right arm": the first five "kg" numbers that look like
 *  two arms, a trunk and two legs are the lean mass (the fat ones are far smaller). Left side first. */
function segmentalByShape(t: string, lbs: boolean): ParsedSegmental | null {
  const f = lbs ? LB : 1;
  const kg = [...t.matchAll(/(\d+\.\d+)\s*(?:kg|lbs?)\b/gi)].map((m) => parseFloat(m[1]) / f);
  const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(a, b) * 0.25;
  for (let i = 0; i + 5 <= kg.length; i++) {
    const [la, ra, tr, ll, rl] = kg.slice(i, i + 5);
    if (la >= 1.2 && la <= 9 && near(la, ra) && tr >= 12 && tr <= 50 && ll >= 4 && ll <= 20 && near(ll, rl) && ll > la)
      return { left_arm: r1(la), right_arm: r1(ra), trunk: r1(tr), left_leg: r1(ll), right_leg: r1(rl) };
  }
  return null;
}

export function parseInbody(raw: string): ParseResult {
  const t = normalize(raw);
  const kgHits = (t.match(/\(\s*kg\s*\)|\bkg\b/gi) ?? []).length;
  const lbHits = (t.match(/\(\s*lbs?\s*\)|\blbs\b/gi) ?? []).length;
  const lbs = lbHits > kgHits;

  const col = columnValues(t);
  const c = {
    weight: candidates(t, SPECS.weight, lbs, col.weight),
    smm: candidates(t, SPECS.smm, lbs, col.smm),
    bfm: candidates(t, SPECS.bfm, lbs, col.bfm),
    pbf: candidates(t, SPECS.pbf, false, col.pbf),
    bmi: candidates(t, SPECS.bmi, false, col.bmi),
    tbw: candidates(t, SPECS.tbw, lbs, col.tbw),
  };

  // pick weight, fat mass and fat % that agree with each other (fat % = fat mass / weight)
  let weight: number | null = c.weight[0] ?? null;
  let bfm: number | null = c.bfm[0] ?? null;
  let pbf: number | null = c.pbf[0] ?? null;
  let best = Infinity;
  const tbw0 = c.tbw[0];
  const fits = (w: number) => w > 30 && (tbw0 == null || (tbw0 > w * 0.3 && tbw0 < w * 0.8));
  // a weight that leaves no room for the water on the sheet is the wrong number
  if (weight != null && !fits(weight)) weight = c.weight.find(fits) ?? weight;
  for (const w of c.weight.slice(0, 4))
    for (const b of c.bfm.slice(0, 4)) {
      if (b >= w - 15 || (b / w) * 100 > 65) continue;
      const want = (b / w) * 100;
      const p = c.pbf.slice(0, 4).find((x) => Math.abs(x - want) < 1.2);
      const cost = (p != null ? Math.abs(p - want) : 5) + (fits(w) ? 0 : 10);
      if (cost < best) {
        best = cost;
        weight = w;
        bfm = b;
        pbf = p ?? pbf;
      }
    }
  // when reading by label did not give a weight, fat mass and fat % that agree, use the sheet's own sum
  // (a loose sum that disagrees with a sound label reading is ignored; an exact one always wins)
  const labelsAgree = best < 1.2 && weight != null && fits(weight);
  const bal0 = balance(t, lbs);
  const bal = bal0 && (bal0.exact || !labelsAgree) && (bal0.exact || weight == null || !fits(weight) || Math.abs(r1(bal0.weight) - weight) < 0.15) ? bal0 : null;
  if (bal) {
    weight = r1(bal.weight);
    bfm = r1(bal.bfm);
    pbf = bal.pbf ?? r1((bal.bfm / bal.weight) * 100);
  }
  if (weight != null && bfm != null && (bfm >= weight - 15 || (bfm / weight) * 100 > 65)) bfm = null;
  if (weight != null && pbf != null && pbf > 65) pbf = null;
  if (weight != null && bfm != null && pbf == null) pbf = r1((bfm / weight) * 100);
  if (weight != null && pbf != null && bfm == null) bfm = r1((weight * pbf) / 100);
  if (weight != null && bfm != null && pbf != null && Math.abs((bfm / weight) * 100 - pbf) > 3) pbf = r1((bfm / weight) * 100);

  const below = (list: number[], lo: number, hi: number) => (weight == null ? list[0] : list.find((v) => v > weight! * lo && v < weight! * hi)) ?? null;
  const smm = bal?.smm != null ? r1(bal.smm) : below(c.smm, 0.2, 0.7);
  const tbw = bal ? r1(bal.tbw) : below(c.tbw, 0.3, 0.8);

  let bmi = c.bmi[0] ?? null;
  const h = heightCm(t);
  if (weight != null && h) {
    const calc = r1(weight / (h / 100) ** 2);
    if (bmi == null || Math.abs(bmi - calc) > 1.5) bmi = calc;
  }

  let bmr = intAfter(t, SPECS.bmr, /^\s*k?cal/i) ?? intAfter(t, SPECS.bmr);
  // InBody's BMR is 370 + 21.6 x fat-free mass: take the printed number that matches, else work it out
  if (bal) {
    const want = Math.round(370 + 21.6 * bal.ffm);
    const hit = numbersIn(t, 0, t.length).find((n) => !n.dec && Math.abs(n.v - want) <= 4);
    if (bmr == null) bmr = hit ? hit.v : want;
  }
  const visceral = intAfter(t, SPECS.visceral) ?? (() => {
    const m = /\blevel\s*(\d{1,2})\b/i.exec(t.replace(/low\s*\d+\s*high/gi, ' '));
    return m && +m[1] >= 1 && +m[1] <= 20 ? +m[1] : null;
  })();

  const scan: ParsedScan = {
    scan_date: dateOf(t),
    weight_kg: weight,
    smm_kg: smm,
    body_fat_kg: bfm,
    pbf,
    bmi,
    bmr_kcal: bmr,
    visceral_level: visceral,
    tbw_l: tbw,
    score: score(t),
    segmental: segmental(t, lbs) ?? segmentalByShape(t, lbs),
  };
  const found = (['weight_kg', 'smm_kg', 'body_fat_kg', 'pbf', 'bmi', 'bmr_kcal', 'visceral_level', 'tbw_l', 'score'] as const).filter((k) => scan[k] != null).length;
  const looksLikeInbody = /in\s*body/i.test(t) || found >= 3;
  return { scan, found, looksLikeInbody, lbs };
}
