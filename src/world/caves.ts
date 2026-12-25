// The caves: three outcrops of the great rocks' sandstone that stand alone in the sand, each hollow in another way. Where
// they stand, what keeps a walker out and in, how dark it is and what has been left there, without any picture.
import { cutForm, type Form } from "./cave-form";
import { between, explore, type Ground } from "./cave-ground";
import { heading, heapUp, out, ROUND } from "./couriers";
import { WIND } from "./dunes";
import { noise, rand2 } from "./noise";
import type { Find, FindKind, Heap, Place } from "./places";
import { late, rest } from "./steps";

/** x, z, over the floor, turn, tilt: as with the couriers. */
type Spot = readonly [number, number, number, number, number];
export interface CaveLayout {
  name: Form["name"];
  /** Which way the first mouth looks, as a heading in the world: into the lee, but so far round that the sun stands before it for half a day. */
  looks: number;
  /** Whether it can be there as in a mirror. (The slabs cannot: the sun falls between them from one side only.) */
  mirror: boolean;
  finds: Readonly<Record<FindKind, Spot>>;
  /** What stands along the walls of which room: in which direction from its middle (0 along x, a quarter turn on along z). */
  stores: readonly (readonly [StoreKind, number, number])[];
}
export type StoreKind = "rack" | "tall" | "round" | "small" | "broken" | "carpet" | "crate";
/** Something that has been left there: where, and with its back to which way (as a heading in the cave's own space). */
export interface Store { kind: StoreKind; x: number; z: number; turn: number; dice: number }
/** Half the depth of each, for the wall behind it; and the circles nobody can walk through: aside, off the wall, how wide (m). */
const DEEP: Readonly<Record<StoreKind, number>> = { rack: 0.30, tall: 0.24, round: 0.25, small: 0.15, broken: 0.22, carpet: 0.20, crate: 0.30 };
const BULK: Readonly<Record<StoreKind, readonly (readonly [number, number, number])[]>> = { rack: [[-0.55, 0, 0.26], [0, 0, 0.28], [0.55, 0, 0.26]], tall: [[0, 0, 0.18]], round: [[0, 0, 0.20]], small: [], broken: [], carpet: [[-0.45, 0, 0.12], [0.45, 0, 0.12]], crate: [[-0.16, 0, 0.24], [0.16, 0, 0.24]] };
export const CAVES: readonly CaveLayout[] = [
  { name: "dome", looks: 0.79, mirror: true, finds: { cargo: [7.2, 2.0, 0.20, 0.5, 0.04], part: [8.4, -0.2, 0.13, 1.9, 0], rare: [-3.4, 3.4, 0.075, 0.6, 0] },
    stores: [["rack", 1, 0.78], ["tall", 1, 0.12], ["round", 1, -0.18], ["small", 1, -0.42], ["carpet", 1, 1.55], ["tall", 1, 2.05], ["broken", 0, 1.15], ["crate", 0, 3.75]] },
  { name: "slabs", looks: 1.05, mirror: false, finds: { cargo: [1.0, 9.3, 0.20, 0.9, 0.06], part: [4.3, 9.6, 0.13, 0.3, 0], rare: [5.4, 4.6, 0.075, 1.2, 0] },
    stores: [["rack", 0, 2.15], ["tall", 0, 1.80], ["round", 0, 1.66], ["small", 0, 1.55], ["tall", 0, 2.52], ["carpet", 0, 2.95], ["crate", 0, 1.25], ["broken", 0, 3.35]] },
  { name: "hollow", looks: 1.40, mirror: true, finds: { cargo: [-3.3, -2.6, 0.20, 1.1, 0.05], part: [-2.6, 3.9, 0.13, 0.7, 0], rare: [3.0, -3.4, 0.075, 0.2, 0] },
    stores: [["rack", 0, 3.05], ["tall", 0, 2.72], ["round", 0, 2.58], ["small", 0, 2.48], ["broken", 0, 3.42], ["carpet", 0, 3.85], ["tall", 0, 2.10], ["crate", 0, 2.28]] },
];

