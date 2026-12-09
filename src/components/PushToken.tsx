// Saves this phone's Apple push token for the signed-in person, so chat messages reach them
// as notifications when the app is closed (sent by the `push` edge function).
import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import { onNotificationsAllowed } from '../data/supplements';
import { startIap } from '../lib/iap';
import { supabase } from '../lib/supabase';
import { useApp } from '../state/app';
import { useData } from '../state/data';

export function PushToken() {
  const { session } = useData();
  const { lang } = useApp();
  const uid = session?.user.id;

  // Apple replays unfinished purchases and renewals at launch: check and save them
  useEffect(() => {
    if (uid) startIap();
  }, [uid]);

  useEffect(() => {
    if (Platform.OS !== 'ios' || !uid) return;
    let cancelled = false;
    const save = async (token: string) => {
      if (!cancelled && token) await supabase.rpc('save_push_token', { p_token: token, p_platform: 'ios', p_lang: lang }).then(() => {}, () => {});
    };
    const fetchToken = async () => {
      const perm = await Notifications.getPermissionsAsync().catch(() => null);
      // never asks here: permission is asked only when the person turns reminders on (or taps the prompt)
      if (!perm?.granted) return;
      const t = await Notifications.getDevicePushTokenAsync().catch(() => null);
      if (t?.data) await save(String(t.data));
    };
    fetchToken();
    // allowed later in this run: register the phone for chat notifications then
    const off = onNotificationsAllowed(() => {
      fetchToken();
    });
    const sub = Notifications.addPushTokenListener((t) => save(String(t.data)));
    return () => {
      cancelled = true;
      off();
      sub.remove();
    };
  }, [uid, lang]);

  return null;
}

/** Every sign-out path (sign out, another phone took over, account deleted) calls this first:
 * stop chat notifications for this account reaching this phone, and cancel the account's
 * scheduled reminders (workout, meals, water, check-in, supplements), so they don't keep firing. */
export async function forgetPushToken() {
  if (Platform.OS === 'web') return;
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      all
        .filter((x) => x.identifier.startsWith('rem:') || x.identifier.startsWith('supp:'))
        .map((x) => Notifications.cancelScheduledNotificationAsync(x.identifier).catch(() => {})),
    );
  } catch {
    // nothing scheduled, or notifications not available
  }
  if (Platform.OS !== 'ios') return;
  try {
    const t = await Notifications.getDevicePushTokenAsync();
    if (t?.data) await supabase.from('push_tokens').delete().eq('token', String(t.data));
  } catch {
    // no token on this phone, or offline: the server drops tokens Apple reports as gone
  }
}
