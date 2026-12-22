import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { BuildEntry } from '../../components/Build';
import { Cardio } from '../../components/Cardio';
import { Icon } from '../../components/Icon';
import { live3d } from '../../components/Live3D';
import { BODY_BG, Mannequin, type Muscle } from '../../components/Mannequin';
import { PlanWaiting } from '../../components/PlanWaiting';
import { Screen } from '../../components/Screen';
import { Spot } from '../../components/Tour';
import { Label, Txt } from '../../components/Txt';
import { Btn, Card, Divider, Pill, Press, Rise, Row } from '../../components/ui';
import { nextDays, weekIndex } from '../../data/date';
import { prefetch3d } from '../../data/model3d';
import { dayList, type Exercise } from '../../data/plan';
import { keepRanges, StringKey } from '../../i18n/strings';
import { useApp, useDir, useUI } from '../../state/app';
import { countExercises, useData, workoutProgress } from '../../state/data';
import { sc } from '../../theme/scale';

const muscleName: Record<Muscle, { en: string; ar: string }> = {
  head: { en: 'head', ar: 'الرأس' },
  delts: { en: 'shoulders', ar: 'الأكتاف' },
  chest: { en: 'chest', ar: 'الصدر' },
  abs: { en: 'abs', ar: 'البطن' },
  arms: { en: 'arms', ar: 'الذراعان' },
  glutes: { en: 'glutes', ar: 'الأرداف' },
  quads: { en: 'quads', ar: 'الفخذ الأمامية' },
  back: { en: 'back', ar: 'الظهر' },
  hams: { en: 'hamstrings', ar: 'الفخذ الخلفية' },
  calves: { en: 'calves', ar: 'السمانة' },
};
/** whole calendar days from yyyy-mm-dd to today (local dates, so a clock change doesn't shift it) */
const daysAgo = (s: string) => {
  const [y, m, dd] = s.split('-').map(Number);
  const now = new Date();
  return Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y, m - 1, dd)) / 86400000);
};