export interface Cave {
  form: Form;
  stores: readonly Store[];
  /** Height in the world of the cave's own zero, at a place in its own space: the sand it stands on leans a little, and it with it. */
  base(x: number, z: number): number;
  /** From the world into its own space. */
  own(x: number, z: number): { x: number; z: number };
  /** What one can stand on and how dark it is there: worked out by `ready`, or all at once by whoever asks first. */
  ground(): Ground;
  /** The same in small steps, long before anybody comes near. */
  ready(): Generator<void>;
}
export interface CavePlace extends Place { cave: Cave }
export const isCave = (p: Place): p is CavePlace => p.kind === "cave";

/** Those that are worked out: a few are kept, the others would have to be worked out again (each takes about two megabytes). */
const KEPT = 6, worked: (() => void)[] = [];

/** Noon, as a direction in the world along the ground. */
const NOON = { x: 0.139, z: -0.990 };
/** How often each kind of find is there: more often something rare than with a courier. Two at most. */
const THERE = { cargo: 0.55, part: 0.6, rare: 0.45 } as const;
const TAU = Math.PI * 2;

/** Sand blown up in a mound (see `Heap`): half as long along `way` as `long` says. */
function mound(x: number, z: number, high: number, long: number, wide: number, way: number, seed: number): Heap {
  const at = new Float32Array(ROUND * 3);
  let swept = 0;
  for (let k = 0; k < ROUND; k++) {
    const a = k / ROUND * TAU, along = Math.cos(a) * Math.sin(way) - Math.sin(a) * Math.cos(way), off = Math.sqrt(Math.max(0, 1 - along * along));
    at[k * 3 + 1] = -high; at[k * 3 + 2] = (1 + 0.2 * noise(Math.cos(a) * 1.6 + seed * 7, Math.sin(a) * 1.6, 211)) / Math.hypot(along / long, off / wide);
    swept = Math.max(swept, at[k * 3 + 2]);
  }
  return { x, z, at, swept };
}

