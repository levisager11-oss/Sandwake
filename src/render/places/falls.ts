// Puts the cave behind the waterfall together: the red rock at the foot of the wall from outside and from within, the slab high up over
// which the water comes, what grows where the spray gets to, and what somebody has left there.
import { between } from "../../world/cave-ground";
import type { CavePlace } from "../../world/caves";
import { LIP, type FallsPlace } from "../../world/falls";
import { FLOOR } from "../../world/lands";
import { LEDGE } from "../../world/falls-site";
import { noise3 } from "../../world/cave-form";
import type { Find } from "../../world/places";
import { faces, floor, lit, skinned } from "./cave";
import { need } from "./cave-art";
import { cut } from "./cave-cut";
import { ROCK } from "./cave-stone.glsl";
import { stores } from "./cave-stores";
import { creepers, green } from "./falls-green";
import { things } from "./falls-things";
import { RED, WITHIN, type Mould, type Parts } from "./mould";

/** How much daylight gets to something that can be taken. */
export function daylight(p: FallsPlace, f: Find): number { const { cave } = p, o = cave.own(f.x, f.z); return cave.ground().light.seen(o.x, f.y - cave.base(o.x, o.z) + 0.2, o.z); }

/** In small steps. `zero`: height in the world of the mesh's own zero. `flock`: the birds. */
export function* raiseFalls(m: Mould, p: FallsPlace, zero: number, flock: (m: Mould, seed: number) => void): Generator<void, Parts & { middle: [number, number] }> {
  const { cave } = p, like = p as unknown as CavePlace;
  yield* cave.ready();
  const g = cave.ground(), up = (x: number, z: number): number => cave.base(x, z) - zero;
  m.ground = (x, z) => between(g.on, x, z) + up(x, z);
  const rough = yield* cut(cave, true);
  yield* faces(m, yield* skinned(m, p, up, rough, RED), rough.outer);
  m.body = m.points;
  // (What hangs high over it goes along with the birds: it is seen when its foot is not.)
  const birds = m.corners;
  yield* lip(m, p, zero);
  yield* creepers(m, p, zero);
  m.sheet = 0; flock(m, p.seed);
  m.first = { points: m.points, corners: m.corners };
  const near = m.corners, skin = yield* cut(cave, false, [0.95, 2.4]), first = yield* skinned(m, p, up, skin, RED);
  yield* faces(m, first, skin.outer);
  const middle = m.corners;
  yield* need(p.layout);
  yield* faces(m, first, skin.inner);
  const loose = m.points;
  m.sheet = WITHIN;
  yield* floor(m, cave, up);
  yield* stores(m, like);
  yield* things(m, p);
  yield* green(m, p, up(0, 0));
  yield* lit(m, p, g, loose, up);
  return { near: [birds, m.corners], middle: [birds, middle], far: [0, near], birds: [birds, near], cast: [near, m.corners] };
}

/** The slab of hard rock that stands out over the wall, worn through in its middle by the brook. */
function* lip(m: Mould, p: FallsPlace, zero: number): Generator<void> {
  const top = p.fall.top - zero, o = p.seed * 40;
  /** Its outline from above to below: inwards, up. */
  const line = [[3, -1.2], [-3, 0.5], [-8, 0.45], [-12.5, 0.2], [-15.6, -0.1], [-16.9, -0.8], [-17.2, -1.8], [-16.5, -2.9], [-14.2, -3.7], [-11.4, -4.6], [-9.2, -6.2], [-7.4, -9.5], [-6.4, -14]] as const, N = line.length - 1;
  m.sheet = WITHIN + RED; m.age = 0.5;
  m.net(26, N, ROCK, (u, v, q) => {
    const k = Math.round(v * N), [z, y] = line[k], a = 1 - u * 2, x = a * (LIP.half + 1.8 + 0.06 * Math.min(0, y) * 2), back = 7.5 * Math.abs(a) ** 3.2 + 1.6 * noise3(a * 4 + o, k * 0.21, 3.3) + 0.6 * noise3(a * 11, k * 0.6, o);
    // (Where the brook runs it is worn down, and the edge a little back.)
    const bed = Math.exp(-((x / 2.7) ** 2)), over = k > 0 && k < 8 ? 1 : 0;
    q.x = x + 0.3 * noise3(k, a * 5, o); q.z = Math.min(z + (k > 1 && k < N - 1 ? back : 0), 4); q.y = top + y - 1.9 * bed * over - (k < 7 ? 0.5 * a * a : 0) + 0.4 * noise3(a * 7, o, k * 0.5);
    q.u = q.y + FLOOR + LEDGE; q.v = 0; q.shade = (k > 7 ? 0.5 : 0.92) ** 0.26; q.worn = 0.5;
  });
  yield;
}