// 04 · Train: the week, muscle recovery map and today's workout
export default function Train() {
  const { c, t, n, lang, coached, sex, workoutDone, workoutFinished, set, absAdd } = useApp();
  const d = useDir();
  const { week, program, workoutWaiting, planDays, todaySlot, setTodayWorkout, lastDone, todaySets } = useData();
  // the plan is a 7-day cycle that starts today (worked out again when the day changes)
  const dayKey = new Date().toDateString();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const days = useMemo(() => nextDays(7), [dayKey]);
  // muscle recovery from the sets really logged: the last day each primary muscle was trained.
  // today or yesterday = recovering, 2–7 days ago = ready, longer = not trained this week
  const recovery = useMemo(() => {
    const last: Partial<Record<Muscle, string>> = {};
    for (const pd of planDays)
      for (const e of dayList(pd)) {
        const dt = lastDone[e.id];
        if (dt && !((last[e.primary] ?? '') >= dt)) last[e.primary] = dt;
      }
    const ready: Muscle[] = [];
    const recovering: Muscle[] = [];
    const colors: Partial<Record<Muscle, 'today' | 'yesterday' | 'ready'>> = {};
    for (const [m, dt] of Object.entries(last) as [Muscle, string][]) {
      const age = daysAgo(dt);
      if (age < 0 || age > 7) continue;
      if (age <= 1) recovering.push(m);
      else ready.push(m);
      colors[m] = age === 0 ? 'today' : age === 1 ? 'yesterday' : 'ready';
    }
    return { ready, recovering, colors, any: ready.length + recovering.length > 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planDays, lastDone, dayKey]);
  const names = (ms: Muscle[]) => ms.map((m) => muscleName[m][lang]).join(lang === 'ar' ? '، ' : ', ');
  const [sel, setSel] = useState(0);
  const [picking, setPicking] = useState(false);
  const orangeDim = c.mode === 'dark' ? '#C9672F' : '#F29A6C';
  const day = week[sel % week.length];
  // the abs of the nearest earlier day that has them (yesterday's missed abs first), for "Add abs today"
  const absFrom = [...week].reverse().find((d) => d.abs.length && d.id !== week[0].id) ?? null;
  // the day you look at gets its 3D exercises ready, so they open instantly
  const dayIds = dayList(day).map((e) => e.id).join(',');
  useEffect(() => {
    prefetch3d(dayIds.split(',').map((id) => live3d[id]).filter((m): m is string => !!m), sex);
  }, [dayIds, sex]);
  const isRest = !!day.rest;
  // today's workout: one ticked set is not "done"; until Finish (or every set) it is "Continue (n/N)"
  const wp = workoutProgress(week[0], (id) => todaySets(id));
  const d0 = new Date();
  const todayYmd = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
  const finished = workoutDone && (wp.complete || workoutFinished === todayYmd || !wp.total);
  const resumeEx = wp.resume ?? week[0].exercises[0];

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
          {/* "Week 3 of 12" is a coaching package; people on their own have none */}
          {coached ? <Pill lime>{t('train.week', { n: program.week, total: program.total })}</Pill> : null}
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

      {/* only shown once there are logged sets to work it out from */}
      {recovery.any ? (
        <Rise i={2}>
          <Card>
            <Row gap={6}>
              <View style={{ flex: 1 }}>
                <Label>{t('train.recovery')}</Label>
                <View style={{ gap: sc(6), marginTop: sc(8) }}>
                  {recovery.ready.length ? <Legend color={c.lime} text={t('train.ready', { m: names(recovery.ready) })} /> : null}
                  {recovery.recovering.length ? <Legend color={c.orange} text={t('train.recovering', { m: names(recovery.recovering) })} /> : null}
                  <Legend color={c.body} text={t('train.none')} />
                </View>
              </View>
              {(['front', 'back'] as const).map((v) => (
                <Mannequin
                  key={v}
                  height={sc(110)}
                  view={v}
                  colors={Object.fromEntries(
                    Object.entries(recovery.colors).map(([m, k]) => [m, k === 'today' ? c.orange : k === 'yesterday' ? orangeDim : c.lime]),
                  )}
                />
              ))}
            </Row>
          </Card>
        </Rise>
      ) : null}

      {/* the plan goes in order: today can be swapped for any workout, and the order carries on from it */}
      {sel === 0 ? (
        <Rise i={3} style={{ gap: sc(8) }}>
          <Pill big icon="swap" onPress={() => setPicking((x) => !x)}>
            {t('train.change')}
          </Pill>
          {picking ? (
            <Card padV={4} padH={12}>
              {/* every slot can be picked, a rest day too */}
              {planDays.map((pd, i) =>
                (
                  <View key={`${pd.id}-${i}`}>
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
          {/* a rest day with cardio in the plan: today's can be logged here */}
          {sel === 0 && day.cardio?.minutes > 0 ? (
            <View style={{ marginTop: sc(10) }}>
              <Cardio planned={day.cardio.minutes} note={day.cardio[lang]} />
            </View>
          ) : null}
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
          {day.exercises[0] && sel === 0 && finished ? (
            // today's workout is done: no second start, offer the Win Shot instead
            <Btn ghost title={t('train.doneToday')} style={{ marginTop: sc(6) }} onPress={() => router.push('/story' as never)} />
          ) : day.exercises[0] && sel === 0 && workoutDone && resumeEx ? (
            <Btn
              glow
              title={`${t('common.continue')} (\u2066${wp.done}/${wp.total}\u2069) ${lang === 'ar' ? '←' : '→'}`}
              style={{ marginTop: sc(6) }}
              onPress={() => router.push(`/exercise/${resumeEx.id}?day=${week[0].id}` as never)}
            />
          ) : day.exercises[0] ? (
            <Spot id="train.start" style={{ marginTop: sc(6) }}>
              <Btn
                glow
                title={`${t('train.start')} ${lang === 'ar' ? '←' : '→'}`}
                onPress={() => router.push(`/exercise/${day.exercises[0].id}?day=${day.id}` as never)}
              />
            </Spot>
          ) : null}
          {/* people on their own can change this workout (exercises, days, order) right from here */}
          {coached ? null : <Btn ghost small icon="swap" title={t('train.edit')} style={{ marginTop: sc(6) }} onPress={() => router.push('/build/workout' as never)} />}
          <Label style={{ marginTop: sc(8) }}>{t('train.strength')}</Label>
          <ExList list={day.exercises} dayId={day.id} />
          {day.abs.length ? (
            <>
              <Row between style={{ marginTop: sc(10) }}>
                <Label>{t('train.abs')}</Label>
                <Txt size={11} muted>
                  {day.abs.length === 1 || day.abs.length === 2 || day.abs.length > 10
                    ? `${countExercises(day.abs.length, lang, ['move', 'moves'])} · ${lang === 'ar' ? '3 جولات' : '3 rounds as a circuit'}`
                    : t('train.absD', { n: n(day.abs.length) })}
                </Txt>
              </Row>
              <ExList list={day.abs} dayId={day.id} />
            </>
          ) : null}
          {/* missed abs on their own day? do them today (owner, Dec 14) */}
          {sel % week.length === 0 && !day.abs.length && absFrom ? (
            <Btn
              ghost
              small
              icon="plus"
              title={lang === 'ar' ? 'أضف تمارين البطن اليوم' : 'Add abs today'}
              style={{ marginTop: sc(10) }}
              onPress={() => set({ absAdd: { date: todayYmd, from: absFrom.id } })}
            />
          ) : null}
          {sel % week.length === 0 && absAdd?.date === todayYmd && absAdd.from !== day.id ? (
            <Press onPress={() => set({ absAdd: undefined })} style={{ marginTop: sc(6), alignSelf: 'flex-start' }}>
              <Txt size={11} muted>
                {lang === 'ar' ? 'أُضيفت تمارين البطن لليوم · إزالة' : 'Abs added for today · Remove'}
              </Txt>
            </Press>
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
  const { c, n, lang } = useUI();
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
