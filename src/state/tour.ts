// The in-app guided tour (owner, Dec 15): it walks a new person through the REAL app, lighting up one
// button at a time with an arrow; for "tap" steps they press the real button and the app moves on.
// A tiny store (no provider): which step is showing, and where each marked element sits on screen.

import { useSyncExternalStore } from 'react';

let step: number | null = null;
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

export const useTourStep = () => useSyncExternalStore(tourStore.subscribe, tourStore.get, tourStore.get);

export function startTour() {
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
