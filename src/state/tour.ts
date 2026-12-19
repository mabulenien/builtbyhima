// The in-app guided tour (owner, Dec 15): it walks a new person through the REAL app, lighting up one
// button at a time with an arrow; for "tap" steps they press the real button and the app moves on.
// A tiny store (no provider): which step is showing, and where each marked element sits on screen.

import { useSyncExternalStore } from 'react';

export type TourKind = 'self' | 'hima';
let step: number | null = null;
let kind: TourKind = 'self';
let fromPreview = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const tourStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  get: () => step,
};

/** Which tour runs: Coach yourself (looking around before paying) or Coach with Hima (a new 1-on-1 client). */
export const tourKind = () => kind;
/** the tour was started while looking around before paying (it ends if they buy meanwhile) */
export const tourFromPreview = () => fromPreview;

export const useTourStep = () => useSyncExternalStore(tourStore.subscribe, tourStore.get, tourStore.get);

export function startTour(k: TourKind = 'self', inPreview = false) {
  kind = k;
  fromPreview = inPreview;
  step = 0;
  emit();
}
export function goStep(i: number | null) {
  step = i;
  emit();
}
export function endTour() {
  step = null;
  emit();
}

/** Marked elements (by id) the tour can point at. */
export type SpotNode = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };
export const spots = new Map<string, SpotNode>();

// web test builds only: lets a test start a tour without an account
if (typeof __DEV__ !== 'undefined' && __DEV__ && typeof window !== 'undefined') {
  (window as unknown as { __bbhTour?: typeof startTour }).__bbhTour = startTour;
}
