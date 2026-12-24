// A nervous finger: two taps on the same spot count once. The second one would add a thing twice, take a tick back, or press what has just appeared there.
export interface Tap { /** Milliseconds, from the event itself. */ at: number; /** null: from the keyboard. */ spot: { x: number; y: number } | null; what: unknown }

const QUICK = 350, NEAR = 24;
/** Is this tap only the echo of the one before? */
export function echo(before: Tap | null, tap: Tap): boolean {
  if (!before || tap.at - before.at >= QUICK || tap.at < before.at) return false;
  if (tap.spot && before.spot) return Math.hypot(tap.spot.x - before.spot.x, tap.spot.y - before.spot.y) < NEAR;
  return tap.what !== null && tap.what === before.what;
}

const TOUCHABLE = 'button, a, summary, label, [role="button"], input[type="checkbox"], input[type="radio"]';
/** Buttons made to be pressed fast ("+", "next day") carry `data-fast`. */
export function countOnce(root: Document): void {
  let before: Tap | null = null, sent: Element | null = null;
  root.addEventListener('click', (e) => {
    const at = e.target instanceof Element ? e.target : null, what = at?.closest(TOUCHABLE) ?? null; if (at?.closest('[data-fast]') || (at instanceof HTMLInputElement && !what)) { before = null; return; }
    // A tap on a label is passed on to its box by the browser itself: the same tap, not a second one.
    if (what !== null && what === sent) { sent = null; return; }
    const tap: Tap = { at: e.timeStamp, spot: e.detail > 0 ? { x: e.clientX, y: e.clientY } : null, what };
    if (echo(before, tap)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    before = tap; sent = what instanceof HTMLLabelElement ? what.control : null;
  }, true);
}
