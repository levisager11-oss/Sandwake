// Puts a cave together: the stone from outside and from within, the sand on its floor, the old pile of stones on top, and
// what somebody once left there. All in one mesh with one shader, like the couriers.
import { CELL, HALF, SIDE, between } from "../../world/cave-ground";
import type { Cave, CavePlace } from "../../world/caves";
import { rand2 } from "../../world/noise";
import type { Find } from "../../world/places";
import { need } from "./cave-art";
import { cut, type Cut } from "./cave-cut";
import { INSIDE, sheetOf, type Sheet } from "./cave-sheet";
import { FLOOR, kept, ROCK } from "./cave-stone.glsl";
import { SAND, WHOLE, WITHIN, type Mould, type Parts, type Point } from "./mould";
import { stores } from "./cave-stores";
import { late, rest } from "../../world/steps";

/** What lies on the sand before and in the mouths of each cave (see cave-sheet.ts). */
const sheets = new WeakMap<CavePlace, Sheet>();
export const sheetFor = (p: CavePlace): Sheet | undefined => sheets.get(p);

const blank = (): Point => ({ x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, u: 0, v: 0, left: WHOLE, sway: 0, shade: 1, worn: 0 });
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Lays down the points of what has been cut, with the light on them; gives back the first. `sheet`: which stone. */
export function* skinned(m: Mould, p: Pick<CavePlace, "cave" | "turn" | "mirror">, up: (x: number, z: number) => number, skin: Cut, sheet = 0): Generator<void, number> {
  const { cave } = p, { form } = cave, g = cave.ground(), side = p.mirror ? -1 : 1, c = Math.cos(p.turn), s = Math.sin(p.turn), from = new Float64Array(3), q = blank(), first = m.points;
  m.sheet = WITHIN + sheet;
  for (let k = 0; k < skin.points; k++) {
    const x = skin.at[k * 3], y = skin.at[k * 3 + 1], z = skin.at[k * 3 + 2], nx = skin.normal[k * 3], ny = skin.normal[k * 3 + 1], nz = skin.normal[k * 3 + 2];
    // (Light finds its way less well into every fold.)
    const fold = Math.min(1, Math.max(0, form.rock(x + nx * 0.4, y + ny * 0.4, z + nz * 0.4) / 0.4)), light = g.light.at(x, Math.max(y, between(g.on, x, z) + 0.3), z, nx, ny, nz, from) * (0.5 + 0.5 * fold); // (what lies under the sand has the light of what lies just over it, or the dark would creep up)
    // Which way it comes goes along with each point, turned as the place lies.
    const wx = c * from[0] * side - s * from[2], wz = s * from[0] * side + c * from[2], deep = form.hollow(x, y, z) < 0.6 ? smooth(1.0, 5.0, between(g.depth, x, z)) * (1 - smooth(0.12, 0.40, light)) : 0;
    q.x = x; q.y = y + up(x, z); q.z = z; q.nx = nx; q.ny = ny; q.nz = nz; q.shade = kept(light); q.worn = wx * 0.5 + 0.5; m.age = wz * 0.5 + 0.5;
    m.put(q, ROCK, [form.beds(x, y, z), deep, WHOLE, y - between(g.on, x, z)]);
    if (late()) yield* rest();
  }
  return first;
}
export function* faces(m: Mould, first: number, of: Uint16Array): Generator<void> { for (let k = 0; k < of.length; k += 3) { m.tri(first + of[k], first + of[k + 1], first + of[k + 2]); if ((k & 255) === 255 && late()) yield* rest(); } }

/** In small steps. `zero`: height in the world of the mesh's own zero. `flock`: the birds. */
export function* raiseCave(m: Mould, p: CavePlace, zero: number, flock: (m: Mould, seed: number) => void): Generator<void, Parts & { middle: [number, number] }> {
  const { cave } = p;
  yield* cave.ready();
  const g = cave.ground(), up = (x: number, z: number): number => cave.base(x, z) - zero;
  m.ground = (x, z) => between(g.on, x, z) + up(x, z);

  const rough = yield* cut(cave, true);
  yield* faces(m, yield* skinned(m, p, up, rough), rough.outer);
  const birds = m.corners;
  m.sheet = 0; flock(m, p.seed);
  m.first = { points: m.points, corners: m.corners }; // (from afar that will do until all of it is there)
  yield* need(p.layout);
  const near = m.corners, skin = yield* cut(cave), first = yield* skinned(m, p, up, skin);
  yield* faces(m, first, skin.outer);
  yield* cairn(m, p, up);
  const middle = m.corners;
  yield* faces(m, first, skin.inner);
  const things = m.points;
  yield* floor(m, cave, up);
  yield* stores(m, p);
  yield* lit(m, p, g, things, up);
  sheets.set(p, yield* sheetOf(p, zero));
  m.body = m.points;
  return { near: [birds, m.corners], middle: [birds, middle], far: [0, near], birds: [birds, near], cast: [near, m.corners] };
}

