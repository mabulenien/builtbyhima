// Keeps the Apple Watch app up to date with the coming week's workouts (names in the app's language),
// and saves the sets ticked on the watch like sets ticked in the app.
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { onWatchSets, sendWeekToWatch } from '../../modules/watch-bridge';
import { openExercise, startLive, subscribeLive } from '../state/live';
import { dayList } from '../data/plan';
import { useApp } from '../state/app';
import { live3d } from './Live3D';
import { ateTotals } from './AteElse';
import { useData } from '../state/data';

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function WatchSync() {
  const { lang, mealsDone, waterMl, waterGoal, goalWeight, sex, mealAte = {}, myFoods } = useApp();
  const sx = sex === 'female' ? 'f' : 'm';
  const { week, logSets, streak, trainedDates, weights, meals } = useData();
  // the watch's first screen is a progress dashboard: send the numbers it shows
  const today = ymd(new Date());
  const weekAgo = ymd(new Date(Date.now() - 6 * 86400000));
  const eaten = meals.meals
    .filter((m) => mealsDone[m.id])
    .reduce((a, m) => a + (mealAte[m.id]?.length ? ateTotals(mealAte[m.id], myFoods).kcal : Number(m.kcal) || 0), 0);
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
  };
  const statSig = JSON.stringify(stats);
  // the whole coming week, each day with its date, so the watch has the plan even when the phone app isn't opened
  const sig = (week ?? []).map((d) => `${d.id}:${d.rest ? 1 : 0}:${d.exercises.length}`).join('|');
  useEffect(() => {
    if (!week?.length) return;
    const ar = lang === 'ar';
    const int = (v: unknown, dflt: number) => Math.round(Number(v)) || dflt;
    const now = new Date();
    const days = week.slice(0, 7).map((day, i) => {
      const date = new Date(now);
      date.setDate(now.getDate() + i);
      return {
        date: ymd(date),
        lang,
        dayId: String(day.id),
        title: String((ar ? day.ar : day.en) ?? ''),
        rest: !!day.rest,
        minutes: int(day.minutes, 60),
        cardio: day.cardio?.minutes ? `${int(day.cardio.minutes, 0)} min · ${ar ? day.cardio.ar : day.cardio.en}` : null,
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
              clip: live3d[String(e.id)] ?? null,
              last: (e.last ?? []).map((l) => ({ kg: Number(l.kg) || 0, reps: int(l.reps, 0) })),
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
    return subscribeLive((lv, fromWatch) => {
      if (!fromWatch || !lv.active || !lv.current || openExercise) return;
      router.push(`/exercise/${lv.current}${lv.dayId ? `?day=${lv.dayId}` : ''}` as never);
    });
  }, []);

  useEffect(
    () =>
      onWatchSets((s) => {
        if (s.date !== ymd(new Date()) || !s.exerciseId || !s.sets?.length) return;
        logSets(s.dayId || undefined, s.exerciseId, s.sets);
      }),
    [logSets],
  );
  return null;
}
