// The running workout, shared live between the iPhone app and the Apple Watch app:
// which exercise is open, the sets ticked, and one rest timer. Either side can change it;
// the newest change wins. When rest ends the phone rings (a local notification with sound,
// also when it is locked or the app is closed) and the watch taps the wrist.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import { lastWatchLive, onWatchLive, sendLiveToWatch, type LiveState } from '../../modules/watch-bridge';

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const REST_ID = 'live:rest';

const blank = (): LiveState => ({ from: 'phone', at: 0, date: ymd(new Date()), dayId: '', active: false, current: '', sets: {}, restEnd: 0, restTotal: 0 });

let state: LiveState = blank();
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
 * midnight: its sets count for that day and nothing resets mid-workout. Otherwise a new day starts clean. */
const STILL_RUNNING = 3 * 3600 * 1000;
export function getLive(): LiveState {
  if (state.date !== ymd(new Date()) && !(state.active && Date.now() - state.at < STILL_RUNNING)) state = blank();
  return state;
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

let lastRestEnd = 0;
/** one notification at the end of rest, with sound; moved or cancelled when rest changes */
async function scheduleRest(end: number) {
  if (Platform.OS === 'web' || end === lastRestEnd) return;
  lastRestEnd = end;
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
export function publishLive(patch: Partial<Omit<LiveState, 'from' | 'at'>>) {
  const cur = getLive();
  state = { ...cur, ...patch, from: 'phone', at: Date.now(), date: cur.date };
  // the workout's start time, for the report at the end
  if (patch.active && !cur.active) {
    state.startedAt = Date.now();
    heart = [];
  }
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
  if (s.hr && s.hr > 0) heart.push(s.hr);
  const cur = getLive();
  // the watch dates its workout by its own clock: past midnight it still joins the workout running here
  if (s.date !== ymd(new Date()) && s.date !== cur.date) return;
  state = {
    ...s,
    date: cur.active ? cur.date : s.date,
    sets: { ...cur.sets, ...s.sets },
    startedAt: cur.startedAt ?? (s.active ? Date.now() : undefined),
  };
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
