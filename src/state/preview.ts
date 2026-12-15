import { router } from 'expo-router';

// Look-first preview (owner, Dec 15): a new person sees the tour, then may look at every page of the
// app with sample data, but the first time they try to USE something (tick a set, log a meal, add
// water, check in, build a plan...) the plans page opens. Nothing is saved while looking around.
// This module is the one switch every screen and both stores ask; Root keeps it in step with the
// data store (PreviewSync).

let on = false;
let tab: 'self' | 'hima' = 'self';
let last = 0;

export function setPreview(v: boolean, which: 'self' | 'hima') {
  on = v;
  tab = which;
}

export const isPreview = () => on;

/** The plans page, opened from the preview (it can be closed again to keep looking around). */
export function openPlans() {
  // one tap may hit several guards (a tick that also saves): open the page once
  const now = Date.now();
  if (now - last < 1200) return;
  last = now;
  router.push(`/pro?tab=${tab}&preview=1` as never);
}

/** For a button that uses a feature: true (and the plans page opens) while looking around. */
export function previewBlocked(): boolean {
  if (!on) return false;
  openPlans();
  return true;
}

/** Saved app settings a person changes by USING the app; any of them in a change while looking around opens
 *  the plans page instead. Values the app keeps up to date by itself (water goal, today's workout slot, name,
 *  streak, "workout done" from the server) are not here, so nothing opens on its own. */
export const USE_KEYS = new Set([
  'mealsDone',
  'mealAte',
  'mealSwap',
  'snaps',
  'waterLog',
  'waterManual',
  'cardioDone',
  'cardioMin',
  'workoutFinished',
  'comeback',
  'makeups',
  'absAdd',
  'myFoods',
  'grocery',
  'messages',
  'lastCheckin',
  'avatar',
  'avatarPhoto',
]);
