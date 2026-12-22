import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, I18nManager, useColorScheme } from 'react-native';

import { ramadanKey } from '../data/ramadan';
import { Lang, StringKey, translate } from '../i18n/strings';
import type { Food } from '../data/foods';
import { dark, light, Palette } from '../theme/tokens';
import { isPreview, openPlans, USE_KEYS } from './preview';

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
  /** the person set their own water goal (otherwise it follows their weight and goal) */
  waterManual?: boolean;
  /** Comeback mode after a break: lighter weights (80%) until `until` (yyyy-mm-dd) */
  comeback?: { start: string; until: string; away: number };
  /** abs done today instead of their own day (missed yesterday): today's date and the day they come from */
  absAdd?: { date: string; from: string };
  /** "Make it up": slips the person reported and the make-up picked for the next day (last 30) */
  makeups?: import('../data/makeup').MakeUp[];
  /** the last trained date a comeback was already offered for (shown once per break) */
  comebackFor?: string;
  /** days the program week was paused for breaks (Coach yourself) */
  pausedDays?: number;
  /** the person's avatar: 'm01'...'f10', or 'photo' (their own picture at avatarPhoto) */
  avatar?: string;
  /** local file of their own avatar photo */
  avatarPhoto?: string;
  /** the avatar already sent to the community (so it is sent once) */
  avatarSent?: string;
  /** the avatar already saved to the person's profile ('<user id>:<choice>'), so the coach and chat can show it */
  avatarSaved?: string;
  /** closed the Home 'Add your picture' card (they can still add one in Profile) */
  pictureLater?: boolean;
  /** longest run of training days so far */
  bestStreak?: number;
  /** days (YYYY-MM-DD) the Home ring reached 100%, the last 60 (counts full days in a row) */
  fullDays?: string[];
  /** the day the full-day message went out (a phone notification, or Hima's chat message) */
  dayDoneSent?: string;
  /** how many full-day notifications were shown (each one a new line) */
  fullK?: number;
  /** self-coached users: the program they are running */
  program: string;
  workoutDone: boolean;
  /** the day (YYYY-MM-DD) the person pressed Finish on a workout: until then a started workout shows
   * "Continue (n/N)", not "done", even after the first ticked set */
  workoutFinished?: string;
  /** cardio: the machine the user picked, minutes done and whether today's is logged */
  cardioMachine: CardioMachine;
  cardioMin?: number;
  cardioDone: boolean;
  /** Fasting mode turned on by the person (outside Ramadan). */
  ramadan: boolean;
  /** The Ramadan (its start date) in which the person turned Ramadan mode off. */
  ramadanOff?: string;
  messages: ChatMessage[];
  lastCheckin?: { weight: number; bf: number };
  /** the food day today's meal and water ticks belong to (YYYY-MM-DD, see foodDay(): noon to noon in Ramadan) */
  day: string;
  /** the calendar day the workout and cardio ticks belong to (YYYY-MM-DD) */
  trainDay?: string;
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
  /** the first-open tour was seen (or skipped) on this phone */
  toured?: boolean;
  /** accounts (user ids) that were shown their tour on this phone (Dec 19: the tour is once per account, not per phone) */
  touredBy?: string[];
  /** looking around the app with sample data, no account and no package yet */
  preview?: boolean;
  /** sent from the plans page to make an account: show the plans page again once signed in */
  plansNext?: boolean;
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
const pad2 = (v: number) => String(v).padStart(2, '0');
const ymdOf = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** In Ramadan the food day runs noon to noon, so Iftar, Taraweeh, the late meal and Suhoor are one day. */
export const RAMADAN_DAY_START_HOUR = 12;

/**
 * The date that today's meal and water ticks belong to ("YYYY-MM-DD").
 * Normal days start at midnight. In Ramadan mode the day starts at 12:00 noon: before noon still counts as the
 * day before, so the night's Suhoor and water are not split from that evening's Iftar.
 * Use this everywhere food / water "today" is needed.
 */
export function foodDay(ramadan: boolean, now: Date = new Date()): string {
  const d = new Date(now);
  if (ramadan && d.getHours() < RAMADAN_DAY_START_HOUR) d.setDate(d.getDate() - 1);
  return ymdOf(d);
}

/** The start of the current food day (midnight, or noon in Ramadan), as a Date. */
export function foodDayStart(ramadan: boolean, now: Date = new Date()): Date {
  const d = new Date(now);
  if (ramadan && d.getHours() < RAMADAN_DAY_START_HOUR) d.setDate(d.getDate() - 1);
  d.setHours(ramadan ? RAMADAN_DAY_START_HOUR : 0, 0, 0, 0);
  return d;
}

/** Training ticks (workout, cardio) always follow the calendar day. */
const calendarDay = () => ymdOf(new Date());

/** Is fasting mode on now: on by itself during Ramadan (unless turned off for this Ramadan), else the person's switch. */
export function fastingOn(s: { ramadan: boolean; ramadanOff?: string }, now: Date = new Date()): boolean {
  const rk = ramadanKey(now);
  return rk ? s.ramadanOff !== rk : !!s.ramadan;
}

const FOOD_RESET = { mealsDone: {}, mealSwap: {}, mealAte: {}, snaps: [], waterLog: [] } as const;
const TRAIN_RESET = { workoutDone: false, cardioDone: false, cardioMin: undefined } as const;

