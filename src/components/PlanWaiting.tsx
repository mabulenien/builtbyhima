import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { useApp } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { Card, Pill, Row } from './ui';

const T = {
  title: ['Hima is building your plan', 'هيما يُعدّ خطتك الآن'],
  workout: ['Your own workout will show here as soon as Hima sends it. Until then, log your weight and drink your water.', 'سيظهر تمرينك الخاص هنا فور أن يرسله هيما. حتى ذلك الحين سجّل وزنك واشرب ماءك.'],
  meals: ['Your own meal plan will show here as soon as Hima sends it.', 'ستظهر خطة وجباتك الخاصة هنا فور أن يرسلها هيما.'],
  msg: ['Message Hima', 'راسل هيما'],
  selfWorkoutT: ['Build your workout', 'ابنِ تمرينك'],
  selfWorkout: ['Pick your training days, exercises, abs and cardio. It takes about 3 minutes, and your plan shows here.', 'اختر أيام تمرينك وتمارينك والبطن والكارديو. يستغرق ذلك نحو 3 دقائق، ثم تظهر خطتك هنا.'],
  selfMealsT: ['Build your meals', 'ابنِ وجباتك'],
  selfMeals: ['We work out the calories for your goal, then you pick the food for each meal.', 'نحسب السعرات المناسبة لهدفك، ثم تختار طعام كل وجبة.'],
  start: ['Start', 'ابدأ'],
} as const;

/** shown to a new coached client instead of the sample plan, until the coach sends the real one */
export function PlanWaiting({ kind }: { kind: 'workout' | 'meals' }) {
  const { c, lang } = useApp();
  const L = (k: keyof typeof T) => T[k][lang === 'ar' ? 1 : 0];
  const { profile } = useData();
  // Coach yourself: nothing to wait for, they make their own plan
  const self = !profile?.coached;
  return (
    <Card>
      <Row gap={12} align="flex-start">
        <View style={{ width: sc(40), height: sc(40), borderRadius: sc(20), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={kind === 'workout' ? 'train' : 'food'} size={sc(18)} color={c.limeText} />
        </View>
        <View style={{ flex: 1, gap: sc(6) }}>
          <Txt w={800} size={15}>
            {self ? L(kind === 'workout' ? 'selfWorkoutT' : 'selfMealsT') : L('title')}
          </Txt>
          <Txt size={12.5} muted style={{ lineHeight: sc(19) }}>
            {self ? L(kind === 'workout' ? 'selfWorkout' : 'selfMeals') : L(kind)}
          </Txt>
          <View style={{ flexDirection: 'row', marginTop: sc(4) }}>
            <Pill big solid={self} onPress={() => (self ? router.push((kind === 'workout' ? '/build/workout' : '/build/nutrition') as never) : router.navigate('/(tabs)/coach' as never))}>
              {self ? L('start') : L('msg')}
            </Pill>
          </View>
        </View>
      </Row>
    </Card>
  );
}
