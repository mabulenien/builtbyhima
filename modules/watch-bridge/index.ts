// Links the BBH iPhone app with the Apple Watch app (iPhone only; does nothing on web, Android or Expo Go).
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

type Sub = { remove(): void };
type Bridge = {
  sendToday(json: string): void;
  sendWeek?(json: string): void;
  watchReady(): boolean;
  addListener(event: 'onWatchSets', cb: (e: { json: string }) => void): Sub;
};
const native = Platform.OS === 'ios' ? requireOptionalNativeModule<Bridge>('WatchBridge') : null;

export type WatchSets = { date: string; dayId: string; exerciseId: string; sets: { set_no: number; kg: number; reps: number }[] };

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
