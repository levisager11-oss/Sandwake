// Where stones, shrubs, dead trees and ruins lie. Plain functions of the place, like the dunes: what
// lies somewhere lies there on every flight. They follow the ground: stones on the floors the wind has
// swept, shrubs where a dune shelters them and at the edge of the clay, dead trees on the clay itself.
// Nothing on slip faces, nothing in rocks.
import { groundAt, height, WIND, type Lie } from "../../world/dunes";
import { brookOver, fallNear, ownOf } from "../../world/falls-site";
import { ENDS, frontAt, type Front } from "../../world/front";
import { atHome, BED, crackAt, cutAt, depthOf, FLOOR, HOME, landAt, LOOKOUT, rimAt, riverRuns, seaward, VENTS, ventIn } from "../../world/lands";
import { noise, rand2 } from "../../world/noise";
import { nearBridge } from "../../world/bridges";
import { CELL as ISLANDS, islandIn } from "../../world/rocks";

/** Side of the squares that are filled in one go (m). */
export const PATCH = 128;
/** The most of each kind in one square, and how many numbers describe one thing:
 * place (x, y, z), size, turn (radians), land (see `OF`) and dice (0 to 1), slope of the ground (x, z). */
export const MOST = { stones: 44, shrubs: 64, trees: 9 } as const, STRIDE = 8;
/** Things have the colours of the land they lie in: the dunes', the canyon's, the coast's, the black land's, and by a waterfall it is green. */
const OF = { salt: 0, canyon: 1, coast: 2, black: 3 } as const, GREEN = 4;
export type Kind = keyof typeof MOST;
export const KINDS: readonly Kind[] = ["stones", "shrubs", "trees"];

export interface Patch { i: number; j: number; ready: boolean; low: number; high: number; count: Record<Kind, number>; data: Record<Kind, Float32Array> }
export const newPatch = (): Patch => ({
  i: 0, j: 0, ready: false, low: 0, high: 0, count: { stones: 0, shrubs: 0, trees: 0 },
  data: { stones: new Float32Array(MOST.stones * STRIDE), shrubs: new Float32Array(MOST.shrubs * STRIDE), trees: new Float32Array(MOST.trees * STRIDE) },
});

const TAU = Math.PI * 2, lie: Lie = { y: 0, floor: 0, pan: 0 };
/** Steeper than this (rise over run) nothing keeps its place; but stones that lie on each other, under a wall, do. */
const HOLDS = 0.3, RUBBLE = 0.85;

const foot = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
/** Whether a place is free of rock. */
export function free(x: number, z: number, room: number): boolean {
  // (A pillar of the canyon, and what has come down from it.)
  if (z < -HOME) { foot.d = room; if (nearBridge(x, height(x, z) + 1, z, foot).d < room) return false; }
  const i = Math.floor(x / ISLANDS), j = Math.floor(z / ISLANDS);
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
    const is = islandIn(a, b);
    if (!is || Math.hypot(is.x - x, is.z - z) > is.size + room + 60) continue;
    if (is.wreck && Math.hypot(is.x - x, is.z - z) < is.wreck.length * 0.6 + room) return false;
    for (const k of is.rocks) if (Math.hypot(k.x - x, k.z - z) < k.r * k.long * 1.25 + room) return false;
  }
  return true;
}

