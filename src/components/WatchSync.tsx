// Keeps the Apple Watch app up to date with the coming week's workouts (names in the app's language),
// and saves the sets ticked on the watch like sets ticked in the app.
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { onWatchSets, sendWeekToWatch } from '../../modules/watch-bridge';
import { dayList } from '../data/plan';
import { useApp } from '../state/app';
import { useData } from '../state/data';

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function WatchSync() {
  const { lang } = useApp();
  const { week, logSets } = useData();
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
              last: (e.last ?? []).map((l) => ({ kg: Number(l.kg) || 0, reps: int(l.reps, 0) })),
            })),
      };
    });
    sendWeekToWatch(JSON.stringify({ lang, days }), JSON.stringify(days[0]));
    // send again whenever the app comes back to the front (a new day, or the watch app was just installed)
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') sendWeekToWatch(JSON.stringify({ lang, days }), JSON.stringify(days[0]));
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, lang, new Date().toDateString()]);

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
