// The ship that stands in the salt: where it lies, what keeps a walker out of its walls and on its decks, how dark it is in
// there and what has been left. There is one of its kind, but each has lost other planks and lies differently.
import { heading, out } from "./couriers";
import { crustOf } from "./ship-crust";
import { deckAt, FALLEN, FORE, half, holesOf, MAIN, mastAt, MIZZEN, poopAt, shipForm, smooth, stemAt, sternAt, SUNK, topAt, YARDS } from "./ship-form";
import { explore, over, type Floor, type Ship } from "./ship-ground";
import { hull, lies, type Half } from "./giant-ground";
import { ways } from "./giant";
import { WIND } from "./dunes";
import { rand2 } from "./noise";
import type { Find, FindKind, Place } from "./places";

export interface ShipPlace extends Place { ship: Ship & { ground(): readonly Floor[]; /** The same in small steps, long before anybody comes near. */ ready(): Generator<void | undefined, void> } }
export const isShip = (p: Place): p is ShipPlace => p.kind === "ship";
/** Nothing of it lies farther from its middle (m). */
export const REACH = 48;

const { atan2, cos, hypot, max, min, sin } = Math;
/** What a floor may be higher than one's feet and still be the one one steps on (m). */
const UP = 0.75;

/** In small steps. */
export function* raiseShip(i: number, j: number, x: number, z: number, layout: number, sand: (x: number, z: number) => number): Generator<undefined, ShipPlace | null> {
  const d = (n: number): number => rand2(i, j, 660 + n), form = shipForm(d(4)), level = sand(x, z), mirror = d(0) < 0.5;
  // The wind that has piled up the salt comes over its left side, or over its right one if it lies there as in a mirror: more or less.
  const blown = atan2(WIND.x, -WIND.z), way = Math.PI / 2 + (d(1) - 0.5) * 0.9, turn = blown - (mirror ? -way : way), seat = { x, z, turn, mirror };
  yield;
  // It leans away from it, and its bow stands a little high.
  const holes = holesOf(form), h: Half = { stern: false, s0: 32, o: [0, level + SUNK, 0], ...ways(0, 0.014 + 0.012 * d(2), 0.062 + 0.026 * d(3)), holes };
  yield;
  const crust = yield* crustOf(h, form.seed, level), ship: Ship = { form, h, holes, crust, level };
  yield;
  const c = cos(turn), n = sin(turn), side = mirror ? -1 : 1, own = (wx: number, wz: number): [number, number] => [(c * (wx - x) + n * (wz - z)) * side, c * (wz - z) - n * (wx - x)];
  let known: readonly Floor[] | null = null, work: ReturnType<typeof explore> | null = null;
  const ground = (): readonly Floor[] => { while (!known) { const r = (work ??= explore(ship)).next(); if (r.done) known = r.value; } return known; };
  /** The floor somebody stands on whose feet are at a height: the one nearest to them that is no more than a step above. Without a height: the one that leads in from the salt. */
  const on = (u: number, v: number, y: number | undefined): Floor | null => {
    const all = ground();
    if (y === undefined) return all[0];
    let best: Floor | null = null, least = Infinity;
    // (One on which nobody can stand there counts only if there is no other.)
    for (const f of all) { const at = f.high.read(u, v), off = Math.abs(at - y) + (f.out.read(u, v) < 0.2 ? 0 : 3); if (at <= y + UP && off < least) { least = off; best = f; } }
    return best;
  };
  const read = (wx: number, wz: number, y: number | undefined, what: "high" | "day" | "deep"): number => { if (hypot(wx - x, wz - z) > REACH) return NaN; const [a, b] = own(wx, wz); return on(b, a, y)?.[what].read(b, a) ?? NaN; };
  const place: ShipPlace = {
    kind: "ship", i, j, x, z, turn, mirror, seed: form.seed, layout, craft: "heron", age: 0.9, finds: [], heaps: [], mound: () => 0,
    ship: { ...ship, ground, *ready() { while (!known) { const r = (work ??= explore(ship)).next(); if (r.done) known = r.value; else yield; } } },
    solid(at, y) {
      if (hypot(at.x - x, at.z - z) > REACH) return;
      let [a, b] = own(at.x, at.z);
      const was = [a, b], all = ground();
      /** Metres to where one can stand on any floor that is there at this height. */
      const far = (u: number, v: number): number => { let least = Infinity; for (const f of all) { const high = f.high.read(u, v); if (Math.abs(high - y) < 0.9) { const o = f.out.read(u, v); if (o < least) least = o; } } return least; };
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
    floor(wx, wz, y) { const at = read(wx, wz, y, "high"); return at === at ? at : -Infinity; },
    dark(wx, wz, y) { const day = read(wx, wz, y, "day"); return day === day ? smooth(0.80, 0.16, day) : 0; },
    shelter(wx, wz, y) { const deep = read(wx, wz, y, "deep"); return deep === deep ? smooth(1.2, 6, deep) : 0; },
    // (Out on the level salt it is as everywhere else there.)
    firm(wx, wz, y) { return read(wx, wz, y, "high") > level + 0.05 ? 1 : 0; },
  };
  // Three to five things: the rare one, if it is there, behind the wall before the bow, where it is dark and the salt has grown for longest.
  const spots: [FindKind, "hold" | "deck" | "poop", number, number, number, number, number, number][] = [["cargo", "hold", 30.3, 4.35, 0.20, 0.5, 0.05, 0.9], ["part", "deck", 9.9, 1.3, 0.13, 1.2, 0, 0.85], ["rare", "hold", 8.2, 0.35, 0.075, 0.4, 0, 0.6], ["cargo", "deck", 59.3, -2.7, 0.20, 0.35, 0.03, 0.75], ["part", "poop", 60.6, 1.9, 0.13, 0.7, 0, 0.6]];
  spots.forEach(([kind, where, s, across, lift, face, tilt, often], k) => {
    if (d(30 + k) >= often && !(k > 2 && place.finds.length + spots.length - k <= 3)) return;
    const f = where === "deck" ? deckAt : where === "poop" ? poopAt : (): number => -SUNK, [X, Y, Z] = lies(h, s, across, f(s, across)), w = out(seat, X, Z), y = where === "hold" ? level + form.drift(...(hull(h, X, level + 0.4, Z).slice(0, 2) as [number, number])) : over(ship, X, Z, f)[0];
    void Y;
    place.finds.push({ ...w, y: y + lift, kind, turn: heading(seat, face), tilt: mirror ? -tilt : tilt } satisfies Find);
  });
  let stone: ReturnType<typeof stoneOf> | null = null;
  place.stone = (wx, wy, wz) => (stone ??= stoneOf(h))(...own(wx, wz), wy);
  return place;
}

/** Metres to what is solid of it, less than 0 in it, for whoever flies: its hull as if it were closed, its masts and yards. (Its ropes give way.) In its own space. */
function stoneOf(h: Half): (a: number, b: number, y: number) => number {
  const rods: [number, number, number, number, number, number, number][] = [], rod = (a: readonly number[], b: readonly number[], r: number): void => { rods.push([...lies(h, a[2], a[0], a[1]), ...lies(h, b[2], b[0], b[1]), r]); };
  for (const m of [MAIN, MIZZEN, FORE]) rod(mastAt(m, 3), mastAt(m, m.top), m.r * 0.9);
  for (const q of YARDS) rod(q.low, q.high, q.r + 0.15);
  rod(...FALLEN, 0.4);
  return (a, b, y) => {
    let least = 1e9;
    for (const [ax, ay, az, bx, by, bz, r] of rods) { const ex = bx - ax, ey = by - ay, ez = bz - az, px = a - ax, py = y - ay, pz = b - az, t = max(0, min(1, (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez))); least = min(least, hypot(px - ex * t, py - ey * t, pz - ez * t) - r); }
    const [s, x, q] = hull(h, a, y, b), up = max(-3, min(q, topAt(max(1, min(63, s))))), from = stemAt(up), to = sternAt(up), t = max(from + 0.3, min(to - 0.1, s)), ends = max(from - s, s - to), off = Math.abs(x) - half(t, up), over_ = q - topAt(t);
    // (Its sides are steep but not upright, and run together at the bow: what is asked for there is a little less than it is.)
    const side = off * (off > 0 ? 0.92 : 1), flat = s > from && s < to ? side : hypot(max(0, side), ends), hullOff = over_ > 0 ? hypot(max(0, flat), over_) : max(flat, over_, s > from && s < to ? ends : -1e9);
    return min(least, hullOff);
  };
}

