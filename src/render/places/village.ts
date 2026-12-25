// Puts a sunken village together, three times: as it is seen from far out at sea, from the air, and by whoever walks through it. And tells its stones where the water stands.
import type { Vector3, Vector4 } from "three";
import { heading, out } from "../../world/couriers";
import type { Hole } from "../../world/giant-form";
import type { Find } from "../../world/places";
import { gullsAt, HIGH, levelAt, wetAt } from "../../world/tide";
import { COURSE, NAVE, OUTER, POOL, ROSE, smooth, THICK, TOWER, VAULT, VAULT_TOP } from "../../world/village-form";
import { deckAt, dayIn, roomAt } from "../../world/village-ground";
import { isVillage, type VillagePlace } from "../../world/village";
import { late, rest } from "../../world/steps";
import { ownOf } from "../../world/bays";
import { LAVA, PALE, seaUniforms } from "./drowned.glsl";
import { BLOCKWORK, WITHIN, type Mould, type Parts } from "./mould";
import { workUniforms } from "./old-work.glsl";
import type { Caster } from "./past";
import type { Lit } from "./shafts";
import { belfry, clock, nave, rose, spire, stair } from "./village-church";
import { anchor, boats } from "./village-boats";
import { houses, rubble } from "./village-houses";
import { crabs, gulls, stars, weed } from "./village-life";
import { VillageSlip, type Detail } from "./village-slip";
import { basin, paving, quay, stone, vault, well } from "./village-square";

/** From far out at sea it is a little larger than it is, above all higher: before a wall as high as that one would not find it. (It only ever grows as one comes nearer.) */
export function looms(far: number): readonly [number, number] { const k = smooth(500, 3200, far); return [1 + 1.0 * k, 1 + 1.9 * k]; }
/** Close to its walls the ground sees less of the sky (see `Caster`). */
export function closeTo(p: VillagePlace): Caster["close"] {
  const one = (x: number, z: number, way: number, long: number, wide: number): Caster["close"][number] => { const a = out(p, x, z); return { x: a.x - p.x, z: a.z - p.z, way: heading(p, way), long, wide }; };
  return [one(TOWER.x, TOWER.z, 0, OUTER, OUTER), one(NAVE.x, NAVE.z, Math.PI / 2, NAVE.a, NAVE.b + 0.9), one(VAULT.x, VAULT.z, 0, VAULT.b, VAULT.a + 0.8), ...p.village.houses.map((h) => one(h.x, h.z, h.turn + Math.PI / 2, h.hx + 2 * THICK, h.hz + 2 * THICK))];
}
/** The ground on which its shadows lie: as if the basin were not there, whose flags lie level with the square. */
export const groundOf = (p: VillagePlace) => (x: number, z: number): number => { const [a, b] = ownOf(p.bay, p.x + x, p.z + z), P = POOL, e = P.apron; return Math.abs(a - P.x) < P.a + e && Math.abs(b - P.z) < P.b + e ? P.flags - 0.05 : p.land(a, b); };
/** How much daylight there is where a find lies. */
export function dayAt(p: VillagePlace, f: Find): number { const [x, z] = ownOf(p.bay, f.x, f.z), r = roomAt(x, f.y + 0.2, z); return r ? Math.min(1, dayIn(r, x, f.y + 0.2, z, null) * 1.6 + 0.03) : 1; }

/** For the shafts of light in the nave and the tower: every opening through which the sun can come, and where a shaft ends. */
const HOLES: Hole[] = (() => {
  const all: Hole[] = [], add = (x: number, y: number, z: number, into: readonly [number, number, number], a: number, b: number): void => { all.push({ at: [z, x, y], into: [into[2], into[0], into[1]], size: 4 * a * b, a, b }); }, T = TOWER, side = T.in + 0.1, gable = NAVE.x + NAVE.a;
  add(gable, ROSE.y, NAVE.z, [-1, 0, 0], 1.5, 1.5);
  for (const x of [-6.4, -0.6, 5.0, 10.6, 16.2]) { add(x, 4.6, NAVE.z - NAVE.b, [0, 0, 1], 0.7, 1.3); add(x, 4.6, NAVE.z + NAVE.b, [0, 0, -1], 0.7, 1.3); }
  add(T.x + 0.6, 7.9, T.z - side, [0, 0, 1], 0.19, 0.7); add(T.x - 0.4, 4.7, T.z + side, [0, 0, -1], 0.19, 0.7); add(T.x + side, 9.9, T.z - 0.7, [-1, 0, 0], 0.19, 0.7); add(T.x - side, 12.3, T.z + 0.7, [1, 0, 0], 0.19, 0.7);
  add(T.x - side, 2.0, T.z, [1, 0, 0], 0.9, 1.3); add(VAULT.x + 0.7, VAULT_TOP - 0.2, VAULT.hole.z, [0, -1, 0], 0.5, 0.7);
  return all;
})();
const HULL = { stern: false, s0: 0, o: [0, 0, 0], a: [0, 0, 1], x: [1, 0, 0], y: [0, 1, 0], way: [0, 1], holes: HOLES } as const;
export const villageLit: Lit<VillagePlace> = {
  is: isVillage, hull: () => HULL, outside: () => 0, thin: 0.42, round: 17,
  about: (p, x, y, z) => Math.hypot(x - p.x, z - p.z) < 46 && y < 24,
  ends: (_p, _h, z, x, y) => y < 0.7 || Math.abs(x - TOWER.x) < OUTER ? Math.abs(z - TOWER.z) > TOWER.in || y < 0.7 : Math.abs(z - NAVE.z) > NAVE.b,
};

