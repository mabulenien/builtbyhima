import { motivationAR, motivationEN, type MotivationCat } from './motivation';

// Picks the daily "A word from Hima" message. Every client walks through the 1000 messages
// without repeats: what was planned is remembered (plan: date -> message id), and what was used
// is never picked again until the whole group has been seen.

export type MotivState = { plan: Record<string, string>; used: string[] };

const ymd = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

// lines in the coach's own voice; people coaching themselves don't get these
const COACH_EN = /\b(Hima|coach|I|I'm|I'd|I'll|I've|me|my)\b/;
const COACH_AR = /هيما|مدرب|أنا |لست غاضبًا|أعرفك|أؤمن ب|أراك|أريدك|راسلني|أخبرني|أرى |أقرأ /;

export function messageText(id: string | undefined, lang: 'en' | 'ar'): string | undefined {
  if (!id) return undefined;
  const [l, cat, idx] = id.split(':');
  if (l !== lang) return undefined;
  const set = lang === 'ar' ? motivationAR : motivationEN;
  return set[cat as MotivationCat]?.[Number(idx)];
}

export type DayInfo = { date: Date; rest: boolean; checkin: boolean; missed: boolean };

function catFor(day: DayInfo, i: number, ramadan: boolean, coached: boolean): MotivationCat {
  if (day.missed) return 'x';
  if (coached && day.checkin) return 'c';
  if (ramadan && i % 2 === 0) return 'd';
  if (day.rest) return 'r';
  const doy = Math.floor(day.date.getTime() / 86400000);
  // the morning word: often the "get up, lazy morning" kind
  const turn: MotivationCat[] = coached ? ['l', 'h', 'm', 'l', 's', 'i', 'h', 'm', 'l'] : ['l', 'm', 'l', 's', 'i', 'm', 'l'];
  return turn[doy % turn.length];
}

/** The day's moments after the morning word: [slot, hour, minute, kind].
 * Midday food, before training (or a mindset word on rest days), the evening craving hour
 * (or "eat enough" when building muscle), and a calm word before sleep. Ramadan: before iftar and after taraweeh. */
export function daySlots(day: DayInfo, ramadan: boolean, coached: boolean, goal: string): [number, number, number, MotivationCat][] {
  const evening: MotivationCat = goal === 'muscle' ? 'g' : 'n';
  if (ramadan) return [[2, 17, 0, 'd'], [3, 23, 0, evening]];
  const doy = Math.floor(day.date.getTime() / 86400000);
  const night: MotivationCat[] = coached ? ['r', 's', 'h', 'i', 'r'] : ['r', 's', 'i', 'r', 's'];
  return [
    [1, 13, 0, 'f'],
    [2, 17, 30, day.rest ? 'i' : 'w'],
    [3, 21, 0, evening],
    [4, 22, 45, night[doy % night.length]],
  ];
}

/** Fills the plan for the given days (the morning word plus the day's other moments). Returns null when nothing changed. */
export function planMotivation(
  st: MotivState,
  days: DayInfo[],
  lang: 'en' | 'ar',
  ramadan: boolean,
  coached: boolean,
  goal = 'fat',
): MotivState | null {
  const plan = { ...st.plan };
  let used = [...st.used];
  let changed = false;
  const set = lang === 'ar' ? motivationAR : motivationEN;
  const coachRe = lang === 'ar' ? COACH_AR : COACH_EN;
  const pick = (key: string, cat0: MotivationCat) => {
    let cat = cat0;
    if (!coached && (cat === 'h' || cat === 'c')) cat = 'i';
    const lines = set[cat];
    // check-in day lines only (some talk about "tomorrow")
    const ok = (k: number) =>
      (coached || !coachRe.test(lines[k])) && !(cat === 'c' && /tomorrow|غدًا/i.test(lines[k]));
    let free = lines.map((_, k) => k).filter((k) => ok(k) && !used.includes(`${lang}:${cat}:${k}`));
    if (!free.length) {
      // the whole group was seen: start it again
      used = used.filter((u) => !u.startsWith(`${lang}:${cat}:`));
      free = lines.map((_, k) => k).filter(ok);
    }
    const k = free[Math.floor(Math.random() * free.length)];
    const id = `${lang}:${cat}:${k}`;
    plan[key] = id;
    used.push(id);
    changed = true;
  };
  days.forEach((day, i) => {
    const key = `${lang}:${ymd(day.date)}`;
    // today's word changes to a "welcome back" one if a missed day shows up, otherwise it stays
    const had = plan[key];
    if (!(had && !(day.missed && had.split(':')[1] !== 'x'))) pick(key, catFor(day, i, ramadan, coached));
    for (const [slot, , , cat] of daySlots(day, ramadan, coached, goal)) {
      const k2 = `${key}:${slot}`;
      // planned for another kind (goal or Ramadan changed): pick again
      if (plan[k2]?.split(':')[1] === (coached || (cat !== 'h' && cat !== 'c') ? cat : 'i')) continue;
      pick(k2, cat);
    }
  });
  if (!changed) return null;
  // keep only the last 30 days of the plan
  const cut = Date.now() - 30 * 86400000;
  for (const k of Object.keys(plan)) {
    const [, d] = k.split(':');
    const [y, m, dd] = d.split('-').map(Number);
    if (new Date(y, m - 1, dd).getTime() < cut) delete plan[k];
  }
  return { plan, used };
}

export const motivKey = (lang: 'en' | 'ar', d: Date, slot?: number) => `${lang}:${ymd(d)}${slot ? `:${slot}` : ''}`;

/** A quote to share with other people: no coach voice, short enough for a story. Different each time. */
export function shareQuote(lang: 'en' | 'ar', not?: string): string {
  const set = lang === 'ar' ? motivationAR : motivationEN;
  const re = lang === 'ar' ? COACH_AR : COACH_EN;
  const pool = [...set.i, ...set.m, ...set.s].filter((q) => q.length <= 90 && !re.test(q) && q !== not && !/\?|\byou\b.*\byour coach\b/i.test(q));
  return pool[Math.floor(Math.random() * pool.length)];
}
