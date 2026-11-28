import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { Icon } from '../../components/Icon';
import { limeShades, Mannequin } from '../../components/Mannequin';
import { Screen } from '../../components/Screen';
import { Label, Txt } from '../../components/Txt';
import { Avatar, Bar, Btn, Card, IconBtn, Press, Rise, Ring, Row } from '../../components/ui';
import { longDate } from '../../data/date';
import { mealPlan, profileSample, quotes, todayWorkout, watch, weights } from '../../data/sample';
import { StringKey } from '../../i18n/strings';
import { useApp } from '../../state/app';
import { sc } from '../../theme/scale';

// 03 · Home dashboard (12 · the same screen in Arabic)
export default function Home() {
  const { c, t, n, lang, name, mealsDone, waterMl, workoutDone, set, showToast, checkinDay, lastCheckin } = useApp();

  const mealsCount = mealPlan.meals.filter((m) => mealsDone[m.id]).length;
  const mealsTotal = mealPlan.meals.length;
  const waterL = waterMl / 1000;
  const today = (Number(workoutDone) + mealsCount / mealsTotal + Math.min(1, waterL / 3)) / 3;
  const quote = quotes[(new Date().getDate() + new Date().getMonth()) % quotes.length];
  const current = lastCheckin?.weight ?? weights[weights.length - 1];
  const lost = weights[0] - current;

  return (
    <Screen tabs>
      <Rise i={0}>
        <Row between>
          <Row gap={9}>
            <Avatar name={name || 'B'} onPress={() => router.push('/profile')} />
            <View>
              <Txt size={11} muted>
                {longDate(new Date(), lang)}
              </Txt>
              <Txt w={800} size={16}>
                {t('home.hi', { name: name || '…' })}
              </Txt>
            </View>
          </Row>
          <IconBtn name="bell" onPress={() => showToast(t('misc.bell'))} />
        </Row>
      </Rise>

      <Rise i={1}>
        <Card>
          <Row gap={12}>
            <Ring size={sc(96)} stroke={sc(12)} value={today}>
              <Txt v="num" size={27} align="center">
                {n(Math.round(today * 100))}%
              </Txt>
              <Txt size={9} muted align="center" style={{ marginTop: -2 }}>
                {t('home.today')}
              </Txt>
            </Ring>
            <View style={{ flex: 1, gap: sc(6) }}>
              <Press onPress={() => router.navigate('/(tabs)/train')}>
                <View style={{ gap: sc(6) }}>
                  <Line label={t('home.workout')} value={`${n(Number(workoutDone))} / ${n(1)}`} />
                  <Bar value={Number(workoutDone)} />
                </View>
              </Press>
              <Press onPress={() => router.navigate('/(tabs)/food')}>
                <View style={{ gap: sc(6) }}>
                  <Line label={t('home.meals')} value={`${n(mealsCount)} / ${n(mealsTotal)}`} />
                  <Bar value={mealsCount / mealsTotal} />
                </View>
              </Press>
              <Press
                onPress={() => {
                  set({ waterMl: Math.min(5000, waterMl + 250) });
                }}
                accessibilityLabel={t('home.waterTap')}
              >
                <View style={{ gap: sc(6) }}>
                  <Line label={t('home.water')} value={`${n(waterL.toFixed(1))} / ${n(3)} ${t('home.l')}`} plus />
                  <Bar value={waterL / 3} color={c.blue} />
                </View>
              </Press>
            </View>
          </Row>
        </Card>
      </Rise>

      <Rise i={2}>
        <Card highlight>
          <Label lime>{t('home.himaSays')}</Label>
          <Txt w={700} size={13} style={{ marginTop: sc(4), lineHeight: sc(18) }}>
            “{quote[lang]}”
          </Txt>
        </Card>
      </Rise>

      <Rise i={3}>
        <Card>
          <Row>
            <View style={{ flex: 1 }}>
              <Label>{t('home.plan')}</Label>
              <Txt v="display" size={19} style={{ marginVertical: sc(3) }}>
                {todayWorkout[lang]}
              </Txt>
              <Txt size={11} muted>
                {t('home.planMeta', { n: todayWorkout.exercises.length, m: todayWorkout.minutes })}
              </Txt>
              <Btn
                small
                glow
                title={`${t('home.start')} ${lang === 'ar' ? '←' : '→'}`}
                style={{ marginTop: sc(8) }}
                onPress={() => router.push(`/exercise/${todayWorkout.exercises[0].id}`)}
              />
            </View>
            <Mannequin height={sc(108)} colors={{ quads: c.lime, glutes: limeShades.b, calves: limeShades.c }} />
          </Row>
        </Card>
      </Rise>

      <Rise i={4}>
        <Row gap={8} align="stretch">
          <Card pad={10} style={{ flex: 1 }}>
            <Row gap={4}>
              <Icon name="fire" size={sc(14)} color={c.orange} />
              <Txt v="num" size={20}>
                {n(profileSample.streak)}
              </Txt>
            </Row>
            <Txt size={11} muted>
              {t('home.streak')}
            </Txt>
          </Card>
          <Card pad={10} style={{ flex: 1 }} onPress={() => router.navigate('/(tabs)/progress')}>
            <Txt v="num" size={20} lime>
              {n(`-${lost.toFixed(1)}`)}
              <Txt size={12} lime>
                {' '}
                {t('common.kg')}
              </Txt>
            </Txt>
            <Txt size={11} muted>
              {t('home.since')}
            </Txt>
          </Card>
          <Card pad={10} style={{ flex: 1 }} onPress={() => router.push('/checkin')}>
            <Txt v="num" size={lang === 'ar' ? 17 : 20}>
              {t(`day.${checkinDay}` as StringKey)}
            </Txt>
            <Txt size={11} muted>
              {t('home.checkin')}
            </Txt>
          </Card>
        </Row>
      </Rise>

      <Rise i={5}>
        <Card pad={11}>
          <Row between>
            <Stat icon="steps" color={c.limeText} text={n(watch.steps.toLocaleString('en-US'))} />
            <Stat icon="heart" color={c.red} text={`${n(watch.bpm)} ${t('home.bpm')}`} />
            <Stat icon="moon" color={c.blue} text={lang === 'ar' ? watch.sleepAr : watch.sleep} />
            <Row gap={4}>
              <Icon name="watch" size={sc(13)} color={c.muted} />
              <Txt size={11} muted>
                {t('home.watch')}
              </Txt>
            </Row>
          </Row>
        </Card>
      </Rise>
    </Screen>
  );
}

function Line({ label, value, plus }: { label: string; value: string; plus?: boolean }) {
  const { c } = useApp();
  return (
    <Row between>
      <Row gap={5}>
        <Txt size={11} muted>
          {label}
        </Txt>
        {plus ? (
          <View style={{ width: sc(15), height: sc(15), borderRadius: sc(8), backgroundColor: c.chip, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="plus" size={sc(9)} color={c.blue} strokeWidth={3} />
          </View>
        ) : null}
      </Row>
      <Txt size={11} w={700}>
        {value}
      </Txt>
    </Row>
  );
}

function Stat({ icon, color, text }: { icon: 'steps' | 'heart' | 'moon'; color: string; text: string }) {
  return (
    <Row gap={5}>
      <Icon name={icon} size={sc(13)} color={color} />
      <Txt size={11} w={700}>
        {text}
      </Txt>
    </Row>
  );
}