/** Every picture: where the water stands and what it has left wet, for everything that is there. Null: there is no village near, and all stones are the volcano's again. */
export function wash(p: VillagePlace | null, hour: number): void {
  const sea = seaUniforms.uSea.value as Vector4, how = seaUniforms.uSeaHow.value as Vector4, a = seaUniforms.uStoneA.value as Vector3, b = seaUniforms.uStoneB.value as Vector3, row = workUniforms.uRow.value as number[];
  if (!p) { if (sea.w > 0) { sea.w = 0; a.set(...LAVA[0]); b.set(...LAVA[1]); row[0] = 0.40; row[1] = 0; } return; }
  if (sea.w === 0) { a.set(...PALE[0]); b.set(...PALE[1]); row[0] = COURSE; row[1] = 0.10; (workUniforms.uDust.value as Vector4).set(0.40, 0.335, 0.250, 0.8); }
  sea.set(levelAt(hour), wetAt(hour), HIGH, 1); how.set(gullsAt(hour), hour / 6 * Math.PI, 0, 0);
}

/** In small steps. `zero`: height in the world of the mesh's own zero. */
export function* raiseVillage(m: Mould, p: VillagePlace, zero: number): Generator<void, Parts> {
  const ends: [number, number][] = [], land = (x: number, z: number): number => { const y = p.land(x, z); return y + deckAt(x, z, y) - zero; };
  let birds: [number, number] = [0, 0], cast = 0;
  m.ground = land; m.slope = [0, 0];
  for (const detail of [0, 1, 2] as Detail[]) {
    const start = m.corners, from = m.points, y = new VillageSlip(m, p, detail, zero); y.rows();
    for (const w of p.village.walls) { m.sheet = BLOCKWORK; if (w.of === "tower" && detail === 2) yield* y.wall(w, 1.5); else yield* y.wall(w); if (late()) yield* rest(); }
    // (From inside its walls the tower is dark: whatever looks into it says so.)
    if (detail === 2) for (let k = from; k < m.points; k++) { const [a, b, c] = m.own(k), [u, , v] = m.look(k); if (roomAt(a + u * 0.2, b + zero, c + v * 0.2) === "tower") m.how[k * 4] |= 16 * WITHIN; if ((k & 63) === 63 && late()) yield* rest(); }
    yield* rose(y); yield* spire(y); yield* houses(y); yield* quay(y); yield* vault(y); yield* clock(y); yield* stone(y); yield* belfry(y);
    if (detail) { yield* boats(y); yield* well(y); yield* basin(y); yield* anchor(y); }
    if (detail === 2) { yield* nave(y); yield* stair(y); yield* paving(y); yield* rubble(y); yield* weed(y); yield* stars(y); yield* crabs(y); }
    if (detail === 1) cast = m.corners;
    yield* y.light(from);
    if (detail === 1) m.body = m.points;
    ends.push([start, m.corners]);
    // (The gulls go along with each of the three, so their corners lie between them.)
    if (!detail) { const at = m.corners; yield* gulls(y); birds = [at, m.corners]; m.first = { points: m.points, corners: m.corners }; } else if (detail === 1) m.again(...birds);
  }
  const [far, middle, near] = ends, many = birds[1] - birds[0];
  return { far: [far[0], birds[1]], middle: [middle[0], middle[1] + many], near: [near[0] - many, near[1]], birds, cast: [middle[0], cast] };
}
