// The bridges of rock, windows and pillars of the canyon: which of them there are, always the same, and what of them stops an aircraft.
// Where they stand is told in bridge-spots.ts, what each is like in bridge-form.ts.
import { formOf, type Form } from "./bridge-form";
import { measureGorge, type Lie } from "./bridge-lie";
import { NET, spotIn, type Spot } from "./bridge-spots";
import { depthOf, HOME } from "./lands";
import type { Near } from "./rocks";

export interface Bridge extends Spot { lie: Lie; form: Form; /** Nothing of it lies farther from its middle (m). */ reach: number }
/** A place in the world in the space of a bridge (along, across), and back. */
export const ownOf = (b: Spot, x: number, z: number): [number, number] => [(z - b.z) * b.ax - (x - b.x) * b.az, (x - b.x) * b.ax + (z - b.z) * b.az];
export const worldOf = (b: Spot, u: number, v: number): [number, number] => [b.x - b.az * u + b.ax * v, b.z + b.ax * u + b.az * v];

function* build(i: number, j: number): Generator<undefined, Bridge | null> {
  const s = yield* spotIn(i, j); if (!s) return null;
  const lie = yield* measureGorge(s, 132, s.k ? 180 : 290), form = formOf(s, lie); yield;
  return { ...s, lie, form, reach: Math.hypot(Math.max(-form.u0, form.u1), Math.max(-form.v0, form.v1)) };
}
const kept = new Map<string, Bridge | null>();
let begun: { key: string; work: Generator<undefined, Bridge | null> } | null = null, made = 0;
function keep(key: string, b: Bridge | null): Bridge | null { made++; if (kept.size > 400) kept.delete(kept.keys().next().value!); kept.set(key, b); return b; }
/** What stands in a square of the net, or null; all of the work at once. */
export function bridgeIn(i: number, j: number): Bridge | null {
  const key = i + "," + j, known = kept.get(key); if (known !== undefined) return known;
  const work = begun?.key === key ? begun.work : build(i, j); if (begun?.key === key) begun = null;
  for (;;) { const r = work.next(); if (r.done) return keep(key, r.value); }
}
function squares(x: number, z: number, far: number, each: (i: number, j: number) => void): void { for (let i = Math.floor((x - far) / NET); i <= Math.floor((x + far) / NET); i++) for (let j = Math.floor((z - far) / NET); j <= Math.floor((z + far) / NET); j++) each(i, j); }
/** Works for at most about `ms` on those within `far` of here that are not known yet, the nearest first. True when all are. */
export function lookAhead(x: number, z: number, far: number, ms: number): boolean {
  if (depthOf("canyon", x, z) < -far * 1.8) return true;
  const until = performance.now() + ms;
  do {
    if (!begun) {
      let least = Infinity, at: [number, number] | null = null;
      squares(x, z, far, (i, j) => { const d = Math.hypot((i + 0.5) * NET - x, (j + 0.5) * NET - z); if (d < least && !kept.has(i + "," + j)) { least = d; at = [i, j]; } });
      if (!at) return true;
      begun = { key: at[0] + "," + at[1], work: build(at[0], at[1]) };
    }
    const r = begun.work.next(); if (r.done) { keep(begun.key, r.value); begun = null; }
  } while (performance.now() < until);
  return false;
}
/** All within `far` metres, the nearest first. `known`: only those that have been worked out already, which costs nothing. */
export function bridgesNear(x: number, z: number, far: number, known = false): Bridge[] {
  const out: Bridge[] = [];
  if (depthOf("canyon", x, z) > -far * 1.8) squares(x, z, far, (i, j) => { const b = known ? kept.get(i + "," + j) : bridgeIn(i, j); if (b && Math.hypot(b.x - x, b.z - z) <= far) out.push(b); });
  return out.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
}

let atI = NaN, atJ = NaN, told = -1, around: Bridge[] = [];
/** Those in the squares round a place, as far as they are known. */
function about(x: number, z: number): readonly Bridge[] {
  const i = Math.floor(x / NET), j = Math.floor(z / NET);
  if (i !== atI || j !== atJ || told !== made) { atI = i; atJ = j; told = made; around = []; for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const o = kept.get(a + "," + b); if (o) around.push(o); } }
  return around;
}
/** What of them is nearer than what `out` tells already. Costs next to nothing elsewhere, and knows only of those that have been worked out: those are all one can get to. */
export function nearBridge(x: number, y: number, z: number, out: Near): Near {
  if (z > -HOME) return out;
  for (const b of about(x, z)) {
    const { form: f } = b; if (Math.hypot(x - b.x, z - b.z) > b.reach + out.d || y > f.y1 + out.d) continue;
    const [u, v] = ownOf(b, x, z);
    // (Outside of its box it is at least as far away as that.)
    if (Math.max(f.u0 - u, u - f.u1, f.v0 - v, v - f.v1, f.y0 - y) > out.d) continue;
    const d = f.rock(u, y, v); if (d >= out.d) continue;
    const e = 0.9, nu = f.rock(u + e, y, v) - f.rock(u - e, y, v), ny = f.rock(u, y + e, v) - f.rock(u, y - e, v), nv = f.rock(u, y, v + e) - f.rock(u, y, v - e), l = Math.hypot(nu, ny, nv) || 1;
    out.d = d; out.nx = (nv * b.ax - nu * b.az) / l; out.ny = ny / l; out.nz = (nu * b.ax + nv * b.az) / l; out.rock = null;
  }
  return out;
}
/** The highest of them right below somebody at this height, or -Infinity: for those who only want to stay over rock (see run/sight.ts). */
export function bridgesUnder(x: number, y: number, z: number): number {
  let top = -Infinity;
  if (z < -HOME) for (const b of about(x, z)) { const { form: f } = b, [u, v] = ownOf(b, x, z); if (f.y1 - 6 < y && f.y1 - 6 > top && u > f.u0 - 25 && u < f.u1 + 25 && v > f.v0 - 25 && v < f.v1 + 25) top = f.y1 - 6; }
  return top;
}
/** Whether one of them stands in the way of a straight line. */
export function bridgeShuts(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  if (az > -HOME) return false;
  const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dz) || 1;
  for (const b of about((ax + bx) / 2, (az + bz) / 2)) {
    const t = Math.min(1, Math.max(0, ((b.x - ax) * dx + (b.z - az) * dz) / l / l)); if (Math.hypot(ax + dx * t - b.x, az + dz * t - b.z) > b.reach) continue;
    // From one place to the next as far as there is surely nothing.
    for (let s = Math.max(0, t - b.reach / l), n = 0, end = Math.min(1, t + b.reach / l); s <= end && n < 40; n++) { const [u, v] = ownOf(b, ax + dx * s, az + dz * s), d = b.form.rock(u, ay + dy * s, v); if (d < 0) return true; s += Math.max(3, d * 0.8) / l; }
  }
  return false;
}
