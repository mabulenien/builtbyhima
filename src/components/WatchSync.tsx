// Keeps the Apple Watch app up to date with today's workout (names in the app's language).
import { useEffect } from 'react';
import { sendTodayToWatch } from '../../modules/watch-bridge';
import { dayList } from '../data/plan';
import { useApp } from '../state/app';
import { useData } from '../state/data';

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function WatchSync() {
  const { lang } = useApp();
  const { week } = useData();
  const day = week?.[0];
  useEffect(() => {
    if (!day) return;
    const ar = lang === 'ar';
    const payload = {
      date: ymd(new Date()),
      lang,
      title: ar ? day.ar : day.en,
      rest: !!day.rest,
      minutes: day.minutes,
      cardio: day.cardio ? `${day.cardio.minutes} min · ${ar ? day.cardio.ar : day.cardio.en}` : null,
      exercises: day.rest
        ? []
        : dayList(day).map((e) => ({
            id: e.id,
            name: ar ? e.ar : e.en,
            sets: e.sets,
            reps: e.reps,
            rest: e.rest ?? 90,
            note: e.note ? (ar ? e.note.ar : e.note.en) : null,
          })),
    };
    sendTodayToWatch(JSON.stringify(payload));
  }, [day, lang]);
  return null;
}
