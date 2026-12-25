// Puts the ship in the salt together: three times, as it is seen from kilometres away, from the air and by whoever stands on
// it, and for the last everything there is inside.
import { heading, out } from "../../world/couriers";
import { hull } from "../../world/giant-ground";
import { daylight, deckAt, poopAt, roomAt, smooth } from "../../world/ship-form";
import type { ShipPlace } from "../../world/ship";
import type { Find } from "../../world/places";
import type { Mould, Parts } from "./mould";
import type { Caster } from "./past";
import { beams, deck, fittings, stairs, walls } from "./ship-decks";
import { figure, planks, ribs, stern, timbers } from "./ship-hull";
import { cabin, cargo, lobby } from "./ship-inside";
import type { Lit } from "./shafts";
import { isShip } from "../../world/ship";
import { rigging, spars } from "./ship-masts";
import { floor, grotto, sills, teeth, terraces, tongue } from "./ship-salt";
import { ShipSlip, type Detail } from "./ship-slip";

/** Along its sides the salt sees only half of the sky (see `Caster`). */
export function closeTo(p: ShipPlace): Caster["close"] { const a = out(p, 0, 1); return [{ x: a.x - p.x, z: a.z - p.z, way: heading(p, 0), long: 31, wide: 8.5 }]; }
/** How much daylight there is where a find lies. */
export function dayAt(p: ShipPlace, f: Find): number {
  const c = Math.cos(p.turn), s = Math.sin(p.turn), dx = f.x - p.x, dz = f.z - p.z, [a, b, e] = hull(p.ship.h, (c * dx + s * dz) * (p.mirror ? -1 : 1), f.y + 0.25, c * dz - s * dx), room = roomAt(a, b, e);
  return room ? Math.min(1, daylight(p.ship.holes, room, a, b, e, null) * 2.4) : 1;
}
/** From kilometres away it stands on the horizon larger than it is, and higher still, as things do over hot salt; it rises out of the shimmer there, and is itself by the time one can make out its planks. (It only ever grows as one comes nearer.) */
export function looms(far: number): readonly [number, number] { const wide = 1 + 0.80 * smooth(600, 4100, far); return [wide, wide * (1 + 0.22 * smooth(1200, 4300, far)) * Math.max(0.01, smooth(4600, 3900, far))]; }
/** For the shafts of light: where one ends. */
export const shipLit: Lit<ShipPlace> = {
  is: isShip, hull: (p) => p.ship.h, outside: (_h, s) => Math.max(0, 4 - s, s - 63),
  about: (p, x, y, z) => Math.abs(p.floor!(x, z, y) - y) < 0.4 && p.firm!(x, z, y) > 0,
  ends(p, _h, s, x, y) { return roomAt(s, x, y) === null && y < (s > 44 ? poopAt(s) - 0.3 : deckAt(s) - 0.4) || y < -1.55 + p.ship.form.drift(s, x) - 0.13; },
};

/** In small steps. `zero`: height in the world of the mesh's own zero. `flock`: the birds. */
export function* raiseShip(m: Mould, p: ShipPlace, zero: number, flock: (m: Mould, seed: number) => void): Generator<void, Parts> {
  const ends: [number, number][] = [];
  let birds: [number, number] = [0, 0], cast = 0;
  for (const detail of [0, 1, 2] as Detail[]) {
    // (Its floors have to be known long before anybody walks on them. From kilometres away it is already there meanwhile.)
    if (detail === 1) yield* p.ship.ready();
    const start = m.corners, from = m.points, y = new ShipSlip(m, p.ship, detail, zero);
    yield* terraces(y); yield* planks(y, false); yield* timbers(y); yield* stern(y, false); yield* figure(y); yield* deck(y, false); yield* deck(y, true); yield* spars(y);
    if (detail) { yield* planks(y, true); yield* ribs(y); yield* beams(y); yield* walls(y); yield* stairs(y); yield* fittings(y); yield* floor(y); }
    if (detail === 2) { yield* stern(y, true); yield* cargo(y); yield* lobby(y); yield* cabin(y); yield* tongue(y); yield* teeth(y); yield* grotto(y); yield* sills(y); }
    // (Ropes are too thin for the table of shadows.)
    if (detail === 1) cast = m.corners;
    yield* rigging(y);
    yield* y.light(from);
    if (detail === 1) m.body = m.points;
    ends.push([start, m.corners]);
    // (The birds go along with each of the three, so their corners lie between them.)
    if (!detail) { const at = m.corners; flock(m, p.seed); birds = [at, m.corners]; m.first = { points: m.points, corners: m.corners }; } else if (detail === 1) m.again(...birds);
  }
  const [far, middle, near] = ends, many = birds[1] - birds[0];
  return { far: [far[0], birds[1]], middle: [middle[0], middle[1] + many], near: [near[0] - many, near[1]], birds, cast: [middle[0], cast] };
}
