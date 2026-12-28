// The great room of the hanging village in numbers: a cleft in the wall of the canyon, closed off towards the air by a front of timber and wicker. Where its floors, stairs and doors are, and where one may walk. No surfaces in it (hall.ts).
import { clamp, type P3 } from "../form";

/** The rock on three sides; behind the loom it lies farther back. The three floors. */
export const CLEFT = { east: 7.2, north: -5.8, south: 6.3, niche: 0.75, levels: [0, 4.6, 9.2] } as const;
export const [L1, L2, L3] = CLEFT.levels;
/** The front stands a little aslant, so that one looks out of it from the gate: `s` metres along it from the south, `o` metres in from it. */
const TILT = 0.204, SN = Math.sin(TILT), CS = Math.cos(TILT);
export const FRONT = { x: -7.9, z: CLEFT.south, long: (CLEFT.south - CLEFT.north + 0.1) / CS, /** Its posts. */ posts: [0.15, 3.2, 6.25, 9.3, 12.3], turn: -(Math.PI / 2 + TILT), far: CS * 7.9 - SN * CLEFT.south, /** Where along it the shortest way from the middle ends. */ foot: 0 } as { x: number; z: number; long: number; posts: readonly number[]; turn: number; far: number; foot: number };
export const front = (s: number, y: number, o = 0): P3 => [FRONT.x + SN * s + CS * o, y, FRONT.z - CS * s + SN * o];
export const ofFront = (x: number, z: number): [s: number, o: number] => { const dx = x - FRONT.x, dz = z - FRONT.z; return [dx * SN - dz * CS, dx * CS + dz * SN]; };
FRONT.foot = ofFront(0, 0)[0];
/** The openings of the front, arches in the mud: the middle of each along it, half its width, its foot, how high it is above that, how round at its top (1: half a circle). */
export const BAYS = [
  { s: 4.725, half: 1.17, y0: 0.98, tall: 6.62, tip: 1.0 }, { s: 7.775, half: 1.17, y0: 0.98, tall: 6.72, tip: 1.0 }, { s: 10.88, half: 1.14, y0: 0.98, tall: 4.75, tip: 1.0 },
  { s: 4.725, half: 1.05, y0: 9.75, tall: 2.70, tip: 1.0 }, { s: 7.775, half: 1.05, y0: 10.2, tall: 2.25, tip: 1.0 }, { s: 10.88, half: 1.05, y0: 10.2, tall: 2.25, tip: 1.0 }, { s: 1.05, half: 0.5, y0: 5.75, tall: 1.85, tip: 1.0 },
] as const;
/** Cloths that are half drawn before them: along s from here to there, from y to y. */
export const VEILS = [{ s0: 6.42, s1: 7.62, y0: 1.35, y1: 7.80 }, { s0: 10.55, s1: 12.15, y0: 0.60, y1: 5.95 }, { s0: 3.42, s1: 4.35, y0: 9.45, y1: 12.45 }] as const;
/** The crack in the roof over the loom: from x to x, z to z; where its upper edge is. */
export const CRACK = { x0: -3.1, x1: 2.8, z0: -6.4, z1: -3.1, y: 17.7, under: 15.9 } as const;
/** The hole through which the basket comes up; its rope; the winch beside it, and where one stands to turn it. */
export const HOLE = { x0: -4.9, x1: -2.4, z0: 0.5, z1: 3.0, x: -3.65, z: 1.75 } as const, WINCH = { x: -1.92, y: 0.98, z: 1.75, stand: -1.02 } as const;
/** The loom: its posts, the plane of the cloth, how wide that is, its upper beam. The floor ends before it, and the cloth hangs on down into the air. */
export const LOOM = { left: -3.74, right: 3.50, z: -4.9, x0: -3.32, x1: 3.08, top: 13.6, edge: -3.9, foot: -8.7 } as const;
/** How far up it has been woven. (Here more, there less: every weaver has a piece of their own.) */
const EDGE = [6.72, 6.95, 6.35, 6.52, 5.72, 5.60, 5.98, 5.52, 5.28, 5.70, 6.05] as const;
export function woven(x: number): number { const k = clamp((x - LOOM.x0) / (LOOM.x1 - LOOM.x0), 0, 1) * (EDGE.length - 1), i = Math.min(EDGE.length - 2, Math.floor(k)), f = clamp((k - i - 0.5) / 0.5 + 0.5, 0, 1); return EDGE[i] + (EDGE[i + 1] - EDGE[i]) * f + 0.012 * Math.sin(x * 37) + 0.02 * Math.sin(x * 9); }
/** The first stair goes up along the rock on the east side, the second one along the front. */
export const STAIR1 = { x0: 5.4, x1: 6.6, z0: 4.4, z1: -1.0 } as const, STAIR2 = { s0: 2.0, s1: 7.4, o: 1.4 } as const;
export const climb1 = (z: number): number => clamp((STAIR1.z0 - z) / (STAIR1.z0 - STAIR1.z1), 0, 1) * L2, climb2 = (s: number): number => L2 + clamp((s - STAIR2.s0) / (STAIR2.s1 - STAIR2.s0), 0, 1) * (L3 - L2);
/** The gallery on the second floor: its edge towards the hall in the east, that over the gate; the well of the stair. And the one high up along the front: how wide it is at its end, how wide before that, and up to where. */
export const GALLERY = { west: 3.85, north: 4.4, well: [STAIR1.x0, STAIR1.z1, 1.9], top: 1.60, broad: 2.55, till: 10.1 } as const;
/** The long cloth that lies rolled up under the edge of that gallery until the winch has pulled it loose: its middle along the front, half its width, how far in it hangs, its pole and its foot (over everybody's heads). It hangs where whoever turns the winch looks. */
export const BANNER = { s: 8.06, half: 0.72, o: GALLERY.broad + 0.17, top: L3 - 0.13, foot: 2.34 } as const;
/** The three doors on the second floor (turned as their parts are; the middle of their space), and the hanging high up behind which the rock is open. */
export const DOORS = [{ turn: Math.PI / 2, x: CLEFT.east - 12.6, z: -3.3 }, { turn: Math.PI / 2, x: CLEFT.east - 12.6, z: 3.3 }, { turn: Math.PI, x: 5.85, z: CLEFT.north + 12.6 }] as const;
export const HATCH = { x: -4.62, half: 0.60, tall: 2.05, /** How pointed its arch is: on both sides of the wall the same. */ tip: 0.9 } as const;
/** The window through which one sees one's aircraft: its middle, its sill, half its width, its height; the bench before it. */
export const LOOKOUT = { x: -3.2, sill: 5.75, half: 0.62, high: 2.05, deep: 1.7, bench: 4.86 } as const;
/** The hearth in the rock under the gallery: its middle, half its width, its height, how deep. */
export const KITCHEN = { z: -3.3, half: 1.32, tall: 2.15, deep: 1.15 } as const;
export const GATE = { half: 1.35, tall: 3.0, deep: 2.0 } as const;

