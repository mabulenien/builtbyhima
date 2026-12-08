import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Icon } from '../../components/Icon';
import { limeShades, Mannequin, Muscle } from '../../components/Mannequin';
import { Screen } from '../../components/Screen';
import { Txt } from '../../components/Txt';
import { Btn, Card, IconBtn, Pill, Press, Rise, Row, success, thud } from '../../components/ui';
import { ExerciseDemo } from '../../components/ExerciseDemo';
import { Live3D, live3d } from '../../components/Live3D';
import { demos, library } from '../../data/demos';

import { goBack } from '../../data/nav';
import { keepRanges, StringKey } from '../../i18n/strings';
import { useApp, useDir } from '../../state/app';
import { dayList, useData } from '../../state/data';
import { sc } from '../../theme/scale';
import { getLive, publishLive, setOpenExercise, setRestText, subscribeLive } from '../../state/live';
import { latinDigits } from '../../lib/digits';

const DEFAULT_REST = 90;

const muscleName: Record<Muscle, { en: string; ar: string }> = {
  head: { en: 'Head', ar: 'الرأس' },
  delts: { en: 'Shoulders', ar: 'الأكتاف' },
  chest: { en: 'Chest', ar: 'الصدر' },
  abs: { en: 'Abs', ar: 'البطن' },
  arms: { en: 'Arms', ar: 'الذراعان' },
  glutes: { en: 'Glutes', ar: 'الأرداف' },
  quads: { en: 'Quads', ar: 'الفخذ الأمامية' },
  back: { en: 'Back', ar: 'الظهر' },
  hams: { en: 'Hamstrings', ar: 'الفخذ الخلفية' },
  calves: { en: 'Calves', ar: 'السمانة' },
};

/** 150 -> "2:30", 75 -> "1:15" */
const restLabel = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

type SetRow = { kg: string; reps: string; done: boolean };

// what was typed and ticked today, per exercise, so Back / Next / a refresh never lose it
const drafts = new Map<string, SetRow[]>();
const today = () => new Date().toDateString();
const DRAFTS = 'bbh:set-drafts';
// kept on the phone too, so typed weights survive closing the app (only today's are kept)
AsyncStorage.getItem(DRAFTS)
  .then((raw) => {
    const saved: Record<string, SetRow[]> = raw ? JSON.parse(raw) : {};
    for (const [k, v] of Object.entries(saved)) if (k.startsWith(today()) && !drafts.has(k)) drafts.set(k, v);
  })
  .catch(() => {});
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const saveDrafts = () => {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const keep = Object.fromEntries([...drafts].filter(([k]) => k.startsWith(today())));
    AsyncStorage.setItem(DRAFTS, JSON.stringify(keep)).catch(() => {});
  }, 400);
};

