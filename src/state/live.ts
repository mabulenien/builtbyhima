// The running workout, shared live between the iPhone app and the Apple Watch app:
// which exercise is open, the sets ticked, and one rest timer. Either side can change it;
// the newest change wins for the rest timer and the open exercise; the sets of both sides are merged by
// set number (a set is only dropped when the side that unticked it says so). When rest ends the phone rings (a local notification with sound,
// also when it is locked or the app is closed) and the watch taps the wrist.
import { AppState, Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Notifications from 'expo-notifications';

import { lastWatchLive, onWatchLive, sendLiveToWatch, type LiveState } from '../../modules/watch-bridge';

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const REST_ID = 'live:rest';

const blank = (): LiveState => ({ from: 'phone', at: 0, date: ymd(new Date()), dayId: '', active: false, current: '', sets: {}, restEnd: 0, restTotal: 0 });

let state: LiveState = blank();
type SetRow = { set_no: number; kg: number; reps: number };
type SetMap = Record<string, SetRow[]>;
/** set numbers unticked on the phone (and not ticked again), per exercise id: sent with every change, so a
 * message the watch missed is made good by the next one */
let myRemoved: Record<string, number[]> = {};
/** the watch's unticked numbers as it last sent them: sent back as `seen`, so the watch can tell a set it unticked
 * and then sees again from here was ticked again here, not an old copy */
let peerRemoved: Record<string, number[]> = {};
const listeners = new Set<(s: LiveState, fromWatch: boolean, hrOnly: boolean) => void>();
let restText = { title: 'Rest is over 💪', body: 'Time for your next set.' };

/** the exercise open on the phone right now (null = none), so a workout started on the watch can open it */
export let openExercise: string | null = null;
export function setOpenExercise(id: string | null) {
  openExercise = id;
}

export function setRestText(title: string, body: string) {
  restText = { title, body };
}

/** A workout still running (changed in the last 3 hours) keeps the day it started on, also after
 * midnight: its sets count for that day and nothing resets mid-workout. Otherwise a new day starts clean.
 * A workout with no change for 3 hours is over: the next one starts its own clock (the report's minutes). */
const STILL_RUNNING = 3 * 3600 * 1000;
export function getLive(): LiveState {
  const idle = state.at > 0 && Date.now() - state.at > STILL_RUNNING;
  if (state.date !== ymd(new Date()) && !(state.active && !idle)) {
    state = blank();
    myRemoved = {};
    peerRemoved = {};
    heart = [];
  } else if (idle && (state.active || state.startedAt)) {
    state = { ...state, active: false, current: '', restEnd: 0, restTotal: 0, cardioStart: 0, startedAt: undefined };
    heart = [];
  }
  return state;
}

/** One exercise's sets from both sides, by set number. Only the numbers in removed go.
 * keepOut: numbers unticked on this side that the other side had not seen yet: its copy of them is old, so they stay out. */
export function mergeSetLists(mine: SetRow[] = [], theirs: SetRow[] = [], removed: number[] = [], keepOut: number[] = []): SetRow[] {
  const gone = new Set(removed.map(Number));
  const out = new Set(keepOut.map(Number));
  const byNo = new Map<number, SetRow>();
  for (const x of mine) if (!gone.has(Number(x.set_no))) byNo.set(Number(x.set_no), x);
  for (const x of theirs) if (Number(x.set_no) > 0 && !out.has(Number(x.set_no))) byNo.set(Number(x.set_no), x);
  return Array.from(byNo.values()).sort((a, b) => a.set_no - b.set_no);
}

/** Per exercise: the numbers unticked here (myRemoved) that the watch had not applied when it sent its message.
 * An older watch build sends no `seen`: then nothing is kept out (as before). */
function notSeen(seen: Record<string, number[]> | undefined): Record<string, number[]> {
  if (!seen) return {};
  const out: Record<string, number[]> = {};
  for (const [id, list] of Object.entries(myRemoved)) {
    const saw = new Set((seen[id] ?? []).map(Number));
    const left = list.filter((n) => !saw.has(n));
    if (left.length) out[id] = left;
  }
  return out;
}

function mergeSets(mine: SetMap, theirs: SetMap = {}, removed: Record<string, number[]> = {}, keepOut: Record<string, number[]> = {}): SetMap {
  const out: SetMap = { ...mine };
  const ids = Array.from(new Set([...Object.keys(theirs), ...Object.keys(removed)]));
  for (const id of ids) out[id] = mergeSetLists(mine[id], theirs[id], removed[id], keepOut[id]);
  return out;
}

const countSets = (m: SetMap) => Object.values(m).reduce((a, l) => a + (l?.length ?? 0), 0);

/** myRemoved without the numbers that are ticked again, and without empty lists */
function pruneRemoved(sets: SetMap): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const [id, list] of Object.entries(myRemoved)) {
    const have = new Set((sets[id] ?? []).map((x) => Number(x.set_no)));
    const left = list.filter((n) => !have.has(n));
    if (left.length) out[id] = left;
  }
  myRemoved = out;
  return out;
}

/** The day the running workout started (today when none is running): the date its sets are saved on. */
export function workoutDate(): string {
  return getLive().date;
}

