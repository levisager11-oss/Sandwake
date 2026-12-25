// Puts the observatory together: three times, as it is seen from the foot of the mountain, from the air and by whoever stands before it or
// in it. And tells how the fire below burns, which lights all of it.
import type { Vector4 } from "three";
import { heading, out } from "../../world/couriers";
import { deg, HOUSE, LAKE, lightAt, roomAt, smooth } from "../../world/observatory-form";
import { noise } from "../../world/noise";
import { isObservatory, type ObservatoryPlace } from "../../world/observatory";
import type { Find } from "../../world/places";
import type { Mould, Parts } from "./mould";
import { plates, ribs, ring, slit } from "./observatory-dome";
import * as house from "./observatory-house";
import { charts, clock, corner, desk, shelves, spheres, table } from "./observatory-inside";
import { orrery } from "./observatory-orrery";
import { WorkSlip, type Detail } from "./observatory-slip";
import { beside, telescope } from "./observatory-telescope";
import { blocks, dial, flagstones, plot, steps } from "./observatory-terrace";
import { crown, flags, gallery, leaf, platform, reveals, stair, wall } from "./observatory-tower";
import { workUniforms } from "./old-work.glsl";
import type { Caster } from "./past";
import type { Lit } from "./shafts";

/** Close to its walls the ground sees only half of the sky (see `Caster`). */
export function closeTo(p: ObservatoryPlace): Caster["close"] { const { o } = p.home.house, a = out(p, o[0], o[2]); return [{ x: 0, z: 0, way: 0, long: 6.7, wide: 6.7 }, { x: a.x - p.x, z: a.z - p.z, way: heading(p, deg(6)), long: HOUSE.z + 0.4, wide: HOUSE.x + 0.4 }]; }
const own = (p: ObservatoryPlace, x: number, z: number): [number, number] => { const c = Math.cos(p.turn), s = Math.sin(p.turn); return [c * (x - p.x) + s * (z - p.z), c * (z - p.z) - s * (x - p.x)]; };
/** How much daylight there is where a find lies. */
export function dayAt(p: ObservatoryPlace, f: Find): number { const [x, z] = own(p, f.x, f.z), y = f.y - p.home.level + 0.25, room = roomAt(p.home, x, y, z); return room ? Math.min(1, lightAt(p.home.holes, room, z, x, y, null).sky * 2.4 + 0.04) : 1; }
/** And how much of the fire's, as it is kept with a point. */
export function fireAt(p: ObservatoryPlace, f: Find): number { const [x, z] = own(p, f.x, f.z), y = f.y - p.home.level + 0.25, room = roomAt(p.home, x, y, z); return 10 + 10 * Math.sqrt(room ? Math.min(1, lightAt(p.home.holes, room, z, x, y, null).fire + 0.03) : 0); }
/** Seen from the foot of the mountain it stands on the rim a little larger than it is. (It only ever grows as one comes nearer.) */
export function looms(far: number): readonly [number, number] { const wide = 1 + 2.0 * smooth(500, 7000, far); return [wide, wide]; }
/** From so far it is seen (m): one flies towards it for a long time. */
export const SEEN = 9800;
/** For the shafts of light: where one ends. */
export const observatoryLit: Lit<ObservatoryPlace> = {
  is: isObservatory, hull: (p) => p.home.tower, outside: () => 0, thin: 0.5, round: 14.5,
  about: (p, x, y, z) => p.floor!(x, z, y) > -1e9,
  ends: (p, _h, s, x, y) => roomAt(p.home, x, y, s) === null || y < 0.1 || y > 8.7 && y < 9.0 && Math.hypot(x, s) < 6,
};

/** Every picture: where the lake of lava lies in the scene, and how it burns now. Null: there is none near. */
export function burn(p: ObservatoryPlace | null, origin: { x: number; z: number }, t: number, night: number): void {
  const lava = workUniforms.uLava.value as Vector4, dust = workUniforms.uDust.value as Vector4;
  if (!p) { lava.w = 0; dust.set(0.60, 0.50, 0.385, 1); return; }
  const w = out(p, LAKE.x, LAKE.z);
  // (By day the sun takes most of it away; it swells slowly, and flickers a little as it does so.)
  lava.set(w.x - origin.x, p.home.level + LAKE.y, w.z - origin.z, (2.4 + 3.0 * night) * (0.86 + 0.20 * noise(t * 0.23, 3, 831) + 0.10 * noise(t * 1.1, 7, 831)));
  dust.set(0.215, 0.202, 0.190, 0.12);
}

/** In small steps. `zero`: height in the world of the mesh's own zero. `flock`: the birds. */
export function* raiseObservatory(m: Mould, p: ObservatoryPlace, zero: number, flock: (m: Mould, seed: number) => void): Generator<void, Parts> {
  const ends: [number, number][] = [];
  let birds: [number, number] = [0, 0], cast = 0;
  for (const detail of [0, 1, 2] as Detail[]) {
    // (Its floors have to be known long before anybody walks on them. From kilometres away it is already there meanwhile.)
    if (detail === 1) yield* p.home.ready();
    const start = m.corners, from = m.points, y = new WorkSlip(m, p.home, detail, zero), h = new WorkSlip(m, p.home, detail, zero, p.home.house);
    yield* wall(y, false); yield* reveals(y); yield* crown(y); yield* plates(y, false); yield* slit(y); yield* telescope(y); yield* gallery(y); yield* steps(y); yield* house.walls(h); yield* house.roof(h);
    if (detail) { yield* plates(y, true); yield* ribs(y); yield* ring(y); yield* platform(y); yield* flagstones(y); yield* dial(y); yield* plot(y); yield* blocks(y); yield* house.rooms(h); }
    if (detail === 2) { yield* wall(y, true); yield* flags(y); yield* leaf(y); yield* stair(y); yield* beside(y); yield* orrery(y); yield* charts(y); yield* table(y); yield* shelves(y); yield* desk(y); yield* clock(y); yield* spheres(y); yield* corner(y); }
    if (detail === 1) cast = m.corners;
    yield* y.light(from);
    if (detail === 1) m.body = m.points;
    ends.push([start, m.corners]);
    // (The birds go along with each of the three, so their corners lie between them.)
    if (!detail) { const at = m.corners; flock(m, p.seed); birds = [at, m.corners]; m.first = { points: m.points, corners: m.corners }; } else if (detail === 1) m.again(...birds);
  }
  const [far, middle, near] = ends, many = birds[1] - birds[0];
  return { far: [far[0], birds[1]], middle: [middle[0], middle[1] + many], near: [near[0] - many, near[1]], birds, cast: [middle[0], cast] };
}
