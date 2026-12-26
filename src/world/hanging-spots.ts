// Where the havens of the canyon hang: on the wall of a wide gorge, where that runs straight for some hundred metres and no side
// gorge breaks into it, with the landing table out over the lower cliff and enough air left to fly past, to come from both sides
// and to climb out over the rim. And well away from the waterfalls: those lie where they lie, and a haven looks for another wall.
import { fallAhead, FALLS, withFalls } from "./falls-site";
import { cutAt, depthOf, GORGES, landAt, riverRuns, SHELF } from "./lands";
import { rand2 } from "./noise";
import type { Near } from "./rocks";
import { wallNear } from "./canyon";

/** So far from the zero of a haven's own space, on its wall, stands the middle of its table; and so far out over the edge of the shelf (m). */
export const FAR = 76, OUT = 27;
/** So far inside the land they are at least (m). */
export const INSIDE = 3000;
/** So far apart are a waterfall and all that belongs to a haven: its table, its village, its long bridge and the way along the gorge on which one comes in to land (m). */
export const APART = 400;
/** How far that way reaches to both sides of the table, and how far from there village and bridge do: into the wall, and out to the other one (m). */
export const WAY = 470, VILLAGE = { in: 120, out: 254 } as const;
/** The table's own radius with a little room round it (m). */
const ROOM = 35.5;
/** The ground by which these places have been chosen: with the walls as they were everywhere then, see shelves.ts. (And that asks here where they are.) */
const height = (x: number, z: number): number => withFalls(x, z, true);
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };

export interface HangingSpot { x: number; z: number; wall: number; top: number; /** From the edge of one shelf to that of the other (m). */ wide: number }
/** How far one goes from a place in a direction until so much of a wall (a share of its thickness) lies behind one. Infinity: too far. */
function through(x: number, z: number, nx: number, nz: number, share: number, from = 20): number {
  const past = (d: number): number => { const c = cutAt(x + nx * d, z + nz * d, 0); return c.off - c.wide - share * GORGES[0].wall; };
  let d = from; while (d < 330 && past(d) < 0) d += 8;
  if (d >= 330) return Infinity;
  let lo = d - 8, hi = d; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; if (past(m) < 0) lo = m; else hi = m; }
  return hi;
}
/** How far a place is from all that belongs to a haven whose table stands at x, z and whose wall lies towards nx, nz (m). */
export function farFrom(x: number, z: number, nx: number, nz: number, px: number, pz: number): number {
  const dx = px - x, dz = pz - z, along = Math.abs(dz * nx - dx * nz), into = dx * nx + dz * nz;
  return Math.min(Math.hypot(Math.max(0, along - WAY), into), Math.hypot(along, into - Math.max(-VILLAGE.out, Math.min(VILLAGE.in, into))));
}
/** Whether a waterfall comes down too near to a haven that would stand here. In small steps, because it may have to be found first. */
function* byFall(x: number, z: number, nx: number, nz: number): Generator<undefined, boolean> {
  const far = WAY + APART;
  for (let a = Math.floor((x - far) / FALLS); a <= Math.floor((x + far) / FALLS); a++) for (let b = Math.floor((z - far) / FALLS); b <= Math.floor((z + far) / FALLS); b++) { const f = yield* fallAhead(a, b); if (f && farFrom(x, z, nx, nz, f.x, f.z) < APART) return true; }
  return false;
}
/** How well one side of a gorge would carry a haven, from a place in its middle: the lower the better; Infinity: not at all. */
function* tried(x0: number, z0: number, nx: number, nz: number): Generator<undefined, (HangingSpot & { bad: number }) | null> {
  // The edge of the shelf on both sides of it. The haven looks straight at the wall as it runs on the whole.
  const seen = (ax: number, az: number, xs: readonly number[]): number[] => xs.map((s) => through(x0 - az * s, z0 + ax * s, ax, az, SHELF[0]));
  const five = [-60, -30, 0, 30, 60], first = seen(nx, nz, five); if (!first.every(Number.isFinite)) return null;
  const tilt = Math.atan2(first[4] + first[3] * 0.5 - first[1] * 0.5 - first[0], 150); if (Math.abs(tilt) > 0.5) return null;
  { const c = Math.cos(tilt), s = Math.sin(tilt), a = nx * c + nz * s, b = nz * c - nx * s; nx = a; nz = b; }
  yield;
  const seven = [-66, -44, -22, 0, 22, 44, 66], edge = seen(nx, nz, seven); if (!edge.every(Number.isFinite)) return null;
  const mean = (edge[2] + edge[3] + edge[4]) / 3; let rough = 0; for (const [k, e] of edge.entries()) rough = Math.max(rough, Math.abs(e - mean) * (k % 6 ? 1 : 0.6)); if (rough > 17) return null;
  yield;
  // The other wall, and whether the shelf is one: both all along, with no mouth of a side gorge in them.
  for (const s of seven) {
    const px = x0 - nz * s, pz = z0 + nx * s, back = through(px, pz, nx, nz, SHELF[1], mean - 20); if (back - mean > 86 || back - mean < 30) return null;
    for (const d of [mean - 6, mean + 40, mean + 90]) { const c = cutAt(px + nx * d, pz + nz * d, 1); if (c.off - c.wide - GORGES[1].wall < 8) return null; }
  }
  yield;
  const over = [-50, 0, 50].map((s) => through(x0 - nz * s, z0 + nx * s, -nx, -nz, SHELF[0])); if (!over.every((d) => d + mean > 168 && d < 300)) return null;
  for (const s of [-50, 0, 50]) { const c = cutAt(x0 - nz * s - nx * (over[1] + 14), z0 + nx * s - nz * (over[1] + 14), 1); if (c.off - c.wide - GORGES[1].wall * 0.5 < 4) return null; }
  yield;
  const x = Math.round(x0 + nx * (mean - OUT)), z = Math.round(z0 + nz * (mean - OUT)), wall = Math.atan2(nx, -nz);
  if (yield* byFall(x, z, nx, nz)) return null;
  // Its top clears the rubble of the shelf on the side of the wall.
  let high = -Infinity; for (let r = 11; r < 36; r += 8) for (let k = 0; k < 24; k++) high = Math.max(high, height(x + Math.cos(k * Math.PI / 12) * Math.min(r, ROOM), z + Math.sin(k * Math.PI / 12) * Math.min(r, ROOM)));
  // (And it lies so high over the edge that the long bridge, which begins there, is well below whoever comes to land.)
  const own = Math.max(...[-52, 0, 52].map((s) => height(x + nx * OUT - nz * s, z + nz * OUT + nx * s))), top = Math.round(Math.max(high + 1.7, own + 7.5) * 10) / 10; if (top - own > 17) return null;
  yield;
  // Free air along the gorge, both ways, for hundreds of metres.
  let bent = 0;
  for (const way of [1, -1]) {
    let least = Infinity;
    for (let q = -4; q <= 4; q++) {
      const turn = q * 0.11, c = Math.cos(turn) * way, s = Math.sin(turn); let tight = 0;
      for (const far of [70, 130, 200, 280, 370, 470]) { if (!wallNear(x - nz * c * far - nx * s * far, top + 9 + far * 0.03, z + nx * c * far - nz * s * far, near, true)) { tight += 40; continue; } tight += Math.max(0, (far > 300 ? 34 : 46) - near.d) * (far > 300 ? 0.5 : 1); }
      least = Math.min(least, tight + Math.abs(turn) * 14);
    }
    bent += least; yield;
  }
  if (bent > 46) return null;
  return { x, z, wall, top, wide: over[1] + mean, bad: rough * 1.1 + bent * 0.5 + (top - own) * 1.2 + Math.max(0, over[1] + mean - 196) * 0.22 + (riverRuns(x, z) ? 0 : 9)
    // (A wall that runs just between two of the ways in which its rock is painted shows both of them.)
    + 60 * Math.max(0, 0.22 - Math.abs(Math.abs(nx) - Math.abs(nz))) };
}