/** The sand on the floor: a point to every three quarters of a metre, on what one walks on. */
export function* floor(m: Mould, cave: Cave, up: (x: number, z: number) => number): Generator<void> {
  const g = cave.ground(), step = 3, ids = new Int32Array(SIDE * SIDE).fill(-1), p = blank();
  // (Also in every low place at the foot of the walls, where nobody can stand but everybody sees.)
  const at = (i: number): number => i * CELL - HALF, there = (o: number): boolean => g.floor[o] === g.floor[o] && g.depth[o] > INSIDE - 0.8 && (g.out[o] < 0.4 || g.out[o] < 4 && cave.form.rock(at(o % SIDE), g.on[o] + 0.1, at(Math.floor(o / SIDE))) > -0.65);
  const id = (i: number, j: number): number => {
    const o = j * SIDE + i;
    if (ids[o] >= 0) return ids[o];
    const x = at(i), z = at(j), e = CELL * 2, dx = (between(g.on, x + e, z) - between(g.on, x - e, z)) / (2 * e) + up(x + 1, z) - up(x, z), dz = (between(g.on, x, z + e) - between(g.on, x, z - e)) / (2 * e) + up(x, z + 1) - up(x, z);
    p.x = x; p.y = g.on[o] + up(x, z); p.z = z; p.nx = -dx; p.ny = 1; p.nz = -dz; p.shade = 1; p.worn = 1 - Math.min(1, Math.max(0, (g.depth[o] - 4) / 7));
    return ids[o] = m.put(p, SAND, [x, z, WHOLE, FLOOR]);
  };
  m.age = 0.5;
  for (let j = step; j < SIDE - step; j += step) {
    for (let i = step; i < SIDE - step; i += step) {
      const o = j * SIDE + i;
      if (late()) yield* rest();
      if (!there(o) && !there(o + step) && !there(o + step * SIDE) && !there(o + step * SIDE + step)) continue;
      if ([o, o + step, o + step * SIDE, o + step * SIDE + step].some((k) => g.floor[k] !== g.floor[k])) continue;
      const a = id(i, j), b = id(i + step, j), c = id(i, j + step), d = id(i + step, j + step);
      m.tri(a, c, b); m.tri(b, c, d);
    }
  }
}

/** How much daylight gets to something that can be taken. */
export function daylight(p: CavePlace, f: Find): number { const { cave } = p, o = cave.own(f.x, f.z); return cave.ground().light.seen(o.x, f.y - cave.base(o.x, o.z) + 0.2, o.z); }

/** What light there is falls on what lies there as well: into the shade of each point from `from` on goes that of the cave. */
export function* lit(m: Mould, p: Pick<CavePlace, "turn" | "mirror">, g: ReturnType<Cave["ground"]>, from: number, up: (x: number, z: number) => number): Generator<void> {
  const c = Math.cos(p.turn), s = Math.sin(p.turn), side = p.mirror ? -1 : 1;
  for (let k = from; k < m.points; k++) {
    const [x, y, z] = m.own(k), a = m.normal[k * 4] / 127, b = m.normal[k * 4 + 1] / 127, d = m.normal[k * 4 + 2] / 127;
    m.how[k * 4 + 1] = 255 * kept(g.light.at(x, y - up(x, z), z, (c * a + s * d) * side, b, c * d - s * a) * m.how[k * 4 + 1] / 255);
    if ((k & 3) === 3 && late()) yield* rest();
  }
}

