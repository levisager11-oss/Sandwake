// The cave behind the waterfall: what keeps a walker on the ledge and out of the rock, how dark it is in there and what has been left.
// Where the falls are and how the ground lies there is told in falls-site.ts, the rock behind the water in falls-form.ts.
import type { Cave, CavePlace, Store, StoreKind } from "./caves";
import { between } from "./cave-ground";
import { heading, out } from "./couriers";
import { bankAt, FACE, fallAhead, FALLS, LEDGE, ownOf, type Fall } from "./falls-site";
import { fallsForm, HALL, ROOM, SANDY } from "./falls-form";
import { explore, type FallsGround } from "./falls-ground";
import { FLOOR } from "./lands";
import { rand2 } from "./noise";
import type { Find, FindKind, Place } from "./places";
import { late, rest } from "./steps";

/** Things that stand against a wall or in the middle: where, with its back to which way, how wide (m). */
export interface Piece { x: number; z: number; turn: number; r: number }
export interface FallsPlace extends Omit<CavePlace, "kind"> { kind: "falls"; fall: Fall; /** What one stands on, over the ledge, at a place in its own space. */ tread(x: number, z: number): number; /** A basin somebody has cut, into which water runs; the table with what people have left; the place of the fire. */ basin: Piece; table: Piece; fire: Piece }
export const isFalls = (p: Place): p is FallsPlace => p.kind === "falls";
/** Nothing of it that one walks on or that stops one lies farther from its zero (m); and above this nobody is in it. */
export const REACH = 40, OVER = 15;
/** How high the table is. */
export const TABLE = 0.60;

/** What stands along the walls of the hall and of the small room: in which direction from their middle. */
const STORES: readonly (readonly [StoreKind, 0 | 1, number])[] = [["rack", 0, 0.10], ["tall", 0, 0.46], ["round", 0, -0.20], ["small", 0, -0.33], ["carpet", 0, -0.72], ["tall", 0, 1.80], ["crate", 0, 3.86], ["broken", 0, 3.50], ["round", 1, 0.35], ["small", 1, 2.55]];
const DEEP: Readonly<Record<StoreKind, number>> = { rack: 0.30, tall: 0.24, round: 0.25, small: 0.15, broken: 0.22, carpet: 0.20, crate: 0.30 };
const BULK: Readonly<Record<StoreKind, readonly (readonly [number, number, number])[]>> = { rack: [[-0.55, 0, 0.26], [0, 0, 0.28], [0.55, 0, 0.26]], tall: [[0, 0, 0.18]], round: [[0, 0, 0.20]], small: [], broken: [], carpet: [[-0.45, 0, 0.12], [0.45, 0, 0.12]], crate: [[-0.16, 0, 0.24], [0.16, 0, 0.24]] };

const KEPT = 2, worked: (() => void)[] = [];

/** The waterfall whose cave lies in a square of the net of places, if there is one. In small steps. */
export function* fallOf(i: number, j: number, net: number): Generator<undefined, Fall | null> {
  const x0 = (i + (j & 1) * 0.5) * net, z0 = j * net, room = REACH + 12;
  for (let a = Math.floor(x0 / FALLS); a <= Math.floor((x0 + net) / FALLS); a++) for (let b = Math.floor(z0 / FALLS); b <= Math.floor((z0 + net) / FALLS); b++) { const f = yield* fallAhead(a, b); if (f && f.x > x0 + room && f.x < x0 + net - room && f.z > z0 + room && f.z < z0 + net - room) return f; }
  return null;
}