/** The whole place at once: for tests and for pages that look at one. */
export function raiseCave(...told: Parameters<typeof layCave>): CavePlace { const g = layCave(...told); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** In small steps. All that takes long is only worked out when somebody comes near (see `ready`). */
export function* layCave(i: number, j: number, x: number, z: number, layout: number, sand: (x: number, z: number) => number): Generator<undefined, CavePlace> {
  const plan = CAVES[layout], d = (n: number): number => rand2(i, j, 240 + n), mirror = plan.mirror && d(0) < 0.5, turn = plan.looks + (d(1) - 0.5) * 0.18, seat = { x, z, turn, mirror }, c = Math.cos(turn), s = Math.sin(turn);
  // (`own` gives a new pair; what is asked for in every picture uses these two instead.)
  let ox = 0, oz = 0;
  const come = (wx: number, wz: number): void => { ox = (c * (wx - x) + s * (wz - z)) * (mirror ? -1 : 1); oz = c * (wz - z) - s * (wx - x); }, own = (wx: number, wz: number): { x: number; z: number } => { come(wx, wz); return { x: ox, z: oz }; };
  const sun = own(x + NOON.x, z + NOON.z), form = cutForm(layout, d(2), sun.x, sun.z);
  yield* rest();

  // It stands on the plane that fits the sand best, lifted so that no dune comes through its floor.
  let gx = 0, gz = 0, mean = 0, n = 0, q = 0;
  const seen: [number, number, number][] = [];
  for (let a = -12; a <= 12; a += 4) for (let b = -12; b <= 12; b += 4) { if (late()) yield* rest(); const w = out(seat, a, b), y = sand(w.x, w.z); seen.push([a, b, y]); gx += a * y; gz += b * y; mean += y; q += a * a; n++; }
  gx /= q; gz /= q; mean /= n;
  let over = 0;
  for (const [a, b, y] of seen) if (form.way.some(([wx, wz]) => Math.hypot(wx - a, wz - b) < 5)) over = Math.max(over, y - mean - gx * a - gz * b);
  const base = (a: number, b: number): number => mean + over * 0.8 + 0.06 + gx * a + gz * b;

  // Sand against the foot of it: high where the wind comes from, a long tail where it goes to, and some of it blown into the mouths.
  const heaps: Heap[] = [], blown = Math.atan2(WIND.x, -WIND.z);
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) / 8 * TAU, ux = Math.cos(a), uz = Math.sin(a);
    let r = form.r + 1; while (r > 5 && form.rock(ux * r, 0.6, uz * r) > 0) { r -= 0.5; if (late()) yield* rest(); }
    const px = ux * r, pz = uz * r;
    if (form.mouths.some((m) => Math.hypot(m.x - px, m.z - pz) < 7.5)) continue;
    const w = out(seat, px, pz), into = ((w.x - x) * WIND.x + (w.z - z) * WIND.z) / Math.max(1, r), high = (into < 0 ? 0.75 + 1.25 * into * into : 0.55 + 0.35 * into) * (0.8 + 0.4 * d(10 + k)), tail = into > 0.75;
    heaps.push(mound(w.x + (tail ? WIND.x * 2.5 : 0), w.z + (tail ? WIND.z * 2.5 : 0), high, tail ? 11 : 6.5 + 2 * d(20 + k), tail ? 5 : Math.max(5, high * 2.9), tail ? blown : Math.atan2(w.x - x, -(w.z - z)) + Math.PI / 2, d(30 + k)));
  }
  form.mouths.forEach((m, k) => { const w = out(seat, m.x + m.nx * 1.2, m.z + m.nz * 1.2); heaps.push(mound(w.x, w.z, k ? 0.6 : 0.8, 5.6, Math.max(4.4, m.wide * 0.95), heading(seat, Math.atan2(m.nx, -m.nz)), d(40 + k))); });
  // Each stands against the wall, wherever that is in its direction. (Looked for when somebody comes near.)
  const found: Store[] = [];
  const stand = (): boolean => {
    if (found.length === plan.stores.length) return false;
    const [kind, room, way] = plan.stores[found.length], [rx, rz, far] = form.rooms[room], dx = Math.cos(way), dz = Math.sin(way);
    let r = 0.6; while (r < far + 2 && Math.min(form.rock(rx + dx * r, 0.45, rz + dz * r), form.rock(rx + dx * r, 0.95, rz + dz * r)) > DEEP[kind] + 0.05) r += 0.04;
    return found.push({ kind, x: rx + dx * r, z: rz + dz * r, turn: Math.atan2(dx, -dz), dice: d(50 + found.length) }) > 0;
  };
  const bulk = (): (readonly [number, number, number])[] => found.flatMap(({ kind, x: a, z: b, turn: t }) => BULK[kind].map(([u, v, r]) => [a + Math.cos(t) * u - Math.sin(t) * v, b + Math.sin(t) * u + Math.cos(t) * v, r] as const));
  const lifted = (wx: number, wz: number): number => { let up = 0; for (const h of heaps) up = Math.max(up, heapUp(h, wx - h.x, wz - h.z)); return up; };

  let known: Ground | null = null, work: Generator<void, Ground> | null = null;
  const drop = (): void => { known = null; work = null; };
  /** One step more. */
  const go = (): void => { const r = (work ??= begin()).next(); if (!r.done) return; known = r.value; if (worked.push(drop) > KEPT) worked.shift()!(); };
  const ground = (): Ground => { while (!known) go(); return known; };
  // (The dunes are smooth: a point to a metre will do.)
  function* begin(): Generator<void, Ground> {
    const M = 54, dunes = new Float32Array(M * M);
    for (let b = 0; b < M; b++) { for (let a = 0; a < M; a++) { const w = out(seat, a - 26.5, b - 26.5); dunes[b * M + a] = sand(w.x, w.z) - base(a - 26.5, b - 26.5); if ((a & 7) === 7 && late()) yield* rest(); } }
    while (stand()) yield;
    return yield* explore(form, (a, b) => {
      const u = a + 26.5, v = b + 26.5, p = Math.floor(u), r = Math.floor(v), f = u - p, g = v - r, o = r * M + p, w = out(seat, a, b);
      return (dunes[o] * (1 - f) + dunes[o + 1] * f) * (1 - g) + (dunes[o + M] * (1 - f) + dunes[o + M + 1] * f) * g + lifted(w.x, w.z);
    }, d(3), bulk());
  }
  const cave: Cave = { form, get stores() { while (stand()) { /* all that are left */ } return found; }, base, own, ground, *ready() { while (!known) { go(); yield; } } };
  const away = (wx: number, wz: number): boolean => Math.hypot(wx - x, wz - z) > form.r + 2;
  const floor = (wx: number, wz: number): number => {
    if (away(wx, wz)) return -Infinity;
    come(wx, wz);
    const y = between(ground().floor, ox, oz);
    return y === y ? y + base(ox, oz) : -Infinity;
  };
  const place: CavePlace = {
    kind: "cave", i, j, x, z, turn, mirror, seed: d(4), layout, craft: "heron", age: 0.9, finds: [], heaps, mound: lifted, cave, floor,
    solid(at) {
      if (away(at.x, at.z)) return;
      const net = ground().out;
      come(at.x, at.z);
      let far = between(net, ox, oz);
      if (far <= 0) return;
      // Back along the shortest way to where there is room.
      for (let k = 0; k < 5 && far > 0; k++) {
        const e = 0.2, dx = between(net, ox + e, oz) - between(net, ox - e, oz), dz = between(net, ox, oz + e) - between(net, ox, oz - e), l = Math.hypot(dx, dz);
        if (l < 1e-6) break;
        ox -= dx / l * (far + 0.004); oz -= dz / l * (far + 0.004); far = between(net, ox, oz);
      }
      const q = mirror ? -ox : ox;
      at.x = x + c * q - s * oz; at.z = z + s * q + c * oz;
    },
    dark(wx, wz) { if (away(wx, wz)) return 0; come(wx, wz); return between(ground().dark, ox, oz); },
    shelter(wx, wz) { if (away(wx, wz)) return 0; come(wx, wz); const t = Math.min(1, Math.max(0, (between(ground().depth, ox, oz) - 1) / 5)); return t * t * (3 - 2 * t); },
    stone(wx, wy, wz) {
      const far = Math.hypot(wx - x, wz - z) - form.r - 2;
      if (far > 0) return far + 1; // (all of it lies well within that)
      come(wx, wz);
      const up = wy - base(ox, oz);
      return up > form.top + 3 ? up - form.top : form.rock(ox, up, oz);
    },
  };
  // One or two things, never none.
  const kinds: FindKind[] = (["rare", "cargo", "part"] as const).filter((k, n) => d(5 + n) < THERE[k]).slice(0, 2);
  if (!kinds.length) kinds.push(d(8) < 0.5 ? "cargo" : "part");
  for (const kind of kinds) {
    const [fx, fz, up, way, tilt] = plan.finds[kind], at = out(seat, fx, fz);
    let y = NaN;
    const find: Find = { ...at, kind, turn: heading(seat, way), tilt: mirror ? -tilt : tilt, get y() { return y === y ? y : y = Math.max(floor(at.x, at.z), sand(at.x, at.z) + lifted(at.x, at.z)) + up; }, set y(v) { y = v; } };
    place.finds.push(find);
  }
  return place;
}

/** Metres from a place in the world to the stone of a cave, less than 0 in it. */
export const nearCave = (p: CavePlace, x: number, y: number, z: number): number => p.stone!(x, y, z);
