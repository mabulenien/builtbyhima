// Smart search for the food and exercise lists.
// It finds what the person means, not only the exact words: typos ("chiken"), Arabic or English,
// other names ("skull crusher"), and ideas ("protein", "chest").

/** Same letters whatever the spelling: lower case, no Arabic marks, one form of alef / ya / ta marbuta. */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ً-ْٰـ]/g, '') // tashkeel and tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^a-z0-9ء-ي]+/g, ' ')
    .trim();
}

/** How many single-letter mistakes apart two words are (swapped letters count as one). Stops early past `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

/** Arabic letters people mix up (after norm(), alef / ta marbuta / alef maqsura are already one letter). */
const SIMILAR: Record<string, string> = { ض: 'ظ', ظ: 'ض', د: 'ذ', ذ: 'د', ه: 'ة', ة: 'ه', ي: 'ى', ى: 'ي', ا: 'أ', أ: 'ا', إ: 'ا', آ: 'ا' };

/** Two 3-letter Arabic words that differ by one look-alike letter ("ضهر" / "ظهر"). */
function similar3(q: string, w: string): boolean {
  if (q.length !== 3 || w.length !== 3 || !/[ء-ي]/.test(q)) return false;
  let diff = 0;
  for (let i = 0; i < 3; i++) {
    if (q[i] === w[i]) continue;
    if (SIMILAR[q[i]] !== w[i]) return false;
    diff++;
  }
  return diff === 1;
}

/** How well one typed word matches one word of an item (0 = not at all). */
function wordScore(q: string, w: string): number {
  if (w === q) return 100;
  if (w.startsWith(q)) return 80 - Math.min(20, w.length - q.length);
  if (q.length >= 3 && w.includes(q)) return 55;
  // short Arabic words: one look-alike letter (ض/ظ, د/ذ…)
  if (similar3(q, w)) return 45;
  if (w.length > 3 && similar3(q, w.slice(0, 3))) return 35;
  // typos: one mistake from 4 letters, two from 7
  // (the first letter has to be right: people rarely miss it, and it keeps "rice" away from "ice")
  const max = q.length >= 7 ? 2 : q.length >= 4 ? 1 : 0;
  if (max && q[0] === w[0]) {
    if (distance(q, w, max) <= max) return 45;
    // typo in the first part of a longer word ("chiken" -> "chicken breast")
    if (w.length > q.length && distance(q, w.slice(0, q.length), max) <= max) return 35;
  }
  return 0;
}

export type Indexed<T> = { item: T; name: string[]; extra: string[]; primary: string[]; bonus: number };

/**
 * Prepare a list once. `name` = what the item is called; `extra` = other names, groups and ideas it should be found by.
 * In `extra`, "^word" marks the word the item is first known by (typing exactly that ranks it first: "عيش" -> bread),
 * and "a_b" keeps a compound name together ("عيش_الغراب" = mushrooms, so "عيش" alone ranks it lower).
 */
export function index<T>(items: T[], name: (x: T) => string, extra: (x: T) => string, bonus?: (x: T) => number): Indexed<T>[] {
  return items.map((item) => {
    const tokens = extra(item).split(/\s+/).filter(Boolean);
    const primary = tokens.filter((t) => t.startsWith('^')).map((t) => norm(t.slice(1)));
    const words = tokens.flatMap((t) => norm(t.replace(/^\^/, '').replace(/_/g, '')).split(' ')).filter(Boolean);
    return { item, name: norm(name(item)).split(' ').filter(Boolean), extra: words, primary, bonus: bonus?.(item) ?? 0 };
  });
}

/** Best matches first. Every typed word has to match; if nothing matches them all ("chicken rice"), any word will do. */
export function search<T>(list: Indexed<T>[], query: string, limit = 40): T[] {
  const words = norm(query).split(' ').filter(Boolean);
  if (!words.length) return list.slice(0, limit).map((x) => x.item);
  const all: { item: T; score: number }[] = [];
  const some: { item: T; score: number }[] = [];
  for (const x of list) {
    let total = 0;
    let matched = 0;
    for (const q of words) {
      let best = 0;
      for (const w of x.name) {
        const sc = wordScore(q, w);
        if (sc) best = Math.max(best, sc + 10); // a hit in the name counts a little more
      }
      for (const w of x.extra) best = Math.max(best, wordScore(q, w));
      // the item's main name ("egg" -> whole egg, not egg white; "فول" -> foul medames, not peanuts)
      if (x.primary.includes(q)) best = Math.max(best, 100) + 25;
      // the first word of the name is what the item is (head noun): rank it above names that only contain the word later
      else if (best >= 100 && x.name[0] === q) best += 5;
      if (best) matched++;
      total += best;
    }
    if (!matched) continue;
    const score = total + x.bonus - x.name.length * 0.5; // shorter names first on a tie
    (matched === words.length ? all : some).push({ item: x.item, score });
  }
  return (all.length ? all : some)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((h) => h.item);
}
