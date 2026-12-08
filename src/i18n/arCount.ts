// Arabic counted nouns (Modern Standard Arabic, Western digits).
// 1: "يوم واحد" · 2: "يومان" (no number) · 3–10: "3 أيام" · 11–99: "11 يومًا" · 100, 200…: "100 يوم".
// Each form is the whole phrase; "{n}" is replaced with the number.

export type ArForms = {
  /** 1 (and any non-whole amount): e.g. "وجبة واحدة" / "{n} وجبة" */
  one: string;
  /** 2: the dual, e.g. "وجبتان" */
  two: string;
  /** 3–10: plural, e.g. "{n} وجبات" */
  few: string;
  /** 11–99: singular accusative, e.g. "{n} وجبةً" / "{n} يومًا" */
  many: string;
  /** 100, 101, 102, 200…: singular genitive, e.g. "{n} يوم" (defaults to `many`) */
  hundred?: string;
};

/** Which Arabic form a number takes. */
export function arForm(count: number): keyof ArForms {
  if (!Number.isInteger(count)) return 'one';
  const c = Math.abs(count);
  if (c === 1) return 'one';
  if (c === 2) return 'two';
  const r = c % 100;
  if (c > 100 && r >= 3 && r <= 10) return 'few';
  if (c > 100 && r >= 11) return 'many';
  if (c >= 100) return 'hundred';
  if (c >= 3 && c <= 10) return 'few';
  return 'many'; // 11–99 (and 0)
}

/** The phrase for `count` in the right Arabic form. `fmt` formats the number (default: as is). */
export function arCount(count: number, forms: ArForms, fmt: (v: number) => string = String): string {
  const k = arForm(count);
  const s = (k === 'hundred' ? (forms.hundred ?? forms.many) : forms[k]) ?? forms.many;
  return s.replace('{n}', fmt(count));
}

/** English: "1 egg" / "3 eggs". */
export function enCount(count: number, one: string, other: string, fmt: (v: number) => string = String): string {
  return `${fmt(count)} ${count === 1 ? one : other}`;
}
