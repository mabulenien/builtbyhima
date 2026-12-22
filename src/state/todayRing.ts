import { useApp } from './app';
import { useData, workoutProgress } from './data';

/** Today's ring on Home (workout, meals, water), worked out in one place so the 100% message matches what Home shows. */
export function useTodayRing() {
  const { mealsDone, waterMl, waterGoal, workoutDone, workoutFinished, cardioDone } = useApp();
  const { meals: mealPlan, todayWorkout, workoutWaiting, mealsWaiting, todaySets } = useData();
  // one ticked set is not a finished workout: until Finish (or every set) it is "Continue (n/N)"
  const wp = workoutProgress(todayWorkout, (id) => todaySets(id));
  const d0 = new Date();
  const todayYmd = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
  const finished = workoutDone && (wp.complete || workoutFinished === todayYmd || !wp.total);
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
  return { today, parts, workoutPart, mealsPart, waterPart, wp, finished, todayYmd, mealsCount, mealsTotal, waterL, goalL, restDay, restCardio };
}
