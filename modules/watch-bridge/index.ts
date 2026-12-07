// Sends today's workout to the BBH Apple Watch app (iPhone only; does nothing on web, Android or Expo Go).
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

type Bridge = { sendToday(json: string): void; watchReady(): boolean };
const native = Platform.OS === 'ios' ? requireOptionalNativeModule<Bridge>('WatchBridge') : null;

export function sendTodayToWatch(json: string) {
  try {
    native?.sendToday(json);
  } catch {
    // never break the app for the watch
  }
}
