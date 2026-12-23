// Scroll position across pages. A followed link opens its page at the top. Back and Forward return to the position
// the reader left. The browser alone restores it before the page's data has loaded, and then lands elsewhere.
const SETTLE_MS = 1500;
const READER_INPUT = ["wheel", "touchmove", "pointerdown", "keydown"] as const;

const positions = new Map<string, number>();
let entry = "";
let restoring = false;
let stopRestoring = () => {};

/** Make the open history entry current and say whether it was open before, which means Back or Forward. */
function openEntry(): boolean {
  const known = typeof history.state?.entry === "string";
  if (!known) history.replaceState({ ...history.state, entry: `${Date.now()}-${Math.random()}` }, "", location.href);
  entry = history.state.entry;
  return known;
}

function restore(top: number): void {
  const root = document.documentElement;
  const until = performance.now() + SETTLE_MS;
  let frame = 0;
  const stop = () => {
    restoring = false;
    cancelAnimationFrame(frame);
    root.style.removeProperty("overflow-anchor");
    for (const name of READER_INPUT) window.removeEventListener(name, stop);
    stopRestoring = () => {};
  };
  const step = () => {
    if (Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, behavior: "instant" });
    if (performance.now() < until) frame = requestAnimationFrame(step);
    else stop();
  };
  root.style.setProperty("overflow-anchor", "none");
  for (const name of READER_INPUT) window.addEventListener(name, stop, { passive: true });
  restoring = true;
  stopRestoring = stop;
  step();
}

/** Call after the route has changed. */
export function onNavigate(event: HashChangeEvent): void {
  const pageOf = (url: string) => new URL(url).hash.split("?")[0];
  stopRestoring();
  const known = openEntry();
  if (pageOf(event.oldURL) === pageOf(event.newURL)) return;
  const top = known ? positions.get(entry) : 0;
  if (known && top !== undefined) restore(top);
  else if (!known) window.scrollTo({ top: 0, behavior: "instant" });
}

export function trackScroll(): () => void {
  openEntry();
  // The browser scrolls for Back before it reports the new address, so check that the entry is still the open one.
  // While a page is restored it may still be too short to reach its old position.
  const remember = () => {
    if (!restoring && history.state?.entry === entry) positions.set(entry, window.scrollY);
  };
  window.addEventListener("scroll", remember, { passive: true });
  return () => window.removeEventListener("scroll", remember);
}
