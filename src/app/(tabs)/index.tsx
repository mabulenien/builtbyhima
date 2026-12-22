import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { ActivityCard, TodayBodyCard } from '../../components/Activity';
import { Icon } from '../../components/Icon';
import { MakeUpButton, MakeUpToday } from '../../components/MakeUpCard';
import { NotifPrompt } from '../../components/NotifPrompt';
import { live3d } from '../../components/Live3D';
import { limeShades, Mannequin } from '../../components/Mannequin';
import { PlanWaiting } from '../../components/PlanWaiting';
import { StartHere } from '../../components/StartHere';
import { Spot } from '../../components/Tour';
import { PicturePrompt } from '../../components/AvatarPicker';
import { Screen } from '../../components/Screen';
import { Label, Txt } from '../../components/Txt';
import { Avatar, Bar, Btn, Card, IconBtn, Press, Rise, Ring, Row } from '../../components/ui';
import { shortDay } from '../../data/date';
import { messageText, motivKey } from '../../data/motivationPick';
import { quotes, selfTips } from '../../data/sample';
import { dayList, dayMuscles } from '../../data/plan';
import { prefetch3d } from '../../data/model3d';
import { useK } from '../../i18n/coach';
import { StringKey } from '../../i18n/strings';
import { useApp, useDir, useUI } from '../../state/app';
import { countExercises, goalProgress, useData, workoutProgress } from '../../state/data';
import { sc } from '../../theme/scale';

