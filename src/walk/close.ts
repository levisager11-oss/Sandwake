// How near something is to whoever walks out there. The camera cuts open whatever is nearer than its limit. In flight that may be far off, and has to be: the nearer the limit, the coarser is what it knows of far things, and the horizon begins to flicker. But whoever stands before a wall would look into it. So the limit comes near only while something is there.
import type { Solid, Walker } from "./walker";

/** From how far off one sees (m): out in the open, and beside a wall. */
export const OPEN = 0.4, BESIDE = 0.1;
/** So far round the walker one feels for things (m): in a corner of the picture the limit in the open is 0.72 m off; and for so long (s) one believes that something is still there. */
const REACH = 0.8, HOLDS = 0.6, WAYS = 8;

export interface Closeness {
  /** Once for every picture: from how far off one sees. `inside`: one is in something (a cave, a hull), where there is a ceiling, too. */
  step(w: Walker, solids: readonly Solid[], inside: boolean, dt: number): number;
}
export function createCloseness(): Closeness {
  let k = 0, left = 0; const p = { x: 0, z: 0 };
  /** Whether somebody who stood there would be moved out of something. */
  const there = (w: Walker, solids: readonly Solid[], way: number): boolean => { const a = way * 2 * Math.PI / WAYS + w.yaw, x = w.x + Math.sin(a) * REACH, z = w.z - Math.cos(a) * REACH; for (const solid of solids) { p.x = x; p.z = z; solid(p, w.y); if (Math.abs(p.x - x) + Math.abs(p.z - z) > 1e-6) return true; } return false; };
  return { step(w, solids, inside, dt) {
    left -= dt; if (inside) left = HOLDS; else for (let n = 0; n < 2; n++) { k = (k + 3) % WAYS; if (there(w, solids, k)) left = HOLDS; } // (Two ways a picture: all round fifteen times a second.)
    return left > 0 ? BESIDE : OPEN;
  } };
}
