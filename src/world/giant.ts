// The stranded giant: where its two halves lie, what keeps a walker out of its walls and in its rooms, how dark it is in
// there and what has been left. There is one of its kind, but each lies differently.
import { heading, heapUp, out, ROUND } from "./couriers";
import { WIND } from "./dunes";
import { BENT, BOW, CABIN, clamp, DECK, DOOR, DOORS, frameAt, giantForm, holesOf, MAST, ribsOf, section, skinAt, smooth, STERN, within, type Form } from "./giant-form";
import { deckAt, explore, hull, lies, type Ground, type Half } from "./giant-ground";
import { noise, rand2 } from "./noise";
import type { Find, FindKind, Heap, Place } from "./places";
import { oval } from "../walk/walker";

export interface Giant {
  form: Form;
  bow: Half; stern: Half;
  /** What one can stand on and how dark it is there, bow and stern: worked out by `ready`, or all at once by whoever asks first. */
  ground(): readonly [Ground, Ground];
  /** The same in small steps, long before anybody comes near. */
  ready(): Generator<void>;
  /** The arm of a wing that lies in the sand: from its root to its tip, in the wreck's space. */
  arm: { x: number; z: number; way: number; long: number };
}
export interface GiantPlace extends Place { giant: Giant }
export const isGiant = (p: Place): p is GiantPlace => p.kind === "giant";
/** Nothing of it lies farther from its middle (m). */
export const REACH = 80;

const { atan2, cos, hypot, max, min, PI, sin } = Math, TAU = PI * 2;
/** Where the torn ends lie in the wreck's space: x, z. */
const ENDS = { bow: [0, -7], stern: [2.2, 7.5] } as const;

function mound(x: number, z: number, high: number, long: number, wide: number, way: number, seed: number): Heap {
  const at = new Float32Array(ROUND * 3);
  let swept = 0;
  for (let k = 0; k < ROUND; k++) {
    const a = k / ROUND * TAU, along = cos(a) * sin(way) - sin(a) * cos(way), off = Math.sqrt(max(0, 1 - along * along));
    at[k * 3 + 1] = -high; at[k * 3 + 2] = (1 + 0.12 * noise(cos(a) * 1.6 + seed * 7, sin(a) * 1.6, 211)) / hypot(along / long, off / wide);
    swept = max(swept, at[k * 3 + 2]);
  }
  return { x, z, at, swept };
}
/** The three ways of a hull that points along `e` on the ground, rises by `pitch` towards the bow and leans to its right by `roll`. */
export function ways(e: number, pitch: number, roll: number): Pick<Half, "a" | "x" | "y" | "way"> {
  const a = [sin(e) * cos(pitch), -sin(pitch), cos(e) * cos(pitch)] as const, r = [cos(e), 0, -sin(e)] as const, u = [a[1] * r[2] - a[2] * r[1], a[2] * r[0] - a[0] * r[2], a[0] * r[1] - a[1] * r[0]] as const, c = cos(roll), s = sin(roll);
  return { a, x: [r[0] * c - u[0] * s, r[1] * c - u[1] * s, r[2] * c - u[2] * s], y: [u[0] * c + r[0] * s, u[1] * c + r[1] * s, u[2] * c + r[2] * s], way: [sin(e), cos(e)] };
}

