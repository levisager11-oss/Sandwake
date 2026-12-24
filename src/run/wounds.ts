// Where on the aircraft its harm sits. The flight only knows one number, the hull from 1 to 0; here it is spread over five
// places one can walk up to and mend. Nothing here knows how they look.

/** Places on every aircraft, and what one of them takes from the hull when it is quite broken. */
export const PLACES = 5, SHARE = 1 / PLACES;

export interface Wounds {
  /** How bad it is at each place, 0 to 1. */
  readonly at: number[];
  /** Mended by hand before: it keeps its patch. */
  readonly patched: boolean[];
  /** In which order they break. Every journey has its own. */
  order: number[];
}

export function newWounds(seed: number): Wounds {
  const order = Array.from({ length: PLACES }, (_, i) => i);
  let a = seed >>> 0 || 1;
  for (let i = PLACES - 1; i > 0; i--) { a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d) >>> 0; a = (a + 0x9e3779b9) >>> 0; const k = a % (i + 1); [order[i], order[k]] = [order[k], order[i]]; }
  return { at: new Array<number>(PLACES).fill(0), patched: new Array<boolean>(PLACES).fill(false), order };
}
const sum = (w: Wounds): number => { let s = 0; for (const v of w.at) s += v; return s; };
/** What the places leave of the hull. */
export const hullOf = (w: Wounds): number => 1 - SHARE * sum(w);

/** The hull is `hull` now: what it has lost goes to the next place that can still break, what a haven has mended heals the last one first. */
export function follow(w: Wounds, hull: number): void {
  let more = (1 - Math.min(1, Math.max(0, hull))) / SHARE - sum(w);
  if (more > 1e-6) for (const k of w.order) { const d = Math.min(more, 1 - w.at[k]); w.at[k] += d; more -= d; if (more <= 1e-9) return; }
  else if (more < -1e-6) for (let i = PLACES - 1; i >= 0; i--) { const k = w.order[i], d = Math.min(-more, w.at[k]); w.at[k] -= d; more += d; if (more >= -1e-9) return; }
}
/** A place is worth going to. (Less than this is a scratch.) */
export const sore = (w: Wounds, k: number): boolean => w.at[k] > 0.12;
/** It has been mended by hand: gives back what the hull has gained. The other places stay as they are. */
export function mend(w: Wounds, k: number): number { const gained = w.at[k] * SHARE; w.at[k] = 0; w.patched[k] = true; return gained; }