/** In small steps. All that takes long is only worked out when somebody comes near (see `cave.ready`). */
export function* raiseFalls(i: number, j: number, fall: Fall): Generator<undefined, FallsPlace> {
  const d = (n: number): number => rand2(i, j, 1040 + n), { x, z, turn, c, s, side } = fall, mirror = side < 0, seat = { x, z, turn, mirror }, form = fallsForm(d(0)), level = FLOOR + LEDGE, base = (): number => level;
  yield* rest();
  let ox = 0, oz = 0;
  const come = (wx: number, wz: number): void => { ox = (c * (wx - x) + s * (wz - z)) * side; oz = c * (wz - z) - s * (wx - x); };
  /** Against the wall, wherever that is in a direction from the middle of a room. */
  const against = (rx: number, rz: number, far: number, way: number, deep: number, heights: readonly number[]): Piece => {
    const dx = Math.cos(way), dz = Math.sin(way); let r = 0.6;
    while (r < far + 2 && Math.min(...heights.map((y) => form.rock(rx + dx * r, y, rz + dz * r))) > deep + 0.05) r += 0.04;
    return { x: rx + dx * r, z: rz + dz * r, turn: Math.atan2(dx, -dz), r: deep };
  };
  const basin = { ...against(HALL[0], HALL[1], HALL[2], 3.02, 0.50, [0.4, 0.8]), r: 0.66 };
  yield* rest();
  const table = { ...against(ROOM[0], ROOM[1], ROOM[2], 1.50, 0.30, [0.4, 0.9]), r: 0.4 }, fire: Piece = { x: HALL[0] + 1.7, z: HALL[1] - 1.0, turn: d(1) * 6, r: 0.62 };
  yield* rest();
  const found: Store[] = [];
  const stand = (): boolean => {
    if (found.length === STORES.length) return false;
    const [kind, room, way] = STORES[found.length], [rx, rz, far] = form.rooms[room], p = against(rx, rz, far, way + 0.08 * (d(60 + found.length) - 0.5), DEEP[kind], [0.45, 0.95]);
    return found.push({ kind, x: p.x, z: p.z, turn: p.turn, dice: d(40 + found.length) }) > 0;
  };
  const bulk = (): (readonly [number, number, number])[] => {
    const all: (readonly [number, number, number])[] = [[basin.x, basin.z, basin.r], [fire.x, fire.z, fire.r]];
    for (const u of [-0.7, -0.25, 0.25, 0.7]) all.push([table.x + Math.cos(table.turn) * u, table.z + Math.sin(table.turn) * u, 0.30]);
    for (const { kind, x: a, z: b, turn: t } of found) for (const [u, v, r] of BULK[kind]) all.push([a + Math.cos(t) * u - Math.sin(t) * v, b + Math.sin(t) * u + Math.cos(t) * v, r]);
    return all;
  };
  const under = (wx: number, wz: number): number => bankAt(fall, wx, wz);

  let known: FallsGround | null = null, work: Generator<void, FallsGround> | null = null;
  const drop = (): void => { known = null; work = null; };
  function* begin(): Generator<void, FallsGround> { while (stand()) yield; return yield* explore(form, (a, b) => { const w = out(seat, a, b); return under(w.x, w.z) - level; }, d(3), bulk()); }
  const go = (): void => { const r = (work ??= begin()).next(); if (!r.done) return; known = r.value; if (worked.push(drop) > KEPT) worked.shift()!(); };
  const ground = (): FallsGround => { while (!known) go(); return known; };
  const cave: Cave = { form, get stores() { while (stand()) { /* all that are left */ } return found; }, base, own: (wx, wz) => { come(wx, wz); return { x: ox, z: oz }; }, ground, *ready() { while (!known) { go(); yield; } } };
  /** Whether somebody whose feet are so high is at the foot of the wall or in it, and not up on the plateau. (Whoever does not say: only where there is no rock overhead.) */
  const here = (wx: number, wz: number, y: number | undefined): boolean => { come(wx, wz); return Math.abs(ox) < 24.8 && Math.abs(oz) < 24.8 && (y === undefined ? oz < FACE - 5 : y < level + OVER); };
  const floor = (wx: number, wz: number, y?: number): number => here(wx, wz, y) ? between(ground().tread, ox, oz) + level : -Infinity;
  const place: FallsPlace = {
    kind: "falls", i, j, x, z, turn, mirror, seed: d(4), layout: 3, craft: "heron", age: 0.9, finds: [], heaps: [], mound: () => 0, fall, basin, table, fire, cave, floor, under, tread: (a, b) => between(ground().tread, a, b),
    solid(at, y) {
      if (!here(at.x, at.z, y)) return;
      const net = ground().out;
      let far = between(net, ox, oz);
      if (far <= 0) return;
      for (let k = 0; k < 6 && far > 0; k++) {
        const e = 0.2, dx = between(net, ox + e, oz) - between(net, ox - e, oz), dz = between(net, ox, oz + e) - between(net, ox, oz - e), l = Math.hypot(dx, dz);
        if (l < 1e-6) break;
        ox -= dx / l * (far + 0.004); oz -= dz / l * (far + 0.004); far = between(net, ox, oz);
      }
      const w = out(seat, ox, oz); at.x = w.x; at.z = w.z;
    },
    dark(wx, wz, y) { return here(wx, wz, y) ? between(ground().dark, ox, oz) : 0; },
    shelter(wx, wz, y) { if (!here(wx, wz, y)) return 0; const t = Math.min(1, Math.max(0, (between(ground().depth, ox, oz) - 1) / 6)); return t * t * (3 - 2 * t); },
    // (The ledge and the way in are bare rock; on the bank and in the hall there is sand.)
    firm(wx, wz, y) { return here(wx, wz, y) && oz < SANDY && between(ground().tread, ox, oz) + level > under(wx, wz) + 0.03 ? 1 : 0; },
    stone(wx, wy, wz) { return stoneAt(place, wx, wy, wz); },
  };
  // Three things at most: one with the stores, one in the open, and the rare one on the table where people have left what was dear to them.
  const spots: readonly [FindKind, number, number, number, number, number, number][] = [["rare", table.x + 0.28 * Math.cos(table.turn), table.z + 0.28 * Math.sin(table.turn), TABLE + 0.085, 0.5, 0, 0.7], ["cargo", HALL[0] - 3.6, HALL[1] - 3.3, 0.20, 0.5, 0.05, 0.85], ["part", HALL[0] + 4.3, HALL[1] + 2.2, 0.13, 1.1, 0, 0.8]];
  for (const [n, [kind, fx, fz, up, way, tilt, often]] of spots.entries()) {
    if (d(30 + n) >= often && !(n === 2 && !place.finds.length)) continue;
    const at = out(seat, fx, fz); let y = NaN;
    const find: Find = { ...at, kind, turn: heading(seat, way), tilt: mirror ? -tilt : tilt, get y() { return y === y ? y : y = level + between(ground().on, fx, fz) + up; }, set y(v) { y = v; } };
    place.finds.push(find);
    if (late()) yield* rest();
  }
  return place;
}
/** Half the width of the slab over which the water comes, how thick it is, and how far it stands out from the edge of the plateau (m, in the space of the fall). */
export const LIP = { half: 9, thick: 4.2, from: -17.2, to: -1 } as const;
/** Metres to what is solid of it for whoever flies: the rock at its foot, and the slab high over it. (The walls of the canyon tell the rest, see canyon.ts.) */
function stoneAt({ fall, cave }: FallsPlace, wx: number, wy: number, wz: number): number {
  const [x, z] = ownOf(fall, wx, wz), up = wy - FLOOR - LEDGE, top = fall.top - 0.6;
  let d = 60;
  if (Math.abs(x) < 25 && z > -26 && z < 8 && up < 17) d = cave.form.rock(x, up, Math.max(z, -25));
  const a = Math.abs(x) - LIP.half, b = Math.max(LIP.from - z, z - LIP.to), e = Math.max(wy - top, top - LIP.thick - wy);
  return Math.min(d, Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(e, 0)) + Math.min(0, Math.max(a, b, e)));
}
