// Puts the stranded giant together: the two halves of its hull three times, as it is seen from kilometres away, from the air
// and by whoever stands in it, and for the last everything there is inside.
import { heading, out } from "../../world/couriers";
import type { GiantPlace } from "../../world/giant";
import { BOW, daylight, STERN, within } from "../../world/giant-form";
import { hull } from "../../world/giant-ground";
import type { Find } from "../../world/places";
import { Berth, type Detail } from "./giant-berth";
import { bird, bulkhead } from "./giant-cabin";
import { beams, frames, shell, windows } from "./giant-hull";
import { cargo, deck, gangway, racks, ropes, sand } from "./giant-rooms";
import { fallen, tail, wings } from "./giant-wings";
import type { Mould, Parts } from "./mould";
import type { Caster } from "./past";

/** Along both halves the sand sees only half of the sky (see `Caster`). */
export function closeTo(p: GiantPlace): Caster["close"] {
  return [[p.giant.bow, 33, 27, 10], [p.giant.stern, 90, 26, 8.5]].map(([h, s, long, wide]) => { const { s0, o, way } = h as GiantPlace["giant"]["bow"], u = (s as number) - s0, a = out(p, o[0] + u * way[0], o[2] + u * way[1]); return { x: a.x - p.x, z: a.z - p.z, way: heading(p, Math.atan2(way[0], -way[1])), long: long as number, wide: wide as number }; });
}
/** How much daylight there is where a find lies. */
export function dayAt(p: GiantPlace, f: Find): number {
  const c = Math.cos(p.turn), s = Math.sin(p.turn), dx = f.x - p.x, dz = f.z - p.z, x = (c * dx + s * dz) * (p.mirror ? -1 : 1), z = c * dz - s * dx, h = z > (p.giant.bow.o[2] + p.giant.stern.o[2]) / 2 ? p.giant.stern : p.giant.bow, [a, b, e] = hull(h, x, f.y + 0.2, z);
  return within(a, b, e).out > 1 || (h.stern ? a < STERN : a > BOW) ? 1 : Math.min(1, daylight(h.holes, a, b, e, null) * 2.4);
}

/** In small steps. `zero`: height in the world of the mesh's own zero. `flock`: the birds. */
export function* raiseGiant(m: Mould, p: GiantPlace, zero: number, flock: (m: Mould, seed: number) => void): Generator<void, Parts> {
  const { giant } = p, ends: [number, number][] = [];
  let birds: [number, number] = [0, 0];
  for (const detail of [0, 1, 2] as Detail[]) {
    const start = m.corners;
    // (From kilometres away nobody sees its floors: until they are known it is already there.)
    if (detail) yield* giant.ready();
    const ground = detail ? giant.ground() : null;
    for (const [n, h] of [giant.bow, giant.stern].entries()) {
      const y = new Berth(m, h, giant.form, ground?.[n] ?? null, detail, zero), from = m.points;
      yield* shell(y, false); yield* frames(y); yield* beams(y); yield* windows(y);
      yield* deck(y);
      if (h.stern) yield* tail(y); else { yield* wings(y); yield* fallen(y, p); if (detail) { yield* bulkhead(y); yield* gangway(y); } }
      if (detail) yield* sand(y);
      if (detail === 2) { yield* shell(y, true); yield* racks(y); yield* ropes(y); if (!h.stern) { yield* cargo(y); yield* bird(y); } }
      yield* y.light(from);
    }
    if (detail === 1) m.body = m.points;
    // (The birds go along with each of the three, so their corners lie between them.)
    ends.push([start, m.corners]);
    if (!detail) { const at = m.corners; flock(m, p.seed); birds = [at, m.corners]; m.first = { points: m.points, corners: m.corners }; } else if (detail === 1) m.again(...birds);
  }
  const [far, middle, near] = ends, many = birds[1] - birds[0];
  return { far: [far[0], birds[1]], middle: [middle[0], middle[1] + many], near: [near[0] - many, near[1]], birds, cast: middle };
}
