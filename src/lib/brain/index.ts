// BBH AI, answering on the phone. answer() picks the best card from Hima's library for the question,
// fills it with the person's day, and returns the reply, up to 2 app buttons and up to 3 follow-ups.
// If the on-phone model is installed (next App Store build), it rewrites the answer from the same cards;
// see model.ts. Nothing here talks to a server.

import { type Action, type Card, type Day, type Lang, isArabic, makeCtx, rank } from './core';
import { CARDS, FALLBACK, OFF_TOPIC } from './library';

export type { Action, Day, Lang } from './core';

export type BrainReply = {
  reply: string;
  actions: Action[];
  suggestions: string[];
  /** which cards were used, best first (for tests and for the on-phone model) */
  cards: string[];
};

/** The language to answer in: the question's own script wins over the app language. */
export function replyLang(q: string, appLang: Lang): Lang {
  if (isArabic(q)) return 'ar';
  if (/[a-z]{3,}/i.test(q)) return 'en';
  return appLang;
}

export function pick(q: string): Card[] {
  const ranked = rank([...CARDS, OFF_TOPIC], q);
  if (!ranked.length) return [FALLBACK];
  const top = ranked[0];
  // a second card joins only when it is close and different (e.g. "tired AND only 20 minutes")
  const second = ranked[1] && ranked[1].score >= top.score * 0.75 && !top.card.safety ? ranked[1].card : null;
  return second ? [top.card, second] : [top.card];
}

export function answer(q: string, day: Day, appLang: Lang): BrainReply {
  const lang = replyLang(q, appLang);
  const c = makeCtx(q, day, lang);
  const cards = pick(q);
  const main = cards[0];
  const acts = (x: Card) => (typeof x.actions === 'function' ? x.actions(c) : (x.actions ?? []));
  const actions = [...new Set(cards.flatMap(acts))].slice(0, 2);
  const nexts = cards.flatMap((x) => x.next ?? []).map(([en, ar]) => (lang === 'ar' ? ar : en));
  return {
    reply: main.answer(c).replace(/\s{2,}/g, ' ').trim(),
    actions,
    suggestions: [...new Set(nexts)].slice(0, 3),
    cards: cards.map((x) => x.id),
  };
}
