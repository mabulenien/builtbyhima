// Real data from the backend: the login, the client's profile, their own copy of
// the workout and meal plans, check-ins with photos and the sets they logged.
// Until someone signs in (and while offline) the app shows the built-in plans.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { AppState } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { claimThisDevice, checkThisDevice } from '../lib/device';
import { forgetPushToken } from '../components/PushToken';
import { callFunction, supabase } from '../lib/supabase';
import { week as builtInWeek, type Exercise, type PlanDay } from '../data/plan';
import { mealPlan as builtInMeals, mealsFor, type Meal } from '../data/sample';
import { foodDayStart, Goal, Sex, useApp } from './app';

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
  created_at: string;
};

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

type Sub = { kind: 'self' | 'hima'; expires_at: string | null; revoked_at: string | null };

/** what this person may use: the coach; an active 1-on-1 package; an active Coach yourself subscription (or its free week);
 *  'pending' = picked Hima but no package yet (or it ended); 'none' = nothing active */
export type Access = 'loading' | 'coach' | 'hima' | 'self' | 'pending' | 'none';
/** days a finished package still works, so a late renewal doesn't cut the client off */
const GRACE_DAYS = 3;

type Cached = { subs?: Sub[]; startDate: string; days: PlanDay[]; meals: MealPlan; checkins: Checkin[]; history: History; profile: Profile | null; trained: string[]; noWorkout?: boolean; noMeals?: boolean; today?: TodaySets; lastDay?: Record<string, string> };

type Ctx = {
  access: Access;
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
  /** start weight then every check-in, oldest first (at least 2 points) */
  weights: number[];
  /** training days in a row (rest days in the plan don't break it) */
  streak: number;
  /** week of the program, total weeks and days left */
  program: { week: number; total: number; daysLeft: number };
  /** day N of the journey (day 1 = the day the package or account started) */
  dayNumber: number;
  /** training days logged (last 120 days) */
  workoutsDone: number;
  /** days trained (yyyy-mm-dd) */
  trainedDates: string[];
  /** sets of this exercise already ticked today, or on the given day (saved or waiting to send) */
  todaySets: (exerciseId: string, date?: string) => SetDone[];
  /** latest day (yyyy-mm-dd) each exercise was trained, last 120 days */
  lastDone: Record<string, string>;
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
  const dels = await readDeletes();
  const done: OutRow[] = [];
  for (const r of dels) if (await deleteSets([r])) done.push(r);
  if (done.length) await editBox(OUTBOX_DEL, readDeletes, [], done);
  const rows = await readOutbox();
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
const daysSince = (s: string) => {
  const now = new Date();
  return Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - localDate(s).getTime()) / DAY);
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

