// Keeps the Apple Watch app up to date with the coming week's workouts (names in the app's language),
// and saves the sets ticked on the watch like sets ticked in the app.
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { onWatchSets, sendWeekToWatch } from '../../modules/watch-bridge';
import { getLive, isTimed, mergeSetLists, openExercise, startLive, subscribeLive } from '../state/live';
import { dayList } from '../data/plan';
import { useApp } from '../state/app';
import { live3d } from './Live3D';
import { ateTotals } from './AteElse';
import { alternatives } from '../data/sample';
import { library } from '../data/demos';
import { useData } from '../state/data';
import { messageText, motivKey } from '../data/motivationPick';
import type { StringKey } from '../i18n/strings';
import { watchActionAcks } from './Reminders';

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function WatchSync() {
  const { lang, mealsDone, waterMl, waterGoal, goalWeight, sex, mealAte = {}, mealSwap = {}, myFoods, motiv, checkinDay, workoutDone, ramadan, t } = useApp();
  const sx = sex === 'female' ? 'f' : 'm';
  const { week: planWeek, logSets, todaySets, streak, trainedDates, weights, meals: planMealsToday, todaySlot, planMeals, workoutWaiting, mealsWaiting, session } = useData();
  // no own plan yet, or nobody signed in: the watch gets no starter workout or meals either
  const week = workoutWaiting || !session ? [] : planWeek;
  const meals = mealsWaiting ? { ...planMealsToday, kcal: 0, meals: [] } : planMealsToday;
  const todaySetsRef = useRef(todaySets);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  useEffect(() => {
    todaySetsRef.current = todaySets;
  }, [todaySets]);
  // the watch's first screen is a progress dashboard: send the numbers it shows
  const today = ymd(new Date());
  const weekAgo = ymd(new Date(Date.now() - 6 * 86400000));
  const eaten = meals.meals
    .filter((m) => mealsDone[m.id])
    .reduce((a, m) => {
      if (mealAte[m.id]?.length) return a + ateTotals(mealAte[m.id], myFoods).kcal;
      const alts = alternatives(planMeals.meals.find((r) => r.id === m.id));
      const pick = mealSwap[m.id];
      return a + (pick != null && alts[pick] ? alts[pick].kcal : Number(m.kcal) || 0);
    }, 0);
  const stats = {
    streak,
    trainedWeek: trainedDates.filter((d) => d >= weekAgo && d <= today).length,
    planWeek: (week ?? []).slice(0, 7).filter((d) => !d.rest).length,
    trainedToday: trainedDates.includes(today),
    weightStart: Number(weights[0]) || 0,
    weightNow: Number(weights[weights.length - 1]) || 0,
    weightGoal: Number(goalWeight) || 0,
    kcalEaten: Math.round(eaten),
    kcalTarget: Math.round(Number(meals.kcal) || 0),
    waterMl: Math.round(waterMl),
    waterGoal: Math.round(waterGoal),
    // the watch's day pages: today's meals (tick "I ate it" there), Hima's word, check-in day
    meals: meals.meals.map((m) => {
      const alts = alternatives(planMeals.meals.find((r) => r.id === m.id));
      const pick = mealSwap[m.id];
      const dish = pick != null && alts[pick] ? alts[pick] : m;
      return {
        id: String(m.id),
        name: String((lang === 'ar' ? dish.ar : dish.en) ?? ''),
        kcal: Math.round(Number(dish.kcal) || 0),
        protein: Math.round(Number(dish.protein) || 0),
        done: !!mealsDone[m.id],
      };
    }),
    word: messageText(motiv?.plan[motivKey(lang, new Date())], lang) ?? '',
    checkin: checkinDay != null ? t(`day.${checkinDay}` as StringKey) : '',
    workoutDone: !!workoutDone,
    // the watch's water / meal taps already counted here: the watch stops adding them on top
    acks: watchActionAcks(),
    // the day these numbers are for: the watch does not show yesterday's water and meals as today's.
    // Not in Ramadan: the food day runs noon to noon there, so the calendar date would clear it at midnight.
    date: ramadan ? '' : today,
  };
  const statSig = JSON.stringify(stats);
  // the whole coming week, each day with its date, so the watch has the plan even when the phone app isn't opened.
  // week[0] is today's slot from the plan position (the plan goes in order), the next days the slots after it;
  // sent again whenever the position moves (a missed day, a workout changed by hand, a late set from the watch)
  const sig = `${todaySlot}#${(week ?? []).map((d) => `${d.id}:${d.rest ? 1 : 0}:${d.exercises.length}`).join('|')}`;
  useEffect(() => {
    if (!week?.length) return;
    const ar = lang === 'ar';
    const int = (v: unknown, dflt: number) => Math.round(Number(v)) || dflt;
    const now = new Date();
    // 7 days from today's slot, the next slots in order (a plan shorter than 7 days goes round again)
    const days = Array.from({ length: 7 }, (_, i) => week[i % week.length]).map((day, i) => {
      const date = new Date(now);
      date.setDate(now.getDate() + i);
      return {
        date: ymd(date),
        lang,
        dayId: String(day.id),
        title: String((ar ? day.ar : day.en) ?? ''),
        rest: !!day.rest,
        minutes: int(day.minutes, 60),
        cardio: day.cardio?.minutes ? `${int(day.cardio.minutes, 0)} ${ar ? 'د' : 'min'} · ${ar ? day.cardio.ar : day.cardio.en}` : null,
        exercises: day.rest
          ? []
          : dayList(day).map((e) => ({
              id: String(e.id),
              name: String((ar ? e.ar : e.en) ?? ''),
              sets: int(e.sets, 3),
              reps: String(e.reps ?? '10'),
              rest: int(e.rest, 90),
              note: e.note ? String(ar ? e.note.ar : e.note.en) : null,
              bodyweight: !!e.bodyweight,
              // held for time: the watch shows seconds, not reps
              timed: isTimed(e),
              clip: live3d[String(e.id)] ?? null,
              last: (e.last ?? []).map((l) => ({ kg: Number(l.kg) || 0, reps: int(l.reps, 0) })),
              // lights the muscle on the watch's BBH figure
              muscles: e.primary ? [String(e.primary)] : [],
              // machine busy: up to 4 other moves for the same muscle (not already in today's list)
              alts: library
                .filter((x) => x.primary === e.primary && x.id !== e.id && !dayList(day).some((y) => y.id === x.id))
                .slice(0, 4)
                .map((x) => ({ id: String(x.id), name: String((ar ? x.ar : x.en) ?? '') })),
            })),
      };
    });
    sendWeekToWatch(JSON.stringify({ lang, days, stats, sex: sx }), JSON.stringify(days[0]));
    // send again whenever the app comes back to the front (a new day, or the watch app was just installed)
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') sendWeekToWatch(JSON.stringify({ lang, days, stats, sex: sx }), JSON.stringify(days[0]));
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, lang, statSig, sx, new Date().toDateString()]);

  // live workout with the watch: a workout started (or moved on) on the watch opens on the phone too
  useEffect(() => {
    startLive();
    let wasActive = false;
    return subscribeLive((lv, fromWatch, hrOnly) => {
      if (hrOnly) return;
      // the workout was finished on the watch: show its report on the phone right away
      const ended = wasActive && !lv.active;
      wasActive = lv.active;
      if (fromWatch && ended && Object.values(lv.sets).some((x) => x.length > 0)) {
        const first = Object.keys(lv.sets)[0] ?? '';
        if (router.canDismiss()) router.dismissAll();
        router.push(`/report?day=${lv.dayId}&ex=${first}&start=${lv.startedAt ?? ''}&date=${lv.date ?? ''}` as never);
        return;
      }
      if (!fromWatch || !lv.active || !lv.current || openExercise) return;
      if (lv.current === 'cardio') return;
      router.push(`/exercise/${lv.current}${lv.dayId ? `?day=${lv.dayId}` : ''}` as never);
    });
  }, []);

  useEffect(
    () =>
      onWatchSets((s) => {
        // signed out: never save the watch's sets into whoever signs in next
        if (!sessionRef.current) return;
        // a set from yesterday (a workout past midnight, or sent late) counts for its own day
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date ?? '') || s.date > ymd(new Date()) || !s.exerciseId) return;
        const sets = Array.isArray(s.sets) ? s.sets : [];
        const removed = Array.isArray(s.removed) ? s.removed.map(Number).filter((x) => x > 0) : [];
        // an untick sends fewer sets: the unticked one comes in removed (an empty list is fine then)
        if (!sets.length && !removed.length) return;
        // the watch's list and the sets already saved here (ticked on the phone, maybe not seen by the watch yet)
        // together by set number: only the numbers the watch unticked go
        const lv = getLive();
        const sameDay = lv.date === s.date;
        const saved = todaySetsRef.current(s.exerciseId, s.date);
        const mine = mergeSetLists(saved, sameDay ? (lv.sets[s.exerciseId] ?? []) : []);
        // unticked on the phone and not ticked again: a watch list sent before it heard does not bring it back
        // (a number the watch says it had seen unticked and lists again was ticked again there)
        const watchSaw = new Set(Array.isArray(s.seen) ? s.seen.map(Number) : []);
        const phoneGone = new Set((sameDay ? (lv.removed?.[s.exerciseId] ?? []) : []).filter((n) => !watchSaw.has(Number(n))));
        const theirs = sets.map((x) => ({ ...x, set_no: Number(x.set_no) })).filter((x) => !phoneGone.has(x.set_no));
        const merged = mergeSetLists(mine, theirs, removed);
        return logSets(s.dayId || undefined, s.exerciseId, merged, { date: s.date, removed });
      }),
    [logSets],
  );
  return null;
}
