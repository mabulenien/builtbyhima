// Today's meals ticked and water drunk are kept on the phone. For a Hima client they are also saved
// as daily numbers (health_samples, source 'app') so Hima sees on his dashboard whether they are on track.
import { useEffect, useRef } from 'react';

import { supabase } from '../lib/supabase';
import { useApp } from '../state/app';
import { useData } from '../state/data';

export function useDaySync() {
  const { day, mealsDone, waterMl, waterGoal, hydrated } = useApp();
  const { session, profile, meals, access } = useData();
  const uid = session?.user.id;
  const coached = access === 'hima' && profile?.role !== 'coach';
  const done = meals.meals.filter((m) => mealsDone[m.id]).length;
  const planned = meals.meals.length;
  const sent = useRef('');
  useEffect(() => {
    if (!uid || !coached || !hydrated || !day) return;
    const key = `${uid}|${day}|${done}|${planned}|${waterMl}|${waterGoal}`;
    if (sent.current === key) return;
    // wait a little: several ticks in a row become one save
    const t = setTimeout(() => {
      const start_at = new Date(`${day}T00:00:00`).toISOString();
      const row = (kind: string, value: number, unit: string) => ({ client_id: uid, kind, value, unit, start_at, source: 'app' });
      supabase
        .from('health_samples')
        .upsert([row('meals_done', done, 'count'), row('meals_planned', planned, 'count'), row('water_ml', waterMl, 'ml'), row('water_goal', waterGoal, 'ml')], {
          onConflict: 'client_id,kind,start_at,source',
        })
        .then(
          ({ error }) => {
            if (!error) sent.current = key;
          },
          () => {},
        );
    }, 4000);
    return () => clearTimeout(t);
  }, [uid, coached, hydrated, day, done, planned, waterMl, waterGoal]);
}
