// The place of a haven, measured: which piece of the wall faces the landing table best, how far that
// wall stands out at every spot, and how high the sand lies. Everything a haven is built of asks here
// where it can stand.
//
// A haven has its own space: x to the right as one looks at the wall, y up, z out of the wall towards the
// table. Zero is on the wall, straight across from the table's middle, as high as the table's top, or
// higher where much sand has been blown against the wall: then the whole haven lies on top of that.
import { height } from "../../world/dunes";
import { SALT } from "../../world/lands";
import type { Works } from "../../world/forge";
import type { Hanging } from "../../world/hanging";
import { hangingOf, lighthouseOf, villageOf, worksOf, type Haven } from "../../world/havens";
import type { Lighthouse } from "../../world/lighthouse";
import type { Village } from "../../world/stilts";
import { drifted, nearest, type Near } from "../../world/rocks";

/** What is measured of the wall: across, and up from `low`; how far apart (m). */
export const ACROSS = 58, STEP = 1.45, RISE = 2, LOW = -46, HIGH = 62;
const COLS = Math.floor(ACROSS * 2 / STEP) + 1, ROWS = Math.floor((HIGH - LOW) / RISE) + 1;
/** The sand between the wall and past the table. */
const PLOT = 4, BACK = -56, DEEP = 212;
const PC = Math.floor(ACROSS * 2 / PLOT) + 1, PR = Math.floor((DEEP - BACK) / PLOT) + 1;
/** Where no wall is found, it counts as this far back. */
export const NONE = -70;

export interface Site {
  haven: Haven;
  /** Zero of the haven's own space in the world, and the compass direction in which one looks at the wall. */
  x: number; y: number; z: number; face: number;
  /** From the wall to the middle of the table (m), and the height of the table's top in the haven's space. */
  far: number; deck: number;
  /** How far the wall can be used to the left and to the right of the middle (m, left is less than 0). */
  left: number; right: number;
  /** How far the rock stands out at a spot. */
  wall(x: number, y: number): number;
  /** The farthest it stands out round a spot, and the farthest it lies back there. */
  most(x: number, y: number, rx: number, ry: number): number;
  least(x: number, y: number, rx: number, ry: number): number;
  /** Where a lid has to lie so that no bump of the rock comes through it. `rim`: how far it is to the edge of
   * the hole; there it has to lie right on the rock, or one would look past it from the side. */
  lid(x: number, y: number, rim: number): number;
  /** Height of the sand, what has been blown against the rock included. */
  sand(x: number, z: number): number;
  /** The same measured right there, not read from the net: slower, and right to the hand's breadth. */
  ground(x: number, z: number): number;
  /** From the haven's space into the world. */
  world(x: number, z: number): [number, number];
  /** Where the haven begins at the back (z), and up to where it throws shadows. */
  back: number; high: number; low: number; /** And so far to both sides (m). */ wide: number;
  /** It is not cut into a wall, and its table is part of what has been built: on stilts in the salt, at a lighthouse, at an iron works, or on the walls of a gorge. This is all of it. */
  bare: boolean; stilts: Village | null; light: Lighthouse | null; forge: Works | null; hanging: Hanging | null;
}

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };

/** How far one gets from a place in a direction before rock is in the way. More than `far`: nothing there. */
function reachFrom(x: number, y: number, z: number, dx: number, dz: number, from: number, far: number): number {
  let d = from;
  for (let i = 0; i < 40 && d < far; i++) {
    nearest(x + dx * d, y, z + dz * d, near);
    if (near.d < 0.12) return d;
    d += Math.max(0.12, near.d * 0.92);
  }
  return d;
}

