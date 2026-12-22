import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, ScrollView, TextInput, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Icon } from '../../components/Icon';
import { limeShades, Mannequin, Muscle } from '../../components/Mannequin';
import { Screen } from '../../components/Screen';
import { Spot } from '../../components/Tour';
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
import { getLive, isTimed, publishLive, setOpenExercise, setRestText, subscribeLive, workoutDate } from '../../state/live';
import { latinDigits } from '../../lib/digits';
import { supabase } from '../../lib/supabase';
import { previewBlocked } from '../../state/preview';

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

type ArForms = { one: string; two: string; few: string; many: string; hundred: string };
const AR_SETS: ArForms = { one: 'مجموعة واحدة', two: 'مجموعتان', few: 'مجموعات', many: 'مجموعةً', hundred: 'مجموعة' };
const AR_REPS: ArForms = { one: 'تكرار واحد', two: 'تكراران', few: 'تكرارات', many: 'تكرارًا', hundred: 'تكرار' };
const AR_SECS: ArForms = { one: 'ثانية واحدة', two: 'ثانيتان', few: 'ثوانٍ', many: 'ثانيةً', hundred: 'ثانية' };
/** A count with its noun in Modern Standard Arabic: 1 and 2 as words, 3–10 plural, 11–99 singular
 * accusative, 100, 200... singular. A range ("12–15") goes by its top number. */
function arCount(v: string | number, f: ArForms) {
  const s = String(v);
  const nums = (s.match(/\d+/g) ?? ['0']).map(Number);
  const top = Math.max(...nums);
  const h = top % 100;
  if (nums.length === 1 && top === 1) return f.one;
  if (nums.length === 1 && top === 2) return f.two;
  if (h >= 3 && h <= 10) return `${s} ${f.few}`;
  if (h >= 11 || (nums.length > 1 && h > 0)) return `${s} ${h >= 11 ? f.many : f.few}`;
  return `${s} ${f.hundred}`;
}

/** English: "1 sets" / "1 reps" / "1 seconds" -> singular */
const enOne = (s: string, lang: string) => (lang === 'ar' ? s : s.replace(/(^|[^\d.])1 (set|rep|second)s\b/g, '$11 $2'));

type SetRow = { kg: string; reps: string; done: boolean };

/** a weight as typed: digits and one decimal point only ("1e5" -> "15", "abc12" -> "12", "2,5" -> "2.5") */
const cleanKg = (v: string) => {
  const s = latinDigits(v).replace(/[,٫]/g, '.').replace(/[^0-9.]/g, '');
  const dot = s.indexOf('.');
  return (dot < 0 ? s : s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '')).slice(0, 6);
};

// what was typed and ticked in this workout, per exercise, so Back / Next / a refresh never lose it.
// Keyed by the day the workout started (yyyy-mm-dd), so a workout that runs past midnight keeps its sets.
const drafts = new Map<string, SetRow[]>();
const DRAFTS = 'bbh:set-drafts';
/** only today's drafts and those of a workout still running from yesterday are kept */
const fresh = (k: string) => k.slice(0, 10) >= workoutDate() || k.slice(0, 10) === ymdNow();
const ymdNow = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// kept on the phone too, so typed weights survive closing the app. The screen waits for this read
// (a few ms) before it shows the sets, so they never flash empty and then jump.
let draftsLoaded = false;
const draftsReady: Promise<void> = AsyncStorage.getItem(DRAFTS)
  .then((raw) => {
    const saved: Record<string, SetRow[]> = raw ? JSON.parse(raw) : {};
    for (const [k, v] of Object.entries(saved)) if (fresh(k) && !drafts.has(k) && Array.isArray(v)) drafts.set(k, v);
  })
  .catch(() => {})
  .finally(() => {
    draftsLoaded = true;
  });
