// "Start here" (owner, Dec 15): the three first steps from the tour, on Home, for Coach yourself until
// they are all done: build the workout, build the meals, first check-in (the "Before"). The next step to do
// has its button; done steps are ticked. While looking around before paying it shows too (nothing ticked),
// and its buttons open the plans page, like every other feature.
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { useApp, useDir } from '../state/app';
import { useData } from '../state/data';
import { previewBlocked } from '../state/preview';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { Card, Pill } from './ui';

const T = {
  title: ['Start here', 'ابدأ من هنا'],
  sub: ['{n} of 3 done. About 8 minutes in all.', 'أنجزت {n} من 3. تستغرق كلها نحو 8 دقائق.'],
  w: ['Build your workout', 'ابنِ تمرينك'],
  m: ['Build your meals', 'ابنِ وجباتك'],
  c: ['First check-in: your “Before”', 'المتابعة الأولى: نقطة «قبل»'],
  go: ['Start', 'ابدأ'],
} as const;

export function StartHere() {
  const { c, lang, n, coached, isCoach } = useApp();
  const d = useDir();
  const { workoutWaiting, mealsWaiting, checkins, preview, profile } = useData();
  const L = (k: keyof typeof T) => T[k][lang === 'ar' ? 1 : 0];
  // Coach yourself only (Hima builds a coached client's plan)
  if (isCoach || profile?.role === 'coach' || (profile ? profile.coached : !preview && coached)) return null;
  const steps = [
    { k: 'w' as const, done: !preview && !workoutWaiting, to: '/build/workout' },
    { k: 'm' as const, done: !preview && !mealsWaiting, to: '/build/nutrition' },
    { k: 'c' as const, done: !preview && checkins.length > 0, to: '/checkin' },
  ];
  const doneN = steps.filter((s) => s.done).length;
  if (doneN === 3) return null;
  const next = steps.findIndex((s) => !s.done);
  const open = (to: string) => {
    if (previewBlocked()) return;
    router.push(to as never);
  };
  return (
    <Card highlight>
      <Txt w={800} size={15}>
        {L('title')}
      </Txt>
      <Txt size={11.5} muted style={{ marginTop: sc(2) }}>
        {L('sub').replace('{n}', n(doneN))}
      </Txt>
      <View style={{ marginTop: sc(10), gap: sc(8) }}>
        {steps.map((s, i) => (
          <View key={s.k} style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), minHeight: 40 }}>
              <View
                style={{
                  width: sc(26),
                  height: sc(26),
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: s.done ? c.lime : i === next ? c.limeSoft : c.panel2,
                }}
              >
                {s.done ? (
                  <Icon name="check" size={sc(14)} color={c.onLime} strokeWidth={2.6} />
                ) : (
                  <Txt size={12} w={800} color={i === next ? c.limeText : c.muted}>
                    {n(i + 1)}
                  </Txt>
                )}
              </View>
              <Txt
                size={13.5}
                w={i === next ? 800 : 600}
                muted={s.done || i !== next}
                style={{ flex: 1, textDecorationLine: s.done ? 'line-through' : 'none' }}
              >
                {L(s.k)}
              </Txt>
              {i === next ? (
                <Pill solid onPress={() => open(s.to)}>
                  {L('go')}
                </Pill>
              ) : null}
          </View>
        ))}
      </View>
    </Card>
  );
}
