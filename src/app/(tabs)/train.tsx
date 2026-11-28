import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { Cardio } from '../../components/Cardio';
import { Icon } from '../../components/Icon';
import { BODY_BG, Mannequin } from '../../components/Mannequin';
import { Screen } from '../../components/Screen';
import { Label, Txt } from '../../components/Txt';
import { Card, Divider, Pill, Press, Rise, Row } from '../../components/ui';
import { nextDays, weekIndex } from '../../data/date';
import { DemoThumb } from '../../components/ExerciseDemo';
import { demos, library } from '../../data/demos';
import { todayWorkout, type Exercise } from '../../data/sample';
import { StringKey } from '../../i18n/strings';
import { useApp, useDir } from '../../state/app';
import { sc } from '../../theme/scale';

const days = nextDays(6);
const REST_INDEX = 3; // sample plan: the 4th day from today is a rest day

// 04 · Train: the week, muscle recovery map and today's workout
export default function Train() {
  const { c, t, n, lang, coached } = useApp();
  const d = useDir();
  const [sel, setSel] = useState(0);
  const orangeDim = c.mode === 'dark' ? '#C9672F' : '#F29A6C';
  const isRest = sel === REST_INDEX;

  return (
    <Screen tabs>
      <Rise i={0}>
        <Row between>
          <Txt v="display" size={26}>
            {t('train.title')}
          </Txt>
          <Pill lime>{t('train.week', { n: 3, total: 12 })}</Pill>
        </Row>
      </Rise>

      <Rise i={1}>
        <Row between>
          {days.map((day, i) => {
            const on = i === sel;
            const rest = i === REST_INDEX;
            return (
              <Press key={i} onPress={() => setSel(i)}>
                <View style={{ alignItems: 'center', gap: sc(3) }}>
                  <Txt size={11} muted align="center">
                    {t(`day.${weekIndex(day)}` as StringKey)}
                  </Txt>
                  <View
                    style={{
                      width: sc(38),
                      height: sc(38),
                      borderRadius: sc(12),
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: on ? c.lime : rest ? 'transparent' : c.panel,
                      borderWidth: rest && !on ? 1 : 0,
                      borderStyle: 'dashed',
                      borderColor: c.line,
                    }}
                  >
                    <Txt v="num" size={14} color={on ? c.onLime : rest ? c.muted : c.fg} align="center">
                      {n(day.getDate())}
                    </Txt>
                  </View>
                </View>
              </Press>
            );
          })}
        </Row>
      </Rise>

      <Rise i={2}>
        <Card>
          <Row gap={6}>
            <View style={{ flex: 1 }}>
              <Label>{t('train.recovery')}</Label>
              <View style={{ gap: sc(6), marginTop: sc(8) }}>
                <Legend color={c.lime} text={t('train.ready')} />
                <Legend color={c.orange} text={t('train.recovering')} />
                <Legend color={c.body} text={t('train.none')} />
              </View>
            </View>
            <Mannequin
              height={sc(121)}
              view="front"
              colors={{ quads: c.lime, calves: c.lime, abs: c.lime, chest: c.orange, arms: orangeDim, delts: orangeDim }}
            />
          </Row>
        </Card>
      </Rise>

      {isRest ? (
        <Rise key="rest" i={3}>
          <Card highlight>
            <Txt v="display" size={17}>
              {t('train.rest')}
            </Txt>
            <Txt size={12} muted style={{ marginTop: sc(4) }}>
              {t('train.restD')}
            </Txt>
          </Card>
        </Rise>
      ) : (
        <Rise key="work" i={3} style={{ gap: sc(6) }}>
          <Row between>
            <Txt v="display" size={17}>
              {todayWorkout[lang]}
            </Txt>
            <Txt size={11} muted>
              {n(todayWorkout.minutes)} {t('common.min')}
            </Txt>
          </Row>
          <Txt size={11} muted>
            {t(coached ? 'train.why' : 'train.whySelf')}
          </Txt>
          <Label style={{ marginTop: sc(8) }}>{t('train.strength')}</Label>
          <ExList list={todayWorkout.exercises} />
          <Row between style={{ marginTop: sc(10) }}>
            <Label>{t('train.abs')}</Label>
            <Txt size={11} muted>
              {t('train.absD')}
            </Txt>
          </Row>
          <ExList list={todayWorkout.abs} />
          <View style={{ marginTop: sc(10) }}>
            <Cardio planned={todayWorkout.cardio.minutes} />
          </View>
          <Row between style={{ marginTop: sc(14) }}>
            <Label>{t('train.demos')}</Label>
            <Txt size={11} muted>
              {t('train.demosD')}
            </Txt>
          </Row>
          <ExList list={library} />
        </Rise>
      )}
    </Screen>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <Row gap={6}>
      <View style={{ width: sc(9), height: sc(9), borderRadius: 3, backgroundColor: color }} />
      <Txt size={11}>{text}</Txt>
    </Row>
  );
}

function ExList({ list }: { list: Exercise[] }) {
  const { c, n, lang } = useApp();
  const d = useDir();
  return (
    <View>
      {list.map((ex, i) => (
        <View key={ex.id}>
          {i > 0 ? <Divider /> : null}
          <Press onPress={() => router.push(`/exercise/${ex.id}`)}>
            <Row style={{ paddingVertical: sc(9) }}>
              <View style={{ width: sc(42), height: sc(46), borderRadius: sc(14), backgroundColor: demos[ex.id] || c.mode === 'light' ? BODY_BG : c.panel2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {demos[ex.id] ? <DemoThumb demo={demos[ex.id]} size={sc(46)} /> : <Mannequin bare height={sc(40)} colors={{ [ex.primary]: c.lime }} />}
              </View>
              <View style={{ flex: 1 }}>
                <Txt w={700} size={13}>
                  {lang === 'ar' ? ex.ar : ex.en}
                </Txt>
                <Txt size={11} muted>
                  {n(`${ex.sets} × ${ex.reps.replace(' each', '')}`)}
                </Txt>
              </View>
              <View style={{ transform: d.mirror }}>
                <Icon name="chev" size={sc(14)} color={c.muted} />
              </View>
            </Row>
          </Press>
        </View>
      ))}
    </View>
  );
}
