// Real data from the backend: the login, the client's profile, their own copy of
// the workout and meal plans, check-ins with photos and the sets they logged.
// Until someone signs in (and while offline) the app shows the built-in plans.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { shrinkPhoto } from '../lib/shrink';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { sendNotesToWatch, sendWeekToWatch } from '../../modules/watch-bridge';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { claimThisDevice, checkThisDevice } from '../lib/device';
import { forgetPushToken } from '../components/PushToken';
import { callFunction, supabase } from '../lib/supabase';
import { week as builtInWeek, type Exercise, type PlanDay } from '../data/plan';
import { fastingMeals } from '../data/ramadan';
import { mealPlan as builtInMeals, mealsFor, type Meal, type MealDish } from '../data/sample';
import { foodDayStart, Goal, Sex, useApp } from './app';
import { waterFor } from '../data/calories';
import { rememberLogin } from '../lib/lastLogin';
import { CARDIO_EXTRA, cutPlan, makeUpOn } from '../data/makeup';
import { openPlans } from './preview';

export type MealPlan = { kcal: number; protein: number; carbs: number; fat: number; water: number; meals: Meal[] };

export type Profile = {
  id: string;
  email: string | null;
  role: 'client' | 'coach';
  coach_id: string | null;
  full_name: string;
  sex: Sex | null;
  goal: Goal | null;
  coached: boolean;
  checkin_day: number | null;
  height_cm: number | null;
  start_weight_kg: number | null;
  goal_weight_kg: number | null;
  lang: 'en' | 'ar';
  package_name: string | null;
  package_weeks: number | null;
  package_start: string | null;
  onboarded: boolean;
  // settings kept on the server; plan_pos = today's place in the plan, so it survives sign-out and a new phone
  health_sync?: { plan_pos?: { i: number; d: string; start: string } } & Record<string, unknown>;
  /** free access given by the coach, last day included ('YYYY-MM-DD'); null = off, 2099-12-31 = no end */
  free_until?: string | null;
  /** men on 1-on-1 only: Hima may see the progress photos (off by default; women: always private) */
  share_photos?: boolean;
  created_at: string;
};

/** Free access from the coach still running today (Coach-yourself level). */
export function freeActive(freeUntil: string | null | undefined, now = new Date()): boolean {
  if (!freeUntil) return false;
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return freeUntil.slice(0, 10) >= today;
}

export type Checkin = {
  id: string;
  checkin_date: string;
  weight_kg: number;
  waist_cm: number | null;
  neck_cm: number | null;
  hips_cm: number | null;
  body_fat_pct: number | null;
  photo_front: string | null;
  photo_side: string | null;
  photo_back: string | null;
  coach_reply: string | null;
};

export type PhotoPos = 'front' | 'side' | 'back';
export type NewCheckin = {
  weight_kg: number;
  waist_cm: number;
  neck_cm: number;
  hips_cm: number | null;
  body_fat_pct: number;
  energy: number;
  sleep: number;
  hunger: number;
  stress: number;
};

type SetDone = { set_no: number; kg: number; reps: number };
/** Latest logged sets per exercise id. */
type History = Record<string, { kg: number; reps: number }[]>;
/** sets ticked today, per exercise, so a screen opened again shows them done */
type TodaySets = { date: string; sets: Record<string, SetDone[]>; dayId?: string };

type Sub = { kind: 'self' | 'hima'; expires_at: string | null; revoked_at: string | null; auto_renew?: boolean | null };

/** what this person may use: the coach; an active 1-on-1 package; an active Coach yourself subscription (or its free week);
 *  'pending' = picked Hima but no package yet (or it ended); 'none' = nothing active */
export type Access = 'loading' | 'coach' | 'hima' | 'self' | 'pending' | 'none';
/** days a finished package still works, so a late renewal doesn't cut the client off */
const GRACE_DAYS = 3;

type Best = Record<string, { kg: number; reps: number }>;
/** the better of two top sets: heavier, or as heavy with more reps */
const better = (a: { kg: number; reps: number } | undefined, b: { kg: number; reps: number }) => (!a || b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a);
type Cached = { best?: Best; subs?: Sub[]; startDate: string; days: PlanDay[]; meals: MealPlan; checkins: Checkin[]; history: History; profile: Profile | null; trained: string[]; noWorkout?: boolean; noMeals?: boolean; today?: TodaySets; lastDay?: Record<string, string>; lastWorkout?: { date: string; dayId: string } };

type Ctx = {
  access: Access;
  /** looking around before paying (after the tour): sample data, and using anything opens the plans page */
  preview: boolean;
  /** which package the plans page opens on from the preview */
  previewTab: 'self' | 'hima';
  /** this account ever had a package, a subscription or free access (an ended one is locked, not a preview) */
  everPaid: boolean;
  /** the saved login has been checked */
  authReady: boolean;
  session: Session | null;
  profile: Profile | null;
  /** the 7-day plan, turned so that [0] is today */
  week: PlanDay[];
  todayWorkout: PlanDay;
  meals: MealPlan;
  /** a coached client whose coach has not sent the workout / meal plan yet (the sample is not shown as theirs) */
  workoutWaiting: boolean;
  mealsWaiting: boolean;
  /** oldest first */
  checkins: Checkin[];
  /** an Apple subscription on this account will renew: deleting the account alone does not stop the payments */
  appleRenews: boolean;
  /** a running 1-on-1 package paid to Hima directly (no Apple subscription): deleting ends it */
  paidDirect: boolean;
  /** this account ever had a Coach yourself subscription (so its free week is used, whatever the Apple ID says) */
  hadSelf: boolean;
  /** Coach yourself: the day progress was started over (null = never) */
  restartAt: string | null;
  /** start weight then every check-in, oldest first (at least 2 points) */
  weights: number[];
  /** training days in a row (rest days in the plan don't break it) */
  streak: number;
  /** training days missed since the last training, today not counted (null: never trained) */
  missedNow: number | null;
  /** training days in a row since a break, today included (0: today not trained, or no break before) */
  backRun: number;
  /** training days missed in that break */
  backGap: number;
  /** week of the program, total weeks and days left */
  program: { week: number; total: number; daysLeft: number; begin: string };
  /** day N of the journey (day 1 = the day the package or account started) */
  dayNumber: number;
  /** training days logged (last 120 days) */
  workoutsDone: number;
  /** days trained (yyyy-mm-dd) */
  trainedDates: string[];
  /** days since the last training day (null = never trained) */
  daysAway: number | null;
  /** the last training day (yyyy-mm-dd), or null */
  lastTrained: string | null;
  /** Comeback mode is on today (weights start at 80%) */
  comebackOn: boolean;
  /** today's "Make it up" (from yesterday's slip), if any */
  makeUp: import('../data/makeup').MakeUp | null;
  /** sets of this exercise already ticked today, or on the given day (saved or waiting to send) */
  todaySets: (exerciseId: string, date?: string) => SetDone[];
  /** latest day (yyyy-mm-dd) each exercise was trained, last 120 days */
  lastDone: Record<string, string>;
  /** the best set ever logged on this phone/account for an exercise, before today (for "new record") */
  bestOf: (exerciseId: string) => { kg: number; reps: number } | null;
  /** index in planDays of today's workout */
  todaySlot: number;
  /** pick another workout of the plan for today; the order carries on from it */
  setTodayWorkout: (slot: number) => void;
  findDay: (exerciseId: string, dayId?: string) => PlanDay | undefined;
  /** null = account made and logged in; 'code' = a 6-digit code was emailed, call verifyEmail next; anything else is an error */
  signUp: (email: string, password: string) => Promise<string | null>;
  /** finishes sign-up with the emailed code; null when it worked */
  verifyEmail: (email: string, password: string, code: string) => Promise<string | null>;
  /** Sign up or sign in with the Apple account (iPhone). null = signed in; 'cancel' = closed by the user */
  signInApple: () => Promise<string | null>;
  /** forgot password, step 1: email a code. null when it was sent */
  resetSend: (email: string) => Promise<string | null>;
  /** forgot password, step 2: check the code, set the new password, log in. null when it worked */
  resetConfirm: (email: string, code: string, password: string) => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<string | null>;
  saveProfile: (patch: Partial<Profile>) => Promise<string | null>;
  /** Coach yourself: start progress over from today (old check-ins are kept but no longer count) */
  startOver: () => Promise<string | null>;
  addCheckin: (c: NewCheckin, photos: Partial<Record<PhotoPos, string>>) => Promise<string | null>;
  /** saves the ticked sets of one exercise (all of them: they replace the earlier list for that day);
   * removed = set numbers that were unticked (deleted). date = the day the workout started (default today) */
  logSets: (dayId: string | undefined, exerciseId: string, sets: SetDone[], opts?: { date?: string; removed?: number[] }) => Promise<void>;
  photoUrl: (path: string) => Promise<string | null>;
  /** self-coached: save the week the person built (it starts today) */
  saveWorkout: (days: PlanDay[]) => Promise<string | null>;
  /** self-coached: save the meals and targets the person built */
  saveMeals: (plan: MealPlan) => Promise<string | null>;
  /** the saved 7-day plan in its own order (slot 0 = the day it started), for editing */
  planDays: PlanDay[];
  /** the saved meal plan as stored (no weekday rotation applied), for editing */
  planMeals: MealPlan;
  refresh: () => Promise<void>;
};

