// The soft "Turn on reminders?" card. Apple asks that the notification permission is not shown
// at first open or right after sign-up, only at a moment where it is useful. This card shows only
// while the permission was never asked, and the system prompt comes only after the person taps it.
import { Visual } from './Visual';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';

import { askNotifications, notificationStatus } from '../data/supplements';
import { useL } from '../i18n/local';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';
import { Txt } from './Txt';
import { Btn, Card, Row } from './ui';

const W = {
  title: ['Turn on reminders?', 'هل تريد تفعيل التذكيرات؟'],
  body: [
    'Get a nudge for your workout, meals, water and your coach’s messages. You can change this any time in Profile.',
    'تصلك تذكيرات بالتمرين والوجبات والماء ورسائل مدربك. يمكنك تغيير ذلك في أي وقت من الملف الشخصي.',
  ],
  bodyWorkout: [
    'Nice work. Want a reminder before your next workout, and for meals and water?',
    'أحسنت. هل تريد تذكيرًا قبل تمرينك القادم، وبالوجبات والماء؟',
  ],
  on: ['Turn on', 'تفعيل'],
  later: ['Not now', 'ليس الآن'],
  done: ['Reminders are on', 'تم تفعيل التذكيرات'],
} as const;

const KEY = 'bbh:notif-soft-dismissed';

/** Shown only while notifications were never asked on this phone (and not dismissed here). */
export function NotifPrompt({ afterWorkout }: { afterWorkout?: boolean }) {
  const { c, showToast } = useApp();
  const L = useL(W);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let live = true;
    const check = async () => {
      const [st, dismissed] = await Promise.all([notificationStatus(), AsyncStorage.getItem(KEY).catch(() => null)]);
      // after a workout it shows even if dismissed once before on Home (a different, useful moment)
      if (live) setShow(st === 'undetermined' && (afterWorkout || dismissed !== '1'));
    };
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, [afterWorkout]);

  if (!show) return null;
  return (
    <Card>
      <Row gap={12} align="center">
        <Visual name="notifications" ratio={4 / 5} radius={14} style={{ width: sc(84) }} />
        <View style={{ flex: 1 }}>
          <Txt w={800} size={14}>
            {L('title')}
          </Txt>
          <Txt size={11.5} muted style={{ marginTop: sc(3) }}>
            {L(afterWorkout ? 'bodyWorkout' : 'body')}
          </Txt>
        </View>
      </Row>
      <Row gap={8} style={{ marginTop: sc(12) }}>
        <View style={{ flex: 1 }}>
          <Btn
            small
            stretch
            ghost
            title={L('later')}
            onPress={() => {
              setShow(false);
              AsyncStorage.setItem(KEY, '1').catch(() => {});
            }}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Btn
            small
            stretch
            title={L('on')}
            onPress={async () => {
              const ok = await askNotifications();
              setShow(false);
              if (ok) showToast(L('done'));
            }}
          />
        </View>
      </Row>
    </Card>
  );
}
