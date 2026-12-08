// Real data from the backend: the login, the client's profile, their own copy of
// the workout and meal plans, check-ins with photos and the sets they logged.
// Until someone signs in (and while offline) the app shows the built-in plans.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { AppState } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { claimThisDevice, checkThisDevice } from '../lib/device';
import { callFunction, supabase } from '../lib/supabase';
import { week as builtInWeek, type Exercise, type PlanDay } from '../data/plan';
import { mealPlan as builtInMeals, mealsFor, type Meal } from '../data/sample';
import { Goal, Sex, useApp } from './app';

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
type TodaySets = { date: string; sets: Record<string, SetDone[]> };

type Cached = { startDate: string; days: PlanDay[]; meals: MealPlan; checkins: Checkin[]; history: History; profile: Profile | null; trained: string[]; noWorkout?: boolean; noMeals?: boolean; today?: TodaySets };

type Ctx = {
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
  /** sets of this exercise already ticked today (saved or waiting to send) */
  todaySets: (exerciseId: string) => SetDone[];
  /** index in planDays of today's workout */
  todaySlot: number;
  /** pick another workout of the plan for today; the order carries on from it */
  setTodayWorkout: (slot: number) => void;
  findDay: (exerciseId: string, dayId?: string) => PlanDay | undefined;
  /** null = account made and logged in; 'code' = a 6-digit code was emailed, call verifyEmail next; anything else is an error */
  signUp: (email: string, password: string) => Promise<string | null>;
  /** finishes sign-up with the emailed code; null when it worked */
  verifyEmail: (email: string, password: string, code: string) => Promise<string | null>;
  /** forgot password, step 1: email a code. null when it was sent */
  resetSend: (email: string) => Promise<string | null>;
  /** forgot password, step 2: check the code, set the new password, log in. null when it worked */
  resetConfirm: (email: string, code: string, password: string) => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<string | null>;
  saveProfile: (patch: Partial<Profile>) => Promise<string | null>;
  addCheckin: (c: NewCheckin, photos: Partial<Record<PhotoPos, string>>) => Promise<string | null>;
  logSets: (dayId: string | undefined, exerciseId: string, sets: SetDone[]) => Promise<void>;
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
async function addToOutbox(rows: OutRow[]) {
  const map = new Map((await readOutbox()).map((r) => [outKey(r), r]));
  for (const r of rows) map.set(outKey(r), r);
  await AsyncStorage.setItem(OUTBOX, JSON.stringify([...map.values()])).catch(() => {});
}
/** send the sets that could not go up before; keep any that still fail */
async function flushOutbox() {
  const rows = await readOutbox();
  if (!rows.length) return;
  const r = await supabase
    .from('set_logs')
    .upsert(rows, { onConflict: 'client_id,performed_on,exercise_id,set_no' })
    .then(
      (x) => !x.error,
      () => false,
    );
  if (r) await AsyncStorage.removeItem(OUTBOX).catch(() => {});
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
    const [p, w, m, c, s] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('workout_plans').select('title, start_date, days').eq('client_id', uid).eq('is_active', true).maybeSingle(),
      supabase.from('nutrition_plans').select('title, kcal, protein_g, carbs_g, fat_g, water_ml, meals').eq('client_id', uid).eq('is_active', true).maybeSingle(),
      supabase.from('checkins').select('id, checkin_date, weight_kg, waist_cm, neck_cm, hips_cm, body_fat_pct, photo_front, photo_side, photo_back, coach_reply').eq('client_id', uid).order('checkin_date').order('created_at'),
      supabase.from('set_logs').select('exercise_id, performed_on, set_no, kg, reps').eq('client_id', uid).gte('performed_on', ymd(new Date(Date.now() - 120 * DAY))).order('performed_on', { ascending: false }).order('set_no'),
    ]);
    if (p.error && w.error) return; // offline: keep what we have
    const history: History = {};
    const latestDay: Record<string, string> = {};
    const todayStr = ymd(new Date());
    const today: TodaySets = { date: todayStr, sets: {} };
    // sets waiting in the outbox (no signal) count too
    for (const r of [...(s.data ?? []), ...(await readOutbox()).filter((o) => o.client_id === uid)] as { exercise_id: string; performed_on: string; set_no: number; kg: unknown; reps: number }[]) {
      if (r.performed_on === todayStr) {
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
      profile: (p.data as Profile) ?? null,
      startDate: w.data?.start_date ?? ymd(new Date()),
      days: cleanDays(w.data?.days),
      meals: m.data
        ? { kcal: m.data.kcal, protein: m.data.protein_g, carbs: m.data.carbs_g, fat: m.data.fat_g, water: m.data.water_ml, meals: (m.data.meals as Meal[]) ?? [] }
        : builtInMealPlan,
      checkins: ((c.data ?? []) as Checkin[]).map((x) => ({ ...x, weight_kg: Number(x.weight_kg), body_fat_pct: x.body_fat_pct == null ? null : Number(x.body_fat_pct) })),
      history,
      today,
      trained: [...new Set((s.data ?? []).map((r) => r.performed_on as string))],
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
  const pos = app.planPos;
  const workoutDoneToday = app.workoutDone;
  useEffect(() => {
    const n = data.days.length;
    if (!n || !app.hydrated || !planReady) return;
    const today = ymd(new Date());
    if (!pos || pos.start !== data.startDate || pos.i >= n) {
      // first time (or a new plan): start where the old calendar had it, so nothing jumps
      const i = pos && pos.start === data.startDate ? 0 : (((daysSince(data.startDate) % n) + n) % n);
      appSet({ planPos: { i, d: today, start: data.startDate } });
      return;
    }
    if (pos.d === today) return;
    const trained = new Set(data.trained);
    let i = pos.i;
    let d = localDate(pos.d);
    for (let k = 0; k < 60 && ymd(d) < today; k++) {
      const slot = data.days[i];
      if (slot?.rest || trained.has(ymd(d)) || (k === 0 && workoutDoneToday)) i = (i + 1) % n;
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    }
    appSet({ planPos: { i, d: today, start: data.startDate } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planReady, app.hydrated, data.days, data.startDate, data.trained, pos?.i, pos?.d, pos?.start, new Date().toDateString()]);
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
  const coachWater = profile ? data.meals.water : null;
  useEffect(() => {
    if (coachWater) appSet({ waterGoal: coachWater });
  }, [coachWater, appSet]);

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
        await AsyncStorage.removeItem(`${CACHE}:${uid}`).catch(() => {});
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
      const { data: row, error } = await supabase
        .from('checkins')
        .insert({ client_id: uid, checkin_date: ymd(new Date()), ...c })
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
    async (dayId: string | undefined, exerciseId: string, sets: SetDone[]) => {
      const id = await currentUid();
      if (!sets.length) return;
      const performed_on = ymd(new Date());
      setData((d) => {
        const next = {
          ...d,
          today: {
            date: performed_on,
            sets: { ...(d.today?.date === performed_on ? d.today.sets : {}), [exerciseId]: sets },
          },
          trained: d.trained.includes(performed_on) ? d.trained : [performed_on, ...d.trained],
        };
        if (uid) AsyncStorage.setItem(`${CACHE}:${uid}`, JSON.stringify(next)).catch(() => {});
        return next;
      });
      if (!id) return;
      const rows = sets.map((s) => ({ client_id: id, performed_on, day_id: dayId ?? null, exercise_id: exerciseId, ...s }));
      const ok = await supabase
        .from('set_logs')
        .upsert(rows, { onConflict: 'client_id,performed_on,exercise_id,set_no' })
        .then(
          (r) => !r.error,
          () => false,
        );
      if (!ok) await addToOutbox(rows);
    },
    [uid],
  );

  // Self-coached people write their own plans. The row from sign-up is updated in place
  // (the database keeps the old version in plan_changes). Without a login it stays on the phone.
  const saveWorkout = useCallback(
    async (days: PlanDay[]) => {
      const startDate = ymd(new Date());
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
    [uid],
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
    const shift = pos && pos.start === data.startDate && pos.i < n ? pos.i : ((((daysSince(data.startDate) % n) + n) % n) as number);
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

    // streak: walk back from today; a planned rest day is skipped, a missed training day ends it
    const trained = new Set(data.trained);
    let streak = 0;
    for (let k = 0; k < 120; k++) {
      const dt = new Date(Date.now() - k * DAY);
      const slot = data.days[(((daysSince(data.startDate) - k) % n) + n) % n];
      if (trained.has(ymd(dt))) streak++;
      else if (slot?.rest || k === 0) continue;
      else break;
    }

    return {
      authReady,
      streak,
      session,
      profile: p,
      week,
      todayWorkout: week[0],
      meals: mealsFor(data.meals),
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
      todaySets: (exerciseId: string) => (data.today?.date === ymd(new Date()) ? (data.today.sets[exerciseId] ?? []) : []),
      setTodayWorkout,
      signUp,
      verifyEmail,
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
  }, [data, pos, setTodayWorkout, authReady, session, app.weight, app.lastCheckin, signUp, verifyEmail, resetSend, resetConfirm, signIn, signOut, deleteAccount, saveProfile, addCheckin, logSets, photoUrl, saveWorkout, saveMeals, refresh]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

/** Everything logged set by set on one day, in order: weights first, then abs. */
export const dayList = (day: PlanDay): Exercise[] => [...day.exercises, ...day.abs];
