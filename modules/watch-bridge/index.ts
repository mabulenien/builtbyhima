// Links the BBH iPhone app with the Apple Watch app (iPhone only; does nothing on web, Android or Expo Go).
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

type Sub = { remove(): void };
type Bridge = {
  sendToday(json: string): void;
  sendWeek?(json: string): void;
  watchReady(): boolean;
  sendLive?(json: string): void;
  lastWatchLive?(): string;
  addListener(event: 'onWatchSets' | 'onWatchLive' | 'onWatchAction', cb: (e: { json: string }) => void): Sub;
};
const native = Platform.OS === 'ios' ? requireOptionalNativeModule<Bridge>('WatchBridge') : null;

/** All the sets of one exercise done on the watch, and the set numbers just unticked (removed). */
export type WatchSets = { date: string; dayId: string; exerciseId: string; sets: { set_no: number; kg: number; reps: number }[]; removed?: number[] };

/** The coming 7 days. Builds before 12 only know today's workout, so they get that instead. */
export function sendWeekToWatch(weekJson: string, todayJson: string) {
  try {
    if (native?.sendWeek) native.sendWeek(weekJson);
    else native?.sendToday(todayJson);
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

/** Calls back with the sets of one exercise each time they change on the watch. */
export function onWatchSets(cb: (s: WatchSets) => void): () => void {
  if (!native?.addListener) return () => {};
  try {
    const sub = native.addListener('onWatchSets', (e) => {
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
  /** when the workout started (epoch ms) */
  startedAt?: number;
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

export function onWatchAction(cb: (a: WatchAction) => void): () => void {
  if (!native?.addListener) return () => {};
  try {
    const sub = native.addListener('onWatchAction', (e) => {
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