export function subscribeLive(cb: (s: LiveState, fromWatch: boolean, hrOnly: boolean) => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

// Rest over while the app is open: a soft two-note chime (assets/sounds/rest-done.m4a) plays, mixed with
// the person's music and quieter than it, instead of the system's ringtone. When the app is closed or in
// the background the notification below rings instead.
let chime: AudioPlayer | null = null;
let chimeTimer: ReturnType<typeof setTimeout> | null = null;
function playChime() {
  if (AppState.currentState !== 'active') return;
  try {
    if (!chime) {
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
      chime = createAudioPlayer(require('../../assets/sounds/rest-done.m4a'));
    }
    chime.seekTo(0);
    chime.play();
  } catch {
    // no sound is better than a crash mid-workout
  }
}
function scheduleChime(end: number) {
  if (chimeTimer) clearTimeout(chimeTimer);
  chimeTimer = null;
  const wait = end - Date.now();
  if (!end || wait < 1000) return;
  chimeTimer = setTimeout(playChime, wait);
}
/** true for the rest notification while the app is on screen: the chime plays instead (no banner, no ringtone) */
export const restInApp = (id: string) => id === REST_ID && AppState.currentState === 'active';

let lastRestEnd = 0;
/** one notification at the end of rest, with sound; moved or cancelled when rest changes */
async function scheduleRest(end: number) {
  if (Platform.OS === 'web' || end === lastRestEnd) return;
  lastRestEnd = end;
  scheduleChime(end);
  await Notifications.cancelScheduledNotificationAsync(REST_ID).catch(() => {});
  if (!end || end - Date.now() < 1500) return;
  await Notifications.scheduleNotificationAsync({
    identifier: REST_ID,
    content: { title: restText.title, body: restText.body, sound: 'defaultRingtone', categoryIdentifier: 'rest', data: { url: '' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(end) },
  }).catch(() => {});
}

function emit(fromWatch: boolean, hrOnly = false) {
  for (const cb of listeners) cb(state, fromWatch, hrOnly);
}

/** Change the running workout from the phone and tell the watch. */
export function publishLive(patch: Partial<Omit<LiveState, 'from' | 'at' | 'removed'>>) {
  const cur = getLive();
  let sets = cur.sets;
  if (patch.sets && patch.current === undefined) {
    // a set ticked or unticked on the phone: this list is the phone's own, and a number that left it was unticked here
    for (const [id, list] of Object.entries(patch.sets)) {
      const now = new Set((list ?? []).map((x) => Number(x.set_no)));
      const gone = (cur.sets[id] ?? []).map((x) => Number(x.set_no)).filter((n) => !now.has(n));
      if (gone.length) myRemoved[id] = Array.from(new Set([...(myRemoved[id] ?? []), ...gone]));
    }
    sets = { ...cur.sets, ...patch.sets };
  } else if (patch.sets) {
    // an exercise screen opening: its list may not have the watch's newest sets yet, so nothing is dropped
    sets = mergeSets(cur.sets, patch.sets);
  }
  const removed = pruneRemoved(sets);
  const starting = !!patch.active && !cur.active;
  state = { ...cur, ...patch, sets, removed, seen: peerRemoved, from: 'phone', at: Date.now(), date: cur.date };
  // the report's minutes count from the first set ticked, not from opening an exercise
  if (starting) {
    state.startedAt = undefined;
    heart = [];
  }
  if (state.active && !state.startedAt && patch.current === undefined && countSets(sets) > countSets(cur.sets)) state.startedAt = Date.now();
  scheduleRest(state.restEnd);
  sendLiveToWatch(state);
  emit(false);
}

/** heart rate readings from the watch during this workout (for the report) */
let heart: number[] = [];
export function heartReadings() {
  return heart;
}

function fromWatch(s: LiveState) {
  if (!s) return;
  // a heart rate reading (every 5 s): only the number changes, never the sets, rest or open exercise
  if (s.hrOnly) {
    if (s.hr && s.hr > 0 && state.active) {
      heart.push(s.hr);
      state = { ...state, hr: s.hr };
      emit(true, true);
    }
    return;
  }
  if (s.at <= state.at) return;
  const cur = getLive();
  // the watch dates its workout by the day it started: past midnight it still joins the workout running here
  if (s.date !== ymd(new Date()) && s.date !== cur.date) return;
  const starting = !!s.active && !cur.active;
  if (starting) heart = [];
  if (s.hr && s.hr > 0) heart.push(s.hr);
  // never replaced: a set ticked here that the watch had not seen yet stays; only the watch's unticks go.
  // A set unticked here that the watch still lists before it heard of the untick stays unticked.
  const sets = mergeSets(cur.sets, s.sets ?? {}, s.removed ?? {}, notSeen(s.seen));
  const removed = pruneRemoved(sets);
  peerRemoved = s.removed ?? {};
  state = {
    ...s,
    date: cur.active ? cur.date : s.date,
    sets,
    removed,
    seen: peerRemoved,
    startedAt: starting ? undefined : cur.startedAt,
  };
  // the report's minutes count from the first set ticked
  if (state.active && !state.startedAt && countSets(sets) > countSets(cur.sets)) state.startedAt = Date.now();
  scheduleRest(state.restEnd);
  emit(true);
}

let started = false;
/** Start listening to the watch (once, at app start). */
export function startLive() {
  if (started) return;
  started = true;
  const early = lastWatchLive();
  if (early) fromWatch(early);
  onWatchLive(fromWatch);
}

/** A move held for time (a plank): its "reps" are seconds. Told by a seconds flag, or by the name / id. */
export function isTimed(e: { id: string; en?: string; seconds?: boolean }): boolean {
  return !!e.seconds || /plank/i.test(e.id) || /plank|\(seconds?\)/i.test(e.en ?? '');
}
