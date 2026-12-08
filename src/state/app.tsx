import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, I18nManager, useColorScheme } from 'react-native';

import { Lang, StringKey, translate } from '../i18n/strings';
import type { Food } from '../data/foods';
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
  reminders: { meals: boolean; workout: boolean; water: boolean; rest: boolean; checkin?: boolean; motivation?: boolean };
  mealsDone: Record<string, boolean>;
  /** today's water entries, newest last */
  waterLog: WaterEntry[];
  /** daily water goal in ml */
  waterGoal: number;
  /** self-coached users: the program they are running */
  program: string;
  workoutDone: boolean;
  /** cardio: the machine the user picked, minutes done and whether today's is logged */
  cardioMachine: CardioMachine;
  cardioMin?: number;
  cardioDone: boolean;
  ramadan: boolean;
  messages: ChatMessage[];
  lastCheckin?: { weight: number; bf: number };
  /** the date today's ticks (meals, water, workout, cardio) belong to */
  day: string;
  /** self-coached: age, asked once for the calorie suggestion */
  age: number;
  /** ask for Face ID / fingerprint when the app opens */
  lock: boolean;
  /** self-coached: foods the person added themselves */
  myFoods: Food[];
  /** food ids picked lately, newest first (shown before searching) */
  recentFoods: string[];
  /** this login is the coach (remembered so the app opens on the right side straight away) */
  isCoach: boolean;
  /** the coach is on the dashboard (true) or looking at the app like a client (false) */
  coachMode: boolean;
  /** the dashboard shows sample clients */
  coachDemo: boolean;
  /** today's meal swaps: meal id -> index of the alternative picked (resets every day) */
  mealSwap: Record<string, number>;
  /** today's "I ate something else": meal id -> foods and amounts eaten instead (resets every day) */
  mealAte?: Record<string, { id: string; qty: number }[]>;
  /** weekly grocery list: ticked items and the person's own items */
  grocery: { week: string; done: Record<string, boolean>; mine: { id: string; name: string }[] };
  /** photos of meals taken today ("Snap a meal"), local files */
  snaps: { id: string; uri: string; at: string }[];
  /** daily "A word from Hima": planned message per date and every message already used (never repeated) */
  motiv: { plan: Record<string, string>; used: string[] };
  /** where the person is in the plan: slot i is today's workout (set on date d, for the plan that started on start) */
  planPos?: { i: number; d: string; start: string };
};

export type CardioMachine = 'treadmill' | 'stair' | 'elliptical' | 'bike';
export type WaterEntry = { id: string; ml: number; at: string };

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
  name: '',
  sex: 'female',
  goal: 'muscle',
  coached: true,
  checkinDay: 1,
  weight: 81.8,
  height: 168,
  goalWeight: 78,
  themePref: 'auto',
  lang: deviceLang(),
  reminders: { meals: true, workout: true, water: true, rest: false, checkin: true },
  mealsDone: {},
  waterLog: [],
  day: '',
  waterGoal: 3000,
  program: 'p1',
  workoutDone: false,
  cardioMachine: 'treadmill',
  cardioDone: false,
  ramadan: false,
  messages: defaultMessages,
  age: 0,
  lock: false,
  myFoods: [],
  recentFoods: [],
  isCoach: false,
  coachMode: true,
  coachDemo: false,
  mealSwap: {},
  grocery: { week: '', done: {}, mine: [] },
  snaps: [],
  motiv: { plan: {}, used: [] },
};

const KEY = 'bbh:v1';
const todayKey = () => new Date().toDateString();

// Is the phone itself laying things out right-to-left? (false on web)
const nativeRTL: boolean = I18nManager.getConstants?.().isRTL ?? I18nManager.isRTL ?? false;

type Ctx = Persisted & {
  /** total water logged today, in ml */
  waterMl: number;
  hydrated: boolean;
  t: (key: StringKey, vars?: Record<string, string | number>) => string;
  /** Format a number for display (always 123 digits). */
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
        if (raw) {
          const saved = { ...defaults, ...JSON.parse(raw) } as Persisted;
          // a new day starts with nothing ticked
          if (saved.day !== todayKey()) Object.assign(saved, { day: todayKey(), mealsDone: {}, mealSwap: {}, mealAte: {}, snaps: [], waterLog: [], workoutDone: false, cardioDone: false, cardioMin: undefined });
          setState(saved);
        } else setState((s) => ({ ...s, day: todayKey() }));
      })
      .catch(() => {})
      .finally(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (hydrated) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, hydrated]);

  // coming back to the app on a new day clears yesterday's ticks
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return;
      setState((s) =>
        s.day === todayKey() ? s : { ...s, day: todayKey(), mealsDone: {}, mealSwap: {}, mealAte: {}, snaps: [], waterLog: [], workoutDone: false, cardioDone: false, cardioMin: undefined },
      );
    });
    return () => sub.remove();
  }, []);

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
      waterMl: state.waterLog.reduce((sum, e) => sum + e.ml, 0),
      n: (v) => {
        // numbers are always 123; in Arabic keep a leading minus on the left of the number
        const s = String(v);
        return state.lang === 'ar' && s.startsWith('-') ? `\u200E${s}` : s;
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