/** Clear what belongs to a finished day: food/water on the food day, training on the calendar day. */
function rollDay(prev: Persisted): Persisted {
  const fd = foodDay(fastingOn(prev));
  const cd = calendarDay();
  // saved by an older version (day was new Date().toDateString()): today's ticks stay
  const s = prev.day === new Date().toDateString() ? { ...prev, day: fd, trainDay: prev.trainDay ?? cd } : prev;
  // a food day only moves forward: turning Ramadan mode on in the morning must not wipe today's ticks
  const foodNew = s.day !== fd && !(/^\d{4}-\d\d-\d\d$/.test(s.day) && s.day > fd);
  const trainNew = s.trainDay !== cd;
  if (!foodNew && !trainNew) return s;
  return {
    ...s,
    ...(foodNew ? { ...FOOD_RESET, day: fd } : {}),
    ...(trainNew ? { ...TRAIN_RESET, trainDay: cd } : {}),
  } as Persisted;
}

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
  /** It is the month of Ramadan now (the switch is called Ramadan mode, and is on by itself). */
  ramadanMonth: boolean;
  /** Turn fasting / Ramadan mode on or off. */
  setFasting: (on: boolean) => void;
};

const AppContext = createContext<Ctx | null>(null);

/** Only what drawing needs (colours, language, direction, words). It changes only when the language or theme
 * changes, so text, rows and cards no longer redraw on every tap anywhere in the app (Dec 22 smoothness fix). */
export type UI = Pick<Ctx, 'c' | 'isDark' | 'rtl' | 'flip' | 'lang' | 't' | 'n'>;
const UIContext = createContext<UI | null>(null);
/** The toast lives on its own: showing and hiding it no longer redraws the whole app. */
const ToastContext = createContext<string | null>(null);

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
          setState(rollDay(saved));
        } else setState((s) => ({ ...s, day: foodDay(fastingOn(s)), trainDay: calendarDay() }));
      })
      .catch(() => {})
      .finally(() => setHydrated(true));
  }, []);

  // Saved a moment after the last change (not on every tap: the whole state is written each time), and at once
  // when the app goes to the background (Dec 22 smoothness fix).
  const latest = useRef(state);
  latest.current = state;
  const saveT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(() => {
    if (saveT.current) clearTimeout(saveT.current);
    saveT.current = null;
    AsyncStorage.setItem(KEY, JSON.stringify(latest.current)).catch(() => {});
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    if (saveT.current) clearTimeout(saveT.current);
    saveT.current = setTimeout(flush, 400);
  }, [state, hydrated, flush]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active' && hydrated && saveT.current) flush();
    });
    return () => sub.remove();
  }, [hydrated, flush]);

  // coming back to the app on a new day clears yesterday's ticks (and so does the app staying open past the day's start)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return;
      setState(rollDay);
    });
    const timer = setInterval(() => setState(rollDay), 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  const set = useCallback((patch: Partial<Persisted>) => {
    // looking around before paying: using a feature opens the plans page, nothing is saved
    if (isPreview() && Object.keys(patch).some((k) => USE_KEYS.has(k))) return openPlans();
    setState((s) => ({ ...s, ...patch }));
  }, []);
  const reset = useCallback(
    // the tour is once per phone: it is not shown again after a sign-out
    () => setState((s) => ({ ...defaults, themePref: s.themePref, lang: s.lang, toured: s.toured, touredBy: s.touredBy })),
    [],
  );

  const showToast = useCallback((msg: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const setFasting = useCallback((on: boolean) => {
    const rk = ramadanKey();
    setState((s) => (rk ? { ...s, ramadanOff: on ? undefined : rk } : { ...s, ramadan: on }));
  }, []);

  const ui = useMemo<UI>(() => {
    const isDark = state.themePref === 'auto' ? scheme !== 'light' : state.themePref === 'dark';
    const rtl = state.lang === 'ar';
    return {
      c: isDark ? dark : light,
      isDark,
      rtl,
      flip: rtl !== nativeRTL,
      lang: state.lang,
      t: (key, vars) => translate(state.lang, key, vars),
      n: (v) => {
        // numbers are always 123; in Arabic keep a leading minus on the left of the number
        const s = String(v);
        return state.lang === 'ar' && s.startsWith('-') ? `\u200E${s}` : s;
      },
    };
  }, [state.lang, state.themePref, scheme]);

  const value = useMemo<Ctx>(() => {
    return {
      ...state,
      // everywhere in the app "ramadan" means: fasting meals and the noon-to-noon food day are on now
      ramadan: fastingOn(state),
      ramadanMonth: !!ramadanKey(),
      setFasting,
      hydrated,
      waterMl: state.waterLog.reduce((sum, e) => sum + e.ml, 0),
      ...ui,
      set,
      reset,
      toast: null,
      showToast,
    };
  }, [state, hydrated, ui, set, reset, showToast, setFasting]);

  return (
    <UIContext.Provider value={ui}>
      <ToastContext.Provider value={toast}>
        <AppContext.Provider value={value}>{children}</AppContext.Provider>
      </ToastContext.Provider>
    </UIContext.Provider>
  );
}

/** Colours, language, direction and words only (see UI). Use it in anything that only draws. */
export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used inside AppProvider');
  return ctx;
}

/** The message in the toast now (null = none). */
export function useToast() {
  return useContext(ToastContext);
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

/** Layout helpers that follow the app language (Arabic = right to left). */
export function useDir() {
  const { flip, rtl } = useUI();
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
