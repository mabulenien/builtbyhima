import { useCallback } from 'react';

import { useApp } from '../state/app';

/** A screen's own words: { key: [English, Arabic] }. {x}, {y} are filled in. */
export type Words = Record<string, readonly [string, string]>;

export function useL<T extends Words>(words: T) {
  const { lang } = useApp();
  return useCallback(
    (k: keyof T, vars?: Record<string, string | number>) => {
      let s: string = words[k][lang === 'ar' ? 1 : 0];
      if (vars) for (const [v, val] of Object.entries(vars)) s = s.split(`{${v}}`).join(String(val));
      return s;
    },
    [words, lang],
  );
}