/** In small steps; nothing if there is no way in which it could lie there. */
export function* raiseGiant(i: number, j: number, x: number, z: number, layout: number, sand: (x: number, z: number) => number): Generator<undefined, GiantPlace | null> {
  const d = (n: number): number => rand2(i, j, 260 + n), form = giantForm(d(4));
  // It lies the way in which the sand is most even under all of its length, and does not fall away before the door in its flank.
  let turn = 0, mirror = false, least = Infinity;
  for (let k = 0; k < 10; k++) {
    const way = (k + 0.6 * d(20 + k)) / 10 * TAU, h: number[] = [];
    for (let q = -4; q <= 4; q++) { const p = out({ x, z, turn: way, mirror: false }, 0, q * 15); h.push(sand(p.x, p.z)); }
    yield;
    const mean = h.reduce((s, v) => s + v) / 9, slope = h.reduce((s, v, q) => s + v * (q - 4), 0) / 60;
    for (const as of [false, true]) {
      const at = (a: number): number => { const p = out({ x, z, turn: way, mirror: as }, a, -30); return sand(p.x, p.z); }, falls = at(1) - at(13);
      if (falls > 1.0) continue;
      let bad = Math.abs(slope / 15) * 25 + d(40 + k * 2 + (as ? 1 : 0)) * 0.8 + Math.max(0, falls - 0.3);
      h.forEach((v, q) => { bad += Math.abs(v - mean - slope * (q - 4)) * 0.6; });
      if (bad < least) { least = bad; turn = way; mirror = as; }
    }
    yield;
  }
  if (least === Infinity) return null;
  const seat = { x, z, turn, mirror }, c = cos(turn), s = sin(turn), open = (a: number, b: number): number => { const w = out(seat, a, b); return sand(w.x, w.z); };
  const own = (wx: number, wz: number): [number, number] => [(c * (wx - x) + s * (wz - z)) * (mirror ? -1 : 1), c * (wz - z) - s * (wx - x)];

  // The bow: its deck begins a step over the sand at the break and rises towards the front, where it leans on a dune.
  const lean = 0.07 + 0.05 * d(1), e1 = (d(2) - 0.5) * 0.12, [bx, bz] = ENDS.bow, at1 = (far: number): number => open(bx - sin(e1) * far, bz - cos(e1) * far), foot = (at1(0) * 2 + at1(6)) / 3, rise = clamp((at1(42) - foot) / 42, -0.05, 0.12);
  const w1 = ways(e1, Math.atan(rise + 0.075 + 0.02 * d(3)), lean), bow: Half = { stern: false, s0: BOW, o: [bx, foot + 0.35 - DECK, bz], ...w1, holes: holesOf(form, false) };
  yield;
  // The stern: on its right side, half sunk.
  const e2 = 0.24 + 0.2 * d(5), [tx, tz] = ENDS.stern, at2 = (far: number): number => open(tx + sin(e2) * far, tz + cos(e2) * far), low = (at2(0) + at2(8)) / 2, fall = clamp((at2(44) - low) / 44, -0.12, 0.12);
  let stern: Half = { stern: true, s0: STERN, o: [tx, low + 1.25 + 0.35 * d(6), tz], ...ways(e2, -Math.atan(fall) , 1.12 + 0.12 * d(7)), holes: holesOf(form, true) };

  yield;
  const heaps: Heap[] = [], pile = (a: number, b: number, high: number, long: number, wide: number, way: number): void => { const w = out(seat, a, b); heaps.push(mound(w.x, w.z, high, long, wide, heading(seat, way), d(60 + heaps.length))); };
  const up = (wx: number, wz: number): number => { let most = 0; for (const h of heaps) most = max(most, heapUp(h, wx - h.x, wz - h.z)); return most; };
  // The dune under the bow comes up to the deck where one can step in through the flank.
  const [ex, , ez] = lies(bow, DOOR, 7.6, DECK), [mx, , mz] = lies(bow, DOOR - 6.5, 3.5, DECK);
  pile(mx, mz, 3, 25, 17, -e1);
  const door = out(seat, ex, ez), share = up(door.x, door.z) / 3;
  heaps.length = 0; pile(mx, mz, clamp((deckAt(bow, ex, ez) - 0.05 - open(ex, ez)) / max(0.3, share), 1.6, 5.2), 25, 17, -e1);
  // And the wind has blown the open sides of both halves full.
  const blown = atan2(WIND.x, -WIND.z) - turn, wind = mirror ? -blown : blown, against = (half: Half): number => (sin(wind) * half.way[1] + cos(wind) * half.way[0] < 0 ? 1 : -1);
  { const side = against(stern), p = lies(stern, 84, 0, 0), r = side > 0 ? 0 : -5.5; if (r) pile(p[0] + r * stern.way[1], p[2] - r * stern.way[0], 1.7, 19, 9, -e2 + PI); }
  { const p = lies(stern, 108, 0, 0); pile(p[0] + 1.5, p[2], 1.8, 13, 9, -e2 + PI); }
  { const p = lies(bow, 47, -9.5, DECK); pile(p[0], p[2], 1.0, 14, 6, -e1); }

  // It has sunk in just so far that one can walk in upright where its side is torn, over sand and not over a sill.
  {
    const s = frameAt(DOORS[1].k + 1), edge = (a: number): number => { const [u, v] = skinAt(s, a), [p, q, r] = lies(stern, s, u, v), w = out(seat, p, r); return q - sand(w.x, w.z) - up(w.x, w.z); }, high = edge(0.05), sill = edge(0.74);
    stern = { ...stern, o: [stern.o[0], stern.o[1] + Math.max(0, 2.75 - high) - Math.max(0, Math.min(sill + 0.15, high - 2.75)), stern.o[2]] };
  }
  yield;

  // One of its wings broke off when it came down and lies beside it.
  const [ax, , az] = lies(bow, 46, 0, 0), arm = { x: ax + 19.5 + 3 * d(8), z: az + 3 + 4 * d(9), way: 1.95 + 0.35 * d(10), long: 21 };

  let known: readonly [Ground, Ground] | null = null, work: Generator<void, readonly [Ground, Ground]> | null = null;
  const begin = function* (): Generator<void, readonly [Ground, Ground]> { const on = (a: number, b: number): number => { const w = out(seat, a, b); return sand(w.x, w.z) + up(w.x, w.z); }; return [yield* explore(form, bow, on), yield* explore(form, stern, on)]; };
  const ground = (): readonly [Ground, Ground] => { while (!known) { const r = (work ??= begin()).next(); if (r.done) known = r.value; } return known; };
  const giant: Giant = { form, bow, stern, ground, arm, *ready() { while (!known) { const r = (work ??= begin()).next(); if (r.done) known = r.value; else yield; } } };
  /** Along a half and to its right. */
  const on = (h: Half, a: number, b: number): [number, number] => { const p = a - h.o[0], q = b - h.o[2]; return [h.s0 + p * h.way[0] + q * h.way[1], p * h.way[1] - q * h.way[0]]; };
  /** What a net of the half nearest to a place says there. */
  const read = (wx: number, wz: number, what: keyof Ground): number => {
    if (hypot(wx - x, wz - z) > REACH) return NaN;
    const [a, b] = own(wx, wz), k = b > (bz + tz) / 2 ? 1 : 0, [u, v] = on(k ? stern : bow, a, b);
    return ground()[k][what].read(u, v);
  };
  const place: GiantPlace = {
    kind: "giant", i, j, x, z, turn, mirror, seed: form.seed, layout, craft: "heron", age: 0.55 + 0.4 * d(11), finds: [], heaps, mound: up, giant,
    solid(at) {
      if (hypot(at.x - x, at.z - z) > REACH) return;
      let [a, b] = own(at.x, at.z);
      const was = [a, b];
      { const p = { x: a, z: b }; oval(p, arm.x, arm.z, arm.way, arm.long / 2, 0.55); a = p.x; b = p.z; }
      const h = b > (bz + tz) / 2 ? stern : bow, net = ground()[h.stern ? 1 : 0].out;
      let [u, v] = on(h, a, b);
      // Back along the shortest way to where there is room.
      for (let k = 0; k < 6; k++) {
        const far = net.read(u, v), e = 0.2;
        if (!(far > 0)) break;
        const du = net.read(u + e, v) - net.read(u - e, v), dv = net.read(u, v + e) - net.read(u, v - e), l = hypot(du, dv);
        if (!(l > 1e-6)) break;
        u -= du / l * (far + 0.004); v -= dv / l * (far + 0.004);
      }
      a = h.o[0] + (u - h.s0) * h.way[0] + v * h.way[1]; b = h.o[2] + (u - h.s0) * h.way[1] - v * h.way[0];
      if (hypot(a - was[0], b - was[1]) < 1e-9) return;
      const w = out(seat, a, b); at.x = w.x; at.z = w.z;
    },
    floor(wx, wz) { const y = read(wx, wz, "floor"); return y === y ? y : -Infinity; },
    dark(wx, wz) { const day = read(wx, wz, "day"); return day === day ? smooth(0.80, 0.16, day) : 0; },
    shelter(wx, wz) { const deep = read(wx, wz, "deep"); return deep === deep ? smooth(1.5, 7, deep) : 0; },
  };
  // Three to five things: the rare one, if it is there, where it is darkest.
  const spots: [FindKind, Half, number, number, number, number, number, number][] = [["cargo", bow, 27.0, 2.35, 0.20, 0.5, 0.05, 1], ["part", stern, 95.5, 0.6, 0.13, 1.2, 0, 1], ["rare", bow, CABIN + 1.35, -0.8, 0.075, 0.4, 0, 0.62], ["part", bow, 45.5, -1.9, 0.13, 0.7, 0, 0.6], ["cargo", stern, 78.5, 3.4, 0.20, 1.9, 0.08, 0.55]];
  spots.forEach(([kind, h, at, side, over, way, tilt, often], k) => {
    if (d(30 + k) >= often && !(k === 3 && place.finds.length < 3)) return;
    const [a, b] = h.stern ? [h.o[0] + (at - h.s0) * h.way[0] + side * h.way[1], h.o[2] + (at - h.s0) * h.way[1] - side * h.way[0]] : ((p) => [p[0], p[2]])(lies(h, at, side, DECK)), w = out(seat, a, b);
    let y = NaN;
    const find: Find = { ...w, kind, turn: heading(seat, way), tilt: mirror ? -tilt : tilt, get y() { return y === y ? y : y = max(place.floor!(w.x, w.z), sand(w.x, w.z) + up(w.x, w.z)) + over; }, set y(v) { y = v; } };
    place.finds.push(find);
  });
  // (What it takes for that is only worked out once somebody flies near.)
  let stone: ReturnType<typeof stoneOf> | null = null;
  place.stone = (wx, wy, wz) => (stone ??= stoneOf(place, (a, b) => { const w = out(seat, a, b); return sand(w.x, w.z) + up(w.x, w.z); }))(wx, wy, wz);
  return place;
}

