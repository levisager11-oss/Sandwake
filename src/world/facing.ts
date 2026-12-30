// Which piece of the wall a haven of the dunes is cut into: the one that faces its landing table best.
import { height } from "./dunes";
import type { Haven } from "./havens";
import { drifted, nearest, type Near } from "./rocks";

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };

/** How far one gets from a place in a direction before rock is in the way. More than `far`: nothing there. */
export function reachFrom(x: number, y: number, z: number, dx: number, dz: number, from: number, far: number): number {
  let d = from;
  for (let i = 0; i < 40 && d < far; i++) {
    nearest(x + dx * d, y, z + dz * d, near);
    if (near.d < 0.12) return d;
    d += Math.max(0.12, near.d * 0.92);
  }
  return d;
}

export interface Front { face: number; far: number; bad: number }
const known = new WeakMap<Haven, Front>();
/** Looks round the table for the piece of wall that suits best: near, broad, even, and seen from the front. (What has been found is remembered: whoever builds the haven asks, and whoever looks for its ladder.) */
export function* seekFront(h: Haven): Generator<undefined, Front> {
  let front = known.get(h); if (!front) known.set(h, front = yield* looked(h));
  return front;
}
/** In which direction from its table a haven lies: straight across from there its bridge comes in. At once; it costs nothing once the haven has been built. */
export function faceOf(h: Haven): number { if (h.land) return h.wall; const work = seekFront(h); for (;;) { const r = work.next(); if (r.done) return r.value.face; } }
function* looked(h: Haven): Generator<undefined, Front> {
  const y = h.table.top + 2;
  let best: Front = { face: h.wall, far: 120, bad: Infinity };
  for (let k = -19; k <= 19; k++) {
    const a = h.wall + k * 0.06, dx = Math.sin(a), dz = -Math.cos(a), far = reachFrom(h.x, y, h.z, dx, dz, 40, 176);
    if (far > 170) { yield; continue; }
    // How the wall runs on to both sides, on three heights.
    let bad = Math.abs(far - 84) * 0.45 + Math.abs(k * 0.06) * 16;
    for (const up of [-9, 2, 20]) {
      const at = (s: number): number => Math.min(far + 45, reachFrom(h.x + Math.cos(a) * s, h.table.top + up, h.z + Math.sin(a) * s, dx, dz, Math.max(36, far - 40), far + 45)) - far;
      const w = up === 2 ? [-36, -24, -12, 0, 12, 24, 36].map(at) : [-20, 0, 20].map(at);
      const slope = Math.abs(w[w.length - 1] - w[0]) / (up === 2 ? 72 : 40);
      let rough = 0;
      for (let i = 1; i + 1 < w.length; i++) rough += Math.abs(w[i - 1] + w[i + 1] - 2 * w[i]);
      bad += (slope * 26 + rough * 0.5 + w.reduce((n, v) => n + (v > 40 ? 6 : v < -28 ? 9 : 0), 0)) * (up === 2 ? 1 : 0.6);
    }
    const fx = h.x + dx * (far - 4), fz = h.z + dz * (far - 4), foot = drifted(fx, fz, height(fx, fz)) - h.table.top;
    bad += Math.max(0, foot + 9) * 2.5 + Math.max(0, -44 - foot) * 0.8;
    if (bad < best.bad) best = { face: a, far, bad };
    yield;
  }
  return best;
}
