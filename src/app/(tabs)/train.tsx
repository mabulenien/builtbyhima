import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { BuildEntry } from '../../components/Build';
import { Cardio } from '../../components/Cardio';
import { Icon } from '../../components/Icon';
import { live3d } from '../../components/Live3D';
import { BODY_BG, Mannequin } from '../../components/Mannequin';
import { PlanWaiting } from '../../components/PlanWaiting';
import { Screen } from '../../components/Screen';
import { Label, Txt } from '../../components/Txt';
import { Btn, Card, Divider, Pill, Press, Rise, Row } from '../../components/ui';
import { nextDays, weekIndex } from '../../data/date';
import { prefetch3d } from '../../data/model3d';
import { dayList, type Exercise } from '../../data/plan';
import { keepRanges, StringKey } from '../../i18n/strings';
import { useApp, useDir } from '../../state/app';
import { useData } from '../../state/data';
import { sc } from '../../theme/scale';

const days = nextDays(7); // the plan is a 7-day cycle that starts today

// 04 · Train: the week, muscle recovery map and today's workout
export default function Train() {
  const { c, t, n, lang, coached, sex } = useApp();
  const d = useDir();
  const { week, program, workoutWaiting, planDays, todaySlot, setTodayWorkout } = useData();
  const [sel, setSel] = useState(0);
  const [picking, setPicking] = useState(false);
  const orangeDim = c.mode === 'dark' ? '#C9672F' : '#F29A6C';
  const day = week[sel % week.length];
  // the day you look at gets its 3D exercises ready, so they open instantly
  const dayIds = dayList(day).map((e) => e.id).join(',');
  useEffect(() => {
    prefetch3d(dayIds.split(',').map((id) => live3d[id]).filter((m): m is string => !!m), sex);
  }, [dayIds, sex]);
  const isRest = !!day.rest;

  if (workoutWaiting)
    return (
      <Screen tabs>
        <Rise i={0}>
          <Txt v="display" size={26}>
            {t('train.title')}
          </Txt>
        </Rise>
        <Rise i={1}>
          <PlanWaiting kind="workout" />
        </Rise>
      </Screen>
    );
  return (
    <Screen tabs>
      <Rise i={0}>
        <Row between>
          <Txt v="display" size={26}>
            {t('train.title')}
          </Txt>
          <Pill lime>{t('train.week', { n: program.week, total: program.total })}</Pill>
        </Row>
      </Rise>

      {/* people who coach themselves can make or change their own workout from here */}
      {coached ? null : (
        <Rise i={1}>
          <BuildEntry kind="workout" />
        </Rise>
      )}

      <Rise i={1}>
        <Row between gap={3}>
          {days.map((day, i) => {
            const on = i === sel;
            const rest = !!week[i % week.length].rest;
            return (
              <Press key={i} onPress={() => setSel(i)}>
                <View style={{ alignItems: 'center', gap: sc(3) }}>
                  <Txt size={11} muted align="center">
                    {t(`day.${weekIndex(day)}` as StringKey)}
                  </Txt>
                  <View
                    style={{
                      width: sc(33),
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

      {/* the plan goes in order: today can be swapped for any workout, and the order carries on from it */}
      {sel === 0 ? (
        <Rise i={3} style={{ gap: sc(8) }}>
          <Pill big icon="swap" onPress={() => setPicking((x) => !x)}>
            {t('train.change')}
          </Pill>
          {picking ? (
            <Card padV={4} padH={12}>
              {planDays.map((pd, i) =>
                pd.rest ? null : (
                  <View key={pd.id}>
                    <Press
                      onPress={() => {
                        setTodayWorkout(i);
                        setPicking(false);
                        setSel(0);
                      }}
                    >
                      <Row between style={{ paddingVertical: sc(11) }}>
                        <Txt w={700} size={13.5} color={i === todaySlot ? c.limeText : undefined}>
                          {pd[lang]}
                        </Txt>
                        {i === todaySlot ? <Icon name="check" size={sc(16)} color={c.limeText} /> : null}
                      </Row>
                    </Press>
                    <Divider />
                  </View>
                ),
              )}
              <Txt size={11} muted style={{ paddingVertical: sc(8) }}>
                {t('train.changeD')}
              </Txt>
            </Card>
          ) : null}
        </Rise>
      ) : null}

      {isRest ? (
        <Rise key={day.id} i={3}>
          <Card highlight>
            <Txt v="display" size={17}>
              {day[lang]}
            </Txt>
            <Txt size={12} muted style={{ marginTop: sc(4) }}>
              {keepRanges(n(`${day.cardio[lang]} · ${day.cardio.minutes} ${t('common.min')}`))}
            </Txt>
            <Txt size={12} muted style={{ marginTop: sc(4) }}>
              {t('train.restD')}
            </Txt>
          </Card>
        </Rise>
      ) : (
        <Rise key={day.id} i={3} style={{ gap: sc(6) }}>
          <Row between>
            <Txt v="display" size={17} style={{ flex: 1 }}>
              {day[lang]}
            </Txt>
            <Txt size={11} muted>
              {n(day.minutes)} {t('common.min')}
            </Txt>
          </Row>
          <Txt size={11} muted>
            {keepRanges(t(coached ? 'train.rules' : 'train.rulesSelf'))}
          </Txt>
          {/* Start runs the whole workout: exercise 1, then Next goes straight to the next one */}
          {day.exercises[0] ? (
            <Btn
              glow
              title={`${t('train.start')} ${lang === 'ar' ? '←' : '→'}`}
              style={{ marginTop: sc(6) }}
              onPress={() => router.push(`/exercise/${day.exercises[0].id}?day=${day.id}` as never)}
            />
          ) : null}
          <Label style={{ marginTop: sc(8) }}>{t('train.strength')}</Label>
          <ExList list={day.exercises} dayId={day.id} />
          {day.abs.length ? (
            <>
              <Row between style={{ marginTop: sc(10) }}>
                <Label>{t('train.abs')}</Label>
                <Txt size={11} muted>
                  {t('train.absD', { n: n(day.abs.length) })}
                </Txt>
              </Row>
              <ExList list={day.abs} dayId={day.id} />
            </>
          ) : null}
          <View style={{ marginTop: sc(10) }}>
            <Cardio planned={day.cardio.minutes} note={day.cardio[lang]} />
          </View>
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

function ExList({ list, dayId }: { list: Exercise[]; dayId?: string }) {
  const { c, n, lang } = useApp();
  const d = useDir();
  return (
    <View>
      {list.map((ex, i) => (
        <View key={ex.id}>
          {i > 0 ? <Divider /> : null}
          <Press onPress={() => router.push(`/exercise/${ex.id}${dayId ? `?day=${dayId}` : ''}` as never)}>
            <Row style={{ paddingVertical: sc(9) }}>
              <View style={{ width: sc(42), height: sc(46), borderRadius: sc(14), backgroundColor: c.mode === 'light' ? BODY_BG : c.panel2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <Mannequin bare height={sc(40)} colors={{ [ex.primary]: c.lime }} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt w={700} size={13}>
                  {lang === 'ar' ? ex.ar : ex.en}
                </Txt>
                <Txt size={11} muted>
                  {/* isolate the numbers so a range like 5–6 keeps its order in Arabic */}
                  {`\u2066${n(`${ex.sets} × ${ex.reps}`)}\u2069`}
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
