// The way up to a haven for somebody on foot: whoever has crashed just before it can run there and climb. One for each haven that
// one can walk up to, always at the same place: a ladder of rope or of iron from the rim of a table of rock, a stair of planks beside a
// table on stilts or a quay, a basket on a winch down to the bottom of a gorge. Plain numbers; what is drawn (render/havens/ladder.ts) and what
// of it stops anybody are worked out from them.
//
// Each has a space of its own: u to the right as one looks up to the table from outside, y up from the table's top, r out from the middle of the table.
import { height, WIND } from "./dunes";
import { seekFront } from "./facing";
import { nearStilts, standsBy, type Haven } from "./havens";
import { floorAt } from "./lands";
import { BAYS } from "./lighthouse";
import { PIERS } from "./forge";
import { rand2 } from "./noise";
import { drifted, nearest, reach, type Near } from "./rocks";
import { Shapes, type Solid } from "./shapes";
import { CORNERS } from "./stilts";

/** Rope with rungs of wood; two rails of iron with rungs, stayed against what carries the table; a steep stair of planks to and fro; a basket. */
export type LadderKind = "rope" | "iron" | "stair" | "basket";
/** u, y, r in the space of the ladder. */
export type Spot = readonly [number, number, number];
/** A flight of steps between two landings, and a landing: its middle, half its size along u and r. */
export interface Flight { a: Spot; b: Spot; wide: number }
export interface Rest { at: Spot; hu: number; hr: number; /** Where its posts stand: u, r and the ground there. */ posts: readonly Spot[] }
export interface Ladder {
  kind: LadderKind;
  /** Its foot: where one stands who holds on to it. */
  x: number; z: number; y: number;
  /** Where one stands on the table once one is up. */
  top: { x: number; y: number; z: number };
  /** Where one looks who holds on to it: like the heading of an aircraft. */
  turn: number;
  /** The direction in which it lies from the middle of the table (radians, from x towards z). */
  way: number;
  /** Where its ropes or rails run, from the rim down: height and how far out; for a basket only its two ends. */
  line: readonly (readonly [number, number])[];
  flights: readonly Flight[]; rests: readonly Rest[];
  /** The pole with a rag and a lamp beside its foot. */
  sign: Spot;
}

const TAU = Math.PI * 2, clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const off = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** Half the width of every table that is not rock (m). */
const RIM = 34;
/** On which side the masts and the fire of a table stand, and where on it (see render/rocks/marks.ts): so far from each one steps onto the table at least (m). */
const LEE = Math.atan2(WIND.z, WIND.x), MASTS = [[-1.25, 28.6, 1.7], [-0.68, 28.6, 1.7], [0.16, 28.6, 1.7], [0.74, 28.6, 1.7], [1.32, 28.6, 1.7], [0, 25.5, 3.4]] as const;
const taken = (h: Haven, x: number, z: number): boolean => MASTS.some(([a, r, room]) => Math.hypot(h.x + Math.cos(LEE + a) * r - x, h.z + Math.sin(LEE + a) * r - z) < room);
/** From the space of the ladder into the world. */
export function placeOf(h: Haven, way: number, [u, y, r]: Spot): { x: number; y: number; z: number } { const c = Math.cos(way), s = Math.sin(way); return { x: h.x + c * r + s * u, y: h.table.top + y, z: h.z + s * r - c * u }; }

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
/** The ground somebody walks on there, with what is blown up against the table itself. */
export const footing = (h: Haven, x: number, z: number): number => drifted(x, z, height(x, z), [h.table]);
/** How far rock or something that has been built is from the chest of somebody who stands there (m, up to 60). */
export function clearance(h: Haven, x: number, y: number, z: number): number { nearest(x, y + 1, z, near, [h.table]); near.d = Math.min(near.d, 60); return nearStilts(x, y + 1, z, near).d; }

// --- Finding the place ------------------------------------------------------------------------------------------------
/** Ways that lead to its foot: so many, spread out over this angle to both sides of straight up to it, and so far (m). Steps between places that are looked at. */
const WAYS = 7, SPREAD = 1.3, FAR = 64, STEP = 4;
/** Steeper than this nobody walks up on sand, and steeper than that one slides, whichever way one wants to go; where the ground falls by more than this in a metre one does not go on (see walker.ts and edges.ts). */
const STEEP = 0.5, SLIDES = 0.6, DROP = 2;
/** How much one knows of a place for a ladder: how many of the ways to its foot are open, and how bad it is on the whole. */
interface Found { made: Ladder; bad: number }