/** Benches: under the shelves beside the gate (from x to x, how deep), and high up on the gallery, turned to the arches (along the front from s to s, how far in). */
export const BENCH = { south: [1.80, 3.55], deep: 0.46, high: 0.44, top: [7.75, 8.85], o: 2.12 } as const;

// --- For whoever walks -----------------------------------------------------------------------------------------------------------
/** A fence nobody gets through, from x, z to x, z; it counts for whoever's feet are between these heights. `door`: it stands in the way as long as that door is shut (0 to 2; 3: the hanging). */
export interface Fence { a: readonly [number, number]; b: readonly [number, number]; low: number; high: number; door?: number }
const fences: Fence[] = [], line = (low: number, high: number, ...p: (readonly [number, number])[]): void => { for (let i = 1; i < p.length; i++) fences.push({ a: p[i - 1], b: p[i], low, high }); }, at = (s: number, o: number): [number, number] => { const p = front(s, 0, o); return [p[0], p[2]]; };
{
  const { east: E, north: N, south: S } = CLEFT, W: [number, number] = at(0, 0.12), NW: [number, number] = at(FRONT.long, 0.12), g = GATE.half;
  // Below: the gate, the front, the edge before the loom, the rock, the stair with the baskets that stand under it, the hole.
  line(-9, 2.6, [E, S], [g, S], [g, S + GATE.deep - 0.25], [-g, S + GATE.deep - 0.25], [-g, S], W, NW, [LOOM.left - 0.25, N], [LOOM.left - 0.25, LOOM.edge], [LOOM.right + 0.3, LOOM.edge], [LOOM.right + 0.3, N], [E - 0.3, N], [E - 0.3, S]); line(-9, 1.15, [STAIR1.x0, STAIR1.z0 + 0.12], [STAIR1.x0, 1.6], [E, 1.6]);
  line(-9, 2.6, [HOLE.x0, HOLE.z0], [HOLE.x1, HOLE.z0], [HOLE.x1, HOLE.z1], [HOLE.x0, HOLE.z1], [HOLE.x0, HOLE.z0]); line(-9, 2.6, [HOLE.x1, WINCH.z - 0.62], [WINCH.x + 0.28, WINCH.z - 0.62], [WINCH.x + 0.28, WINCH.z + 0.62], [HOLE.x1, WINCH.z + 0.62]);
  // The stairs: a rail on one side, the rock or the front on the other, each only for whoever is as high up as they are.
  for (let i = 0; i < 8; i++) { const a = STAIR1.z0 + 0.12 + (STAIR1.z1 - STAIR1.z0 - 0.12) * i / 8, b = STAIR1.z0 + 0.12 + (STAIR1.z1 - STAIR1.z0 - 0.12) * (i + 1) / 8, h = climb1((a + b) / 2); for (const x of [STAIR1.x0, STAIR1.x1 + 0.15]) line(h - 1.25, h + 1.55, [x, a], [x, b]); const s = STAIR2.s0 + (STAIR2.s1 - STAIR2.s0) * i / 8, t = STAIR2.s0 + (STAIR2.s1 - STAIR2.s0) * (i + 1) / 8, k = climb2((s + t) / 2); for (const o of [0.12, STAIR2.o]) line(k - 1.25, k + 1.55, at(s, o), at(t, o)); }
  // The gallery on the second floor.
  const lo = 3.5, hi = 6.6, G = GALLERY, R = at(STAIR2.s0, STAIR2.o), d = 0.85, far = 1.2; line(lo, hi, [G.west, N], [G.west, G.north], [R[0], G.north], R); line(lo, hi, at(STAIR2.s0, 0.12), W, [E, S], [E, 3.3 + d], [E + far, 3.3 + d]); line(lo, hi, [E + far, 3.3 - d], [E, 3.3 - d], [E, G.well[2]], [G.well[0], G.well[2]], [G.well[0], G.well[1]]);
  line(lo, hi, [STAIR1.x1 + 0.15, G.well[1]], [E, G.well[1]], [E, -3.3 + d], [E + far, -3.3 + d]); line(lo, hi, [E + far, -3.3 - d], [E, -3.3 - d], [E, N], [5.85 + d, N], [5.85 + d, N - far]); line(lo, hi, [5.85 - d, N - far], [5.85 - d, N], [G.west, N]); line(lo, hi, [LOOKOUT.x - 0.75, LOOKOUT.bench - 0.17], [LOOKOUT.x - 0.75, LOOKOUT.bench + 0.17], [LOOKOUT.x + 0.75, LOOKOUT.bench + 0.17], [LOOKOUT.x + 0.75, LOOKOUT.bench - 0.17]);
  // High up along the front, to the hanging.
  const top = 7.9; line(top, 99, at(STAIR2.s1, STAIR2.o), at(STAIR2.s1, G.broad), at(G.till, G.broad), at(G.till, G.top), at(FRONT.long - 0.05, G.top), [HATCH.x + HATCH.half, N], [HATCH.x + HATCH.half, N - 1.5]); line(top, 99, at(STAIR2.s1, 0), at(FRONT.long, 0), [HATCH.x - HATCH.half, N], [HATCH.x - HATCH.half, N - 1.5]);
  // What shuts a door as long as the room behind it is not there.
  fences.push({ a: [E, 3.3 - d], b: [E, 3.3 + d], low: lo, high: hi, door: 1 }, { a: [E, -3.3 - d], b: [E, -3.3 + d], low: lo, high: hi, door: 0 }, { a: [5.85 - d, N], b: [5.85 + d, N], low: lo, high: hi, door: 2 }, { a: [HATCH.x - HATCH.half, N], b: [HATCH.x + HATCH.half, N], low: top, high: 99, door: 3 });
}
export const FENCES: readonly Fence[] = fences;
{ const [a, b] = BENCH.south; line(-9, 2.6, [a, CLEFT.south - BENCH.deep], [b, CLEFT.south - BENCH.deep]); const p = at(BENCH.top[0], BENCH.o + 0.17), q = at(BENCH.top[1], BENCH.o + 0.17), r = at(BENCH.top[1], BENCH.o - 0.17), t = at(BENCH.top[0], BENCH.o - 0.17); line(7.9, 99, p, t, r, q); }
/** What stands about, round: x, z, how wide, between which heights. */
export const ROUNDS: readonly (readonly [number, number, number, number, number])[] = [[WINCH.x - 0.15, WINCH.z, 0.42, -9, 2.6], [3.98, -1.0, 0.14, -9, 2.6], [3.98, 1.9, 0.14, -9, 2.6], [3.98, 4.4, 0.14, -9, 2.6], [-4.75, -4.95, 0.42, -9, 2.6], [-4.62, -3.95, 0.30, -9, 2.6], [4.9, 3.2, 0.34, -9, 2.6], [4.85, 2.35, 0.32, -9, 2.6], [-6.95, 4.9, 0.40, -9, 2.6], [-6.25, 5.6, 0.40, -9, 2.6], [6.4, -5.15, 0.34, -9, 2.6], [6.6, 5.85, 0.30, 3.5, 6.6], [4.3, -5.3, 0.30, 3.5, 6.6]];
/** So far one keeps from all of it (m). */
const B = 0.3;
export function fenced(p: { x: number; z: number }, y: number, open: (door: number) => boolean): void {
  for (let n = 0; n < 4; n++) {
    let moved = 0; const push = (dx: number, dz: number, far: number, r: number): void => { if (far >= r) return; const k = (r - far) / (far || 1e-6); p.x += dx * k; p.z += dz * k; moved += r - far; };
    for (const f of FENCES) { if (y < f.low || y > f.high || f.door !== undefined && open(f.door)) continue; const ux = f.b[0] - f.a[0], uz = f.b[1] - f.a[1], t = clamp(((p.x - f.a[0]) * ux + (p.z - f.a[1]) * uz) / (ux * ux + uz * uz || 1), 0, 1), dx = p.x - f.a[0] - ux * t, dz = p.z - f.a[1] - uz * t; push(dx, dz, Math.hypot(dx, dz), B); }
    for (const [x, z, r, low, high] of ROUNDS) if (y >= low && y <= high) { const dx = p.x - x, dz = p.z - z; push(dx, dz, Math.hypot(dx, dz), r + B); } if (moved < 1e-5) return;
  }
}
/** The floor under somebody whose feet are at height y: the highest one that is no higher than a step above them. */
export function floorAt(x: number, z: number, y: number): number {
  const { east: E, north: N, south: S } = CLEFT, [s, o] = ofFront(x, z); let best = -Infinity; const try_ = (h: number): void => { if (h <= y + 1.05 && h > best) best = h; };
  const hole = x > HOLE.x0 && x < HOLE.x1 && z > HOLE.z0 && z < HOLE.z1, slot = z < LOOM.edge && x > LOOM.left - 0.25 && x < LOOM.right + 0.3; if (!hole && !slot && o > -0.1 && x < E + 0.1 && z > N - 0.1 && (z < S + 0.1 || Math.abs(x) < GATE.half && z < S + GATE.deep + 0.1)) try_(L1);
  if (x > STAIR1.x0 - 0.05 && x < E && z < STAIR1.z0 && z > STAIR1.z1) try_(climb1(z));
  const east = x > GALLERY.west - 0.05 && x < E + 0.1 && z > N - 0.1 && z < S + 0.1 && !(x > GALLERY.well[0] && z > GALLERY.well[1] && z < GALLERY.well[2]), south = z > GALLERY.north - 0.05 && z < S + 0.1 && o > -0.1 && x < E; if (east || south || x > E - 0.1 && x < E + 1.4 && (Math.abs(z - 3.3) < 0.95 || Math.abs(z + 3.3) < 0.95) || z < N + 0.1 && z > N - 1.4 && Math.abs(x - 5.85) < 0.95) try_(L2);
  if (o > -0.1 && o < STAIR2.o + 0.1 && s > STAIR2.s0 && s < STAIR2.s1) try_(climb2(s)); if (o > -0.1 && o < (s < GALLERY.till ? GALLERY.broad : GALLERY.top) + 0.1 && s >= STAIR2.s1 && z > N - 0.1 || z < N + 0.1 && z > N - 1.8 && Math.abs(x - HATCH.x) < HATCH.half + 0.1) try_(L3);
  return best;
}