export interface Front { face: number; far: number; bad: number }
/** Looks round the table for the piece of wall that suits best: near, broad, even, and seen from the front. */
export function* seekFront(h: Haven): Generator<void, Front> {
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

/** Measures a site, a little at a time. */
export function* survey(h: Haven): Generator<void, Site> {
  const village = villageOf(h);
  if (village) { const low = SALT - h.table.top; return open(h, village.far, () => low, { stilts: village }); }
  const light = lighthouseOf(h);
  if (light) return open(h, light.far, light.lie.ground, { light, back: -50, high: 78 });
  const forge = worksOf(h);
  if (forge) return open(h, forge.far, forge.lie, { forge, back: -44, high: Math.max(34, forge.mark.top) });
  const hanging = hangingOf(h);
  if (hanging) { const { face, ground } = hanging.lie; return open(h, hanging.far, ground, { hanging, back: -44, high: 92, low: -60, wide: 71, wall: (x, y) => face(1, x, y) }); }
  const front = yield* seekFront(h), flat = yield* measure(h, front, 0), piled: number[] = [];
  // How high the sand lies where the ledges will be.
  for (let x = Math.max(flat.left + 4, -26); x <= Math.min(flat.right - 4, 26); x += 3) for (const z of [3, 9]) piled.push(flat.ground(x, flat.wall(x, 0) * 0.5 + z));
  piled.sort((p, q) => p - q);
  const raised = (piled[Math.floor(piled.length * 0.75)] ?? -99) + 10;
  return raised > 1.5 ? yield* measure(h, front, raised) : flat;
}

/** Nothing has to be measured where there is no wall. `ground`: how high it is there. */
function open(h: Haven, far: number, ground: (x: number, z: number) => number, own: Partial<Site>): Site {
  const a = h.wall, dx = Math.sin(a), dz = -Math.cos(a), rx = Math.cos(a), rz = Math.sin(a), X = h.x + dx * far, Z = h.z + dz * far;
  return {
    haven: h, x: X, y: h.table.top, z: Z, face: a, far, deck: 0, left: -ACROSS, right: ACROSS, back: -46, high: 44, low: -34, wide: 56, bare: true, stilts: null, light: null, forge: null, hanging: null,
    wall: () => NONE, most: () => NONE, least: () => NONE, lid: () => NONE, sand: ground, ground,
    world: (x, z) => [X + rx * x - dx * z, Z + rz * x - dz * z], ...own,
  };
}

function* measure(h: Haven, front: Front, raised: number): Generator<void, Site> {
  const a = front.face, dx = Math.sin(a), dz = -Math.cos(a), rx = Math.cos(a), rz = Math.sin(a), far = front.far;
  const X = h.x + dx * far, Z = h.z + dz * far, top = h.table.top + raised;
  const depth = new Float32Array(COLS * ROWS).fill(NONE), plot = new Float32Array(PC * PR);
  // From the middle to both sides and from there up and down: each begins where its neighbour was found.
  const mid = (COLS - 1) >> 1, row0 = Math.round(-LOW / RISE) + 1;
  const find = (i: number, j: number, guess: number): number => {
    const s = (i - mid) * STEP, y = top + LOW + j * RISE, px = X + rx * s, pz = Z + rz * s;
    for (const start of [guess + 9, guess + 32, far - 34]) {
      const from = Math.min(start, far - 34);
      nearest(px - dx * from, y, pz - dz * from, near);
      if (near.d > 0.1 || start === far - 34) return Math.max(NONE, from - reachFrom(px, y, pz, dx, dz, -from, -NONE) - from);
    }
    return NONE;
  };
  for (const way of [1, -1]) for (let i = mid; i >= 0 && i < COLS; i += way) {
    const before = i === mid ? 0 : depth[row0 * COLS + i - way];
    if (i !== mid || way === 1) depth[row0 * COLS + i] = find(i, row0, before);
    for (const up of [1, -1]) for (let j = row0 + up; j >= 0 && j < ROWS; j += up) {
      if (i === mid && way === -1) continue;
      depth[j * COLS + i] = find(i, j, depth[(j - up) * COLS + i]);
      if ((j & 7) === 0) yield;
    }
    yield;
  }
  for (let j = 0; j < PR; j++) {
    for (let i = 0; i < PC; i++) { const s = -ACROSS + i * PLOT, q = BACK + j * PLOT, wx = X + rx * s - dx * q, wz = Z + rz * s - dz * q; plot[j * PC + i] = drifted(wx, wz, height(wx, wz)) - top; }
    if (j % 3 === 2) yield;
  }
  const clamp = (v: number, lo: number, hi: number): number => v < lo ? lo : v > hi ? hi : v;
  const wall = (x: number, y: number): number => {
    const u = clamp(x / STEP + mid, 0, COLS - 1.001), v = clamp((y - LOW) / RISE, 0, ROWS - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = j * COLS + i;
    return (depth[o] * (1 - f) + depth[o + 1] * f) * (1 - g) + (depth[o + COLS] * (1 - f) + depth[o + COLS + 1] * f) * g;
  };
  const round = (x: number, y: number, ax: number, ay: number, way: number): number => {
    let out = -Infinity;
    const i0 = clamp(Math.floor((x - ax) / STEP) + mid, 0, COLS - 1), i1 = clamp(Math.ceil((x + ax) / STEP) + mid, 0, COLS - 1), j0 = clamp(Math.floor((y - ay - LOW) / RISE), 0, ROWS - 1), j1 = clamp(Math.ceil((y + ay - LOW) / RISE), 0, ROWS - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out = Math.max(out, depth[j * COLS + i] * way);
    return out * way;
  };
  // As far as the wall goes on without a leap.
  const run = (way: number): number => {
    let s = 0, last = wall(0, 4), least = last;
    for (; Math.abs(s) < ACROSS - 6; s += way * 2) {
      const now = Math.max(wall(s, 4), wall(s, 12) - 1);
      if (now < last - 9 || now < least - 26 || now > last + 12 || now > far - 44) break;
      last = now; least = Math.max(least - 0.2, Math.min(least, now));
    }
    return s;
  };
  const lid = (x: number, y: number, rim: number): number => { const z = wall(x, y) + 0.3; return z + Math.max(0, Math.min(rim * 0.5, Math.max(1, round(x, y, 2.2, 3, 1) + 2.4 - z))); };
  return {
    lid,
    haven: h, x: X, y: top, z: Z, face: a, far, deck: -raised, left: run(-1), right: run(1), back: -14, high: 34, low: -34, wide: 56, bare: false, stilts: null, light: null, forge: null, hanging: null, wall,
    most: (x, y, ax, ay) => round(x, y, ax, ay, 1), least: (x, y, ax, ay) => round(x, y, ax, ay, -1),
    sand(x, z) {
      const u = clamp((x + ACROSS) / PLOT, 0, PC - 1.001), v = clamp((z - BACK) / PLOT, 0, PR - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = j * PC + i;
      return (plot[o] * (1 - f) + plot[o + 1] * f) * (1 - g) + (plot[o + PC] * (1 - f) + plot[o + PC + 1] * f) * g;
    },
    ground(x, z) { const wx = X + rx * x - dx * z, wz = Z + rz * x - dz * z; return drifted(wx, wz, height(wx, wz)) - top; },
    world: (x, z) => [X + rx * x - dx * z, Z + rz * x - dz * z],
  };
}
