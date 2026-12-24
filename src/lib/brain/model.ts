// Step 2 of BBH AI on the phone: a small open AI model (Gemma 4 E2B, Apache-2.0, ~3.4 GB downloaded once)
// running on the phone through llama.rn. It does not answer from its own memory: it gets the best cards
// from Hima's library (already filled with the person's day) and rewrites them into one answer to the exact
// question, in the person's language. If the model is missing, slow or fails, the card answer is used.
//
// The native engine is NOT imported here on purpose: adding llama.rn changes the app's native fingerprint,
// so it ships only with the next App Store build, where a small file calls setEngine() at startup.

import { type Day, type Lang, makeCtx } from './core';
import { answer, type BrainReply, pick, replyLang } from './index';

/** What the native side must provide (llama.rn's context.completion fits this). */
export type Engine = {
  complete: (messages: { role: 'system' | 'user' | 'assistant'; content: string }[], maxTokens: number) => Promise<string>;
};

let engine: Engine | null = null;
export const setEngine = (e: Engine | null) => {
  engine = e;
};
export const hasModel = () => !!engine;

/** The model files (ggml-org builds on Hugging Face; the vision part is for the meal scan). */
export const MODEL_FILES = {
  text: 'https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/resolve/main/gemma-4-E2B-it-Q4_0.gguf',
  vision: 'https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/resolve/main/mmproj-gemma-4-E2B-it-Q8_0.gguf',
  approxGB: 3.4,
};

const RULES = `You are BBH AI, the coach inside the BuiltByHima app (Coach Hima's method), talking in a phone chat.
Answer the person's exact question using ONLY the coach notes given to you; they are correct and already fit this person. Do not add new numbers, foods, doses or medical claims that are not in the notes or in <today>.
Style: warm, calm, no guilt, under 110 words, plain sentences, end with one concrete next step.
If the notes say to stop training, see a doctor or call emergency services, keep that message first and clear.
Never give doses for steroids, SARMs or other drugs.`;

const LANG_RULE: Record<Lang, (female: boolean) => string> = {
  en: () => 'Reply in English.',
  ar: (f) =>
    `Reply in Modern Standard Arabic ("white Arabic"), never Egyptian or Gulf dialect. Address the person as ${f ? 'a woman (feminine forms)' : 'a man (masculine forms)'}. Gym and exercise names may stay in English. Use Western digits.`,
};

/** Answer with the on-phone model when it is there; otherwise (or on any problem) the library answer. */
export async function think(q: string, day: Day, appLang: Lang, history: { role: 'user' | 'ai'; body: string }[] = []): Promise<BrainReply> {
  const base = answer(q, day, appLang);
  if (!engine) return base;
  const cards = pick(q);
  // safety and off-topic answers are kept word for word
  if (cards[0].safety || cards[0].id === 'off_topic' || cards[0].id === 'prompt_attack') return base;
  const lang = replyLang(q, appLang);
  const c = makeCtx(q, day, lang);
  const notes = cards.map((k, i) => `Note ${i + 1} (${k.topic}): ${k.answer(c)}`).join('\n');
  const recent = history.slice(-4).map((m) => ({ role: m.role === 'ai' ? ('assistant' as const) : ('user' as const), content: m.body }));
  try {
    const out = await Promise.race([
      engine.complete(
        [
          { role: 'system', content: `${RULES}\n${LANG_RULE[lang](c.female)}` },
          ...recent,
          { role: 'user', content: `<today>${JSON.stringify(day)}</today>\n<coach_notes>\n${notes}\n</coach_notes>\n<question>${q}</question>\n${LANG_RULE[lang](c.female)}` },
        ],
        300,
      ),
      new Promise<string>((_, no) => setTimeout(() => no(new Error('slow')), 25_000)),
    ]);
    const text = out.trim();
    // a reply in the wrong script or far too short falls back to the library
    const arabic = /[\u0600-\u06FF]/.test(text);
    if (text.length < 40 || (lang === 'ar') !== arabic) return base;
    return { ...base, reply: text };
  } catch {
    return base;
  }
}
