// "Tap the tab you're on to go back to the top", like Apple's apps: the tab bar calls scrollTop(),
// the visible tab page (Screen) listens and scrolls up.
const subs = new Set<() => void>();
export function onScrollTop(cb: () => void) {
  subs.add(cb);
  return () => {
    subs.delete(cb);
  };
}
export function scrollTop() {
  subs.forEach((cb) => cb());
}

// The guided tour scrolls the page you see so the part it points at is on screen.
const bySubs = new Set<(dy: number) => void>();
export function onScrollBy(cb: (dy: number) => void) {
  bySubs.add(cb);
  return () => {
    bySubs.delete(cb);
  };
}
export function scrollBy(dy: number) {
  bySubs.forEach((cb) => cb(dy));
}