/** Along how many of the ways one gets to its foot. */
function* open(h: Haven, l: Ladder): Generator<undefined, number> {
  let many = 0;
  for (let k = 0; k < WAYS; k++) {
    const a = l.way + (k / (WAYS - 1) * 2 - 1) * SPREAD, c = Math.cos(a), s = Math.sin(a); let before = l.y, free = true;
    for (let d = STEP; d <= FAR && free; d += STEP) {
      const x = l.x + c * d, z = l.z + s * d, y = footing(h, x, z);
      // (Whoever comes walks from there to here: down is easy, up is not.)
      const up = (before - y) / STEP, side = (footing(h, x - s * 1.5, z + c * 1.5) - footing(h, x + s * 1.5, z - c * 1.5)) / 3;
      free = up < STEEP && (up < 0 ? Math.abs(side) : Math.hypot(up, side)) < SLIDES && -up < DROP && floorAt(x, z, y) !== "sea" && clearance(h, x, y, z) > 1.2;
      before = y;
    }
    if (free) many++;
    yield;
  }
  return many;
}
/** All that is asked of the foot itself. */
function stands(h: Haven, l: Ladder): boolean {
  const e = 1.2, y = (dx: number, dz: number): number => footing(h, l.x + dx, l.z + dz), slope = Math.hypot(y(e, 0) - y(-e, 0), y(0, e) - y(0, -e)) / (2 * e);
  return slope < STEEP && floorAt(l.x, l.z, l.y) !== "sea" && clearance(h, l.x, l.y, l.z) > 0.72;
}

/** Looks for the best place for one, a little at a time. Null: nobody can walk up to this haven. */
export function* seekLadder(h: Haven): Generator<undefined, Ladder | null> {
  // (A stack at sea: whoever could run there would have to swim.)
  if (h.sea) return null;
  const face = h.land ? h.wall : (yield* seekFront(h)).face, wall = Math.atan2(-Math.cos(face), Math.sin(face)), d = (n: number): number => rand2(h.i * 7 + n, h.j, 971);
  const make = h.land === "canyon" ? basket : h.land === "salt" || h.land === "coast" ? stair : h.land === "black" || h.temper === "cold" ? iron : rope;
  // Where on the rim there can be one: between two posts, before a pier; on rock anywhere.
  const ways = h.land === "salt" ? Array.from({ length: CORNERS }, (_, k) => face + (k + 0.5) / CORNERS * TAU) : h.land === "coast" ? Array.from({ length: BAYS }, (_, k) => face + k / BAYS * TAU) : h.land === "black" ? Array.from({ length: PIERS.many }, (_, k) => face + (k + 0.5) / PIERS.many * TAU) : Array.from({ length: 48 }, (_, k) => (k + d(0)) / 48 * TAU);
  const list: Found[] = [];
  for (const way of ways) {
    const from = off(way, wall);
    // Not beside the bridge, nor on the side from which aircraft come and to which they go: in a gorge that is along it, elsewhere away from the wall.
    if (h.land === "canyon" ? from < 2.35 : from < 0.6 || from > 2.25) continue;
    const made = make(h, way, d(1) < 0.5 ? 1 : -1);
    yield;
    if (!made || taken(h, made.top.x, made.top.z) || !stands(h, made)) continue;
    // The shorter the better; and rather where the masts stand anyway.
    list.push({ made, bad: (h.table.top - made.y) * 0.05 + (h.land === "canyon" && off(way, LEE) < 1.4 ? 0 : 0.6) + 0.5 * Math.abs(from - 1.4) });
  }
  list.sort((a, b) => a.bad - b.bad);
  let best: Found | null = null;
  for (const it of list) {
    if (best && it.bad >= best.bad) break;
    // (Where the sand is steep all round the one that is easiest to get to; but one can always get there from somewhere.)
    const many = yield* open(h, it.made); if (many < 2) continue;
    const bad = it.bad + (WAYS - many) * (many < WAYS - 2 ? 2.5 : 0.8); if (!best || bad < best.bad) best = { made: it.made, bad };
  }
  return best?.made ?? null;
}
const known = new WeakMap<Haven, Ladder | null>();
/** Works on it in small steps, if it is not known yet. */
export function* ladderAhead(h: Haven): Generator<undefined, Ladder | null> { let l = known.get(h); if (l === undefined) { known.set(h, l = yield* seekLadder(h)); if (l) build(h, l); } return l; }
/** From now on it stands there, for whoever flies or walks against it. */
function build(h: Haven, l: Ladder): void {
  const solid = solidOf(l), c = Math.cos(l.way), s = Math.sin(l.way); if (!solid) return;
  standsBy(h, (x, y, z, out) => { const dx = x - h.x, dz = z - h.z, hit = solid(s * dx - c * dz, y - h.table.top, c * dx + s * dz, out.d); if (hit) { out.d = hit.d; out.nx = s * hit.nx + c * hit.nz; out.ny = hit.ny; out.nz = s * hit.nz - c * hit.nx; out.rock = null; } });
}
/** The ladder of a haven, or null where nobody can walk up to one. At once; it costs next to nothing once the haven has been built (see render/havens). */
export function ladderOf(h: Haven): Ladder | null { const work = ladderAhead(h); for (;;) { const r = work.next(); if (r.done) return r.value; } }