/** Stones that somebody has carried up and piled above the mouth, against the sky, long ago: some have rolled off since. */
function* cairn(m: Mould, p: CavePlace, up: (x: number, z: number) => number): Generator<void> {
  const { form } = p.cave, [cx, cz] = form.cairn, dice = (n: number): number => rand2(n, 3, Math.floor(p.seed * 9973));
  yield* rest();
  const top = (x: number, z: number): number => { let y = form.top + 2; while (y > 2 && form.rock(x, y, z) > 0) y -= 0.03; return y; };
  const y = Math.min(top(cx, cz), top(cx + 0.4, cz), top(cx - 0.4, cz)), one = (n: number, x: number, high: number, z: number, a: number, b: number): void => stone(m, x, high + up(cx, cz), z, a, b, a * (0.7 + 0.25 * dice(n + 80)), dice(n + 100) * 6.28, n * 17 + Math.floor(p.seed * 500));
  m.age = 0.5;
  for (const [ring, many, out, high, size] of [[0, 6, 0.60, 0.13, 0.42], [1, 4, 0.36, 0.49, 0.36], [2, 3, 0.20, 0.81, 0.28], [3, 1, 0.03, 1.11, 0.27], [4, 1, 0.04, 1.42, 0.18], [5, 3, 1.35, 0.04, 0.24]] as const) for (let k = 0; k < many; k++) {
    const n = ring * 7 + k, a = (k + 0.5 * (ring % 2) + 0.4 * dice(n)) / many * 6.283, x = cx + Math.cos(a) * out, z = cz + Math.sin(a) * out, big = size * (0.8 + 0.4 * dice(n + 20));
    const under = ring === 5 ? top(x, z) : y;
    if (under < y - 0.6) continue; // (that one has gone over the edge)
    one(n, x, under + high, z, big, ring === 4 ? big * 1.6 : big * (0.55 + 0.25 * dice(n + 40)));
    if (late()) yield* rest();
  }
}
/** A loose stone, worn round: half its size, how it is turned. `within`: the light in the cave is still to come. */
export function stone(m: Mould, x: number, y: number, z: number, a: number, b: number, c: number, turn: number, dice: number, within = false, round = a > 0.1 ? 8 : 6): void {
  const U = round, V = round > 7 ? 5 : 3, p = blank(), ids: number[] = [], ct = Math.cos(turn), st = Math.sin(turn);
  const planes = Array.from({ length: 7 }, (_, k) => { const h = 1 - 2 * (k + 0.5) / 7, w = k * 2.4 + 2 * rand2(k, dice, 311), r = Math.sqrt(1 - h * h); return [Math.cos(w) * r, h, Math.sin(w) * r, 0.70 + 0.28 * rand2(k, dice, 312)]; });
  const reach = (u: number, v: number, w: number): number => { let sum = 0; for (const q of planes) { const d = u * q[0] + v * q[1] + w * q[2]; if (d > 0.05) sum += (d / q[3]) ** 9; } return Math.min(1.2, sum ** (-1 / 9)); };
  const spot = (i: number, j: number): [number, number, number] => { const h = Math.cos(j / V * Math.PI), r = Math.sin(j / V * Math.PI), w = i / U * Math.PI * 2, u = Math.cos(w) * r, v = Math.sin(w) * r, l = reach(u, h, v); return [u * l * a, h * l * b, v * l * c]; };
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const o = spot(i, j), e = spot(i + 0.4, j), w = spot(i - 0.4, j), n = spot(i, Math.max(0.06, j - 0.4)), t = spot(i, Math.min(V - 0.06, j + 0.4)), ux = e[0] - w[0], uy = e[1] - w[1], uz = e[2] - w[2], vx = n[0] - t[0], vy = n[1] - t[1], vz = n[2] - t[2];
    let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux;
    if (Math.hypot(nx, ny, nz) < 1e-6) { nx = 0; ny = j ? -1 : 1; nz = 0; } else if (nx * o[0] / a / a + ny * o[1] / b / b + nz * o[2] / c / c < 0) { nx = -nx; ny = -ny; nz = -nz; }
    p.x = x + ct * o[0] - st * o[2]; p.y = y + o[1]; p.z = z + st * o[0] + ct * o[2]; p.nx = ct * nx - st * nz; p.ny = ny; p.nz = st * nx + ct * nz;
    p.shade = (within ? 1 : kept(1)) * (0.8 + 0.2 * (1 - j / V)); p.worn = 0.5; ids.push(m.put(p, ROCK, [p.y * 3 + dice, within ? 1 : 0, WHOLE, o[1] + b + 0.35]));
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const o = j * (U + 1) + i; if (j) m.tri(ids[o], ids[o + 1], ids[o + U + 2]); if (j < V - 1) m.tri(ids[o], ids[o + U + 2], ids[o + U + 1]); }
}