// 03 · Home dashboard (12 · the same screen in Arabic)
export default function Home() {
  const { c, t, n, lang, sex, name, mealsDone, waterMl, waterGoal, workoutDone, workoutFinished, cardioDone, checkinDay, coached, goalWeight, goal, isCoach, set, motiv } = useApp();
  const k = useK();
  const dir = useDir();
  const { meals: mealPlan, todayWorkout, weights, streak, workoutWaiting, mealsWaiting, checkins, todaySets, workoutsDone, daysAway, lastTrained, comebackOn } = useData();
  const { comeback, comebackFor, pausedDays, bestStreak } = useApp();
  // one ticked set is not a finished workout: until Finish (or every set) it is "Continue (n/N)"
  const wp = workoutProgress(todayWorkout, (id) => todaySets(id));
  const d0 = new Date();
  const todayYmd = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
  const finished = workoutDone && (wp.complete || workoutFinished === todayYmd || !wp.total);
  const resumeEx = wp.resume ?? todayWorkout.exercises[0];

  // get today's 3D exercises ready in the background, so each one opens instantly
  const todayIds = dayList(todayWorkout).map((e) => e.id).join(',');
  useEffect(() => {
    prefetch3d(todayIds.split(',').map((id) => live3d[id]).filter((m): m is string => !!m), sex);
  }, [todayIds, sex]);

  const mealsCount = mealPlan.meals.filter((m) => mealsDone[m.id]).length;
  const mealsTotal = mealPlan.meals.length;
  const waterL = waterMl / 1000;
  const goalL = waterGoal / 1000;
  // no meals in the plan (or no water goal) must not turn the ring into NaN%
  // a part that does not apply today is left out (never the sample plan of a client still waiting for Hima's):
  // the workout while the plan is on its way; on a rest day only its cardio counts (none = left out)
  const restDay = !!todayWorkout.rest;
  const restCardio = restDay && (todayWorkout.cardio?.minutes ?? 0) > 0;
  const workoutPart = workoutWaiting || (restDay && !restCardio) ? null : restDay ? Number(cardioDone) : finished ? 1 : wp.total ? wp.done / wp.total : 0;
  const mealsPart = mealsWaiting || mealsTotal === 0 ? null : mealsCount / mealsTotal;
  const waterPart = goalL > 0 ? Math.min(1, waterL / goalL) : null;
  const parts = [workoutPart, mealsPart, waterPart].filter((x): x is number => x != null);
  const today = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;
  // the goal written exactly as the Water screen writes it (3, 2.5, 2.25)
  const goalText = goalL.toFixed(waterGoal % 1000 === 0 ? 0 : waterGoal % 100 === 0 ? 1 : 2);
  // first name only, so a long name never pushes the bell off the screen
  const first = name.trim().split(/\s+/)[0] ?? '';
  // coached clients hear from Hima; people on their own get a neutral tip
  const pool = coached ? quotes : selfTips;
  // today's "A word from Hima" (the same one the morning notification brings), never repeated
  const quote =
    messageText(motiv?.plan[motivKey(lang, new Date())], lang) ??
    pool[(new Date().getDate() + new Date().getMonth()) % pool.length][lang];
  const current = weights[weights.length - 1];
  const lost = weights[0] - current;
  // works both ways: losing weight or gaining it (goal above the start)
  const trend = weights;
  // at or past the goal (in the direction the goal asks for): "goal reached", never "X kg to go" the wrong way
  const { toGo, reached: passed, pct: goalPct } = goalProgress(goal, weights[0], current, goalWeight);
  const dayOne = checkins.length === 0;
  // weekly check-in: done in the last 6 days, or due today (day.0 = Saturday)
  const lastCi = checkins[checkins.length - 1]?.checkin_date;
  const ciDone = !!lastCi && Date.now() - Date.parse(`${lastCi}T12:00:00`) < 6.5 * 86400000;
  const ciDue = !ciDone && (new Date().getDay() + 1) % 7 === checkinDay;

  return (
    <Screen tabs>
      <Rise i={0}>
        <Row between>
          <Row gap={9} style={{ flex: 1, minWidth: 0 }}>
            <Avatar name={name || 'B'} onPress={() => router.push('/profile')} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt size={11} muted numberOfLines={1}>
                {shortDay(new Date(), lang)}
              </Txt>
              <Txt w={800} size={16} numberOfLines={1}>
                {first ? t('home.hi', { name: first }) : t('home.hiThere')}
              </Txt>
            </View>
          </Row>
          <Row gap={8}>
            {!isCoach ? (
              <Spot id="home.makeup">
                <MakeUpButton />
              </Spot>
            ) : null}
            <IconBtn name="bell" onPress={() => router.push('/profile')} />
          </Row>
        </Row>
      </Rise>

      {/* everyone gets a picture: their photo or a character (owner, Dec 15) */}
      <Rise i={0}>
        <PicturePrompt />
      </Rise>

      {isCoach ? (
        <Rise i={0}>
          <Press
            onPress={() => {
              set({ coachMode: true });
              router.replace('/coach');
            }}
            accessibilityLabel={k('dashboard')}
          >
            <View style={{ flexDirection: dir.row, alignItems: 'center', gap: sc(10), borderRadius: sc(18), borderWidth: 1, borderColor: c.limeText, backgroundColor: c.panel, paddingVertical: sc(10), paddingHorizontal: sc(12) }}>
              <Icon name="chart" size={sc(17)} color={c.limeText} />
              <View style={{ flex: 1 }}>
                <Txt w={800} size={13.5}>
                  {k('dashboard')}
                </Txt>
                <Txt size={11} muted>
                  {k('dashboardD')}
                </Txt>
              </View>
              <View style={{ transform: dir.mirror }}>
                <Icon name="chev" size={sc(15)} color={c.muted} />
              </View>
            </View>
          </Press>
        </Rise>
      ) : null}

      {/* Comeback mode: 5+ days without training. Offered once per break */}
      {!isCoach && !workoutWaiting && daysAway != null && daysAway >= 5 && lastTrained && comebackFor !== lastTrained && !comebackOn ? (
        <Rise i={0}>
          <Card highlight>
            <Txt w={800} size={15}>
              {t('cb.title')}
            </Txt>
            <Txt size={12} muted style={{ marginTop: sc(4), lineHeight: sc(18) }}>
              {t('cb.body', { n: n(daysAway) })}
            </Txt>
            <Row gap={8} style={{ marginTop: sc(10) }}>
              <Btn
                small
                glow
                title={t('cb.start')}
                onPress={() => {
                  const d0 = new Date();
                  const end = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + 6);
                  const f = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
                  set({ comeback: { start: f(d0), until: f(end), away: daysAway }, comebackFor: lastTrained, pausedDays: (pausedDays ?? 0) + daysAway });
                }}
              />
              <Btn small ghost title={t('cb.skip')} onPress={() => set({ comebackFor: lastTrained })} />
            </Row>
          </Card>
        </Rise>
      ) : null}
      {comebackOn && comeback ? (
        <Rise i={0}>
          <Card pad={12}>
            <Row gap={10}>
              <Icon name="fire" size={sc(16)} color={c.orange} />
              <View style={{ flex: 1 }}>
                <Txt w={800} size={13}>
                  {t('cb.on')}
                </Txt>
                <Txt size={11} muted>
                  {t('cb.onD', { day: t(`day.${(new Date(`${comeback.until}T12:00:00`).getDay() + 2) % 7}` as StringKey) })}
                </Txt>
              </View>
            </Row>
          </Card>
        </Rise>
      ) : null}

      {/* the three first steps from the tour, until they are done (Coach yourself) */}
      <Rise i={0}>
        <Spot id="home.start">
          <StartHere />
        </Spot>
      </Rise>

      {/* "Make it up": today's make-up from yesterday's slip */}
      {!isCoach ? (
        <Rise i={0}>
          <MakeUpToday />
        </Rise>
      ) : null}

      <Rise i={1}>
        <Spot id="home.ring">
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
              {/* all three always show (owner, Dec 21: "I see only water"); no plan yet = what to do about it */}
              {workoutPart != null ? (
                <Press onPress={() => router.navigate('/(tabs)/train')}>
                  <View style={{ gap: sc(6) }}>
                    <Line label={restDay ? t('cardio.title') : (lang === 'ar' ? todayWorkout.ar : todayWorkout.en) || t('home.workout')} value={`\u2066${n(Math.round(Math.min(1, workoutPart) * 100))}%\u2069`} />
                    <Bar value={workoutPart} />
                  </View>
                </Press>
              ) : (
                <Press onPress={() => router.navigate((workoutWaiting && !coached ? '/build/workout' : '/(tabs)/train') as never)}>
                  <View style={{ gap: sc(6) }}>
                    <Line
                      label={t('home.workout')}
                      value={workoutWaiting ? (coached ? (lang === 'ar' ? 'قيد الإعداد' : 'On the way') : lang === 'ar' ? 'ابنِه ←' : 'Build it →') : lang === 'ar' ? 'يوم راحة' : 'Rest day'}
                    />
                    <Bar value={workoutWaiting ? 0 : 1} />
                  </View>
                </Press>
              )}
              {mealsPart != null ? (
                <Press onPress={() => router.navigate('/(tabs)/food')}>
                  <View style={{ gap: sc(6) }}>
                    <Line label={t('home.meals')} value={`\u2066${n(mealsCount)} / ${n(mealsTotal)}\u2069`} />
                    <Bar value={mealsPart} />
                  </View>
                </Press>
              ) : (
                <Press onPress={() => router.navigate((coached ? '/(tabs)/food' : '/build/nutrition') as never)}>
                  <View style={{ gap: sc(6) }}>
                    <Line label={t('home.meals')} value={coached ? (lang === 'ar' ? 'قيد الإعداد' : 'On the way') : lang === 'ar' ? 'ابنِها ←' : 'Build it →'} />
                    <Bar value={0} />
                  </View>
                </Press>
              )}
              <Press onPress={() => router.push('/water')} accessibilityLabel={t('home.waterTap')}>
                <View style={{ gap: sc(6) }}>
                  <Line label={t('home.water')} value={`\u2066${n(waterL.toFixed(1))} / ${n(goalText)}\u2069 ${t('home.l')}`} plus />
                  <Bar value={waterPart ?? 0} color={c.blue} />
                </View>
              </Press>
            </View>
          </Row>
        </Card>
        </Spot>
      </Rise>

      <Rise i={2}>
        <Card highlight>
          <Label lime>{t(coached ? 'home.himaSays' : 'home.focus')}</Label>
          <Txt w={700} size={13} style={{ marginTop: sc(4), lineHeight: sc(18) }}>
            {lang === 'ar' ? `«${quote}»` : `“${quote}”`}
          </Txt>
        </Card>
      </Rise>

      {workoutWaiting ? (
        <Rise i={3}>
          <PlanWaiting kind="workout" />
        </Rise>
      ) : (
      <Rise i={3}>
        <Card>
          <Row>
            <View style={{ flex: 1 }}>
              <Label>{t(coached ? 'home.plan' : 'home.planSelf')}</Label>
              <Txt v="display" size={19} style={{ marginVertical: sc(3) }}>
                {todayWorkout[lang]}
              </Txt>
              {restDay ? (
                // a rest day: no "0 exercises" and no Start button, only what the day asks for
                <Txt size={11} muted>
                  {restCardio ? `${t('cardio.title')} · ${n(todayWorkout.cardio.minutes)} ${lang === 'ar' ? 'دقيقة' : 'min'}\n${todayWorkout.cardio[lang]}` : t('train.restD')}
                </Txt>
              ) : (
              <Txt size={11} muted>
                {`${countExercises(todayWorkout.exercises.length, lang)} · ${n(todayWorkout.minutes)} ${lang === 'ar' ? 'دقيقة' : 'min'}`}
                {'\n'}
                {t(todayWorkout.abs.length ? 'train.extras' : 'train.extrasNoAbs', { m: n(todayWorkout.cardio.minutes) })}
              </Txt>
              )}
              {restDay ? (
                // a rest day with cardio in the plan: it can be logged from the Train tab
                restCardio && !cardioDone ? (
                  <Btn small title={t('cardio.log')} style={{ marginTop: sc(8) }} onPress={() => router.navigate('/(tabs)/train')} />
                ) : null
              ) : finished ? (
                <Btn small ghost title={t('home.doneToday')} style={{ marginTop: sc(8) }} onPress={() => router.push('/story' as never)} />
              ) : workoutDone && resumeEx ? (
                <Btn
                  small
                  glow
                  title={`${t('common.continue')} (\u2066${wp.done}/${wp.total}\u2069)`}
                  style={{ marginTop: sc(8) }}
                  onPress={() => router.push(`/exercise/${resumeEx.id}?day=${todayWorkout.id}` as never)}
                />
              ) : (
                <Btn
                  small
                  glow
                  title={`${t('home.start')} ${lang === 'ar' ? '←' : '→'}`}
                  style={{ marginTop: sc(8) }}
                  onPress={() =>
                    todayWorkout.exercises[0]
                      ? router.push(`/exercise/${todayWorkout.exercises[0].id}?day=${todayWorkout.id}` as never)
                      : router.navigate('/(tabs)/train')
                  }
                />
              )}
            </View>
            <Mannequin height={sc(108)} colors={Object.fromEntries(dayMuscles(todayWorkout).slice(0, 3).map((m, i) => [m, [c.lime, limeShades.b, limeShades.c][i]]))} />
          </Row>
        </Card>
      </Rise>
      )}

      <Rise i={4}>
        <Card onPress={() => router.navigate('/(tabs)/progress')}>
          <Row between>
            <Label>{t('home.progress')}</Label>
            <Row gap={3}>
              <Txt size={11} w={700} lime>
                {t('home.seeAll')}
              </Txt>
              <View style={{ transform: dir.mirror }}>
                <Icon name="chev" size={sc(12)} color={c.limeText} />
              </View>
            </Row>
          </Row>
          <Row gap={12} style={{ marginTop: sc(8) }}>
            <View style={{ flex: 1 }}>
              <Txt v="num" size={24} lime>
                {dayOne ? t('home.day1') : t(lost >= 0 ? 'home.lost' : 'home.gained', { n: Math.abs(lost).toFixed(1) })}
              </Txt>
              <Txt size={11} muted>
                {toGo < 0.1 || (passed && !dayOne) ? t('home.atGoal') : dayOne ? t('home.day1D', { w: current.toFixed(1), g: goalWeight.toFixed(1) }) : t('home.toGo', { n: toGo.toFixed(1) })}
              </Txt>
            </View>
            <MiniChart data={trend} color={c.lime} />
          </Row>
          <View style={{ marginTop: sc(10) }}>
            <Bar value={goalPct} />
          </View>
          {/* the weekly check-in lives here, with the progress it feeds */}
          <Row between gap={10} style={{ marginTop: sc(12), paddingTop: sc(10), borderTopWidth: 1, borderTopColor: c.line }}>
            <Row gap={8} style={{ flex: 1 }}>
              <Icon name={ciDone ? 'check' : 'scale'} size={sc(16)} color={ciDue ? c.orange : c.limeText} />
              <View style={{ flex: 1 }}>
                <Txt size={13} w={800}>
                  {t(ciDone ? 'home.ciDone' : ciDue ? 'home.ciToday' : 'home.ciTitle')}
                </Txt>
                <Txt size={11} muted>
                  {t('home.ciNext', { day: t(`day.${checkinDay}` as StringKey) })}
                </Txt>
              </View>
            </Row>
            <Btn small glow={ciDue} ghost={!ciDue} title={t(ciDone ? 'home.ciEdit' : 'home.ciGo')} onPress={() => router.push('/checkin')} />
          </Row>
        </Card>
      </Rise>

      <Rise i={5}>
        <Row gap={8} align="stretch">
          <Card pad={10} style={{ flex: 1 }}>
            <Row gap={4}>
              <Icon name="fire" size={sc(14)} color={c.orange} />
              <Txt v="num" size={20}>
                {n(streak)}
              </Txt>
            </Row>
            <Txt size={11} muted>
              {t('home.streak')}
              {(bestStreak ?? 0) > streak ? ` · ${t('cb.best', { n: n(bestStreak ?? 0) })}` : ''}
            </Txt>
          </Card>
          <Card pad={10} style={{ flex: 1 }}>
            <Txt v="num" size={20}>
              {n(workoutsDone)}
            </Txt>
            <Txt size={11} muted>
              {t('home.workouts')}
            </Txt>
          </Card>
        </Row>
      </Rise>

      {/* the soft "Turn on reminders?" card: never on the first open, only once the person has trained */}
      {workoutsDone > 0 && !isCoach ? (
        <Rise i={6}>
          <NotifPrompt />
        </Rise>
      ) : null}

      <Rise i={6}>
        <TodayBodyCard />
        <ActivityCard />
      </Rise>

      <Rise i={6}>
        <Row gap={8} align="stretch">
          <Card pad={12} style={{ flex: 1 }} onPress={() => router.push('/supplements' as never)}>
            <Row between>
              <Icon name="pill" size={sc(18)} color={c.limeText} />
              <View style={{ transform: dir.mirror }}>
                <Icon name="chev" size={sc(12)} color={c.muted} />
              </View>
            </Row>
            <Txt w={800} size={13} style={{ marginTop: sc(6) }}>
              {lang === 'ar' ? 'المكمّلات' : 'Supplements'}
            </Txt>
            <Txt size={10.5} muted>
              {lang === 'ar' ? 'فيتاميناتك في وقتها' : 'Vitamins on time'}
            </Txt>
          </Card>
          <Card pad={12} style={{ flex: 1 }} onPress={() => router.navigate('/(tabs)/progress?view=community' as never)}>
            <Row between>
              <Icon name="trophy" size={sc(18)} color={c.limeText} />
              <View style={{ transform: dir.mirror }}>
                <Icon name="chev" size={sc(12)} color={c.muted} />
              </View>
            </Row>
            <Txt w={800} size={13} style={{ marginTop: sc(6) }}>
              {lang === 'ar' ? 'المجتمع' : 'Community'}
            </Txt>
            <Txt size={10.5} muted>
              {lang === 'ar' ? 'نافس هذا الأسبوع' : "This week's ranking"}
            </Txt>
          </Card>
        </Row>
      </Rise>
    </Screen>
  );
}

/** Small weight trend line for the Home progress card. */
function MiniChart({ data, color }: { data: number[]; color: string }) {
  const w = sc(112);
  const h = sc(44);
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pts = data.map((v, i) => [4 + (i * (w - 8)) / (data.length - 1), 4 + ((max - v) / Math.max(0.1, max - min)) * (h - 8)]);
  const last = pts[pts.length - 1];
  return (
    <Svg width={w} height={h}>
      <Polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={last[0]} cy={last[1]} r={4} fill={color} />
    </Svg>
  );
}

function Line({ label, value, plus }: { label: string; value: string; plus?: boolean }) {
  const { c } = useUI();
  return (
    <Row between gap={8}>
      <Row gap={5} style={{ flexShrink: 1 }}>
        <Txt size={11} muted numberOfLines={1} style={{ flexShrink: 1 }}>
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