// --- The four kinds ---------------------------------------------------------------------------------------------------
/** Puts one together from where its foot is, in its own space. `up`: where one steps onto the table. */
function finish(h: Haven, kind: LadderKind, way: number, foot: Spot, up: Spot, sign: Spot, o: Partial<Ladder> = {}): Ladder {
  const f = placeOf(h, way, foot), t = placeOf(h, way, up), s = placeOf(h, way, sign);
  return { kind, x: f.x, z: f.z, y: footing(h, f.x, f.z), top: { x: t.x, y: h.table.top, z: t.z }, turn: Math.atan2(-Math.cos(way), Math.sin(way)), way, line: [], flights: [], rests: [], sign: [sign[0], footing(h, s.x, s.z) - h.table.top, sign[2]], ...o };
}
/** How high the ground lies at a place of its space, from the table's top. */
const under = (h: Haven, way: number, u: number, r: number): number => { const p = placeOf(h, way, [u, 0, r]); return footing(h, p.x, p.z) - h.table.top; };

/** So far from the rock ropes and rails hang at least (m); and somebody who holds on to them stands so far before them. */
const AWAY = 0.34, HOLDS = 0.62;
/** Down from the rim, straight as long as nothing is in the way, and where the foot of the rock stands out over that. Null: it does not get to the ground. */
function hang(h: Haven, way: number, rim: number): [number, number][] | null {
  const k = h.table, tall = k.top - k.foot, rock = (y: number): number => { if (h.land) return 0; let r = 0; for (const a of [-0.018, 0, 0.018]) r = Math.max(r, reach(k, way + a, clamp((y + tall) / tall, 0, 1))); return r; };
  let r = rim; const line: [number, number][] = [[0.1, r]];
  for (let y = -0.5; y > -tall - 4; y -= 0.5) {
    const low = under(h, way, 0, r + 0.05); r = Math.max(r, rock(y) + AWAY);
    if (y <= low) { line.push([low, r]); return line; }
    line.push([y, r]);
  }
  return null;
}
/** The farthest the rim of a table of rock stands out over a ladder there (m). */
function rimOf(h: Haven, way: number): number { if (h.land) return RIM; let r = 0; for (const a of [-0.02, 0, 0.02]) for (let u = 0.72; u < 0.985; u += 0.03) r = Math.max(r, reach(h.table, way + a, u)); return r; }
function rope(h: Haven, way: number, side: number): Ladder | null {
  const line = hang(h, way, rimOf(h, way) + AWAY); if (!line) return null;
  const [, r] = line[line.length - 1]; return finish(h, "rope", way, [0, 0, r + HOLDS], [0, 0, 29.6], [side * 1.7, 0, r + 1.1], { line });
}
function iron(h: Haven, way: number, side: number): Ladder | null { const l = rope(h, way, side); return l && { ...l, kind: "iron" }; }