/** Metres to what is solid of it, less than 0 in it, for whoever flies: its two halves as if they were closed, the arm that
 * stands with its ribs, and the one in the sand. Between the halves it is open. */
function stoneOf(p: GiantPlace, ground: (x: number, z: number) => number): (x: number, y: number, z: number) => number {
  const { bow, stern, arm, form } = p.giant, c = cos(p.turn), s = sin(p.turn), side = p.mirror ? -1 : 1;
  /** From, to, and how thick: in the wreck's space. */
  const rods: [number, number, number, number, number, number, number][] = [], rod = (a: readonly number[], b: readonly number[], r: number): void => { rods.push([a[0], a[1], a[2], b[0], b[1], b[2], r]); };
  const at = ([x, y, z]: readonly [number, number, number]): readonly number[] => lies(bow, z, x, y);
  for (let k = 0; k + 1 < MAST.length; k++) rod(at(MAST[k]), at(MAST[k + 1]), 1.0);
  for (const { from, to, left } of ribsOf(form.seed)) rod(at(from), at([from[0] + (to[0] - from[0]) * left, from[1] + (to[1] - from[1]) * left + BENT * 4 * left * (1 - 0.5 * left), from[2] + (to[2] - from[2]) * left]), 0.6);
  { const x = sin(arm.way) * arm.long / 2, z = -cos(arm.way) * arm.long / 2; rod([arm.x - x, ground(arm.x - x, arm.z - z) + 0.8, arm.z - z], [arm.x + x, ground(arm.x + x, arm.z + z) + 0.8, arm.z + z], 1.3); }
  // From farther off a few thick ones will do, which never promise more room than there is.
  const fine = rods.splice(0);
  rod(at([0, 0.5, 6]), at([0, 0, BOW - 4]), 8); rod(lies(stern, STERN + 4, 0, 0), lies(stern, 115, 0, 2), 8); rod(at([-10.5, 7.5, 47]), at([-11.8, 15.5, 55]), 10.5); rod(at(MAST[1]), at(MAST[4]), 6); rods.push(fine[fine.length - 1]);
  const coarse = rods, toRods = (list: typeof rods, a: number, y: number, b: number): number => {
    let least = 1e9;
    for (const [ax, ay, az, bx, by, bz, r] of list) {
      const ex = bx - ax, ey = by - ay, ez = bz - az, px = a - ax, py = y - ay, pz = b - az, t = clamp((px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez), 0, 1);
      least = min(least, hypot(px - ex * t, py - ey * t, pz - ez * t) - r);
    }
    return least;
  };
  const frame = { wide: 0, high: 0, mid: 0 };
  return (wx, wy, wz) => {
    const dx = wx - p.x, dz = wz - p.z, a = (c * dx + s * dz) * side, b = c * dz - s * dx, about = toRods(coarse, a, wy, b);
    if (about > 25) return about;
    let least = toRods(fine, a, wy, b);
    for (const h of [bow, stern]) {
      const [t, u, v] = hull(h, a, wy, b), from = h.stern ? STERN - 1 : 0.5, to = h.stern ? 121 : BOW + 1, past = max(from - t, t - to), at = clamp(t, from, to), { out: r } = within(at, u, v), { high, mid } = section(at, frame), off = r > 0.1 ? (1 - 1 / r) * hypot(u, v - mid) : -0.9 * high;
      least = min(least, past <= 0 ? max(off, past) : hypot(past, max(0, off)));
    }
    return least;
  };
}
