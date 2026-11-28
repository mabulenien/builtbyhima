import Constants from 'expo-constants';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { Icon, IconName } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Avatar, Bar, Card, Divider, IconBtn, Pill, Press, Rise, Row, Seg, Toggle } from '../components/ui';
import { goBack } from '../data/nav';
import { profileSample } from '../data/sample';
import { useApp, useDir } from '../state/app';
import { sc } from '../theme/scale';

// 11 · Me: package, reminders, theme (Dark / Light / Auto), language, health sync
export default function Profile() {
  const app = useApp();
  const { c, t, n, set, reminders, showToast } = app;
  const d = useDir();
  const p = profileSample;

  const reminder = (key: keyof typeof reminders, icon: IconName, title: string, sub?: string) => (
    <ItemRow icon={icon} title={title} sub={sub}>
      <Toggle on={reminders[key]} onChange={(v) => set({ reminders: { ...reminders, [key]: v } })} />
    </ItemRow>
  );
  const chev = (
    <View style={{ transform: d.mirror }}>
      <Icon name="chev" size={sc(14)} color={c.muted} />
    </View>
  );

  return (
    <Screen>
      <Rise i={0}>
        <Row gap={12}>
          <IconBtn name="back" mirror onPress={goBack} label={t('common.back')} />
          <Avatar name={app.name || 'B'} size={52} />
          <View style={{ flex: 1 }}>
            <Txt w={800} size={17}>
              {app.name || 'BuiltByHima'}
            </Txt>
            <Txt size={11} muted>
              {t(app.coached ? 'me.coached' : 'me.self')}
            </Txt>
          </View>
        </Row>
      </Rise>

      <Rise i={1}>
        {app.coached ? (
          <Card highlight>
            <Row between>
              <Label lime>{t('me.package')}</Label>
              <Pill lime>{t('me.active')}</Pill>
            </Row>
            <Txt v="display" size={18} style={{ marginTop: sc(5), marginBottom: sc(8) }}>
              {t('me.pkgName')}
            </Txt>
            <Bar value={p.week / p.totalWeeks - 0.02 + 0.13} />
            <Row between style={{ marginTop: sc(6) }}>
              <Txt size={11} muted>
                {t('me.pkgWeek', { n: p.week, total: p.totalWeeks })}
              </Txt>
              <Txt size={11} w={700}>
                {t('me.left', { n: p.daysLeft })}
              </Txt>
            </Row>
          </Card>
        ) : (
          <Card highlight onPress={() => router.push('/pro')}>
            <Row between>
              <View>
                <Label lime>{t('me.pro')}</Label>
                <Txt v="display" size={18} style={{ marginTop: sc(5) }}>
                  {t('pro.sub')}
                </Txt>
              </View>
              {chev}
            </Row>
          </Card>
        )}
      </Rise>

      <Rise i={2} style={{ gap: sc(8) }}>
        <Label>{t('me.reminders')}</Label>
        <Card padV={4} padH={12}>
          {reminder('meals', 'food', t('me.rMeals'), t('me.rMealsD'))}
          <Divider />
          {reminder('workout', 'train', t('me.rWorkout'), t('me.rWorkoutD'))}
          <Divider />
          {reminder('water', 'drop', t('me.rWater'), t('me.rWaterD'))}
          <Divider />
          {reminder('rest', 'sleep', t('me.rRest'))}
        </Card>
      </Rise>

      <Rise i={3} style={{ gap: sc(8) }}>
        <Label>{t('me.settings')}</Label>
        <Card padV={4} padH={12}>
          <ItemRow icon={app.isDark ? 'sleep' : 'sun'} title={t('me.theme')}>
            <Seg
              value={app.themePref}
              onChange={(v) => set({ themePref: v })}
              options={[
                { value: 'dark', label: t('me.dark') },
                { value: 'light', label: t('me.light') },
                { value: 'auto', label: t('me.auto') },
              ]}
            />
          </ItemRow>
          <Divider />
          <ItemRow icon="globe" title={t('me.language')}>
            <Seg
              value={app.lang}
              onChange={(v) => set({ lang: v })}
              options={[
                { value: 'en', label: 'English' },
                { value: 'ar', label: 'العربية' },
              ]}
            />
          </ItemRow>
          <Divider />
          <ItemRow icon="watch" title={t('me.health')}>
            <Txt size={11} lime>
              {t('me.connected')}
            </Txt>
          </ItemRow>
        </Card>
      </Rise>

      <Rise i={4}>
        <Card padV={4} padH={12}>
          <Press onPress={() => router.navigate('/(tabs)/progress')}>
            <ItemRow icon="chart" title={t('me.progress')}>
              {chev}
            </ItemRow>
          </Press>
          <Divider />
          <Press onPress={() => router.push('/checkin')}>
            <ItemRow icon="scale" title={t('me.checkin')}>
              {chev}
            </ItemRow>
          </Press>
        </Card>
      </Rise>

      <Rise i={5} style={{ gap: sc(8) }}>
        <Label>{t('me.preview')}</Label>
        <Card padV={4} padH={12}>
          <Press
            onPress={() => {
              app.reset();
              router.dismissAll();
              router.replace('/welcome');
            }}
          >
            <ItemRow icon="refresh" title={t('me.restart')}>
              {chev}
            </ItemRow>
          </Press>
          <Divider />
          <Press onPress={() => router.push('/pro')}>
            <ItemRow icon="gift" title={t('me.pro')} sub={t('me.proD')}>
              {chev}
            </ItemRow>
          </Press>
        </Card>
        <Txt size={10} muted align="center" style={{ marginTop: sc(6) }}>
          {t('me.version', { v: Constants.expoConfig?.version ?? '0.1.0' })}
        </Txt>
      </Rise>
    </Screen>
  );
}

function ItemRow({ icon, title, sub, children }: { icon: IconName; title: string; sub?: string; children?: React.ReactNode }) {
  const { c } = useApp();
  return (
    <Row style={{ paddingVertical: sc(9) }}>
      <View style={{ width: sc(30), height: sc(30), borderRadius: sc(10), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={sc(16)} color={c.limeText} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt w={700} size={13}>
          {title}
          {sub ? (
            <Txt size={11} muted>
              {'  ·  '}
              {sub}
            </Txt>
          ) : null}
        </Txt>
      </View>
      {children}
    </Row>
  );
}