/** Where the haven of a square of the net hangs, or null. `size`: the side of these squares (m). In small steps. */
export function* inGorge(i: number, j: number, size: number): Generator<undefined, HangingSpot | null> {
  const mx = (i + 0.5) * size, mz = (j + 0.5) * size, N = 15, step = size * 0.64 / N, list: [number, number, number][] = [];
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const x = mx + (a - (N - 1) / 2) * step, z = mz + (b - (N - 1) / 2) * step; list.push([Math.hypot(x - mx, z - mz) + 2000 * rand2(i * 31 + a, j * 37 + b, 131), x, z]); }
  list.sort((p, q) => p[0] - q[0]);
  let best: (HangingSpot & { bad: number }) | null = null, good = 0; const side = rand2(i, j, 132) < 0.5 ? 1 : -1;
  for (const [far, x1, z1] of list) {
    let x = x1, z = z1, c = cutAt(x, z, 0); yield;
    if (c.off * c.real > step * 0.8) continue;
    // Down to the middle of the gorge.
    for (let q = 0; q < 5; q++) { const m = c.off * c.real; x -= c.ax * m; z -= c.az * m; c = cutAt(x, z, 0); }
    if (c.off > 2 || depthOf("canyon", x, z) < INSIDE || landAt(x, z).share < 1) continue;
    const nx = c.ax, nz = c.az;
    for (const e of [side, -side]) {
      const s = yield* tried(x, z, nx * e, nz * e); if (!s) continue;
      s.bad += far * 0.0016; good++;
      if (!best || s.bad < best.bad) best = s;
    }
    if (best && (good > 24 || best.bad < 13)) break;
  }
  return best;
}
