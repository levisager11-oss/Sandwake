// The coast as something one flies along: the wind from the sea that rises at the cliffs, and the cliffs and stacks as rock that stops
// an aircraft. It follows from the same numbers from which the ground is made (lands.ts).
import { browAt, depthOf, FALL, landAt, ledges, SEA, seaward, stackFar, stackIn, STACKS } from "./lands";
import type { Near } from "./rocks";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const outAt = (x: number, z: number): number => seaward(x, z, depthOf("coast", x, z));
/** The edge of the land near a place: how far out from it one is (m, less than 0 over the land), and the way out to sea. */
export interface Edge { out: number; nx: number; nz: number }
const edge: Edge = { out: 0, nx: 0, nz: 1 };
/** The answer is overwritten by the next question. */
export function edgeAt(x: number, z: number, wide = 12): Edge {
  edge.out = outAt(x, z);
  const gx = outAt(x + wide, z) - outAt(x - wide, z), gz = outAt(x, z + wide) - outAt(x, z - wide), l = Math.hypot(gx, gz) || 1;
  edge.nx = gx / l; edge.nz = gz / l;
  return edge;
}

/** How fast the air rises right at the edge, at its best (m/s), and how far out and in one feels it (m). */
const RISES = 9.5, OUT = 74, IN = 120;
/** What the sea's wind does at a place: how much of the open wind it takes the place of (0 to 1), and what it is (m/s). */
export interface Breeze { much: number; x: number; y: number; z: number }
const breeze: Breeze = { much: 0, x: 0, y: 0, z: 0 };
/** The answer is overwritten by the next question. */
export function breezeAt(x: number, y: number, z: number): Breeze {
  breeze.much = breeze.x = breeze.y = breeze.z = 0;
  const l = landAt(x, z);
  if (l.land !== "coast" || l.depth < 2600) return breeze;
  // (Looked at from some way off: small notches in the cliff do not turn the wind.)
  const e = edgeAt(x, z, 45), top = browAt(x, z);
  breeze.much = smooth(2600, 3600, l.depth);
  const v = 6.5; breeze.x = -e.nx * v; breeze.z = -e.nz * v;
  if (e.out < -420 || e.out > 420) return breeze;
  // It comes in level over the water, is thrown up by the wall, best a little out from the edge and a little over it, and sinks behind.
  const a = e.out - 14, near = Math.exp(-((a / (a > 0 ? OUT : IN)) ** 2)), high = smooth(SEA + 6, top * 0.55, y) * (1 - smooth(top + 60, top + 210, y));
  breeze.y = RISES * near * high - 1.6 * smooth(-150, -240, e.out) * (1 - smooth(-300, -420, e.out)) * (1 - smooth(top + 40, top + 130, y));
  return breeze;
}

/** How well one rides the edge, 0 to 1: close along it, about as high as it is. */
export function ridingAt(x: number, y: number, z: number): number {
  const l = landAt(x, z);
  if (l.land !== "coast" || l.depth < 2600) return 0;
  const out = outAt(x, z), top = browAt(x, z);
  return smooth(105, 28, Math.abs(out - 10)) * smooth(top - 115, top - 45, y) * (1 - smooth(top + 45, top + 90, y));
}

const STEPS = 128, BACK = new Float32Array(STEPS + 1);
for (let i = 0, u = 0; i <= STEPS; i++) { while (u < 1 && ledges(u) < i / STEPS) u += 0.002; BACK[i] = Math.min(1, u); }
const backAt = (h: number): number => { const v = clamp(h, 0, 1) * STEPS, i = Math.min(STEPS - 1, Math.floor(v)); return BACK[i] + (BACK[i + 1] - BACK[i]) * (v - i); };
/** The nearest wall towards the sea, or of a stack: metres to it and the way out of it. False where there is none at this height. */
export function shoreNear(x: number, y: number, z: number, out: Near): boolean {
  const l = landAt(x, z);
  if (l.land !== "coast" || l.depth < 2600) return false;
  let found = false;
  const top = browAt(x, z);
  if (y < top - 1) {
    const e = edgeAt(x, z, 4), d = e.out - (1 - backAt(y / top)) * FALL;
    // (`outAt` runs a little faster or slower than metres.)
    if (d < 400) { found = true; out.d = d * 0.97; out.nx = e.nx * 0.985; out.nz = e.nz * 0.985; out.ny = 0.17; out.rock = null; }
  }
  if (edge.out > 1500 || !found) {
    const s = stackIn(Math.floor(x / STACKS), Math.floor(z / STACKS));
    if (s && y < s.top - 1) {
      const d = stackFar(s, x, z) - (1 - backAt(y / s.top)) * FALL;
      if (d < 400 && (!found || d < out.d)) { const r = Math.hypot(x - s.x, z - s.z) || 1; found = true; out.d = d; out.nx = (x - s.x) / r * 0.985; out.nz = (z - s.z) / r * 0.985; out.ny = 0.17; out.rock = null; }
    }
  }
  return found;
}
