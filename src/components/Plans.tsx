import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { StringKey } from '../i18n/strings';
import { useB } from '../i18n/build';
import { useApp, useDir } from '../state/app';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Screen } from './Screen';
import { Label, Txt } from './Txt';
import { Btn, Card, Pill, Rise, Row, success } from './ui';

const PROGRAMS = ['p1', 'p2', 'p3', 'p4'] as const;

// "Train on my own": this tab replaces the coach chat. The person picks the
// program they run, and can move up to coaching with Hima from here.
// On top are the two guided builders ("coach yourself"): build my workout, build my meals.
export function Plans() {
  const { c, t, program, set, showToast } = useApp();
  const b = useB();
  const d = useDir();
  const current = (PROGRAMS as readonly string[]).includes(program) ? program : 'p1';

  return (
    <Screen tabs>
      <Rise i={0}>
        <Txt v="display" size={26}>
          {t('plans.title')}
        </Txt>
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

      <Rise i={1}>
        <Card highlight>
          <Row between>
            <Label lime>{t('plans.current')}</Label>
            <Pill lime>{t('plans.active')}</Pill>
          </Row>
          <Txt v="display" size={20} style={{ marginTop: sc(5) }}>
            {t(`plans.${current}` as StringKey)}
          </Txt>
          <Txt size={11} muted style={{ marginTop: sc(2) }}>
            {t(`plans.${current}.d` as StringKey)}
          </Txt>
        </Card>
      </Rise>

      <Rise i={2} style={{ gap: sc(8) }}>
        <Label>{t('plans.library')}</Label>
        {PROGRAMS.filter((p) => p !== current).map((p) => (
          <Card key={p} pad={12}>
            <Row between>
              <View style={{ flex: 1 }}>
                <Txt w={800} size={14}>
                  {t(`plans.${p}` as StringKey)}
                </Txt>
                <Txt size={11} muted>
                  {t(`plans.${p}.d` as StringKey)}
                </Txt>
              </View>
              <Btn
                small
                ghost
                title={t('plans.start')}
                onPress={() => {
                  success();
                  set({ program: p });
                  showToast(t('plans.switched'));
                }}
              />
            </Row>
          </Card>
        ))}
      </Rise>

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
