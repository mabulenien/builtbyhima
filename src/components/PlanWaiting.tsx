import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { useApp } from '../state/app';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { Card, Pill, Row } from './ui';

const T = {
  title: ['Hima is building your plan', 'هيما يُعدّ خطتك الآن'],
  workout: ['Your own workout will show here as soon as Hima sends it. Until then, log your weight and drink your water.', 'سيظهر تمرينك الخاص هنا فور أن يرسله هيما. حتى ذلك الحين سجّل وزنك واشرب ماءك.'],
  meals: ['Your own meal plan will show here as soon as Hima sends it.', 'ستظهر خطة وجباتك الخاصة هنا فور أن يرسلها هيما.'],
  msg: ['Message Hima', 'راسل هيما'],
} as const;

/** shown to a new coached client instead of the sample plan, until the coach sends the real one */
export function PlanWaiting({ kind }: { kind: 'workout' | 'meals' }) {
  const { c, lang } = useApp();
  const L = (k: keyof typeof T) => T[k][lang === 'ar' ? 1 : 0];
  return (
    <Card>
      <Row gap={12} align="flex-start">
        <View style={{ width: sc(40), height: sc(40), borderRadius: sc(20), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={kind === 'workout' ? 'train' : 'food'} size={sc(18)} color={c.limeText} />
        </View>
        <View style={{ flex: 1, gap: sc(6) }}>
          <Txt w={800} size={15}>
            {L('title')}
          </Txt>
          <Txt size={12.5} muted style={{ lineHeight: sc(19) }}>
            {L(kind)}
          </Txt>
          <View style={{ flexDirection: 'row', marginTop: sc(4) }}>
            <Pill big onPress={() => router.navigate('/(tabs)/coach' as never)}>
              {L('msg')}
            </Pill>
          </View>
        </View>
      </Row>
    </Card>
  );
}