const DataContext = createContext<Ctx | null>(null);
const CACHE = 'bbh:data';
const OUTBOX = 'bbh:outbox-sets';
/** whose things are on this phone now */
const OWNER = 'bbh:owner';
/** Remove one person's things from this phone (kept: language, theme, tour seen, and sets not sent yet,
 * which only go up for their own account). */
function wipeLocal(appReset: () => void, who: string) {
  try {
    appReset();
  } catch {
    // never block a sign-out
  }
  AsyncStorage.multiRemove([`${CACHE}:${who}`, 'bbh:set-drafts', 'bbh:supps', 'bbh:watchActionsDone', OWNER]).catch(() => {});
  if (Platform.OS !== 'web') {
    Notifications.getAllScheduledNotificationsAsync()
      .then((all) =>
        Promise.all(
          all
            .filter((x) => /^(rem:|supp:)/.test(x.identifier))
            .map((x) => Notifications.cancelScheduledNotificationAsync(x.identifier)),
        ),
      )
      .catch(() => {});
    // the watch: an empty week and no reminders (it stops ringing this person's reminders)
    sendNotesToWatch('en', []);
    sendWeekToWatch(JSON.stringify({ lang: 'en', days: [], stats: null, sex: 'm' }), 'null');
  }
}
// titles of the starter plans copied into every new account (plan_templates)
const STARTER_WORKOUT = 'Hima 5-day Push / Pull / Legs / Upper / Lower';
const STARTER_MEALS = 'Hima Lean Cut';
type OutRow = { client_id: string; performed_on: string; exercise_id: string; set_no: number; [k: string]: unknown };
const outKey = (r: OutRow) => `${r.client_id}|${r.performed_on}|${r.exercise_id}|${r.set_no}`;
async function readOutbox(): Promise<OutRow[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(OUTBOX)) || '[]');
  } catch {
    return [];
  }
}
// sets unticked while offline: deleted on the server the next time it can be reached
const OUTBOX_DEL = 'bbh:outbox-unsets';
async function readDeletes(): Promise<OutRow[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(OUTBOX_DEL)) || '[]');
  } catch {
    return [];
  }
}
/** add (or with drop, take out) rows in one of the two outboxes */
async function editBox(key: string, read: () => Promise<OutRow[]>, add: OutRow[], drop: OutRow[] = []) {
  const map = new Map((await read()).map((r) => [outKey(r), r]));
  for (const r of drop) map.delete(outKey(r));
  for (const r of add) map.set(outKey(r), r);
  await AsyncStorage.setItem(key, JSON.stringify([...map.values()])).catch(() => {});
}
/** a set to send; a later tick wins over an earlier untick of the same set */
async function addToOutbox(rows: OutRow[]) {
  await editBox(OUTBOX_DEL, readDeletes, [], rows);
  await editBox(OUTBOX, readOutbox, rows);
}
/** a set to delete; it is also taken out of the sets still waiting to go up */
async function addDeletes(rows: OutRow[]) {
  await editBox(OUTBOX, readOutbox, [], rows);
  await editBox(OUTBOX_DEL, readDeletes, rows);
}
async function deleteSets(rows: OutRow[]) {
  const r = rows[0];
  if (!r) return true;
  return supabase
    .from('set_logs')
    .delete()
    .eq('client_id', r.client_id)
    .eq('performed_on', r.performed_on)
    .eq('exercise_id', r.exercise_id)
    .in('set_no', rows.map((x) => x.set_no))
    .then(
      (x) => !x.error,
      () => false,
    );
}
/** send the sets (and unticks) that could not go up before; keep any that still fail */
async function flushOutbox() {
  // only the signed-in person's rows: another person's sets on this phone wait for them (the server refuses them anyway)
  const me = (await supabase.auth.getSession().catch(() => null))?.data.session?.user.id;
  if (!me) return;
  const dels = (await readDeletes()).filter((r) => r.client_id === me);
  const done: OutRow[] = [];
  for (const r of dels) if (await deleteSets([r])) done.push(r);
  if (done.length) await editBox(OUTBOX_DEL, readDeletes, [], done);
  const rows = (await readOutbox()).filter((r) => r.client_id === me);
  if (!rows.length) return;
  // 'ok' = saved; 'bad' = the server refused the row itself (4xx other than login / rate limit): it will never go up,
  // so it is dropped instead of blocking every set after it; 'retry' = offline or a server hiccup
  const send = (batch: OutRow[]) =>
    supabase
      .from('set_logs')
      .upsert(batch, { onConflict: 'client_id,performed_on,exercise_id,set_no' })
      .then(
        (x): 'ok' | 'bad' | 'retry' => (!x.error ? 'ok' : x.status >= 400 && x.status < 500 && ![401, 403, 408, 429].includes(x.status) ? 'bad' : 'retry'),
        () => 'retry' as const,
      );
  // one exercise at a time; when an exercise is refused, its sets go one by one so only the bad set is dropped
  const groups = new Map<string, OutRow[]>();
  for (const r of rows) {
    const k = `${r.client_id}|${r.performed_on}|${r.exercise_id}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const gone: OutRow[] = [];
  for (const g of groups.values()) {
    const res = await send(g);
    if (res === 'ok') gone.push(...g);
    else if (res === 'bad') for (const r of g) if ((await send([r])) !== 'retry') gone.push(r);
  }
  // only the rows sent (or refused for good): a set ticked meanwhile stays waiting
  if (gone.length) await editBox(OUTBOX, readOutbox, [], gone);
}
const DAY = 86400000;

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const localDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
// both dates are local midnights: Math.round, so a 23 h / 25 h day (clock change) still counts as one day
const daysSince = (s: string) => {
  const now = new Date();
  return Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - localDate(s).getTime()) / DAY);
};

/** The plan slot on day `to`, when slot i was the workout of day `from`: each day moves on past
 * a workout that was trained and past a rest day; a missed training day waits. */
function walkPlan(days: PlanDay[], trained: Set<string>, i: number, from: string, to: string) {
  const n = days.length;
  let d = localDate(from);
  for (let k = 0; k < 60 && ymd(d) < to; k++) {
    if (days[i]?.rest || trained.has(ymd(d))) i = (i + 1) % n;
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  }
  return i;
}

/** The login saved on the phone, read straight from storage. Used when the token has expired and
 * could not be refreshed because there is no signal: that is NOT a sign-out, the person stays in. */
async function storedSession(): Promise<Session | null> {
  try {
    const key = (supabase.auth as unknown as { storageKey?: string }).storageKey;
    if (!key) return null;
    const raw = await AsyncStorage.getItem(key);
    const s = raw ? (JSON.parse(raw) as Session) : null;
    return s?.access_token && s.refresh_token && s.user?.id ? s : null;
  } catch {
    return null;
  }
}
const isNetworkError = (e: unknown) =>
  !!e && (isAuthRetryableFetchError(e) || /fetch|network|timeout|offline/i.test(String((e as { message?: string }).message ?? e)));

/** The login: the live one, or (offline with an expired token) the one saved on the phone. */
async function loadSession(): Promise<Session | null> {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (data.session) return data.session;
    if (error && isNetworkError(error)) return storedSession();
    return null;
  } catch (e) {
    return isNetworkError(e) ? storedSession() : null;
  }
}

/** the last signed-in user id this run, so a set ticked offline still has an owner for the outbox */
let lastUid: string | null = null;

/** while this phone is claiming the account (right after a sign-in) the "other phone?" check must wait,
 * or it reads the old phone's row and signs the person straight out again */
const claim = { busy: false, at: 0 };
async function claimDevice() {
  claim.busy = true;
  try {
    await claimThisDevice();
  } catch {
    // tried again by the check below (it claims when no phone is saved)
  } finally {
    claim.busy = false;
    claim.at = Date.now();
  }
}

/** The signed-in user id, read fresh (right after sign-up the screen's copy can be a moment behind). */
async function currentUid(): Promise<string | null> {
  const s = await loadSession();
  return s?.user.id ?? null;
}

/**
 * Photo rule (Hima, 30 Nov 2026): keep the photos of the FIRST check-in for good,
 * plus the photos of the latest 2 check-ins. Older photo sets are deleted to save
 * space; the numbers (weight, measurements, body fat) are always kept.
 */
async function prunePhotos(uid: string, restartAt?: string | null) {
  const { data: rows } = await supabase
    .from('checkins')
    .select('id, checkin_date, photo_front, photo_side, photo_back')
    .eq('client_id', uid)
    .order('checkin_date')
    .order('created_at');
  const withPhotos = (rows ?? []).filter((r) => r.photo_front || r.photo_side || r.photo_back);
  if (withPhotos.length <= 3) return;
  // not the first, not the first after a "Start over" (the new Before), not the latest two
  const firstAgain = restartAt ? withPhotos.find((r) => r.checkin_date >= restartAt)?.id : undefined;
  const drop = withPhotos.slice(1, -2).filter((r) => r.id !== firstAgain);
  const paths = drop.flatMap((r) => [r.photo_front, r.photo_side, r.photo_back].filter(Boolean) as string[]);
  if (!paths.length) return;
  const { error } = await supabase.storage.from('checkin-photos').remove(paths);
  if (error) return; // try again after the next check-in
  await supabase
    .from('checkins')
    .update({ photo_front: null, photo_side: null, photo_back: null })
    .in('id', drop.map((r) => r.id));
}

const builtInMealPlan: MealPlan = { ...builtInMeals, water: 3000 };

const blank = (): Cached => ({ startDate: ymd(new Date()), days: builtInWeek, meals: builtInMealPlan, checkins: [], history: {}, profile: null, trained: [] });

/** Plan days from the database, made safe for the screens (missing fields filled in).
 * A broken row (no id, an unknown muscle, a note that is plain text, a day that is not an object) is
 * mended or skipped, so one bad plan row never blanks a screen. */
const MUSCLES = new Set(['head', 'delts', 'chest', 'abs', 'arms', 'back', 'glutes', 'hams', 'quads', 'calves']);
/** A meal list from the server or the phone's copy, made safe to draw: a broken meal (null, no name, a number as
 * text) threw while drawing, and as it was kept on the phone the app showed the error page on every start (Dec 22). */
function cleanMeals(raw: unknown): Meal[] {
  if (!Array.isArray(raw)) return [];
  const dish = (d: Record<string, unknown>): MealDish => ({
    en: String(d.en ?? d.ar ?? ''),
    ar: String(d.ar ?? d.en ?? ''),
    kcal: Number(d.kcal) || 0,
    protein: Number(d.protein) || 0,
    carbs: Number(d.carbs) || 0,
    fat: Number(d.fat) || 0,
    itemsEn: String(d.itemsEn ?? d.itemsAr ?? ''),
    itemsAr: String(d.itemsAr ?? d.itemsEn ?? ''),
  });
  return raw
    .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object')
    .map((m, i) => ({
      ...(m as unknown as Meal),
      ...dish(m),
      id: String(m.id ?? `m${i + 1}`),
      time: String(m.time ?? i + 1),
      foods: Array.isArray(m.foods) ? (m.foods as Meal['foods']) : undefined,
      options: Array.isArray(m.options)
        ? (m.options as Record<string, unknown>[])
            .filter((o) => !!o && typeof o === 'object')
            .map((o) => ({ ...dish(o), days: Array.isArray(o.days) ? (o.days as unknown[]).map(Number).filter((n) => n >= 0 && n <= 6) : [] }))
        : undefined,
    }));
}

function cleanDays(raw: unknown): PlanDay[] {
  if (!Array.isArray(raw) || raw.length === 0) return builtInWeek;
  const muscle = (m: unknown) => (typeof m === 'string' && MUSCLES.has(m) ? (m as Exercise['primary']) : undefined);
  const note = (n: unknown): Exercise['note'] => {
    if (typeof n === 'string' && n.trim()) return { en: n, ar: n };
    if (n && typeof n === 'object') {
      const o = n as { en?: unknown; ar?: unknown };
      const en = typeof o.en === 'string' ? o.en : typeof o.ar === 'string' ? o.ar : '';
      const ar = typeof o.ar === 'string' ? o.ar : en;
      return en || ar ? { en, ar } : undefined;
    }
    return undefined;
  };
  const ex = (e: Partial<Exercise>): Exercise => ({
    id: String(e.id ?? ''),
    en: String(e.en ?? ''),
    ar: String(e.ar ?? e.en ?? ''),
    sets: Math.min(20, Math.max(1, Math.round(Number(e.sets)) || 3)),
    reps: String(e.reps ?? '10'),
    primary: muscle(e.primary) ?? 'chest',
    secondary: muscle(e.secondary),
    bodyweight: !!e.bodyweight,
    rest: Number.isFinite(Number(e.rest)) && e.rest != null ? Math.max(0, Number(e.rest)) : undefined,
    note: note(e.note),
    last: [],
  });
  const list = (x: unknown) => (Array.isArray(x) ? x.filter((e) => e && typeof e === 'object' && String((e as Exercise).id ?? '').trim()).map((e) => ex(e as Partial<Exercise>)) : []);
  const days = raw
    .filter((d) => d && typeof d === 'object')
    .map((d: Partial<PlanDay>, i) => ({
      id: String(d.id ?? `day${i}`),
      en: String(d.en ?? ''),
      ar: String(d.ar ?? d.en ?? ''),
      minutes: Number(d.minutes) || 60,
      rest: !!d.rest,
      exercises: list(d.exercises),
      abs: list(d.abs),
      cardio:
        d.cardio && typeof d.cardio === 'object'
          ? { minutes: Math.max(0, Number(d.cardio.minutes) || 0), en: String(d.cardio.en ?? ''), ar: String(d.cardio.ar ?? d.cardio.en ?? '') }
          : { minutes: 0, en: '', ar: '' },
    }));
  return days.length ? days : builtInWeek;
}

/** Upload one photo, made smaller first (about 1080 px wide, JPEG). */
async function uploadPhoto(path: string, uri: string) {
  const out = await shrinkPhoto(uri, { width: 1080, compress: 0.72, base64: true });
  const bin = globalThis.atob(out.base64 ?? '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const { error } = await supabase.storage.from('checkin-photos').upload(path, bytes, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const app = useApp();
  const appSet = app.set;
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [data, setData] = useState<Cached>(blank);
  // true once this account's real plan is in (from the phone's copy or the server), so the
  // "today's workout" pointer is never worked out from the empty placeholder plan
  const [planReady, setPlanReady] = useState(false);
  const uid = session?.user.id ?? null;
  useEffect(() => {
    if (uid) lastUid = uid;
  }, [uid]);
  // Any way out of an account (Sign out, the plans page, "opened on another phone", the server ending the
  // login, delete): this person's things leave the phone, so the next person never sees their name, photo,
  // meals, reminders or watch plan (Dec 22; before, only Profile > Sign out cleaned up).
  const prevUid = useRef<string | null>(null);
  const appReset = app.reset;
  useEffect(() => {
    if (!authReady) return;
    const was = prevUid.current;
    prevUid.current = uid;
    if (uid) {
      AsyncStorage.setItem(OWNER, uid).catch(() => {});
      AsyncStorage.removeItem('bbh:outWhy').catch(() => {});
      return;
    }
    // Only when the login is really gone from the phone: a real sign-out (or a refused refresh) empties the
    // saved login first. A short "no session" while an old token is being refreshed on opening must never
    // clean up the person's things (found Dec 22: it sent signed-in clients back to the first questions).
    let live = true;
    Promise.all([storedSession(), was ? Promise.resolve(was) : AsyncStorage.getItem(OWNER)])
      .then(([kept, o]) => {
        if (live && !kept && o) wipeLocal(appReset, o);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [uid, authReady, appReset]);
  const loaded = useRef<string | null>(null);

  // the saved login, and any sign in / sign out after that.
  // Offline with an expired token the refresh fails with a network error: the library then reports
  // "no session", but the login is still saved on the phone. Only a real SIGNED_OUT (or a refresh the
  // server refused) ends it; otherwise the saved login is kept and refreshed once there is signal.
  useEffect(() => {
    let live = true;
    loadSession()
      .then((s) => live && setSession(s))
      .catch(() => {})
      .finally(() => live && setAuthReady(true));
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      if (s || e === 'SIGNED_OUT') return setSession(s);
      // a null session that is not a sign-out (e.g. the first event while offline): keep the saved login
      // (read straight from storage: no auth call from inside this callback)
      storedSession().then((x) => live && setSession(x));
    });
    // back in the app: try the refresh again (a saved login from offline becomes a live one)
    const app = AppState.addEventListener('change', (st) => {
      if (st === 'active')
        loadSession().then((x) => {
          if (live && x) setSession((cur) => (cur?.access_token === x.access_token ? cur : x));
        });
    });
    return () => {
      live = false;
      sub.subscription.unsubscribe();
      app.remove();
    };
  }, []);

  // the last data we had, for opening the app offline
  useEffect(() => {
    if (!uid) return;
    AsyncStorage.getItem(`${CACHE}:${uid}`)
      .then((raw) => {
        if (raw && loaded.current !== uid) {
          const saved = JSON.parse(raw) as Partial<Cached>;
          // the phone's copy goes through the same checks as the server's answer
          if (saved && typeof saved === 'object') {
            if (saved.days) saved.days = cleanDays(saved.days);
            if (saved.meals && typeof saved.meals === 'object') saved.meals = { ...saved.meals, meals: cleanMeals(saved.meals.meals) };
            setData({ ...blank(), ...saved });
          }
          setPlanReady(true);
        }
      })
      .catch(() => {});
  }, [uid]);

  // sets ticked while a refresh is loading must not be wiped by its (older) answer
  const editSeq = useRef(0);
  const edited = useRef(new Map<string, number>());
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRefresh = useRef(0);
  const uidNow = useRef(uid);
  useEffect(() => {
    uidNow.current = uid;
  }, [uid]);
  // the retry timer calls the latest refresh
  const again = useRef<() => void>(() => {});
  const refresh = useCallback(async () => {
    if (!uid) return;
    lastRefresh.current = Date.now();
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
    const seq0 = editSeq.current;
    // only with a live login: with the saved login of an offline start (expired token) the requests would go
    // out without it and come back empty, which must never read as "no plan" or "nothing bought"
    const liveSession = await supabase.auth
      .getSession()
      .then((r) => r.data.session)
      .catch(() => null);
    if (liveSession?.user.id !== uid) {
      if (uidNow.current === uid) retry.current = setTimeout(() => again.current(), 20_000);
      return;
    }
    await flushOutbox().catch(() => {});
    const [p, w, m, c, s, sb] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('workout_plans').select('title, start_date, days').eq('client_id', uid).eq('is_active', true).maybeSingle(),
      supabase.from('nutrition_plans').select('title, kcal, protein_g, carbs_g, fat_g, water_ml, meals').eq('client_id', uid).eq('is_active', true).maybeSingle(),
      supabase.from('checkins').select('id, checkin_date, weight_kg, waist_cm, neck_cm, hips_cm, body_fat_pct, photo_front, photo_side, photo_back, coach_reply').eq('client_id', uid).order('checkin_date').order('created_at'),
      supabase.from('set_logs').select('exercise_id, performed_on, set_no, kg, reps, day_id').eq('client_id', uid).gte('performed_on', ymd(new Date(Date.now() - 120 * DAY))).order('performed_on', { ascending: false }).order('set_no'),
      supabase.from('subscriptions').select('kind, expires_at, revoked_at, auto_renew').eq('user_id', uid),
    ]);
    // one failed request must never lock anyone out or blank a screen: whatever failed keeps what we had,
    // and the whole load is tried again in a moment
    // signed out or another account meanwhile: this answer is not theirs
    if (uidNow.current !== uid) return;
    const failed = !!(p.error || w.error || m.error || c.error || s.error || sb.error);
    if (failed) retry.current = setTimeout(() => again.current(), 20_000);
    if (p.error && w.error) return; // offline: keep what we have
    const history: History = {};
    const best: Best = {};
    const latestDay: Record<string, string> = {};
    const todayStr = ymd(new Date());
    const today: TodaySets = { date: todayStr, sets: {} };
    // sets waiting in the outbox (no signal) count too; sets unticked but not yet deleted on the server don't
    const unticked = new Set((await readDeletes()).filter((o) => o.client_id === uid).map(outKey));
    const rows = ([...(s.data ?? []).map((r) => ({ ...r, client_id: uid })), ...(await readOutbox()).filter((o) => o.client_id === uid)] as OutRow[]).filter(
      (r) => !unticked.has(outKey(r)),
    ) as unknown as { exercise_id: string; performed_on: string; set_no: number; kg: unknown; reps: number; day_id?: string | null }[];
    for (const r of rows) {
      if (r.performed_on === todayStr) {
        if (r.day_id && !today.dayId) today.dayId = r.day_id;
        const list = (today.sets[r.exercise_id] ??= []);
        if (!list.some((x) => x.set_no === r.set_no)) list.push({ set_no: r.set_no, kg: Number(r.kg), reps: r.reps });
        continue;
      }
      best[r.exercise_id] = better(best[r.exercise_id], { kg: Number(r.kg), reps: r.reps });
      // "last time" = the latest day before today
      latestDay[r.exercise_id] ??= r.performed_on;
      if (latestDay[r.exercise_id] !== r.performed_on) continue;
      (history[r.exercise_id] ??= []).push({ kg: Number(r.kg), reps: r.reps });
    }
    setData((prev) => {
      const fresh = loaded.current === uid || prev.profile?.id === uid;
      const old: Partial<Cached> = fresh ? prev : {};
      const next: Cached = {
        // unknown (failed) stays as it was; never read as "nothing bought"
        subs: sb.error ? old.subs : ((sb.data ?? []) as Sub[]),
        profile: p.error ? (old.profile ?? null) : ((p.data as Profile) ?? null),
        startDate: w.error ? (old.startDate ?? ymd(new Date())) : (w.data?.start_date ?? ymd(new Date())),
        days: w.error ? (old.days ?? builtInWeek) : cleanDays(w.data?.days),
        meals: m.error
          ? (old.meals ?? builtInMealPlan)
          : m.data
            ? { kcal: m.data.kcal, protein: m.data.protein_g, carbs: m.data.carbs_g, fat: m.data.fat_g, water: m.data.water_ml, meals: cleanMeals(m.data.meals) }
            : builtInMealPlan,
        checkins: c.error
          ? (old.checkins ?? [])
          : ((c.data ?? []) as Checkin[]).map((x) => ({ ...x, weight_kg: Number(x.weight_kg), body_fat_pct: x.body_fat_pct == null ? null : Number(x.body_fat_pct) })),
        history: s.error ? (old.history ?? history) : history,
        today: s.error && old.today ? old.today : today,
        trained: s.error && old.trained ? old.trained : [...new Set(rows.map((r) => r.performed_on))].sort().reverse(),
        lastDay: s.error ? (old.lastDay ?? latestDay) : latestDay,
        // the newest day with sets on a plan workout (rows are newest first): where the plan carries on after a sign-in
        lastWorkout: s.error
          ? old.lastWorkout
          : (() => {
              const r = rows.find((x) => x.day_id);
              return r ? { date: r.performed_on, dayId: String(r.day_id) } : undefined;
            })(),
        // bests are kept on the phone too, so a record older than the 120 days read here still counts
        best: (() => {
          const out: Best = { ...(old.best ?? {}) };
          // yesterday's sets kept on the phone (now before today) count as history too
          if (old.today && old.today.date < todayStr) for (const [id, l] of Object.entries(old.today.sets)) for (const x of l) out[id] = better(out[id], x);
          if (!s.error) for (const [id, b] of Object.entries(best)) out[id] = better(out[id], b);
          return out;
        })(),
        // no plan yet, or still the starter plan every new account gets: the coach has not sent one
        noWorkout: w.error ? old.noWorkout : !w.data || w.data.title === STARTER_WORKOUT,
        noMeals: m.error ? old.noMeals : !m.data || m.data.title === STARTER_MEALS,
      };
      // sets ticked (or unticked) while this was loading: the phone's newer list wins
      const during = [...edited.current.entries()].filter(([, q]) => q > seq0).map(([k]) => k);
      if (during.length && prev.today && next.today?.date === prev.today.date) {
        const pd = prev.today.date;
        for (const k of during) {
          const [date, ex] = [k.slice(0, 10), k.slice(11)];
          if (date !== pd) continue;
          next.today = { ...next.today!, dayId: next.today!.dayId ?? prev.today.dayId, sets: { ...next.today!.sets, [ex]: prev.today.sets[ex] ?? [] } };
        }
        const any = next.today && Object.values(next.today.sets).some((l) => l.length);
        if (next.today && any && !next.trained.includes(next.today.date)) next.trained = [next.today.date, ...next.trained].sort().reverse();
        if (next.today && !any && !prev.trained.includes(next.today.date)) next.trained = next.trained.filter((x) => x !== next.today!.date);
      }
      AsyncStorage.setItem(`${CACHE}:${uid}`, JSON.stringify(next)).catch(() => {});
      return next;
    });
    loaded.current = uid;
    setPlanReady(true);
  }, [uid]);

  useEffect(() => {
    again.current = () => {
      refresh().catch(() => {});
    };
  }, [refresh]);

  useEffect(() => {
    if (uid) refresh();
    else {
      loaded.current = null;
      setData(blank());
      setPlanReady(false);
    }
    return () => {
      if (retry.current) clearTimeout(retry.current);
      retry.current = null;
    };
  }, [uid, refresh]);

  // The plan goes in order, not by weekday: today's workout is the next one not done yet.
  // Each new day moves on past a workout that was trained and past a rest day;
  // a missed training day waits for you. "Change today's workout" sets it by hand.
  // planPos is an anchor: slot i was the workout of day d. Today's slot is walked from it on every
  // render (see walkPlan), so a training day that arrives late (the watch, the outbox, another
  // phone) still moves the plan on. The anchor is only moved up once it is a week old, and a
  // manual pick for today is an anchor on today, so it sticks.
  const pos = app.planPos;
  const dayKey = new Date().toDateString();
  useEffect(() => {
    const n = data.days.length;
    if (!n || !app.hydrated || !planReady) return;
    const today = ymd(new Date());
    const saved = data.profile?.health_sync?.plan_pos;
    if (saved && saved.start === data.startDate && saved.i < n && (!pos || pos.start !== data.startDate || pos.i >= n || saved.d > pos.d)) {
      // signed in again or a new phone: carry on where the plan was
      appSet({ planPos: saved });
      return;
    }
    if (!pos || pos.start !== data.startDate || pos.i >= n) {
      // signed in again with no saved place (owner, Dec 15): carry on after the last workout logged on this plan
      const lw = data.lastWorkout;
      const li = lw && lw.date >= data.startDate ? data.days.findIndex((x) => x.id === lw.dayId) : -1;
      if (li >= 0) {
        appSet({ planPos: { i: li, d: lw!.date, start: data.startDate } });
        return;
      }
      // first time (or a new plan): start where the old calendar had it, so nothing jumps
      const i = pos && pos.start === data.startDate ? 0 : (((daysSince(data.startDate) % n) + n) % n);
      appSet({ planPos: { i, d: today, start: data.startDate } });
      return;
    }
    const now = new Date();
    const weekAgo = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7));
    if (pos.d >= weekAgo) return;
    appSet({ planPos: { i: walkPlan(data.days, new Set(data.trained), pos.i, pos.d, weekAgo), d: weekAgo, start: data.startDate } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planReady, app.hydrated, data.days, data.startDate, data.trained, data.lastWorkout, pos?.i, pos?.d, pos?.start, dayKey]);

  // keep the anchor on the server too, so signing out or a new phone doesn't lose a swap
  useEffect(() => {
    const prof = data.profile;
    // Hima trains with the app on his own account too, so his place is kept as well
    if (!uid || !pos || !prof) return;
    const saved = prof.health_sync?.plan_pos;
    if (saved && saved.i === pos.i && saved.d === pos.d && saved.start === pos.start) return;
    const health_sync = { ...(prof.health_sync ?? {}), plan_pos: pos };
    supabase
      .from('profiles')
      .update({ health_sync })
      .eq('id', uid)
      .then(({ error }) => {
        if (!error) setData((d) => (d.profile ? { ...d, profile: { ...d.profile, health_sync } } : d));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, pos?.i, pos?.d, pos?.start, data.profile?.id]);

  // "done today" = at least one set logged today (on the phone, the watch, or waiting to send)
  const trainedToday = data.trained.includes(ymd(new Date()));
  useEffect(() => {
    if (!app.hydrated || (uid && !planReady)) return;
    if (app.workoutDone !== trainedToday) appSet({ workoutDone: trainedToday });
  }, [trainedToday, app.workoutDone, app.hydrated, uid, planReady, appSet]);
  const setTodayWorkout = useCallback(
    (slot: number) => appSet({ planPos: { i: slot, d: ymd(new Date()), start: data.startDate } }),
    [appSet, data.startDate],
  );

  // today's sets were logged on another workout of the plan (picked from the list, a link, the watch):
  // that workout IS today's, so the anchor moves to it and tomorrow carries on after it, not after
  // the one that was planned
  const doneDayId = data.today?.date === ymd(new Date()) ? data.today.dayId : undefined;
  useEffect(() => {
    if (!doneDayId || !planReady || !app.hydrated || !pos || pos.start !== data.startDate) return;
    const i = data.days.findIndex((d) => d.id === doneDayId);
    if (i < 0) return;
    const today = ymd(new Date());
    if (walkPlan(data.days, new Set(data.trained), pos.i, pos.d, today) === i) return;
    appSet({ planPos: { i, d: today, start: data.startDate } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneDayId, planReady, app.hydrated, data.days, data.startDate, pos?.i, pos?.d, pos?.start, dayKey]);

  // back online / back in the app: send any sets still waiting, and fetch what changed meanwhile
  // (the coach's new plan, replies, check-ins) - at most once a minute
  useEffect(() => {
    if (!uid) return;
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return;
      if (Date.now() - lastRefresh.current > 60_000) refresh().catch(() => {});
      else flushOutbox().catch(() => {});
    });
    return () => sub.remove();
  }, [uid, refresh]);

  // copy the profile into the app's settings, so every screen shows the real person
  const profile = data.profile;
  useEffect(() => {
    if (!profile) return;
    const last = data.checkins[data.checkins.length - 1];
    appSet({
      // only ever turned on here: an older saved copy of the profile must not send a set-up client back
      // to the first questions (signing in as someone else starts from a clean phone anyway)
      ...(profile.onboarded ? { onboarded: true } : {}),
      isCoach: profile.role === 'coach',
      name: profile.full_name || '',
      ...(profile.sex ? { sex: profile.sex } : {}),
      ...(profile.goal ? { goal: profile.goal } : {}),
      coached: profile.coached,
      ...(profile.checkin_day != null ? { checkinDay: profile.checkin_day } : {}),
      ...(profile.height_cm ? { height: Number(profile.height_cm) } : {}),
      ...(profile.goal_weight_kg ? { goalWeight: Number(profile.goal_weight_kg) } : {}),
      ...(last ? { weight: last.weight_kg, lastCheckin: { weight: last.weight_kg, bf: last.body_fat_pct ?? 0 } } : profile.start_weight_kg ? { weight: Number(profile.start_weight_kg) } : {}),
    });
  }, [profile, data.checkins, appSet]);

  // the coach's water target (the client can still change it on the water screen)
  // Only from a real plan (not the built-in/starter one), and only when the coach's value changes:
  // the last value applied is remembered, so the person's own goal is kept on every other open.
  const coachWater = profile && !data.noMeals ? Number(data.meals.water) || null : null;
  useEffect(() => {
    if (!coachWater || !uid || !app.coached) return;
    const k = `bbh:coachWater:${uid}`;
    let live = true;
    AsyncStorage.getItem(k)
      .then((prev) => {
        if (!live || prev === String(coachWater)) return;
        AsyncStorage.setItem(k, String(coachWater)).catch(() => {});
        appSet({ waterGoal: coachWater });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [coachWater, uid, appSet, app.coached]);

  // everyone else (and a coached client before Hima sets one): the goal follows their weight and
  // goal, until they choose their own on the water screen
  const recWater = waterFor(app.weight, app.goal);
  useEffect(() => {
    if (!app.hydrated || app.waterManual || (app.coached && coachWater)) return;
    if (recWater !== app.waterGoal) appSet({ waterGoal: recWater });
  }, [app.hydrated, app.waterManual, app.coached, coachWater, recWater, app.waterGoal, appSet]);

  const signUp = useCallback(
    async (email: string, password: string) => {
      const r = await callFunction('sign-up', { email, password, name: app.name, lang: app.lang });
      if (!r.ok) return r.error ?? 'failed';
      if (r.data?.code_sent) return 'code';
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error) {
        await claimDevice();
        rememberLogin('email', email);
      }
      return error ? 'failed' : null;
    },
    [app.name, app.lang],
  );

  const verifyEmail = useCallback(
    async (email: string, password: string, code: string) => {
      const r = await callFunction('verify-email', { email, password, code, name: app.name, lang: app.lang });
      // 'email_taken' here means the code was already accepted a moment ago: the account exists,
      // so logging in with the same password is the right ending. A wrong password still fails.
      if (!r.ok && r.error !== 'email_taken') return r.error ?? 'failed';
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error) {
        await claimDevice();
        rememberLogin('email', email);
      }
      return error ? (r.ok ? 'failed' : 'email_taken') : null;
    },
    [app.name, app.lang],
  );

  const resetSend = useCallback(
    async (email: string) => {
      const r = await callFunction('reset-password', { email, lang: app.lang });
      return r.ok ? null : (r.error ?? 'failed');
    },
    [app.lang],
  );
  const resetConfirm = useCallback(async (email: string, code: string, password: string) => {
    const r = await callFunction('reset-password', { email, code, password });
    if (!r.ok) return r.error ?? 'failed';
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error) {
      await claimDevice();
      rememberLogin('email', email);
    }
    return error ? 'failed' : null;
  }, []);

  const signInApple = useCallback(async () => {
    try {
      const Apple = await import('expo-apple-authentication');
      if (!(await Apple.isAvailableAsync())) return 'failed';
      const cred = await Apple.signInAsync({
        requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL],
      });
      if (!cred.identityToken) return 'failed';
      const { data: res, error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: cred.identityToken });
      if (error || !res.user) return /fetch|network/i.test(error?.message ?? '') ? 'offline' : 'failed';
      // Apple gives the name only the very first time: keep it (and the app language) on a new account
      const given = [cred.fullName?.givenName, cred.fullName?.familyName].filter(Boolean).join(' ').trim();
      const { data: prof } = await supabase.from('profiles').select('full_name, onboarded').eq('id', res.user.id).maybeSingle();
      const patch: Record<string, string> = {};
      // the name the person typed wins over Apple's; a profile that already has a name keeps it
      const name = (app.name.trim() || given).slice(0, 40);
      if (name && !prof?.full_name?.trim()) patch.full_name = name;
      if (prof && !prof.onboarded) patch.lang = app.lang;
      if (Object.keys(patch).length) await supabase.from('profiles').update(patch).eq('id', res.user.id);
      // onboarding never asks again for a name that is known (from Apple or the profile)
      const known = prof?.full_name?.trim() || name;
      if (known) appSet({ name: known });
      await claimDevice();
      rememberLogin('apple');
      // Apple's one-time code -> the server keeps Apple's refresh token, so deleting the account can
      // remove the Apple link (Apple 5.1.1(v)). Quiet and never blocks the sign-in.
      if (cred.authorizationCode && res.session?.access_token)
        callFunction('apple-token', { code: cred.authorizationCode }, res.session.access_token).catch(() => {});
      return null;
    } catch (e) {
      return (e as { code?: string })?.code === 'ERR_REQUEST_CANCELED' ? 'cancel' : 'failed';
    }
  }, [app.name, app.lang, appSet]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (!error) {
      await claimDevice();
      rememberLogin('email', email);
      return null;
    }
    return /invalid/i.test(error.message) ? 'wrong_login' : /fetch|network/i.test(error.message) ? 'offline' : 'failed';
  }, []);

  const signOut = useCallback(async () => {
    // sets still waiting go up first while the login works (at most a few seconds); any left stay in the
    // outbox, which is kept across sign-out and sent the next time this person signs in
    await Promise.race([flushOutbox().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
    if (uid) await AsyncStorage.removeItem(`${CACHE}:${uid}`).catch(() => {});
    await AsyncStorage.multiRemove(['bbh:set-drafts', 'bbh:supps']).catch(() => {});
    await forgetPushToken();
    // offline, the library gives up without removing the saved login, and the same person came back
    // signed in at the next start: then remove it from this phone at least (Dec 22)
    const res = await supabase.auth.signOut().catch(() => ({ error: true }));
    if (res?.error) await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    lastUid = null;
    setSession(null);
  }, [uid]);

  // One phone per account: if this account was opened on another phone, sign out here.
  // The coach is free to use the phone and the MacBook together.
  const role = data.profile?.role;
  const showToast = app.showToast;
  const tRef = useRef(app.t);
  tRef.current = app.t;
  useEffect(() => {
    if (!uid || role !== 'client') return;
    let live = true;
    const settled = () => !claim.busy && Date.now() - claim.at > 15_000;
    const check = async () => {
      if (!settled()) return;
      if ((await checkThisDevice().catch(() => 'offline' as const)) !== 'other' || !live) return;
      // a single answer is not enough (a claim may be landing right now): ask again a moment later
      await new Promise((r) => setTimeout(r, 4000));
      if (!live || !settled()) return;
      if ((await checkThisDevice().catch(() => 'offline' as const)) === 'other' && live) {
        await AsyncStorage.multiRemove([`${CACHE}:${uid}`, 'bbh:set-drafts', 'bbh:supps']).catch(() => {});
        await forgetPushToken();
        // kept until they read it on the welcome page (a toast vanished before most people saw why they were out)
        await AsyncStorage.setItem('bbh:outWhy', 'other').catch(() => {});
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        setSession(null);
        showToast(tRef.current('misc.otherDevice'));
      }
    };
    check();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') check();
    });
    const timer = setInterval(check, 60_000);
    return () => {
      live = false;
      sub.remove();
      clearInterval(timer);
    };
  }, [uid, role, showToast]);

  const deleteAccount = useCallback(async () => {
    const { data: d } = await supabase.auth.getSession();
    const token = d.session?.access_token;
    if (!token) return 'not_signed_in';
    const r = await callFunction('delete-account', {}, token);
    if (!r.ok) return r.error ?? 'failed';
    await signOut();
    // the log-in screen must not keep offering the email of an account that is gone
    await AsyncStorage.removeItem('bbh:lastLogin').catch(() => {});
    return null;
  }, [signOut]);

  const saveProfile = useCallback(
    async (patch: Partial<Profile>) => {
      const uid = await currentUid();
      if (!uid) return 'not_signed_in';
      const { data: row, error } = await supabase.from('profiles').update(patch).eq('id', uid).select('*').single();
      if (error) return 'failed';
      setData((d) => {
        const next = { ...d, profile: row as Profile };
        // the phone's copy too: opening the app again right after must not bring back the old answers
        // (Dec 22: a client who closed the app after the first questions was sent back to them)
        AsyncStorage.setItem(`${CACHE}:${uid}`, JSON.stringify(next)).catch(() => {});
        return next;
      });
      return null;
    },
    [uid],
  );

  const startOver = useCallback(async () => {
    const prof = data.profile;
    if (!prof || prof.coached) return 'failed';
    const err = await saveProfile({ health_sync: { ...(prof.health_sync ?? {}), restart_at: ymd(new Date()) } });
    // a fresh start has no comeback break to take off
    if (!err) appSet({ pausedDays: 0 });
    return err;
  }, [data.profile, saveProfile, appSet]);

  const addCheckin = useCallback(
    async (c: NewCheckin, photos: Partial<Record<PhotoPos, string>>) => {
      const uid = await currentUid();
      if (!uid) return 'not_signed_in';
      // one check-in a day: sending again the same day corrects that day's row instead of adding another
      const date = ymd(new Date());
      const { data: same } = await supabase
        .from('checkins')
        .select('id')
        .eq('client_id', uid)
        .eq('checkin_date', date)
        .order('created_at', { ascending: false })
        .limit(1);
      const prev = same?.[0]?.id as string | undefined;
      const { data: row, error } = prev
        ? // a correction: a box left empty keeps what was saved earlier today (never wiped to nothing)
          await supabase
            .from('checkins')
            .update(Object.fromEntries(Object.entries(c).filter(([, v]) => v != null)))
            .eq('id', prev)
            .select('id')
            .single()
        : await supabase
            .from('checkins')
            .insert({ client_id: uid, checkin_date: date, ...c })
            .select('id')
            .single();
      if (error || !row) return 'failed';
      const paths: Partial<Record<string, string>> = {};
      try {
        for (const pos of ['front', 'side', 'back'] as PhotoPos[]) {
          const uri = photos[pos];
          if (!uri) continue;
          const path = `${uid}/${row.id}/${pos}.jpg`;
          await uploadPhoto(path, uri);
          paths[`photo_${pos}`] = path;
        }
      } catch {
        // the numbers are saved; only a photo failed
        if (Object.keys(paths).length) await supabase.from('checkins').update(paths).eq('id', row.id);
        await refresh();
        return 'photo_failed';
      }
      if (Object.keys(paths).length) await supabase.from('checkins').update(paths).eq('id', row.id);
      await prunePhotos(uid, (data.profile?.health_sync?.restart_at as string | undefined) ?? null).catch(() => {});
      await refresh();
      return null;
    },
    [uid, refresh],
  );

  // Sets are kept on the phone first, then sent. Any that fail (no signal) wait in an outbox
  // and go up the next time the app opens or comes back online, so nothing ticked is lost.
  const logSets = useCallback(
    async (dayId: string | undefined, exerciseId: string, sets: SetDone[], opts?: { date?: string; removed?: number[] }) => {
      // offline with an expired token there is no live session: the sets still belong to this person
      // and wait in the outbox (never dropped)
      const id = (await currentUid()) ?? uid ?? lastUid;
      const removed = (opts?.removed ?? []).filter((no) => !sets.some((s) => s.set_no === no));
      if (!sets.length && !removed.length) return;
      const todayStr = ymd(new Date());
      const performed_on = opts?.date && opts.date <= todayStr ? opts.date : todayStr;
      edited.current.set(`${performed_on}|${exerciseId}`, ++editSeq.current);
      setData((d) => {
        // the day's ticked sets are kept for today, or for the day a workout that ran past midnight started
        const tracked = d.today?.date === performed_on || performed_on === todayStr;
        const daySets = tracked ? { ...(d.today?.date === performed_on ? d.today.sets : {}), [exerciseId]: sets } : null;
        const any = daySets ? Object.values(daySets).some((l) => l.length) : sets.length > 0;
        const others = d.trained.filter((x) => x !== performed_on);
        const next = {
          ...d,
          today: daySets ? { date: performed_on, sets: daySets, dayId: d.today?.date === performed_on ? (d.today.dayId ?? dayId) : dayId } : d.today,
          // a day counts as trained while at least one set of it is logged
          trained: any ? (d.trained.includes(performed_on) ? d.trained : [performed_on, ...d.trained].sort().reverse()) : daySets ? others : d.trained,
        };
        if (id) AsyncStorage.setItem(`${CACHE}:${id}`, JSON.stringify(next)).catch(() => {});
        return next;
      });
      if (!id) return;
      if (removed.length) {
        const gone = removed.map((set_no) => ({ client_id: id, performed_on, exercise_id: exerciseId, set_no }));
        // a set unticked: deleted on the server, and never sent later from the outbox
        await addDeletes(gone);
        if (await deleteSets(gone)) await editBox(OUTBOX_DEL, readDeletes, [], gone);
      }
      if (!sets.length) return;
      const rows = sets.map((s) => ({ client_id: id, performed_on, day_id: dayId ?? null, exercise_id: exerciseId, ...s }));
      // into the outbox first: if the app is closed (or the upload hangs) before the answer, nothing is lost
      await addToOutbox(rows);
      const ok = await supabase
        .from('set_logs')
        .upsert(rows, { onConflict: 'client_id,performed_on,exercise_id,set_no' })
        .then(
          (r) => !r.error,
          () => false,
        );
      // sent: out of the outbox (unless the same set was ticked again with other numbers meanwhile)
      if (ok) {
        const now = new Map((await readOutbox()).map((r) => [outKey(r), r]));
        const same = rows.filter((r) => {
          const o = now.get(outKey(r));
          return o && o.kg === r.kg && o.reps === r.reps;
        });
        await editBox(OUTBOX, readOutbox, [], same);
      }
    },
    [uid],
  );

  // Self-coached people write their own plans. The row from sign-up is updated in place
  // (the database keeps the old version in plan_changes). Without a login it stays on the phone.
  // an edited plan keeps its start date, so today's workout and the order carry on where they were
  const keepStart = data.startDate;
  const saveWorkout = useCallback(
    async (days: PlanDay[]) => {
      const startDate = keepStart || ymd(new Date());
      const keep = () =>
        setData((d) => {
          const next = { ...d, days, startDate, noWorkout: false }; // their own plan now: no Build card
          if (uid) AsyncStorage.setItem(`${CACHE}:${uid}`, JSON.stringify(next)).catch(() => {});
          return next;
        });
      const id = await currentUid();
      if (!id) {
        keep();
        return null;
      }
      const body = { title: 'My plan', days: days.map((d) => ({ ...d, exercises: d.exercises.map(({ last: _l, ...e }) => e), abs: d.abs.map(({ last: _l, ...e }) => e) })), start_date: startDate };
      const upd = await supabase.from('workout_plans').update(body).eq('client_id', id).eq('is_active', true).select('id');
      if (upd.error) return 'failed';
      if (!upd.data?.length) {
        const ins = await supabase.from('workout_plans').insert({ client_id: id, ...body });
        if (ins.error) return 'failed';
      }
      keep();
      return null;
    },
    [uid, keepStart],
  );

  const saveMeals = useCallback(
    async (plan: MealPlan) => {
      const keep = () =>
        setData((d) => {
          const next = { ...d, meals: plan, noMeals: false }; // their own meals now: no Build card
          if (uid) AsyncStorage.setItem(`${CACHE}:${uid}`, JSON.stringify(next)).catch(() => {});
          return next;
        });
      const id = await currentUid();
      if (!id) {
        keep();
        return null;
      }
      const body = { title: 'My meals', kcal: Math.round(plan.kcal), protein_g: Math.round(plan.protein), carbs_g: Math.round(plan.carbs), fat_g: Math.round(plan.fat), water_ml: plan.water, meals: plan.meals };
      const upd = await supabase.from('nutrition_plans').update(body).eq('client_id', id).eq('is_active', true).select('id');
      if (upd.error) return 'failed';
      if (!upd.data?.length) {
        const ins = await supabase.from('nutrition_plans').insert({ client_id: id, ...body });
        if (ins.error) return 'failed';
      }
      keep();
      return null;
    },
    [uid],
  );

  const photoUrl = useCallback(async (path: string) => {
    const { data: d } = await supabase.storage.from('checkin-photos').createSignedUrl(path, 3600);
    return d?.signedUrl ?? null;
  }, []);

  // the food day's start (midnight, or noon in Ramadan): the meals of the day are worked out again when it moves
  const foodKey = foodDayStart(!!app.ramadan).getTime();
  const value = useMemo<Ctx>(() => {
    // turn the 7-day cycle so that slot 0 is today
    const n = data.days.length || 1;
    const trained = new Set(data.trained);
    const todayStr = ymd(new Date());
    const doneIdx = data.today?.date === todayStr && data.today.dayId ? data.days.findIndex((d) => d.id === data.today!.dayId) : -1;
    const shift =
      doneIdx >= 0
        ? doneIdx // today's sets were logged on this workout, so that is today's workout
        : pos && pos.start === data.startDate && pos.i < n
          ? walkPlan(data.days, trained, pos.i, pos.d, todayStr)
          : ((((daysSince(data.startDate) % n) + n) % n) as number);
    // "last time": the history from the server, or the sets of an earlier day still kept on the phone
    // (the workout of yesterday, before the next refresh has brought it in)
    const lastOf = (id: string) => {
      const t = data.today;
      const kept = t && t.date < todayStr ? t.sets[id] : undefined;
      if (kept?.length && !((data.lastDay?.[id] ?? '') > t!.date)) return kept.map((x) => ({ kg: x.kg, reps: x.reps }));
      return data.history[id] ?? [];
    };
    const withLast = (e: Exercise): Exercise => ({ ...e, last: lastOf(e.id) });
    const days = data.days.map((d) => ({ ...d, exercises: d.exercises.map(withLast), abs: d.abs.map(withLast) }));
    const week0 = [...days.slice(shift), ...days.slice(0, shift)];
    // "Make it up": today's make-up from yesterday's slip changes today's plan by itself
    const makeUp = makeUpOn(app.makeups, todayStr);
    const day0 = week0[0];
    let week =
      day0 && makeUp?.pick === 'cardio'
        ? [
            {
              ...day0,
              cardio: {
                ...day0.cardio,
                minutes: (day0.cardio?.minutes ?? 0) + CARDIO_EXTRA,
                en: day0.cardio?.minutes ? `${day0.cardio.en} + ${CARDIO_EXTRA} min make-up` : 'Make-up: fast walk or incline walk',
                ar: day0.cardio?.minutes ? `${day0.cardio.ar} + ${CARDIO_EXTRA} دقيقة تعويض` : 'تعويض: مشي سريع أو مشي على ميل',
              },
            },
            ...week0.slice(1),
          ]
        : day0 && makeUp?.pick === 'sets' && !day0.rest
          ? [{ ...day0, exercises: day0.exercises.map((e) => ({ ...e, sets: e.sets + 1 })) }, ...week0.slice(1)]
          : week0;
    // abs moved to today (missed on their own day): today's workout gets that day's abs too
    if (app.absAdd?.date === todayStr && week[0]) {
      const src = days.find((d) => d.id === app.absAdd!.from && d.abs.length);
      if (src && src.id !== week[0].id) {
        const have = new Set(week[0].abs.map((e) => e.id));
        week = [{ ...week[0], abs: [...week[0].abs, ...src.abs.filter((e) => !have.has(e.id))] }, ...week.slice(1)];
      }
    }
    const list = (d: PlanDay) => [...d.exercises, ...d.abs];
    const findDay = (exerciseId: string, dayId?: string) =>
      week.find((d) => d.id === dayId && list(d).some((e) => e.id === exerciseId)) ?? week.find((d) => list(d).some((e) => e.id === exerciseId));

    const p = data.profile;
    // Coach yourself "Start over" (owner, Dec 14): check-ins before the restart day stay saved but no longer
    // count; the first check-in after it is the new Before, and the weeks count from it
    // (Dec 15: Hima can restart a client's progress from the dashboard too; the package weeks keep their own dates)
    const restartAt = p && typeof p.health_sync?.restart_at === 'string' ? (p.health_sync.restart_at as string) : null;
    const cis = restartAt ? data.checkins.filter((c) => c.checkin_date >= restartAt) : data.checkins;
    const start = restartAt
      ? (cis[0]?.weight_kg ?? app.weight)
      : p?.start_weight_kg ? Number(p.start_weight_kg) : data.checkins[0]?.weight_kg ?? app.weight;
    const ws = [start, ...cis.map((c) => c.weight_kg)];
    if (ws.length < 2) ws.push(app.lastCheckin?.weight ?? start);

    // a coached client counts from the package; a self-coached person (or one whose package is
    // long over) from the day the account started, with no package end to count down to
    const onPackage = !!(p?.coached && p.package_start && p.package_weeks);
    // on their own: from the first check-in, else the day their own plan started, else today
    // (never from account creation: a person who only built a plan today is in week 1)
    const begin = (onPackage ? p!.package_start : null) ?? cis[0]?.checkin_date ?? restartAt ?? (!data.noWorkout ? data.startDate : null) ?? ymd(new Date());
    const passed = Math.max(0, daysSince(begin));
    // a paid package runs on its own dates; a self-coached program pauses for comeback breaks
    const wPassed = onPackage ? passed : Math.max(0, passed - (app.pausedDays ?? 0));
    const total = onPackage ? p!.package_weeks! : Math.max(12, Math.floor(wPassed / 7) + 1);
    // an exact last day from Hima counts down to that day (the weeks hold the length rounded up)
    const exactEnd = onPackage ? ((p as { package_end?: string | null }).package_end ?? null) : null;
    const daysLeft = !onPackage ? 0 : exactEnd ? Math.max(0, -daysSince(exactEnd)) : Math.max(0, total * 7 - passed);
    const program = { week: Math.min(total, Math.floor(wPassed / 7) + 1), total, daysLeft, begin };

    // streak: training days in a row, walking back from today over calendar days, in plan order.
    // A trained day counts. An untrained day whose plan slot was a rest day doesn't break it.
    // Today not trained yet doesn't break it. One missed day per streak is a free pass; a second ends it.
    // Going back a day: a trained day or a rest slot moved the plan on by one; a missed day did not.
    let streak = 0;
    let slot = shift;
    let freePass = 1;
    const now = new Date();
    for (let k = 0; k < 120; k++) {
      const dt = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - k));
      if (k === 0) {
        if (trained.has(dt)) streak++;
        continue;
      }
      const prev = (slot - 1 + n) % n;
      if (trained.has(dt)) {
        streak++;
        slot = prev;
      } else if (data.days[prev]?.rest) slot = prev;
      else if (freePass > 0) freePass--;
      else break;
    }
    // counted messages (owner, Dec 22): training days missed since the last training (today not counted),
    // and, when today or the last days were trained after a break, how many training days back and how long the break was.
    // Walks back over calendar days in plan order, like the streak: a rest slot neither counts nor breaks.
    const dayAt = (k: number) => ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - k));
    let missedNow: number | null = null;
    let backRun = 0;
    let backGap = 0;
    if (trained.size) {
      let s = shift;
      let m = 0;
      let run = trained.has(todayStr) ? 1 : 0;
      let gap = 0;
      let phase: 'missed' | 'run' | 'gap' = run ? 'run' : 'missed';
      let ended = false;
      for (let k = 1; k < 120; k++) {
        const dt = dayAt(k);
        const prev = (s - 1 + n) % n;
        if (trained.has(dt)) {
          if (phase === 'missed') phase = 'run';
          if (phase === 'gap') {
            ended = true;
            break;
          }
          run++;
          s = prev;
        } else if (data.days[prev]?.rest) s = prev;
        else if (phase === 'missed') m++;
        else {
          phase = 'gap';
          gap++;
        }
      }
      missedNow = trained.has(todayStr) ? 0 : m;
      // a run after a break: the break must have ended with a training day (not the first training ever)
      const sawEnd = ended && gap > 0;
      backRun = trained.has(todayStr) && sawEnd ? run : 0;
      backGap = sawEnd ? gap : 0;
    }
    // the latest day each exercise was trained (for muscle recovery)
    const bestOf = (id: string) => {
      let b = data.best?.[id];
      const t = data.today;
      if (t && t.date < todayStr) for (const x of t.sets[id] ?? []) b = better(b, x);
      return b ?? (data.history[id]?.length ? data.history[id].reduce<{ kg: number; reps: number } | undefined>((a, x) => better(a, x), undefined)! : null);
    };
    const lastDone: Record<string, string> = { ...(data.lastDay ?? {}) };
    if (data.today?.date) for (const [id, l] of Object.entries(data.today.sets)) if (l.length && !(lastDone[id] > data.today.date)) lastDone[id] = data.today.date;

    // 'loading' (not known yet, or a request failed) lets the person in; the gate only shows on a known answer
    const access: Access = (() => {
      if (!p) return uid ? 'loading' : 'none';
      if (p.role === 'coach') return 'coach';
      const now = Date.now();
      const live = (x: Sub) => !x.revoked_at && (!x.expires_at || Date.parse(x.expires_at) > now);
      // an exact last day set by Hima (Dec 15): access ends when that day is over, no grace days
      const exactEnd = (p as { package_end?: string | null }).package_end;
      const pkgEnd = p.package_start && p.package_weeks ? (exactEnd ? localDate(exactEnd).getTime() + DAY : localDate(p.package_start).getTime() + (p.package_weeks * 7 + GRACE_DAYS) * DAY) : 0;
      // a running 1-on-1 package always counts, whatever "coached" says (it must never lock a Hima client out)
      if (pkgEnd > now || (data.subs ?? []).some((x) => x.kind === 'hima' && live(x))) return 'hima';
      if ((data.subs ?? []).some((x) => x.kind === 'self' && live(x))) return 'self';
      // free access from the coach: Coach-yourself level until its last day (a better access above wins)
      if (freeActive(p.free_until)) return 'self';
      // the purchases could not be read yet: don't gate on a missing answer
      if (!data.subs) return 'loading';
      return p.coached ? 'pending' : 'none';
    })();

    // Look-first preview (owner, Dec 15): someone who never had a package may look at everything after the
    // tour; signed out, only after choosing "Look around" (app.preview). An ended package stays locked.
    const everPaid = !!p && (!!p.package_start || !!p.free_until || (data.subs ?? []).length > 0);
    const preview =
      p?.role !== 'coach' && (session ? !!p && (access === 'none' || access === 'pending') && !everPaid : !!app.preview);
    // using a feature while looking around: the plans page, nothing saved
    const guard = <A extends unknown[], R>(f: (...a: A) => R, none: R) =>
      preview
        ? (..._a: A): R => {
            openPlans();
            return none;
          }
        : f;
    // (a backstop: those pages are not opened while looking around)
    const PREVIEW_ERR = 'failed' as const;

    return {
      access,
      preview,
      previewTab: p?.coached ? 'hima' : 'self',
      everPaid,
      authReady,
      streak,
      missedNow,
      backRun,
      backGap,
      session,
      profile: p,
      week,
      todayWorkout: week[0],
      makeUp,
      meals: (() => {
        const m0 = mealsFor(data.meals, foodDayStart(!!app.ramadan));
        const m = makeUp?.pick === 'carbs' && !app.ramadan ? cutPlan(m0, app.sex) : m0;
        // fasting / Ramadan: Iftar, the evening meal, and Suhoor (first + last meals together); same totals
        return app.ramadan ? { ...m, meals: fastingMeals(m.meals) } : m;
      })(),
      // no own plan yet (none, or only the starter copy every new account gets): a coached client waits
      // for Hima's plan, a Coach-yourself user is asked to build their own. Nobody sees the starter plan.
      // while looking around the sample plan is shown, so there is something to look at
      workoutWaiting: !preview && !!p && p.role !== 'coach' && !!data.noWorkout,
      mealsWaiting: !preview && !!p && p.role !== 'coach' && !!data.noMeals,
      checkins: cis,
      restartAt,
      // an Apple subscription that will charge again (not cancelled): deleting the account does not stop it
      appleRenews: (data.subs ?? []).some((x) => !x.revoked_at && (!x.expires_at || Date.parse(x.expires_at) > Date.now()) && x.auto_renew !== false),
      hadSelf: (data.subs ?? []).some((x) => x.kind === 'self'),
      paidDirect: access === 'hima' && !(data.subs ?? []).some((x) => x.kind === 'hima' && !x.revoked_at && (!x.expires_at || Date.parse(x.expires_at) > Date.now())),
      weights: ws,
      program,
      dayNumber: passed + 1,
      workoutsDone: data.trained.length,
      trainedDates: data.trained,
      ...(() => {
        const last = data.trained.length ? [...data.trained].sort().slice(-1)[0] : null;
        const today0 = ymd(new Date());
        return {
          lastTrained: last,
          daysAway: last ? Math.max(0, daysSince(last)) : null,
          comebackOn: !!app.comeback && app.comeback.start <= today0 && today0 <= app.comeback.until,
        };
      })(),
      findDay,
      todaySlot: shift,
      todaySets: (exerciseId: string, date?: string) => (data.today?.date === (date ?? todayStr) ? (data.today.sets[exerciseId] ?? []) : []),
      lastDone,
      bestOf,
      setTodayWorkout: guard(setTodayWorkout, undefined),
      signUp,
      verifyEmail,
      signInApple,
      resetSend,
      resetConfirm,
      signIn,
      signOut,
      deleteAccount,
      saveProfile,
      startOver: guard(startOver, Promise.resolve(PREVIEW_ERR)),
      addCheckin: guard(addCheckin, Promise.resolve(PREVIEW_ERR)),
      logSets: guard(logSets, Promise.resolve()),
      photoUrl,
      saveWorkout: guard(saveWorkout, Promise.resolve(PREVIEW_ERR)),
      saveMeals: guard(saveMeals, Promise.resolve(PREVIEW_ERR)),
      planDays: data.days,
      planMeals: data.meals,
      refresh,
    };
    // dayKey: today's slot, the streak and todaySets are worked out again when the day changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, pos, dayKey, foodKey, app.preview, app.ramadan, app.pausedDays, app.comeback, app.makeups, app.absAdd, app.sex, setTodayWorkout, authReady, session, app.weight, app.lastCheckin, signUp, verifyEmail, signInApple, resetSend, resetConfirm, signIn, signOut, deleteAccount, saveProfile, startOver, addCheckin, logSets, photoUrl, saveWorkout, saveMeals, refresh]);

  // remember the longest streak (shown on Home, and kept when a break resets the current one)
  useEffect(() => {
    if (app.hydrated && value.streak > (app.bestStreak ?? 0)) appSet({ bestStreak: value.streak });
  }, [app.hydrated, value.streak, app.bestStreak, appSet]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

/** Which way the weight should go: 1 = down (lose fat), -1 = up (build muscle), 0 = hold (start = goal).
 * The goal picked wins over start-vs-goal, so a cut that turned into a build is not "goal reached" too early. */
export function goalWay(goal: Goal | undefined, start: number, target: number): 1 | -1 | 0 {
  if (goal === 'fat') return 1;
  if (goal === 'muscle') return -1;
  const d = start - target;
  return Math.abs(d) < 0.05 ? 0 : d > 0 ? 1 : -1;
}

/** Progress to the goal weight: reached (at or past it, the way it should go) and 0..1 of the way there. */
export function goalProgress(goal: Goal | undefined, start: number, current: number, target: number) {
  const way = goalWay(goal, start, target);
  const toGo = Math.abs(current - target);
  if (way === 0) return { way, toGo, reached: toGo < 0.5, pct: toGo < 0.5 ? 1 : 0 };
  const reached = (current - target) * way <= 0;
  const span = (start - target) * way; // > 0 when the start is on the right side of the goal
  const pct = reached ? 1 : span > 0.05 ? Math.max(0, Math.min(1, ((start - current) * way) / span)) : 0;
  return { way, toGo, reached, pct };
}

/** How far today's workout is: sets ticked / sets planned, and the first exercise not finished yet. */
export function workoutProgress(day: PlanDay, todaySets: (exerciseId: string) => { set_no: number }[]) {
  let done = 0;
  let total = 0;
  let resume: Exercise | undefined;
  for (const e of dayList(day)) {
    const got = Math.min(e.sets, todaySets(e.id).length);
    done += got;
    total += e.sets;
    if (!resume && got < e.sets) resume = e;
  }
  return { done, total, resume, complete: total > 0 && done >= total };
}

/** "N exercises" with the right word: English singular for 1; Arabic (MSA) 1 and 2 as words, 3-10 plural,
 * 11 and up singular accusative ("تمرينًا"). */
export function countExercises(k: number, lang: 'en' | 'ar', en: [string, string] = ['exercise', 'exercises']) {
  if (lang !== 'ar') return `${k} ${k === 1 ? en[0] : en[1]}`;
  const h = k % 100;
  if (k === 1) return 'تمرين واحد';
  if (k === 2) return 'تمرينان';
  if (h >= 3 && h <= 10) return `${k} تمارين`;
  if (h >= 11) return `${k} تمرينًا`;
  return `${k} تمرين`;
}

/** Everything logged set by set on one day, in order: weights first, then abs. */
export const dayList = (day: PlanDay): Exercise[] => [...day.exercises, ...day.abs];
