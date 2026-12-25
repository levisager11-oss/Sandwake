// The observatory on the rim of the volcano: where it stands, what keeps a walker out of its walls and on its floors, how dark it is in
// there and what has been left. There is exactly one, always at the same place.
import { heading, out } from "./couriers";
import { angleOf, CEILING, clamp, CORNICE, deg, DOME, FOOT, HIGH, holesOf, HEARTH, HOUSE, houseAt, outer, RING, smooth, STEEP, TUBE, type Home } from "./observatory-form";
import { explore, fromTube, inHouse, type Floor } from "./observatory-ground";
import { BED, CASE, TABLE } from "./observatory-things";
import { hull, type Half } from "./giant-ground";
import { LOOKOUT } from "./lands";
import type { Find, FindKind, Place } from "./places";

export interface ObservatoryPlace extends Place { home: Home & { ground(): readonly Floor[]; /** The same in small steps, long before anybody comes near. */ ready(): Generator<void | undefined, void> } }
export const isObservatory = (p: Place): p is ObservatoryPlace => p.kind === "observatory";
/** Nothing of it lies farther from its middle (m). */
export const REACH = 38;

const { abs, cos, hypot, max, min, sin } = Math;
/** What a floor may be higher than one's feet and still be the one one steps on (m). */
const UP = 0.75;

/** Whether it stands in the square with this middle. */
export const standsIn = (mx: number, mz: number, side: number): boolean => abs(LOOKOUT.x - mx) <= side / 2 && abs(LOOKOUT.z - mz) <= side / 2;