/** Fills a square with all that lies in it. */
export function fillPatch(p: Patch, i: number, j: number): void {
  p.i = i; p.j = j; p.ready = true; p.low = Infinity; p.high = -Infinity;
  let dice = 0, of = 0;
  const roll = (): number => rand2(i * 131 + dice++, j, 81);
  const put = (kind: Kind, x: number, z: number, size: number, far: number, holds = HOLDS): boolean => {
    if (p.count[kind] >= MOST[kind]) return false;
    // The slope over about the width of the thing and the visible net of points.
    const y = height(x, z), sx = (height(x + 1.5, z) - y) / 1.5, sz = (height(x, z + 1.5) - y) / 1.5;
    if (Math.hypot(sx, sz) > holds || !free(x, z, far)) return false;
    const d = p.data[kind], o = p.count[kind]++ * STRIDE;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size; d[o + 4] = roll() * TAU; d[o + 5] = of + Math.min(0.998, roll()); d[o + 6] = sx; d[o + 7] = sz;
    if (y < p.low) p.low = y;
    if (y > p.high) p.high = y;
    return true;
  };
  for (const k of KINDS) p.count[k] = 0;
  const group = (x: number, z: number, many: number, wide: number, one: (x: number, z: number, out: number) => void): void => {
    for (let n = 0; n < many; n++) {
      const out = roll() ** 0.8, a = roll() * TAU, u = Math.cos(a) * out * wide * 1.7, v = Math.sin(a) * out * wide;
      one(x + u * WIND.x - v * WIND.z, z + u * WIND.z + v * WIND.x, out);
    }
  };
  if (!atHome((i + 0.5) * PATCH, (j + 0.5) * PATCH, PATCH)) {
    // In the other lands something of this grows along the river at the bottom of the canyon, on its plateau, and on the downs of the coast.
    const mx = (i + 0.5) * PATCH, mz = (j + 0.5) * PATCH, { land, share, depth } = landAt(mx, mz), c = land === "canyon" && share >= 1 ? cutAt(mx, mz, 0) : null;
    of = land ? OF[land] : 0;
    // (Nor in the water that comes to a fall and runs away from it.)
    const fall = land === "canyon" && fallNear(mx, mz, 360), dry = (x: number, z: number): boolean => !fall || !brookOver(x, z);
    if (c && c.off < c.wide + PATCH) for (let n = 0; n < 60; n++) {
      const x = (i + roll()) * PATCH, z = (j + roll()) * PATCH, d = cutAt(x, z, 0), bank = d.off / d.wide, tall = roll(), kind = roll();
      if (bank < BED + 0.10 || bank > BED + 0.10 + 0.42 * roll() || !riverRuns(x, z) || fall && height(x, z) < FLOOR + 0.4) continue;
      if (kind < 0.24) put("trees", x, z, 4.2 + 3.6 * tall, 0); else if (kind < 0.85) put("shrubs", x, z, 0.8 + 1.1 * tall, 0); else put("stones", x, z, 0.5 + 1.2 * tall * tall, 0);
    }
    // By a waterfall tufts stand close together round its pool, and fewer the farther off.
    if (fall) { of = GREEN; for (let n = 0; n < 150; n++) {
      const x = (i + roll()) * PATCH, z = (j + roll()) * PATCH, die = roll(), size = 0.35 + 0.75 * roll() ** 1.7, [a, b] = ownOf(fall, x, z), off = Math.hypot(a, b + 24), y = height(x, z);
      if (b < 0 && dry(x, z) && y > FLOOR + 0.5 && y < FLOOR + 16 && die < 1.25 - off / 50) put("shrubs", x, z, size, 0, 0.6);
    } of = OF.canyon; }
    const downs = land === "coast" && share >= 1 && seaward(mx, mz, depthOf("coast", mx, mz)) < PATCH, plateau = land === "canyon" && share >= 1 && height(mx, mz) > 150;
    if (downs || plateau) for (let n = 0; n < 11; n++) {
      // A few together, more where the ground dips: thick here, hardly any there.
      const x = (i + roll()) * PATCH, z = (j + roll()) * PATCH, rich = noise(x / 190, z / 190, 463) + 0.6 * noise(x / 900, z / 900, 464), many = Math.floor((3 + 9 * roll()) * Math.max(0, Math.min(1, 0.62 + rich)));
      group(x, z, many, 6 + 15 * roll(), (a, b, out) => { if (height(a, b) > 100 && dry(a, b)) put("shrubs", a, b, (0.5 + (plateau ? 1.0 : 0.8) * roll() ** 1.5) * (1.1 - 0.3 * out), 0); });
      if (roll() < (plateau ? 0.42 : 0.10) && height(x, z) > 100 && dry(x, z)) put("trees", x, z, 3.2 + 2.9 * roll(), 0);
      if (roll() < 0.5) group(x + 20 * roll(), z + 20 * roll(), 1 + Math.floor(5 * roll()), 5 + 7 * roll(), (a, b) => { if (height(a, b) > 100 && dry(a, b)) put("stones", a, b, 0.25 + 1.3 * roll() ** 3, 0); });
    }
    // Stones in groups wherever some have come down: on the slopes of rubble in the canyon, on the bare ones of the downs, all over the old lava. (From afar they are painted, see `grown` in grown.glsl.ts.)
    const steep = (x: number, z: number, y: number): number => Math.hypot(height(x + 3, z) - y, height(x, z + 3) - y) / 3;
    if (land === "canyon" && share >= 1) for (let n = 0; n < 34; n++) {
      const x = (i + roll()) * PATCH, z = (j + roll()) * PATCH, y = height(x, z), many = 2 + Math.floor(5 * roll()), wide = 3 + 7 * roll();
      if (y < FLOOR + 1.5 || y > rimAt(x, z) - 14 || !dry(x, z)) continue;
      // (And at the very foot of the walls, where the largest ones lie.)
      const s = steep(x, z, y), at0 = cutAt(x, z, 0), bank = Math.min(Math.abs(at0.off / at0.wide - 0.93), 9), at1 = cutAt(x, z, 1), foot = y < FLOOR + 32 && Math.min(bank, Math.abs(at1.off / at1.wide - 0.88)) < 0.15;
      if (foot || s > 0.16 && s < RUBBLE) group(x, z, many, wide, (a, b) => { if (dry(a, b) && height(a, b) > FLOOR + 0.6) put("stones", a, b, 0.4 + (foot ? 3.6 : 2.4) * roll() ** 2.6, 0, RUBBLE); });
    } else if (downs) for (let n = 0; n < 7; n++) {
      const x = (i + roll()) * PATCH, z = (j + roll()) * PATCH, y = height(x, z), many = 1 + Math.floor(4 * roll()), wide = 3 + 6 * roll();
      if (y > 100 && steep(x, z, y) > 0.14) group(x, z, many, wide, (a, b) => { if (height(a, b) > 100) put("stones", a, b, 0.35 + 1.5 * roll() ** 2.6, 0, 0.5); });
    } else if (land === "black" && depth > 500) {
      // (None on the sand before the front of the lava, but right at its foot, where the largest have rolled down.)
      const lies = (x: number, z: number): Front => frontAt(x, z, depthOf("black", x, z));
      if (depth < ENDS) for (let n = 0; n < 40; n++) {
        const x = (i + roll()) * PATCH, z = (j + roll()) * PATCH, many = 1 + Math.floor(4 * roll()), f = lies(x, z);
        if (f.sand < 0.4 && f.far > -16 && f.far < 2) group(x, z, many, 4, (a, b) => { put("stones", a, b, 0.4 + 2.6 * roll() ** 2.2, 0, 0.6); });
      }
      for (let n = 0; n < 8; n++) {
      const x = (i + roll()) * PATCH, z = (j + roll()) * PATCH, many = 1 + Math.floor(7 * roll() ** 1.4), wide = 4 + 9 * roll(), v = ventIn(Math.floor(x / VENTS), Math.floor(z / VENTS));
      if (crackAt(x, z).far < 16 || v && Math.hypot(v.x - x, v.z - z) < v.r + 14 || Math.hypot(LOOKOUT.x - x, LOOKOUT.z - z) < 90) continue;
      if (depth < ENDS + PATCH) { const f = lies(x, z); if (f.far < 20 + 160 * f.sand) continue; }
      group(x, z, many, wide, (a, b) => { put("stones", a, b, 0.4 + 2.2 * roll() ** 2.6, 0, 0.5); });
      }
    }
    if (p.low > p.high) p.low = p.high = 0;
    return;
  }

  // Everything comes in groups round a middle, long in the wind's direction, thinning out to the rim.
  for (let n = 0; n < 5; n++) {
    const x = (i + roll()) * PATCH, z = (j + roll()) * PATCH;
    groundAt(x, z, lie);
    const { y, floor, pan } = lie, rich = noise(x / 420, z / 420, 82);
    if (floor > 0.55 && pan < 0.45 && rich > -0.25) {
      const big = 0.5 + 1.5 * roll() ** 4;
      group(x, z, 8 + Math.floor(roll() * 16), 9 + 16 * roll(), (a, b, out) => { if (groundAt(a, b, lie).floor > 0.35) put("stones", a, b, (0.22 + big * roll() ** 3) * (1.15 - 0.5 * out), 2); });
    }
    if (floor > 0.9 && pan > 0.7 && n < 2 && noise(x / 330, z / 330, 83) > 0.12) {
      group(x, z, 3 + Math.floor(roll() * 5), 26 + 22 * roll(), (a, b) => { if (groundAt(a, b, lie).floor > 0.75) put("trees", a, b, 3.0 + 2.8 * roll(), 8); });
    }
    // In the lee of a rise, or where the floor begins.
    const lee = height(x - WIND.x * 26, z - WIND.z * 26) - y;
    if ((floor > 0.06 && floor < 0.85 ? 0.7 : 0) + (lee > 1.2 ? 0.55 : 0) + rich * 0.8 > 0.62 + 0.3 * roll()) {
      group(x, z, 4 + Math.floor(roll() * 11), 7 + 12 * roll(), (a, b, out) => { put("shrubs", a, b, (0.55 + 1.15 * roll() ** 1.6) * (1.1 - 0.35 * out), 2); });
    }
  }
}

