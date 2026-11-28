import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { I18nManager, useColorScheme } from 'react-native';

import { Lang, StringKey, toArabicDigits, translate } from '../i18n/strings';
import { dark, light, Palette } from '../theme/tokens';

export type ThemePref = 'dark' | 'light' | 'auto';
export type Goal = 'fat' | 'muscle' | 'fit';
export type Sex = 'male' | 'female';

export type ChatMessage = {
  id: string;
  from: 'me' | 'hima';
  text?: string;
  textKey?: StringKey;
  kind?: 'text' | 'voice' | 'plan';
};

type Persisted = {
  onboarded: boolean;
  name: string;
  sex: Sex;
  goal: Goal;
  coached: boolean;
  checkinDay: number; // 0 = Saturday … 6 = Friday
  weight: number;
  height: number;
  goalWeight: number;
  themePref: ThemePref;
  lang: Lang;
  reminders: { meals: boolean; workout: boolean; water: boolean; rest: boolean };
  mealsDone: Record<string, boolean>;
  waterMl: number;
  workoutDone: boolean;
  ramadan: boolean;
  messages: ChatMessage[];
  lastCheckin?: { weight: number; bf: number };
};

const defaultMessages: ChatMessage[] = [
  { id: 'm1', from: 'me', textKey: 'coach.m1' },
  { id: 'm2', from: 'hima', textKey: 'coach.m2' },
  { id: 'm3', from: 'hima', kind: 'voice' },
  { id: 'm4', from: 'hima', kind: 'plan' },
];

function deviceLang(): Lang {
  try {
    return getLocales()[0]?.languageCode === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

const defaults: Persisted = {
  onboarded: false,
  name: 'Sara',
  sex: 'female',
  goal: 'muscle',
  coached: true,
  checkinDay: 1,
  weight: 81.8,
  height: 168,
  goalWeight: 78,
  themePref: 'auto',
  lang: deviceLang(),
  reminders: { meals: true, workout: true, water: true, rest: false },
  mealsDone: { b: true, l: true, s: true },
  waterMl: 2100,
  workoutDone: false,
  ramadan: false,
  messages: defaultMessages,
};

const KEY = 'bbh:v1';

// Is the phone itself laying things out right-to-left? (false on web)
const nativeRTL: boolean = I18nManager.getConstants?.().isRTL ?? I18nManager.isRTL ?? false;

type Ctx = Persisted & {
  hydrated: boolean;
  t: (key: StringKey, vars?: Record<string, string | number>) => string;
  /** Format a number/string for the current language (Arabic digits in Arabic). */
  n: (v: string | number) => string;
  c: Palette;
  isDark: boolean;
  rtl: boolean;
  /** true when we must flip rows ourselves (app language direction differs from the native layout direction). */
  flip: boolean;
  set: (patch: Partial<Persisted>) => void;
  reset: () => void;
  toast: string | null;
  showToast: (msg: string) => void;
};

const AppContext = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Persisted>(defaults);
  const [hydrated, setHydrated] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheme = useColorScheme();

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setState({ ...defaults, ...JSON.parse(raw) });
      })
      .catch(() => {})
      .finally(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (hydrated) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, hydrated]);

  const set = useCallback((patch: Partial<Persisted>) => setState((s) => ({ ...s, ...patch })), []);
  const reset = useCallback(
    () => setState((s) => ({ ...defaults, themePref: s.themePref, lang: s.lang })),
    [],
  );

  const showToast = useCallback((msg: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const value = useMemo<Ctx>(() => {
    const isDark = state.themePref === 'auto' ? scheme !== 'light' : state.themePref === 'dark';
    const rtl = state.lang === 'ar';
    return {
      ...state,
      hydrated,
      t: (key, vars) => translate(state.lang, key, vars),
      n: (v) => {
        if (state.lang !== 'ar') return String(v);
        const s = toArabicDigits(String(v));
        // keep a leading minus on the left of the number in right-to-left text
        return s.startsWith('-') ? `\u200E${s}` : s;
      },
      c: isDark ? dark : light,
      isDark,
      rtl,
      flip: rtl !== nativeRTL,
      set,
      reset,
      toast,
      showToast,
    };
  }, [state, hydrated, scheme, set, reset, toast, showToast]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

/** Layout helpers that follow the app language (Arabic = right to left). */
export function useDir() {
  const { flip, rtl } = useApp();
  return {
    rtl,
    row: (flip ? 'row-reverse' : 'row') as 'row' | 'row-reverse',
    // textAlign 'left'/'right' follow the native direction, so we flip them too
    start: (flip ? 'right' : 'left') as 'left' | 'right',
    end: (flip ? 'left' : 'right') as 'left' | 'right',
    alignStart: (flip ? 'flex-end' : 'flex-start') as 'flex-start' | 'flex-end',
    alignEnd: (flip ? 'flex-start' : 'flex-end') as 'flex-start' | 'flex-end',
    /** mirror icons like back arrows and chevrons */
    mirror: rtl ? [{ scaleX: -1 }] : [],
  };
}