// signed out (or moved to another phone): the next person must not see these sets
supabase.auth.onAuthStateChange((ev) => {
  if (ev !== 'SIGNED_OUT') return;
  drafts.clear();
  if (saveTimer) clearTimeout(saveTimer);
  AsyncStorage.removeItem(DRAFTS).catch(() => {});
});
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const saveDrafts = () => {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const keep = Object.fromEntries([...drafts].filter(([k]) => fresh(k)));
    AsyncStorage.setItem(DRAFTS, JSON.stringify(keep)).catch(() => {});
  }, 400);
};

// 05 · Exercise logging: demo stage, sets table, auto rest timer, new-best alert
export default function ExerciseScreen() {
  const { id, day } = useLocalSearchParams<{ id: string; day?: string }>();
  const { c, t, n, lang, showToast } = useApp();
  // only the screen in front runs its 3D viewer; screens behind it (earlier exercises) drop theirs
  const [focused, setFocused] = useState(true);
  // read inside the watch listener: only the exercise in front may follow the watch to another screen
  const focusedRef = useRef(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      focusedRef.current = true;
      return () => {
        setFocused(false);
        focusedRef.current = false;
      };
    }, []),
  );
  const d = useDir();
  const { findDay, logSets, todaySets, bestOf, comebackOn } = useData();
  const { set: appSet } = useApp();
  const [ready, setReady] = useState(draftsLoaded);
  useEffect(() => {
    if (!ready) draftsReady.then(() => setReady(true));
  }, [ready]);
  // an exercise opens inside its plan day; one that is only in the demo library opens as that short list
  const planDay = findDay(id, day);
  const list = planDay && dayList(planDay).length ? dayList(planDay) : library;
  const dayQuery = planDay ? `?day=${planDay.id}` : '';
  const found = list.findIndex((e) => e.id === id);
  // an exercise id the plan or the library doesn't know (an old link, a plan row that is broken):
  // the first library move opens with a note, never a blank screen
  const missing = found < 0;
  const index = Math.max(0, found);
  const ex = list[index] ?? library[0];
  const restSeconds = ex.rest ?? DEFAULT_REST;

  // the day this workout started: sets ticked after midnight still count for it
  const day0 = workoutDate();
  const draftKey = `${day0}|${ex.id}`;
  const doneToday = todaySets(ex.id, day0);
  const timed = isTimed(ex);
  // top of the rep range ("5–6" -> 6): only add weight when last time reached it
  const topReps = Math.max(...(String(ex.reps).match(/\d+/g) ?? ['0']).map(Number));
  // "last time" changes when the history comes in (a refresh): the boxes not typed in yet follow it
  const lastSig = ex.last.map((l) => `${l.kg}x${l.reps}`).join(',');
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
        // comeback week after a break: start at about 80% of last time, rounded to 2.5 kg, never more
        if (comebackOn && last.kg > 0) return { kg: ex.bodyweight ? '0' : String(Math.max(2.5, Math.round((last.kg * 0.8) / 2.5) * 2.5)), reps: String(last.reps), done: false };
        const up = last.kg > 0 && topReps > 0 && last.reps >= topReps ? 2.5 : 0;
        return { kg: ex.bodyweight ? '0' : String(last.kg > 0 ? last.kg + up : 0), reps: String(last.reps), done: false };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draftKey, ready, comebackOn, drafts.has(draftKey) ? '' : `${doneToday.map((x) => `${x.set_no}:${x.kg}:${x.reps}`).join(',')}|${lastSig}`],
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
  const [showAll, setShowAll] = useState(false);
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
      subscribeLive((lv, fromWatch, hrOnly) => {
        // heart rate alone (every few seconds) changes nothing here: no redraw of the whole screen
        if (!fromWatch || hrOnly) return;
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
        // Only the screen in front follows the watch. The earlier exercises stay mounted behind it, and each
        // of them used to "follow" too: every watch message (heart rate comes every few seconds) replaced the
        // screen in front again, so it reloaded over and over after coming back to the app (owner's video, Dec 14).
        if (!focusedRef.current) return;
        // the watch moved on to the cardio at the end
        if (lv.current === 'cardio' && planDay) {
          router.replace(`/cardio-run?day=${planDay.id}&ex=${ex.id}` as never);
        } else if (lv.current && lv.current !== ex.id && list.some((e) => e.id === lv.current)) {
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

  // new best = better than the best set EVER logged before today (not just last time): heavier for at least as
  // many reps, or more reps at that weight (bodyweight and timed moves: more reps / seconds)
  const prevBest = bestOf(ex.id);
  const isBest = (kg: number, reps: number) => !!prevBest && reps > 0 && ((kg > prevBest.kg && reps >= prevBest.reps) || (kg === prevBest.kg && reps > prevBest.reps));
  const active = rows.findIndex((r) => !r.done);

  const doneSets = (rs: SetRow[]) =>
    rs
      .map((r, i) => ({ set_no: i + 1, kg: ex.bodyweight ? 0 : parseFloat(r.kg) || 0, reps: parseInt(r.reps, 10) || 0, done: r.done }))
      .filter((r) => r.done && r.reps > 0 && r.reps <= 999 && r.kg >= 0 && r.kg <= 999)
      .map(({ done: _d, ...r }) => r);
  const toggle = (i: number) => {
    if (!ready) return;
    // looking around before paying: ticking a set is using the app, so the plans page opens
    if (previewBlocked()) return;
    const row = rows[i];
    const done = !row.done;
    const kg = ex.bodyweight ? 0 : parseFloat(row.kg);
    const reps = parseInt(row.reps, 10) || 0;
    // a set is only ticked with its reps (or seconds), and with a weight unless it is a bodyweight move
    if (done && reps <= 0) return showToast(t(timed ? 'ex.needSec' : 'ex.needReps'));
    if (done && !ex.bodyweight && !(kg > 0)) return showToast(t('ex.needKg'));
    // nothing a person can lift or repeat in one set: keep typos like 99999 out of the log
    if (done && !ex.bodyweight && kg > 999) return showToast(lang === 'ar' ? 'الوزن من 0 إلى 999 كجم.' : 'Weight must be 0–999 kg.');
    if (done && reps > 999) return showToast(lang === 'ar' ? (timed ? 'الثواني من 1 إلى 999.' : 'التكرارات من 1 إلى 999.') : timed ? 'Seconds must be 1–999.' : 'Reps must be 1–999.');
    const nextRows = rows.map((r, j) => (j === i ? { ...r, done } : r));
    setRows(nextRows);
    // every ticked set is saved the moment it is ticked (kept on the phone if there is no signal);
    // an unticked set is deleted (on the server, from the outbox and from today's sets)
    logSets(planDay?.id, ex.id, doneSets(nextRows), { date: day0, removed: done ? [] : [i + 1] });
    publishLive({ sets: { ...getLive().sets, [ex.id]: doneSets(nextRows) } });
    if (done) {
      thud();
      // a superset's first move has no rest: go straight to the next one
      if (restSeconds > 0) setRest(restSeconds);
      if (isBest(kg || 0, reps)) setBest({ kg: row.kg, reps: row.reps });
    }
  };
  const edit = (i: number, patch: Partial<SetRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const isLast = index === list.length - 1;
  // a double tap on Next / Finish must not open the next screen (or the report) twice
  const leaving = useRef(false);
  const next = () => {
    if (leaving.current) return;
    leaving.current = true;
    setTimeout(() => (leaving.current = false), 900);
    // save the sets that were ticked, for "last time" and the streak
    const done = doneSets(rows);
    if (done.length) logSets(planDay?.id, ex.id, done, { date: day0 });
    if (isLast) {
      // the workout is done once at least one set of it is logged ("done today" follows the logged sets)
      const any = done.length > 0 || list.some((e) => todaySets(e.id, day0).length > 0 || (drafts.get(`${day0}|${e.id}`) ?? []).some((r) => r.done));
      // the cardio is the last part of the workout: its own screen, then the report (only after real sets)
      if (any && planDay && planDay.cardio?.minutes > 0) {
        // back here and Finish again: the cardio clock carries on, it doesn't start over
        publishLive({ current: 'cardio', cardioStart: getLive().cardioStart || Date.now(), restEnd: 0, restTotal: 0 });
        router.push(`/cardio-run?day=${planDay.id}&ex=${ex.id}&date=${day0}` as never);
        return;
      }
      const startedAt = getLive().startedAt;
      // Finish pressed: the workout is over (until now a started one shows "Continue")
      if (any) appSet({ workoutFinished: ymdNow() });
      publishLive({ active: false, current: '', restEnd: 0, restTotal: 0 });
      // close the exercise screens, so Back from the Win Shot (or here) goes to the tabs
      const stacked = router.canDismiss();
      if (stacked) router.dismissAll();
      // nothing ticked: just leave, nothing was saved
      if (!any) {
        showToast(lang === 'ar' ? 'لم تُسجَّل أي مجموعة، فلم يُحفظ التمرين' : 'Nothing logged, so the workout was not saved');
        if (!stacked) router.replace('/(tabs)/train' as never);
        return;
      }
      success();
      // the end of the workout: straight to its report (then the Win Shot to share it)
      // the day the workout started goes along: after midnight the live state is already cleared
      const q = `/report?day=${planDay?.id ?? ''}&ex=${ex.id}&start=${startedAt ?? ''}&date=${day0}`;
      if (stacked) router.push(q as never);
      else router.replace(q as never);
    } else {
      // push, so Back returns to this exercise with its sets still there
      router.push(`/exercise/${list[index + 1].id}${dayQuery}` as never);
    }
  };

  // the next set to do is kept in view: after a tick, a set below the fold (small phones, many sets) scrolls up
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const view = useRef({ y: 0, h: 0 });
  const setsTop = useRef(0);
  const rowY = useRef<Record<number, { y: number; h: number }>>({});
  const firstActive = useRef(true);
  useEffect(() => {
    if (firstActive.current) {
      firstActive.current = false;
      return;
    }
    const r = rowY.current[active];
    if (active < 0 || !r || !view.current.h) return;
    const top = setsTop.current + r.y;
    const bottom = top + r.h;
    // visible part of the page: leave room for the pinned rest card and button
    const visBottom = view.current.y + view.current.h - sc(24);
    if (bottom > visBottom || top < view.current.y) scroller.current?.scrollTo({ y: Math.max(0, bottom - view.current.h + sc(60)), animated: true });
  }, [active]);

  const mm = Math.floor(rest / 60);
  const ss = String(rest % 60).padStart(2, '0');
  const cell = { fontFamily: lang === 'ar' ? 'Cairo_700Bold' : 'Oswald_600SemiBold', fontSize: sc(14), color: c.fg, textAlign: 'center' as const, paddingVertical: sc(3) };

  return (
    <Screen
      // extra room under the set table, so on small phones the last set never ends at the pinned buttons
      style={{ paddingBottom: sc(28) }}
      scrollRef={scroller}
      onScrollY={(y, h) => {
        if (y != null) view.current.y = y;
        view.current.h = h;
      }}
      typingFooter={<Btn title={isLast ? t('ex.finish') : t('ex.next')} ghost={active !== -1} onPress={next} />}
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
        <Spot id="ex.back">
          <IconBtn name="back" mirror onPress={goBack} label={t('common.back')} />
        </Spot>
        {/* tap: the whole workout, what is done and what is left; tap one to go to it */}
        <Press onPress={() => setShowAll(true)} accessibilityLabel={t('ex.all')}>
          <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(6), paddingHorizontal: sc(12), height: sc(32), borderRadius: sc(16), backgroundColor: c.panel, borderWidth: 1, borderColor: c.line }}>
            <Icon name="list" size={sc(13)} color={c.fg} />
            <Txt size={11.5} w={700}>
              {t('ex.of', { n: index + 1, total: list.length })}
            </Txt>
          </View>
        </Press>
        {/* leave for any page: the workout keeps running and a bar above the tabs brings you back */}
        <IconBtn name="home" onPress={() => router.navigate('/(tabs)' as never)} label={t('ex.leave')} />
      </Row>

      <Modal visible={showAll} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowAll(false)}>
        <View style={{ flex: 1, backgroundColor: c.bg, padding: sc(18), gap: sc(12) }}>
          <Row between>
            <Txt v="display" size={22}>
              {t('ex.all')}
            </Txt>
            <Btn small title={t('common.done')} onPress={() => setShowAll(false)} />
          </Row>
          <ScrollView contentContainerStyle={{ gap: sc(8), paddingBottom: sc(30) }} showsVerticalScrollIndicator={false}>
            {list.map((e, i) => {
              const done = (e.id === ex.id ? doneSets(rows) : todaySets(e.id, day0)).length;
              const here = e.id === ex.id;
              const full = done >= e.sets;
              return (
                <Press
                  key={`${e.id}-${i}`}
                  onPress={() => {
                    setShowAll(false);
                    if (!here) router.replace(`/exercise/${e.id}${dayQuery}` as never);
                  }}
                  accessibilityLabel={lang === 'ar' ? e.ar : e.en}
                >
                  <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(12), padding: sc(12), borderRadius: sc(16), backgroundColor: c.panel, borderWidth: 1, borderColor: here ? c.limeText : c.line }}>
                    <View style={{ width: sc(28), height: sc(28), borderRadius: sc(14), alignItems: 'center', justifyContent: 'center', backgroundColor: full ? c.lime : c.panel2 }}>
                      {full ? <Icon name="check" size={sc(13)} color={c.onLime} /> : <Txt v="num" size={12}>{n(i + 1)}</Txt>}
                    </View>
                    <View style={{ flex: 1, gap: sc(2) }}>
                      <Txt w={700} size={13.5}>
                        {lang === 'ar' ? e.ar : e.en}
                      </Txt>
                      <Txt size={11} muted>
                        {here ? t('ex.now') : `${n(done)}/${n(e.sets)} · ${keepRanges(t('ex.setsReps', { s: n(e.sets), r: n(e.reps) }))}`}
                      </Txt>
                    </View>
                  </View>
                </Press>
              );
            })}
          </ScrollView>
        </View>
      </Modal>

      <Rise key={`stage-${ex.id}`} i={0}>
        <Spot id="ex.stage">
        <View
          onLayout={(e) => setStageW(e.nativeEvent.layout.width)}
          style={{ height: stageH, borderRadius: sc(20), borderWidth: 1, borderColor: c.line, overflow: 'hidden', backgroundColor: model ? (c.mode === 'light' ? '#9A9FA8' : '#030A0D') : demo ? '#030A0D' : c.stageOuter }}
        >
          {model ? (
            focused ? <Live3D model={model} height={stageH} /> : <View style={{ height: stageH }} />
          ) : demo ? (
            <>
              {/* the demo: start and end drawing of the character, gliding in a loop */}
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                {stageW > 0 ? <ExerciseDemo demo={demo} width={stageW} height={stageH} playing={playing} /> : null}
              </View>
              <Press onPress={() => setPlaying((p) => !p)} style={{ position: 'absolute', left: sc(10), bottom: sc(10) }} accessibilityLabel={lang === 'ar' ? (playing ? 'إيقاف' : 'تشغيل') : playing ? 'pause' : 'play'}>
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
        </Spot>
      </Rise>

      <Rise key={`title-${ex.id}`} i={1}>
        <Row gap={10} align="center">
          <View style={{ flex: 1, gap: sc(8) }}>
        <Txt v="display" size={22}>
          {lang === 'ar' ? ex.ar : ex.en}
        </Txt>
        <Row gap={6} style={{ flexWrap: "wrap" }}>
          <Pill lime>
            {muscleName[ex.primary]?.[lang] ?? ''} · {t('ex.primary')}
          </Pill>
          {ex.secondary ? (
            <Pill>
              {muscleName[ex.secondary]?.[lang] ?? ''} · {t('ex.secondary')}
            </Pill>
          ) : null}
        </Row>
        <Txt size={12} muted>
          {keepRanges(n(enOne(t(ex.rest === 0 ? 'ex.planNoRest' : 'ex.plan', {
            // Arabic: the nouns agree with the numbers; timed moves count seconds
            sets: lang === 'ar' ? arCount(ex.sets, AR_SETS) : ex.sets,
            reps: lang === 'ar' ? arCount(ex.reps, timed ? AR_SECS : AR_REPS) : t(timed ? 'ex.secN' : 'ex.repsN', { n: ex.reps }),
            rest: restLabel(restSeconds),
          }), lang)))}
        </Txt>
        {ex.note ? (
          <Txt size={12} w={600} color={c.limeText}>
            {keepRanges(typeof ex.note === 'string' ? ex.note : (ex.note[lang] ?? ex.note.en ?? ''))}
          </Txt>
        ) : null}
        {missing ? (
          <Txt size={12} w={600} color={c.orange}>
            {lang === 'ar' ? 'هذا التمرين غير موجود في خطتك الآن، فعُرض تمرين آخر بدلًا منه.' : "This exercise isn't in your plan any more, so another one is shown."}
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

      <View key={`sets-${ex.id}`} onLayout={(e) => (setsTop.current = e.nativeEvent.layout.y)}>
      <Rise i={2}>
        <Card padV={8} padH={12}>
          {comebackOn ? (
            <Txt size={11} w={700} color={c.orange} style={{ paddingVertical: sc(4) }}>
              {t('cb.exNote')}
            </Txt>
          ) : null}
          <Row gap={0} style={{ paddingBottom: sc(6) }}>
            {(['ex.set', 'ex.last', 'ex.kg', timed ? 'ex.sec' : 'ex.reps'] as StringKey[]).map((k, i) => (
              <Txt key={k} w={700} size={11} muted align={i > 1 ? 'center' : 'start'} style={i === 0 ? { width: sc(lang === 'ar' ? 58 : 34) } : i === 1 ? { flex: 1 } : { width: sc(i === 2 ? 58 : 48) }}>
                {t(k)}
              </Txt>
            ))}
            <View style={{ width: sc(34) }} />
          </Row>
          {(ready ? rows : []).map((r, i) => {
            const last = ex.last[i] ?? ex.last[ex.last.length - 1];
            const isActive = i === active;
            return (
              <View key={i} onLayout={(e) => (rowY.current[i] = { y: e.nativeEvent.layout.y + sc(8), h: e.nativeEvent.layout.height })}>
              <Spot id={i === 0 ? 'ex.set' : `ex.set${i}`}>
              <Row gap={0} style={{ paddingVertical: sc(6), borderTopWidth: 1, borderTopColor: c.line }}>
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
                    onChangeText={(v) => edit(i, { kg: cleanKg(v) })}
                    keyboardType="decimal-pad"
                    maxLength={6}
                    selectTextOnFocus
                    editable={!r.done}
                    style={[cell, { borderRadius: 7, borderWidth: 1, borderColor: isActive ? c.limeText : 'transparent' }]}
                  />
                  )}
                </View>
                <View style={{ width: sc(48), paddingHorizontal: sc(4) }}>
                  <TextInput
                    value={r.reps}
                    onChangeText={(v) => edit(i, { reps: latinDigits(v).replace(/[^0-9]/g, '').slice(0, 3) })}
                    keyboardType="number-pad"
                    maxLength={3}
                    selectTextOnFocus
                    editable={!r.done}
                    style={[cell, { borderRadius: 7, borderWidth: 1, borderColor: 'transparent' }]}
                  />
                </View>
                <Press onPress={() => toggle(i)} haptic={false} accessibilityLabel={lang === 'ar' ? `المجموعة ${i + 1}` : `set ${i + 1}`} style={{ width: sc(34), alignItems: d.alignEnd }}>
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
              </Spot>
              </View>
            );
          })}
        </Card>
      </Rise>
      </View>
    </Screen>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../../components/ErrorBoundary';