// --- Ruins -------------------------------------------------------------------------------------
/** Side of the squares of which some hold a ruin (m). */
export const RUINS = 1900;
export type RuinKind = "posts" | "columns" | "walls" | "steps";
export interface Ruin { kind: RuinKind; x: number; z: number; turn: number; seed: number }
const ORDER: readonly RuinKind[] = ["posts", "columns", "steps", "walls", "posts", "walls", "steps", "columns"];

/** The ruin in a square, or none. They stand where the dunes have just let go of them: at the edge of a
 * bare floor, on ground that is nearly level. */
export function ruinIn(i: number, j: number): Ruin | null {
  if (rand2(i, j, 84) > 0.62 || !atHome((i + 0.5) * RUINS, (j + 0.5) * RUINS, RUINS * 0.4)) return null;
  let best = 0.25, x = 0, z = 0;
  for (let n = 0; n < 26; n++) {
    const a = (i + 0.12 + 0.76 * rand2(i * 37 + n, j, 85)) * RUINS, b = (j + 0.12 + 0.76 * rand2(i, j * 37 + n, 86)) * RUINS;
    const { floor, y } = groundAt(a, b, lie), level = Math.hypot(height(a + 14, b) - height(a - 14, b), height(a, b + 14) - height(a, b - 14)) / 28;
    const fits = Math.min(1, floor * 1.6) - level * 6 - Math.max(0, y - 90) * 0.01;
    if (fits > best && free(a, b, 90)) { best = fits; x = a; z = b; }
  }
  if (best === 0.25) return null;
  const seed = Math.floor(rand2(i, j, 87) * 1e6);
  return { kind: ORDER[(Math.floor(rand2(i, j, 88) * 97) + i * 3 + j * 5 & 7)], x, z, turn: rand2(i, j, 89) * TAU, seed };
}