/** The signed-in user id, read fresh (right after sign-up the screen's copy can be a moment behind). */
async function currentUid(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/**
 * Photo rule (Hima, 30 Nov 2026): keep the photos of the FIRST check-in for good,
 * plus the photos of the latest 2 check-ins. Older photo sets are deleted to save
 * space; the numbers (weight, measurements, body fat) are always kept.
 */
async function prunePhotos(uid: string) {
  const { data: rows } = await supabase
    .from('checkins')
    .select('id, photo_front, photo_side, photo_back')
    .eq('client_id', uid)
    .order('checkin_date')
    .order('created_at');
  const withPhotos = (rows ?? []).filter((r) => r.photo_front || r.photo_side || r.photo_back);
  if (withPhotos.length <= 3) return;
  const drop = withPhotos.slice(1, -2); // not the first, not the latest two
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

/** Plan days from the database, made safe for the screens (missing fields filled in). */
function cleanDays(raw: unknown): PlanDay[] {
  if (!Array.isArray(raw) || raw.length === 0) return builtInWeek;
  const ex = (e: Partial<Exercise>): Exercise => ({
    id: String(e.id ?? ''),
    en: String(e.en ?? ''),
    ar: String(e.ar ?? e.en ?? ''),
    sets: Math.max(1, Number(e.sets) || 3),
    reps: String(e.reps ?? '10'),
    primary: (e.primary ?? 'chest') as Exercise['primary'],
    secondary: e.secondary,
    bodyweight: e.bodyweight,
    rest: e.rest,
    note: e.note,
    last: [],
  });
  return raw.map((d: Partial<PlanDay>, i) => ({
    id: String(d.id ?? `day${i}`),
    en: String(d.en ?? ''),
    ar: String(d.ar ?? d.en ?? ''),
    minutes: Number(d.minutes) || 60,
    rest: !!d.rest,
    exercises: Array.isArray(d.exercises) ? d.exercises.map(ex) : [],
    abs: Array.isArray(d.abs) ? d.abs.map(ex) : [],
    cardio: d.cardio ?? { minutes: 0, en: '', ar: '' },
  }));
}

/** Upload one photo, made smaller first (about 1080 px wide, JPEG). */
async function uploadPhoto(path: string, uri: string) {
  const img = await ImageManipulator.manipulate(uri).resize({ width: 1080 }).renderAsync();
  const out = await img.saveAsync({ compress: 0.72, format: SaveFormat.JPEG, base64: true });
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
  const loaded = useRef<string | null>(null);

  // the saved login, and any sign in / sign out after that
  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data: d }) => setSession(d.session))
      .catch(() => {})
      .finally(() => setAuthReady(true));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // the last data we had, for opening the app offline
  useEffect(() => {
    if (!uid) return;
    AsyncStorage.getItem(`${CACHE}:${uid}`)
      .then((raw) => {
        if (raw && loaded.current !== uid) {
          setData({ ...blank(), ...JSON.parse(raw) });
          setPlanReady(true);
        }
      })
      .catch(() => {});
  }, [uid]);

  const refresh = useCallback(async () => {
    if (!uid) return;
    await flushOutbox();
    const [p, w, m, c, s, sb] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('workout_plans').select('title, start_date, days').eq('client_id', uid).eq('is_active', true).maybeSingle(),
      supabase.from('nutrition_plans').select('title, kcal, protein_g, carbs_g, fat_g, water_ml, meals').eq('client_id', uid).eq('is_active', true).maybeSingle(),
      supabase.from('checkins').select('id, checkin_date, weight_kg, waist_cm, neck_cm, hips_cm, body_fat_pct, photo_front, photo_side, photo_back, coach_reply').eq('client_id', uid).order('checkin_date').order('created_at'),
      supabase.from('set_logs').select('exercise_id, performed_on, set_no, kg, reps, day_id').eq('client_id', uid).gte('performed_on', ymd(new Date(Date.now() - 120 * DAY))).order('performed_on', { ascending: false }).order('set_no'),
      supabase.from('subscriptions').select('kind, expires_at, revoked_at').eq('user_id', uid),
    ]);
    if (p.error && w.error) return; // offline: keep what we have
    const history: History = {};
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
      // "last time" = the latest day before today
      latestDay[r.exercise_id] ??= r.performed_on;
      if (latestDay[r.exercise_id] !== r.performed_on) continue;
      (history[r.exercise_id] ??= []).push({ kg: Number(r.kg), reps: r.reps });
    }
    const next: Cached = {
      subs: (sb.data ?? []) as Sub[],
      profile: (p.data as Profile) ?? null,
      startDate: w.data?.start_date ?? ymd(new Date()),
      days: cleanDays(w.data?.days),
      meals: m.data
        ? { kcal: m.data.kcal, protein: m.data.protein_g, carbs: m.data.carbs_g, fat: m.data.fat_g, water: m.data.water_ml, meals: (m.data.meals as Meal[]) ?? [] }
        : builtInMealPlan,
      checkins: ((c.data ?? []) as Checkin[]).map((x) => ({ ...x, weight_kg: Number(x.weight_kg), body_fat_pct: x.body_fat_pct == null ? null : Number(x.body_fat_pct) })),
      history,
      today,
      trained: [...new Set(rows.map((r) => r.performed_on))].sort().reverse(),
      lastDay: latestDay,
      // no plan yet, or still the starter plan every new account gets: the coach has not sent one
      noWorkout: !w.error && (!w.data || w.data.title === STARTER_WORKOUT),
      noMeals: !m.error && (!m.data || m.data.title === STARTER_MEALS),
    };
    loaded.current = uid;
    setData(next);
    setPlanReady(true);
    AsyncStorage.setItem(`${CACHE}:${uid}`, JSON.stringify(next)).catch(() => {});
  }, [uid]);

  useEffect(() => {
    if (uid) refresh();
    else {
      loaded.current = null;
      setData(blank());
      setPlanReady(false);
    }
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
  }, [planReady, app.hydrated, data.days, data.startDate, data.trained, pos?.i, pos?.d, pos?.start, dayKey]);

  // keep the anchor on the server too, so signing out or a new phone doesn't lose a swap
  useEffect(() => {
    const prof = data.profile;
    if (!uid || !pos || !prof || prof.role === 'coach') return;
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

  // back online / back in the app: send any sets still waiting
  useEffect(() => {
    if (!uid) return;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') flushOutbox();
    });
    return () => sub.remove();
  }, [uid]);

  // copy the profile into the app's settings, so every screen shows the real person
  const profile = data.profile;
  useEffect(() => {
    if (!profile) return;
    const last = data.checkins[data.checkins.length - 1];
    appSet({
      onboarded: profile.onboarded,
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
    if (!coachWater || !uid) return;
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
  }, [coachWater, uid, appSet]);

  const signUp = useCallback(
    async (email: string, password: string) => {
      const r = await callFunction('sign-up', { email, password, name: app.name, lang: app.lang });
      if (!r.ok) return r.error ?? 'failed';
      if (r.data?.code_sent) return 'code';
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error) await claimThisDevice();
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
      if (!error) await claimThisDevice();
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
    if (!error) await claimThisDevice();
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
      const name = given || app.name;
      if (name && !prof?.full_name) patch.full_name = name;
      if (prof && !prof.onboarded) patch.lang = app.lang;
      if (Object.keys(patch).length) await supabase.from('profiles').update(patch).eq('id', res.user.id);
      await claimThisDevice();
      return null;
    } catch (e) {
      return (e as { code?: string })?.code === 'ERR_REQUEST_CANCELED' ? 'cancel' : 'failed';
    }
  }, [app.name, app.lang]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (!error) {
      await claimThisDevice();
      return null;
    }
    return /invalid/i.test(error.message) ? 'wrong_login' : /fetch|network/i.test(error.message) ? 'offline' : 'failed';
  }, []);

  const signOut = useCallback(async () => {
    if (uid) await AsyncStorage.removeItem(`${CACHE}:${uid}`).catch(() => {});
    await AsyncStorage.multiRemove(['bbh:set-drafts', 'bbh:supps']).catch(() => {});
    await forgetPushToken();
    await supabase.auth.signOut().catch(() => {});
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
    const check = async () => {
      if ((await checkThisDevice()) === 'other' && live) {
        await AsyncStorage.multiRemove([`${CACHE}:${uid}`, 'bbh:set-drafts', 'bbh:supps']).catch(() => {});
        await forgetPushToken();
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
    return null;
  }, [signOut]);

  const saveProfile = useCallback(
    async (patch: Partial<Profile>) => {
      const uid = await currentUid();
      if (!uid) return 'not_signed_in';
      const { data: row, error } = await supabase.from('profiles').update(patch).eq('id', uid).select('*').single();
      if (error) return 'failed';
      setData((d) => ({ ...d, profile: row as Profile }));
      return null;
    },
    [uid],
  );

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
        ? await supabase.from('checkins').update({ ...c }).eq('id', prev).select('id').single()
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
      await prunePhotos(uid).catch(() => {});
      await refresh();
      return null;
    },
    [uid, refresh],
  );

  // Sets are kept on the phone first, then sent. Any that fail (no signal) wait in an outbox
  // and go up the next time the app opens or comes back online, so nothing ticked is lost.
  const logSets = useCallback(
    async (dayId: string | undefined, exerciseId: string, sets: SetDone[], opts?: { date?: string; removed?: number[] }) => {
      const id = await currentUid();
      const removed = (opts?.removed ?? []).filter((no) => !sets.some((s) => s.set_no === no));
      if (!sets.length && !removed.length) return;
      const todayStr = ymd(new Date());
      const performed_on = opts?.date && opts.date <= todayStr ? opts.date : todayStr;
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
        if (uid) AsyncStorage.setItem(`${CACHE}:${uid}`, JSON.stringify(next)).catch(() => {});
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
      const ok = await supabase
        .from('set_logs')
        .upsert(rows, { onConflict: 'client_id,performed_on,exercise_id,set_no' })
        .then(
          (r) => !r.error,
          () => false,
        );
      // ticked again after an untick that is still waiting: the waiting delete must not remove it later
      if (!ok) await addToOutbox(rows);
      else await editBox(OUTBOX_DEL, readDeletes, [], rows);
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
          const next = { ...d, days, startDate };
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
          const next = { ...d, meals: plan };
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
    const withLast = (e: Exercise): Exercise => ({ ...e, last: data.history[e.id] ?? [] });
    const days = data.days.map((d) => ({ ...d, exercises: d.exercises.map(withLast), abs: d.abs.map(withLast) }));
    const week = [...days.slice(shift), ...days.slice(0, shift)];
    const list = (d: PlanDay) => [...d.exercises, ...d.abs];
    const findDay = (exerciseId: string, dayId?: string) =>
      week.find((d) => d.id === dayId && list(d).some((e) => e.id === exerciseId)) ?? week.find((d) => list(d).some((e) => e.id === exerciseId));

    const p = data.profile;
    const start = p?.start_weight_kg ? Number(p.start_weight_kg) : data.checkins[0]?.weight_kg ?? app.weight;
    const ws = [start, ...data.checkins.map((c) => c.weight_kg)];
    if (ws.length < 2) ws.push(app.lastCheckin?.weight ?? start);

    const total = p?.package_weeks ?? 12;
    const begin = p?.package_start ?? p?.created_at?.slice(0, 10) ?? ymd(new Date());
    const passed = Math.max(0, daysSince(begin));
    const program = { week: Math.min(total, Math.floor(passed / 7) + 1), total, daysLeft: Math.max(0, total * 7 - passed) };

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
    // the latest day each exercise was trained (for muscle recovery)
    const lastDone: Record<string, string> = { ...(data.lastDay ?? {}) };
    if (data.today?.date) for (const [id, l] of Object.entries(data.today.sets)) if (l.length && !(lastDone[id] > data.today.date)) lastDone[id] = data.today.date;

    const access: Access = (() => {
      if (!p) return uid ? 'loading' : 'none';
      if (p.role === 'coach') return 'coach';
      const now = Date.now();
      const pkgEnd = p.package_start && p.package_weeks ? localDate(p.package_start).getTime() + (p.package_weeks * 7 + GRACE_DAYS) * DAY : 0;
      if (p.coached && pkgEnd > now) return 'hima';
      if ((data.subs ?? []).some((x) => x.kind === 'self' && !x.revoked_at && (!x.expires_at || Date.parse(x.expires_at) > now))) return 'self';
      return p.coached ? 'pending' : 'none';
    })();

    return {
      access,
      authReady,
      streak,
      session,
      profile: p,
      week,
      todayWorkout: week[0],
      meals: mealsFor(data.meals, foodDayStart(!!app.ramadan)),
      workoutWaiting: !!p?.coached && p.role !== 'coach' && !!data.noWorkout,
      mealsWaiting: !!p?.coached && p.role !== 'coach' && !!data.noMeals,
      checkins: data.checkins,
      weights: ws,
      program,
      dayNumber: passed + 1,
      workoutsDone: data.trained.length,
      trainedDates: data.trained,
      findDay,
      todaySlot: shift,
      todaySets: (exerciseId: string, date?: string) => (data.today?.date === (date ?? todayStr) ? (data.today.sets[exerciseId] ?? []) : []),
      lastDone,
      setTodayWorkout,
      signUp,
      verifyEmail,
      signInApple,
      resetSend,
      resetConfirm,
      signIn,
      signOut,
      deleteAccount,
      saveProfile,
      addCheckin,
      logSets,
      photoUrl,
      saveWorkout,
      saveMeals,
      planDays: data.days,
      planMeals: data.meals,
      refresh,
    };
    // dayKey: today's slot, the streak and todaySets are worked out again when the day changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, pos, dayKey, setTodayWorkout, authReady, session, app.weight, app.lastCheckin, signUp, verifyEmail, signInApple, resetSend, resetConfirm, signIn, signOut, deleteAccount, saveProfile, addCheckin, logSets, photoUrl, saveWorkout, saveMeals, refresh]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

/** Everything logged set by set on one day, in order: weights first, then abs. */
export const dayList = (day: PlanDay): Exercise[] => [...day.exercises, ...day.abs];