// 05 · Exercise logging: demo stage, sets table, auto rest timer, new-best alert
export default function ExerciseScreen() {
  const { id, day } = useLocalSearchParams<{ id: string; day?: string }>();
  const { c, t, n, lang, set, showToast } = useApp();
  const d = useDir();
  const { findDay, logSets, todaySets } = useData();
  // an exercise opens inside its plan day; one that is only in the demo library opens as that short list
  const planDay = findDay(id, day);
  const list = planDay ? dayList(planDay) : library;
  const dayQuery = planDay ? `?day=${planDay.id}` : '';
  const index = Math.max(0, list.findIndex((e) => e.id === id));
  const ex = list[index];
  const restSeconds = ex.rest ?? DEFAULT_REST;

  const draftKey = `${today()}|${ex.id}`;
  const doneToday = todaySets(ex.id);
  // top of the rep range ("5–6" -> 6): only add weight when last time reached it
  const topReps = Math.max(...(ex.reps.match(/\d+/g) ?? ['0']).map(Number));
  const initial = useMemo<SetRow[]>(
    () =>
      drafts.get(draftKey) ??
      Array.from({ length: Math.max(ex.sets, ...doneToday.map((x) => x.set_no)) }, (_, i) => {
        // already ticked today (even if the app was closed since): show it done, as it was saved
        const saved = doneToday.find((x) => x.set_no === i + 1);
        if (saved) return { kg: ex.bodyweight ? '0' : String(saved.kg), reps: String(saved.reps), done: true };
        const last = ex.last[i] ?? ex.last[ex.last.length - 1];
        // first time: empty weight box; after that, last time's weight (+2.5 kg only if every rep was done)
        if (!last) return { kg: ex.bodyweight ? '0' : '', reps: String(parseInt(ex.reps, 10) || ''), done: false };
        const up = last.kg > 0 && topReps > 0 && last.reps >= topReps ? 2.5 : 0;
        return { kg: ex.bodyweight ? '0' : String(last.kg > 0 ? last.kg + up : 0), reps: String(last.reps), done: false };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draftKey, drafts.has(draftKey) ? '' : doneToday.map((x) => `${x.set_no}:${x.kg}:${x.reps}`).join(',')],
  );
  const [rows, setRowsRaw] = useState<SetRow[]>(initial);
  const setRows = (r: SetRow[]) => {
    drafts.set(draftKey, r);
    saveDrafts();
    setRowsRaw(r);
  };
  const [rest, setRestRaw] = useState(0);
  // the rest timer counts to a clock time, so it stays right when the screen sleeps
  const restEnd = useRef(0);
  const setRest = (sec: number, share = true) => {
    restEnd.current = sec > 0 ? Date.now() + sec * 1000 : 0;
    setRestRaw(sec);
    // one rest timer for phone and watch; the phone rings when it ends
    if (share) publishLive({ restEnd: restEnd.current, restTotal: sec });
  };
  const [playing, setPlaying] = useState(true);
  const [stageW, setStageW] = useState(0);
  const demo = demos[ex.id];
  const model = live3d[ex.id];
  const stageH = sc(model ? 300 : demo ? 236 : 198);
  const [best, setBest] = useState<{ kg: string; reps: string } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setRowsRaw(initial);
  }, [initial]);
  // a new exercise: tell the watch what is open; a rest that is still running (from the last set) carries on
  useEffect(() => {
    setBest(null);
    const lv = getLive();
    const left = lv.restEnd ? Math.ceil((lv.restEnd - Date.now()) / 1000) : 0;
    if (left > 0) {
      restEnd.current = lv.restEnd;
      setRestRaw(left);
    } else {
      restEnd.current = 0;
      setRestRaw(0);
    }
    setRestText(t('ex.restOver'), t('ex.restOverD'));
    setOpenExercise(ex.id);
    publishLive({ active: true, dayId: planDay?.id ?? '', current: ex.id, sets: { ...lv.sets, [ex.id]: doneSets(drafts.get(draftKey) ?? initial) } });
    return () => setOpenExercise(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  // the watch changed something: same rest timer, its ticked sets, and the exercise it moved to
  useEffect(
    () =>
      subscribeLive((lv, fromWatch) => {
        if (!fromWatch) return;
        const left = lv.restEnd ? Math.max(0, Math.ceil((lv.restEnd - Date.now()) / 1000)) : 0;
        restEnd.current = left ? lv.restEnd : 0;
        setRestRaw(left);
        const w = lv.sets[ex.id];
        if (w) {
          const cur = drafts.get(draftKey) ?? initial;
          const len = Math.max(cur.length, ...w.map((x) => x.set_no));
          const merged = Array.from({ length: len }, (_, i) => {
            const got = w.find((x) => x.set_no === i + 1);
            const r = cur[i] ?? { kg: '', reps: ex.reps.match(/\d+/)?.[0] ?? '', done: false };
            return got ? { kg: ex.bodyweight ? '0' : String(got.kg), reps: String(got.reps), done: true } : { ...r, done: false };
          });
          setRows(merged);
        }
        if (lv.current && lv.current !== ex.id && list.some((e) => e.id === lv.current)) {
          router.replace(`/exercise/${lv.current}${dayQuery}` as never);
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draftKey],
  );

  useEffect(() => {
    if (rest <= 0) {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      return;
    }
    if (!timer.current) {
      timer.current = setInterval(() => {
        const left = Math.max(0, Math.ceil((restEnd.current - Date.now()) / 1000));
        setRestRaw((r) => {
          if (r > 0 && left === 0) success();
          return left;
        });
      }, 1000);
    }
  }, [rest]);
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );

  const lastBest = ex.last.length ? Math.max(...ex.last.map((l) => l.kg * l.reps)) : Infinity;
  const active = rows.findIndex((r) => !r.done);

  const doneSets = (rs: SetRow[]) =>
    rs
      .map((r, i) => ({ set_no: i + 1, kg: ex.bodyweight ? 0 : parseFloat(r.kg) || 0, reps: parseInt(r.reps, 10) || 0, done: r.done }))
      .filter((r) => r.done && r.reps > 0)
      .map(({ done: _d, ...r }) => r);
  const toggle = (i: number) => {
    const row = rows[i];
    const done = !row.done;
    const nextRows = rows.map((r, j) => (j === i ? { ...r, done } : r));
    setRows(nextRows);
    // every ticked set is saved the moment it is ticked (kept on the phone if there is no signal)
    if (done) {
      const s = doneSets(nextRows);
      if (s.length) logSets(planDay?.id, ex.id, s);
    }
    publishLive({ sets: { ...getLive().sets, [ex.id]: doneSets(nextRows) } });
    if (done) {
      thud();
      // a superset's first move has no rest: go straight to the next one
      if (restSeconds > 0) setRest(restSeconds);
      const kg = parseFloat(row.kg) || 0;
      const reps = parseInt(row.reps, 10) || 0;
      if (kg * reps > lastBest) setBest({ kg: row.kg, reps: row.reps });
    }
  };
  const edit = (i: number, patch: Partial<SetRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const isLast = index === list.length - 1;
  const next = () => {
    // save the sets that were ticked, for "last time" and the streak
    const done = doneSets(rows);
    if (done.length) logSets(planDay?.id, ex.id, done);
    if (isLast) {
      publishLive({ active: false, current: '', restEnd: 0, restTotal: 0 });
      set({ workoutDone: true });
      success();
      showToast(t('ex.doneToast'));
      // the end of the workout: straight to the Win Shot to share it
      router.replace('/story?done=1' as never);
    } else {
      // push, so Back returns to this exercise with its sets still there
      router.push(`/exercise/${list[index + 1].id}${dayQuery}` as never);
    }
  };

  const mm = Math.floor(rest / 60);
  const ss = String(rest % 60).padStart(2, '0');
  const cell = { fontFamily: lang === 'ar' ? 'Cairo_700Bold' : 'Oswald_600SemiBold', fontSize: sc(14), color: c.fg, textAlign: 'center' as const, paddingVertical: sc(3) };

  return (
    <Screen
      footer={
        <View style={{ gap: sc(10) }}>
          {rest > 0 || best ? (
            <Press onPress={() => setRest(0)} disabled={rest === 0} accessibilityLabel={t('ex.skip')}>
              <Card bg={c.lime} border="transparent" padV={10} padH={14}>
                <Row between>
                  <View style={{ width: sc(96) }}>
                    <Txt w={700} size={11} color="#0B0C0E" style={{ opacity: 0.7 }}>
                      {t('ex.rest')}
                    </Txt>
                    <Txt v="num" latin size={24} color="#0B0C0E">
                      {`${mm}:${ss}`}
                    </Txt>
                    <View style={{ height: 3, borderRadius: 2, backgroundColor: 'rgba(11,12,14,0.25)', marginTop: sc(6), overflow: 'hidden', flexDirection: d.row }}>
                      <View style={{ height: '100%', width: `${(rest / Math.max(1, restSeconds)) * 100}%`, backgroundColor: '#0B0C0E' }} />
                    </View>
                  </View>
                  {best ? (
                    <View style={{ alignItems: d.alignEnd }}>
                      <Row gap={5}>
                        <Icon name="trophy" size={sc(14)} color="#0B0C0E" />
                        <Txt w={800} size={11} color="#0B0C0E">
                          {t('ex.best')}
                        </Txt>
                      </Row>
                      <Txt w={800} size={11} color="#0B0C0E">
                        {n(`${best.kg} ${t('common.kg')} × ${best.reps}`)}
                      </Txt>
                    </View>
                  ) : rest > 0 ? (
                    <Txt size={11} w={700} color="#0B0C0E" style={{ opacity: 0.7 }}>
                      {t('ex.skip')}
                    </Txt>
                  ) : null}
                </Row>
              </Card>
            </Press>
          ) : (
            <Txt size={11} muted align="center">
              {t('ex.tapCheck')}
            </Txt>
          )}
          <Btn title={isLast ? t('ex.finish') : t('ex.next')} ghost={active !== -1} onPress={next} />
        </View>
      }
    >
      <Row between>
        <IconBtn name="back" mirror onPress={goBack} label={t('common.back')} />
        <Txt size={11} muted>
          {t('ex.of', { n: index + 1, total: list.length })}
        </Txt>
        <IconBtn name="swap" onPress={() => showToast(t('ex.swap'))} />
      </Row>

      <Rise key={`stage-${ex.id}`} i={0}>
        <View
          onLayout={(e) => setStageW(e.nativeEvent.layout.width)}
          style={{ height: stageH, borderRadius: sc(20), borderWidth: 1, borderColor: c.line, overflow: 'hidden', backgroundColor: model ? (c.mode === 'light' ? '#9A9FA8' : '#030A0D') : demo ? '#030A0D' : c.stageOuter }}
        >
          {model ? (
            <Live3D model={model} height={stageH} />
          ) : demo ? (
            <>
              {/* the demo: start and end drawing of the character, gliding in a loop */}
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                {stageW > 0 ? <ExerciseDemo demo={demo} width={stageW} height={stageH} playing={playing} /> : null}
              </View>
              <Press onPress={() => setPlaying((p) => !p)} style={{ position: 'absolute', left: sc(10), bottom: sc(10) }} accessibilityLabel={playing ? 'pause' : 'play'}>
                <View style={{ width: sc(36), height: sc(36), borderRadius: sc(18), backgroundColor: '#D4FF3F', alignItems: 'center', justifyContent: 'center' }}>
                  {playing ? (
                    <View style={{ flexDirection: 'row', gap: sc(4) }}>
                      <View style={{ width: sc(4), height: sc(13), borderRadius: 2, backgroundColor: '#030A0D' }} />
                      <View style={{ width: sc(4), height: sc(13), borderRadius: 2, backgroundColor: '#030A0D' }} />
                    </View>
                  ) : (
                    <Icon name="play" size={sc(16)} color="#030A0D" />
                  )}
                </View>
              </Press>
            </>
          ) : (
            <>
          <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100" style={{ position: 'absolute' }}>
            <Defs>
              <RadialGradient id="stage" cx="50%" cy="45%" r="60%">
                <Stop offset="0" stopColor={c.mode === 'light' ? '#1B2A12' : c.stageInner} />
                <Stop offset="0.7" stopColor={c.mode === 'light' ? '#030A0D' : c.stageOuter} />
              </RadialGradient>
            </Defs>
            <Rect width="100" height="100" fill="url(#stage)" />
          </Svg>
          <View style={{ alignItems: 'center', paddingTop: sc(10) }}>
            {/* front and back together, so the working muscles are always in view */}
            <Row gap={14} align="flex-end">
              {(['front', 'back'] as const).map((v) => (
                <Mannequin bare key={v} view={v} height={sc(178)} colors={{ [ex.primary]: c.lime, ...(ex.secondary ? { [ex.secondary]: limeShades.b } : {}) }} />
              ))}
            </Row>
          </View>
          {/* no 3D demo for this move yet: say so plainly */}
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: sc(12), alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: sc(6), backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 999, paddingHorizontal: sc(12), paddingVertical: sc(5) }}>
              <Icon name="play" size={sc(11)} color="#fff" />
              <Txt w={700} size={11} color="#fff">
                {t('ex.demoSoon')}
              </Txt>
            </View>
          </View>
            </>
          )}
        </View>
      </Rise>

      <Rise key={`title-${ex.id}`} i={1}>
        <Row gap={10} align="center">
          <View style={{ flex: 1, gap: sc(8) }}>
        <Txt v="display" size={22}>
          {lang === 'ar' ? ex.ar : ex.en}
        </Txt>
        <Row gap={6} style={{ flexWrap: "wrap" }}>
          <Pill lime>
            {muscleName[ex.primary][lang]} · {t('ex.primary')}
          </Pill>
          {ex.secondary ? (
            <Pill>
              {muscleName[ex.secondary][lang]} · {t('ex.secondary')}
            </Pill>
          ) : null}
        </Row>
        <Txt size={12} muted>
          {keepRanges(n(t(ex.rest === 0 ? 'ex.planNoRest' : 'ex.plan', { sets: ex.sets, reps: ex.reps, rest: restLabel(restSeconds) })))}
        </Txt>
        {ex.note ? (
          <Txt size={12} w={600} color={c.limeText}>
            {keepRanges(ex.note[lang])}
          </Txt>
        ) : null}
          </View>
          {/* with a demo on the stage, the muscle map sits beside the title */}
          {demo || model ? (
            <View style={{ flexDirection: 'row', gap: sc(4), backgroundColor: '#030A0D', borderRadius: sc(12), paddingVertical: sc(6), paddingHorizontal: sc(8) }}>
              {(['front', 'back'] as const).map((v) => (
                <Mannequin bare key={v} view={v} height={sc(58)} colors={{ [ex.primary]: '#D4FF3F', ...(ex.secondary ? { [ex.secondary]: limeShades.b } : {}) }} />
              ))}
            </View>
          ) : null}
        </Row>
      </Rise>

      <Rise key={`sets-${ex.id}`} i={2}>
        <Card padV={8} padH={12}>
          <Row gap={0} style={{ paddingBottom: sc(6) }}>
            {(['ex.set', 'ex.last', 'ex.kg', 'ex.reps'] as StringKey[]).map((k, i) => (
              <Txt key={k} w={700} size={11} muted align={i > 1 ? 'center' : 'start'} style={i === 0 ? { width: sc(lang === 'ar' ? 58 : 34) } : i === 1 ? { flex: 1 } : { width: sc(i === 2 ? 58 : 48) }}>
                {t(k)}
              </Txt>
            ))}
            <View style={{ width: sc(34) }} />
          </Row>
          {rows.map((r, i) => {
            const last = ex.last[i] ?? ex.last[ex.last.length - 1];
            const isActive = i === active;
            return (
              <Row key={i} gap={0} style={{ paddingVertical: sc(6), borderTopWidth: 1, borderTopColor: c.line }}>
                <Txt v="num" size={13} style={{ width: sc(lang === 'ar' ? 58 : 34) }}>
                  {n(i + 1)}
                </Txt>
                <Txt size={11} muted style={{ flex: 1 }}>
                  {!last ? '–' : ex.bodyweight ? n(last.reps) : n(`${last.kg} × ${last.reps}`)}
                </Txt>
                <View style={{ width: sc(58), paddingHorizontal: sc(4) }}>
                  {ex.bodyweight ? (
                    <Txt size={11} muted align="center" style={{ paddingVertical: sc(6) }}>
                      {t('ex.bw')}
                    </Txt>
                  ) : (
                  <TextInput
                    value={r.kg}
                    onChangeText={(v) => edit(i, { kg: latinDigits(v) })}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    editable={!r.done}
                    style={[cell, { borderRadius: 7, borderWidth: 1, borderColor: isActive ? c.limeText : 'transparent' }]}
                  />
                  )}
                </View>
                <View style={{ width: sc(48), paddingHorizontal: sc(4) }}>
                  <TextInput
                    value={r.reps}
                    onChangeText={(v) => edit(i, { reps: latinDigits(v).replace(/[^0-9]/g, '') })}
                    keyboardType="number-pad"
                    selectTextOnFocus
                    editable={!r.done}
                    style={[cell, { borderRadius: 7, borderWidth: 1, borderColor: 'transparent' }]}
                  />
                </View>
                <Press onPress={() => toggle(i)} haptic={false} accessibilityLabel={`set ${i + 1}`} style={{ width: sc(34), alignItems: d.alignEnd }}>
                  <View
                    style={{
                      width: sc(30),
                      height: sc(26),
                      borderRadius: 8,
                      backgroundColor: r.done ? c.lime : 'transparent',
                      borderWidth: r.done ? 0 : 1,
                      borderColor: isActive ? c.limeText : c.line,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {r.done ? <Icon name="check" size={sc(14)} color={c.onLime} /> : null}
                  </View>
                </Press>
              </Row>
            );
          })}
        </Card>
      </Rise>
    </Screen>
  );
}
