import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { useB } from '../i18n/build';
import { useDir, useUI } from '../state/app';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Screen } from './Screen';
import { Label, Txt } from './Txt';
import { Btn, Card, IconBtn, Rise, Row } from './ui';
import { goBack } from '../data/nav';

// "Train on my own": this tab replaces the coach chat. The person picks the
// program they run, and can move up to coaching with Hima from here.
// On top are the two guided builders ("coach yourself"): build my workout, build my meals.
// Since Dec 24 the tab holds the AI coach, and this opens from its "My plans" button (`back`).
export function Plans({ back }: { back?: boolean } = {}) {
  const { c, t } = useUI();
  const b = useB();
  const d = useDir();

  return (
    <Screen tabs={!back}>
      <Rise i={0}>
        <Row gap={10}>
          {back ? <IconBtn name="back" mirror onPress={goBack} /> : null}
          <Txt v="display" size={26}>
            {t('plans.title')}
          </Txt>
        </Row>
        <Txt size={12.5} muted style={{ marginTop: sc(4), lineHeight: sc(19) }}>
          {t('plans.sub')}
        </Txt>
      </Rise>

      {/* build your own: the two guided builders */}
      <Rise i={1} style={{ gap: sc(8) }}>
        <Label lime>{b('hubTitle')}</Label>
        <Txt size={12} muted style={{ lineHeight: sc(18) }}>
          {b('hubSub')}
        </Txt>
        {(
          [
            ['train', 'hubWorkout', 'hubWorkoutD', '/build/workout'],
            ['food', 'hubMeals', 'hubMealsD', '/build/nutrition'],
          ] as const
        ).map(([icon, title, sub, href]) => (
          <Card key={href} pad={14} highlight onPress={() => router.push(href)}>
            <Row gap={12}>
              <View style={{ width: sc(40), height: sc(40), borderRadius: sc(20), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={icon} size={sc(18)} color={c.onLime} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt w={800} size={15}>
                  {b(title)}
                </Txt>
                <Txt size={11.5} muted>
                  {b(sub)}
                </Txt>
              </View>
              <View style={{ transform: d.mirror }}>
                <Icon name="chev" size={sc(16)} color={c.muted} />
              </View>
            </Row>
          </Card>
        ))}
      </Rise>

      {/* the ready-made "Programs by Hima" only changed a label and never the plan itself: hidden until
          picking one really switches the workout */}
      <Rise i={3}>
        <Card>
          <Txt v="display" size={18}>
            {t('plans.upT')}
          </Txt>
          <Txt size={12} muted style={{ marginTop: sc(4), marginBottom: sc(10), lineHeight: sc(18) }}>
            {t('plans.upD')}
          </Txt>
          <Btn small title={t('plans.upBtn')} onPress={() => router.push('/pro')} />
        </Card>
      </Rise>
    </Screen>
  );
}