/** In small steps. */
export function* raiseObservatory(i: number, j: number, ground: (x: number, z: number) => number): Generator<undefined, ObservatoryPlace> {
  const { x, z, turn } = LOOKOUT, seat = { x, z, turn, mirror: false }, level = ground(x, z), house = houseAt(level);
  yield;
  const holes = holesOf(level, house);
  yield;
  const tower: Half = { stern: false, s0: 0, o: [0, level, 0], a: [0, 0, 1], x: [1, 0, 0], y: [0, 1, 0], way: [0, 1], holes }, home: Home = { level, tower, house, holes };
  const c = cos(turn), n = sin(turn), own = (wx: number, wz: number): [number, number] => [c * (wx - x) + n * (wz - z), c * (wz - z) - n * (wx - x)];
  const land = (a: number, b: number): number => { const w = out(seat, a, b); return ground(w.x, w.z) - level; };
  let known: readonly Floor[] | null = null, work: ReturnType<typeof explore> | null = null;
  const floors = (): readonly Floor[] => { while (!known) { const r = (work ??= explore(home, land)).next(); if (r.done) known = r.value; } return known; };
  /** The floor somebody stands on whose feet are at a height: the one nearest to them that is no more than a step above. Without a height: the one that leads in from outside. */
  const on = (u: number, v: number, y: number | undefined): Floor | null => {
    const all = floors();
    if (y === undefined) return all[0];
    let best: Floor | null = null, least = Infinity;
    // (One on which nobody can stand there counts only if there is no other.)
    for (const f of all) { const at = f.high.read(u, v) + level, off = abs(at - y) + (f.out.read(u, v) < 0.2 ? 0 : 3); if (at <= y + UP && off < least) { least = off; best = f; } }
    return best;
  };
  const read = (wx: number, wz: number, y: number | undefined, what: "high" | "day" | "deep"): number => {
    if (hypot(wx - x, wz - z) > REACH) return NaN;
    const [a, b] = own(wx, wz), f = on(b, a, y);
    return f && (what !== "high" || f.built.read(b, a) > 0.5) ? f[what].read(b, a) : NaN;
  };
  const place: ObservatoryPlace = {
    kind: "observatory", i, j, x, z, turn, mirror: false, seed: 0.37, layout: 0, craft: "heron", age: 0.8, finds: [], heaps: [], mound: () => 0,
    home: { ...home, ground: floors, *ready() { while (!known) { const r = (work ??= explore(home, land)).next(); if (r.done) known = r.value; else yield; } } },
    solid(at, y) {
      if (hypot(at.x - x, at.z - z) > REACH) return;
      let [a, b] = own(at.x, at.z);
      const was = [a, b], all = floors();
      /** Metres to where one can stand on any floor that is there at this height. */
      const far = (u: number, v: number): number => { let least = Infinity; for (const f of all) { const high = f.high.read(u, v) + level; if (abs(high - y) < 0.9) { const o = f.out.read(u, v); if (o < least) least = o; } } return least; };
      for (let k = 0; k < 8; k++) {
        const o = far(b, a), e = 0.2;
        if (!(o > 0) || o === Infinity) break;
        const f = (u: number, v: number): number => { const q = far(u, v); return q === Infinity ? o + e : q; }, du = f(b + e, a) - f(b - e, a), dv = f(b, a + e) - f(b, a - e), l = hypot(du, dv);
        if (!(l > 1e-6)) break;
        b -= du / l * (o + 0.004); a -= dv / l * (o + 0.004);
      }
      if (hypot(a - was[0], b - was[1]) < 1e-9) return;
      const w = out(seat, a, b); at.x = w.x; at.z = w.z;
    },
    floor(wx, wz, y) { const at = read(wx, wz, y, "high"); return at === at ? at + level : -Infinity; },
    dark(wx, wz, y) { const day = read(wx, wz, y, "day"); return day === day ? smooth(0.80, 0.16, day) : 0; },
    // (Up under the half open dome, and in the house without its back wall, some of the storm gets in.)
    shelter(wx, wz, y) { const deep = read(wx, wz, y, "deep"); return deep === deep ? smooth(1.0, 5, deep) * ((y ?? 0) > level + HIGH - 1 || hypot(...own(wx, wz)) > 8 ? 0.8 : 1) : 0; },
    firm(wx, wz, y) { return read(wx, wz, y, "high") === read(wx, wz, y, "high") ? 1 : 0; },
  };
  // On the table under the orrery, under the stair, in the dome beside the telescope, on the bed of the house, and at the end of the gallery.
  const put = (kind: FindKind, a: number, b: number, y: number, face: number, tilt = 0): void => { place.finds.push({ ...out(seat, a, b), y: level + y, kind, turn: heading(seat, face), tilt } satisfies Find); };
  put("part", 0.62, 0.55, FOOT + TABLE.high + 0.13, 1.2);
  { const a = deg(149); put("cargo", sin(a) * 4.55, -cos(a) * 4.55, FOOT + 0.20, a + 0.15, 0.03); }
  put("rare", -0.95, 1.55, HIGH + 0.075, 0.4);
  { const at = inHouse(home, 0, 0); void at; const s = -0.6, u = 1.1, p = [house.o[0] + house.a[0] * s + house.x[0] * u, house.o[1] - level + house.a[1] * s + house.x[1] * u, house.o[2] + house.a[2] * s + house.x[2] * u]; put("cargo", p[0], p[2], p[1] + 0.21, 0.5, 0.05); }
  { const a = deg(232); put("part", sin(a) * 7.15, -cos(a) * 7.15, HIGH - 0.05 + 0.13, 2.1); }
  void BED; void CASE;
  place.stone = (wx, wy, wz) => { const [a, b] = own(wx, wz); return stoneAt(home, a, wy - level, b); };
  return place;
}

/** Metres to what is solid of it, less than 0 in it, for whoever flies: the tower and the dome as if they were closed, the end of the telescope, the house, its chimney. */
function stoneAt(h: Home, x: number, y: number, z: number): number {
  const r = hypot(x, z), low = clamp(y, -6, RING), side = r - (y > HIGH - 1.4 && z > 0 ? mix_(outer(low), 7.95, smooth(HIGH - 1.4, HIGH, y) * smooth(-0.35, -0.6, cos(angleOf(x, z)))) : y > CEILING ? CORNICE : outer(low));
  const tower = y > RING ? hypot(r, (y - RING) / STEEP) - DOME - 0.1 : side;
  const [s, u, v] = hull(h.house, x, y + h.level, z), ds = abs(s) - HOUSE.z - HOUSE.wall, du = abs(u) - HOUSE.x - HOUSE.wall, dv = v - HOUSE.high - (HOUSE.ridge - HOUSE.high) * clamp(1 - abs(u) / HOUSE.x, 0, 1);
  const box = hypot(max(0, ds), max(0, du), max(0, dv)) + min(0, max(ds, du, dv)), stack = hypot(max(0, abs(x - HEARTH.x) - 0.5), max(0, abs(z - HEARTH.z) - 0.5), max(0, y - HEARTH.high)) - 0.05;
  return min(tower, box, stack, y > TUBE.y ? fromTube(x, y, z) - TUBE.wide : 1e9);
}
const mix_ = (a: number, b: number, t: number): number => a + (b - a) * t;
