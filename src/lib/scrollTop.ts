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
