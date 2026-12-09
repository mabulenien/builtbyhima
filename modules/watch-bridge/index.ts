// Links the BBH iPhone app with the Apple Watch app (iPhone only; does nothing on web, Android or Expo Go).
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

type Sub = { remove(): void };
type Bridge = {
  sendToday(json: string): void;
  sendWeek?(json: string): void;
  watchReady(): boolean;
  sendLive?(json: string): void;
  /** the phone's reminders, so the watch rings them itself (same ids: the system shows one) */
  sendNotes?(json: string): void;
  lastWatchLive?(): string;
  /** a set / action message is handled: the native inbox lets it go */
  ackWatch?(key: string): void;
  /** a listener for this kind just started: send everything of it still waiting */
  drainWatch?(kind: 'sets' | 'action'): void;
  addListener(event: 'onWatchSets' | 'onWatchLive' | 'onWatchAction', cb: (e: { json: string; key?: string }) => void): Sub;
};
const native = Platform.OS === 'ios' ? requireOptionalNativeModule<Bridge>('WatchBridge') : null;

function ack(key?: string) {
  if (!key) return;
  try {
    native?.ackWatch?.(key);
  } catch {
    // never break the app for the watch
  }
}

/** Messages kept by the native side until acked: each is handled once per run, acked when the handler is done
 * (a handler that fails leaves it there for the next launch). */
function listenKept<T>(event: 'onWatchSets' | 'onWatchAction', kind: 'sets' | 'action', cb: (v: T) => void | Promise<unknown>): () => void {
  if (!native?.addListener) return () => {};
  const seen = new Set<string>();
  try {
    const sub = native.addListener(event, (e) => {
      if (e.key) {
        if (seen.has(e.key)) return;
        seen.add(e.key);
      }
      let parsed: T;
      try {
        parsed = JSON.parse(e.json) as T;
      } catch {
        ack(e.key); // a broken message never gets better
        return;
      }
      let done: void | Promise<unknown>;
      try {
        done = cb(parsed);
      } catch {
        if (e.key) seen.delete(e.key);
        return;
      }
      Promise.resolve(done).then(
        () => ack(e.key),
        () => {
          if (e.key) seen.delete(e.key);
        },
      );
    });
    // an event sent before this listener existed was dropped: ask for what is still waiting
    try {
      native.drainWatch?.(kind);
    } catch {
      // older native build
    }
    return () => sub.remove();
  } catch {
    return () => {};
  }
}

/** All the sets of one exercise done on the watch, and the set numbers just unticked (removed). */
export type WatchSets = {
  date: string;
  dayId: string;
  exerciseId: string;
  sets: { set_no: number; kg: number; reps: number }[];
  removed?: number[];
  /** the phone's unticked numbers of this exercise the watch had applied when it sent this (newer builds only) */
  seen?: number[];
};

/** The coming 7 days. Builds before 12 only know today's workout, so they get that instead. */
export function sendWeekToWatch(weekJson: string, todayJson: string) {
  try {
    if (native?.sendWeek) native.sendWeek(weekJson);
    else native?.sendToday(todayJson);
  } catch {
    // never break the app for the watch
  }
}

/** One reminder as the watch schedules it (at = epoch ms). */
export type WatchNote = { id: string; title: string; body: string; at: number; cat: string; url: string; mealId?: string | null };

/** All the phone's coming reminders (the whole list each time: the watch drops any not in it). */
export function sendNotesToWatch(lang: 'en' | 'ar', notes: WatchNote[]) {
  try {
    native?.sendNotes?.(JSON.stringify({ lang, notes }));
  } catch {
    // never break the app for the watch
  }
}

export function sendTodayToWatch(json: string) {
  try {
    native?.sendToday(json);
  } catch {
    // never break the app for the watch
  }
}

/** Calls back with the sets of one exercise each time they change on the watch. Return a promise that
 * settles when they are saved: until then the message stays waiting on the native side. */
export function onWatchSets(cb: (s: WatchSets) => void | Promise<unknown>): () => void {
  return listenKept<WatchSets>('onWatchSets', 'sets', cb);
}

/** The running workout as both sides see it. Times are epoch milliseconds. */
export type LiveState = {
  from: 'phone' | 'watch';
  at: number;
  date: string;
  dayId: string;
  active: boolean;
  current: string;
  sets: Record<string, { set_no: number; kg: number; reps: number }[]>;
  restEnd: number;
  restTotal: number;
  /** live heart rate from the watch (bpm) */
  hr?: number;
  /** a heart rate reading only: nothing else in it is current */
  hrOnly?: boolean;
  /** the cardio at the end of the workout started (epoch ms; 0 = not yet) */
  cardioStart?: number;
  /** when the workout started (epoch ms): the first set ticked */
  startedAt?: number;
  /** set numbers unticked on the side that sent this, per exercise id: the other side drops them
   * (both sides merge the sets lists by set number, so a missing set alone does not mean it was unticked) */
  removed?: Record<string, number[]>;
  /** the other side's unticked numbers (its `removed`) this side had applied when it sent this: a set the other
   * side unticked that comes back in `sets` is only a real tick again when it is listed here (else an old copy) */
  seen?: Record<string, number[]>;
};

export function sendLiveToWatch(s: LiveState) {
  try {
    native?.sendLive?.(JSON.stringify(s));
  } catch {
    // never break the app for the watch
  }
}

/** The watch's latest live state, if it sent one before the app was listening. */
export function lastWatchLive(): LiveState | null {
  try {
    const raw = native?.lastWatchLive?.();
    return raw ? (JSON.parse(raw) as LiveState) : null;
  } catch {
    return null;
  }
}

export function onWatchLive(cb: (s: LiveState) => void): () => void {
  if (!native?.addListener) return () => {};
  try {
    const sub = native.addListener('onWatchLive', (e) => {
      try {
        cb(JSON.parse(e.json));
      } catch {
        // ignore a broken message
      }
    });
    return () => sub.remove();
  } catch {
    return () => {};
  }
}

/** A button pressed on a BBH reminder on the watch (the watch passes it to the phone). */
export type WatchAction = { id: string; action: string; category: string; at: number; mealId?: string; url?: string };

/** Return a promise that settles when the action is done (and its id remembered): until then it stays waiting natively. */
export function onWatchAction(cb: (a: WatchAction) => void | Promise<unknown>): () => void {
  return listenKept<WatchAction>('onWatchAction', 'action', cb);
}