/** A flight goes so far (m) and climbs about so high; it is so wide. Each lies so much nearer to the table than the one below it. */
const RUN = 7.0, RISE = 6.4, STAIR = 1.0, NEARER = 1.12, TOPMOST = 35.0;
/** The ground under its posts may lie so much lower than at its foot (m). */
const UNEVEN = 3.5;
/** To and fro between two rows of landings on posts, beside a table that stands on stilts or arches; so far out that nothing of it is under its rim. */
function stair(h: Haven, way: number, side: number): Ladder | null {
  // How high the first step lies is only known when it is known how many flights there are, and with them how far out it is.
  let n = 0, low = 0, far = 0, first = 1;
  for (const many of [2, 3, 4, 5]) { far = TOPMOST + NEARER * (many - 1); first = many % 2 ? side : -side; low = under(h, way, -first * RUN / 2, far); if (-low < many * (RISE + 0.7)) { n = many; break; } }
  if (!n || low > -4) return null;
  const at = (k: number): number => TOPMOST + NEARER * (n - 1 - k), dir = (k: number): number => k % 2 ? -first : first, up = (k: number): number => low + (0.02 - low) * k / n, flights: Flight[] = [], rests: Rest[] = [];
  for (let k = 0; k < n; k++) {
    flights.push({ a: [-dir(k) * RUN / 2, up(k), at(k)], b: [dir(k) * RUN / 2, up(k + 1), at(k)], wide: STAIR });
    // The last landing leads on to the table.
    const last = k === n - 1, r0 = last ? RIM - 0.3 : at(k + 1) - STAIR / 2 - 0.06, r1 = at(k) + STAIR / 2 + 0.06, u = dir(k) * (RUN / 2 + 0.72), posts: Spot[] = [];
    for (const [pu, pr] of last ? [[u + dir(k) * 0.62, r1 - 0.12]] : [[u + dir(k) * 0.62, r1 - 0.12], [u + dir(k) * 0.62, r0 + 0.12], [u - dir(k) * 0.55, r1 - 0.12]]) { const y = under(h, way, pu, pr); if (y < low - UNEVEN) return null; posts.push([pu, y, pr]); }
    rests.push({ at: [u, up(k + 1), (r0 + r1) / 2], hu: 0.76, hr: (r1 - r0) / 2, posts });
  }
  const f = flights[0]; return finish(h, "stair", way, [f.a[0] - first * 0.95, 0, f.a[2] + 0.15], [rests[n - 1].at[0], 0, 30.4], [f.a[0] - first * 1.9, 0, f.a[2] + 0.95], { flights, rests });
}

/** How far its boom stands out over the rim, and how deep a basket goes down at least and at most (m). */
const BOOM = 2.7, DEEP = [22, 170] as const;
/** Down to the bottom of a gorge, past the wall over which the table hangs. */
function basket(h: Haven, way: number, side: number): Ladder | null {
  const r = RIM + BOOM, low = under(h, way, 0, r); if (-low < DEEP[0] || -low > DEEP[1]) return null;
  // Nothing may stand out from the wall into its way.
  for (let y = -3; y > low + 2; y -= 4) { const p = placeOf(h, way, [0, y, r]); if (under(h, way, 0, r) > y || clearance(h, p.x, p.y - 1, p.z) < 2.2) return null; }
  return finish(h, "basket", way, [0, 0, r + 1.5], [0, 0, 30.2], [side * 1.9, 0, r + 0.7], { line: [[0.1, r], [low, r]] });
}

// --- What of it stops anybody -----------------------------------------------------------------------------------------
const walls = new WeakMap<Ladder, Solid>();
/** What of a stair one can run into, in its own space (u, y, r); ropes, rungs and thin iron give way. Null if there is nothing. */
export function solidOf(l: Ladder): Solid | null {
  if (l.kind !== "stair") return null;
  let out = walls.get(l);
  if (!out) {
    const all = new Shapes();
    for (const { a, b, wide } of l.flights) { const du = b[0] - a[0], run = Math.abs(du); all.block((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.15, a[2], wide / 2, 0.15, run / 2, Math.atan2(du, 0), 0, (b[1] - a[1]) / run); }
    for (const { at, hu, hr, posts } of l.rests) { all.block(at[0], at[1] - 0.12, at[2], hu, 0.12, hr, 0); for (const p of posts) all.beam(p[0], p[1], p[2], p[0], at[1], p[2], 0.11); }
    const far = l.flights[0].a[2] + 1, low = l.flights[0].a[1];
    walls.set(l, out = all.solid((u, y, r) => Math.max(Math.abs(u) - RUN / 2 - 1.6, r - far, RIM - 0.4 - r, y - 0.2, low - 3 - y)));
  }
  return out;
}
