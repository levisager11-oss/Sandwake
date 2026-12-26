// Where bridges of rock, windows and pillars stand in the gorges of the canyon: few of them, each where the gorge runs straight enough
// that one sees it long before one is there, and never two of the same kind one after the other. Well away from the havens, from the
// way on which one comes to them, and from the waterfalls. In small steps, because all of those may have to be found first.
import { draughtAt, wallNear } from "./canyon";
import { fallAhead, FALLS } from "./falls-site";
import { farFrom } from "./hanging-spots";
import { havensNear, lookAhead as havensAhead } from "./havens";
import { cutAt, depthOf, FLOOR, GORGES, SHELF } from "./lands";
import { rand2 } from "./noise";
import type { Near } from "./rocks";

/** What stands in a narrow gorge: a thin bridge under the rim, a thick one from shelf to shelf, one of each behind one another, a wall
 * with a gate in it, and one that comes down aslant from the rim. And in a wide one: a fin with a window, a pillar, an arch with one foot on the floor,
 * a bridge on a pier in the middle, and two spires. */
export type BridgeKind = "high" | "low" | "twin" | "gate" | "slant" | "window" | "pillar" | "arch" | "pier" | "pair";
const NARROW = ["high", "low", "twin", "gate", "slant"] as const, WIDE = ["window", "pillar", "arch", "pier", "pair"] as const;
export interface Spot {
  i: number; j: number; kind: BridgeKind;
  /** On the middle of the gorge; in which of the two kinds of gorge. */
  x: number; z: number; k: 0 | 1;
  /** Across the gorge, towards the wall it stands on if it does so on one alone; along it is (-az, ax). */
  ax: number; az: number;
  /** Half the width of the floor (m), and from how far one sees it on the way that sees it less. */
  wide: number; seen: number;
}

/** Side of the squares with one of them at most (m), and how far apart two of them are at least. */
export const NET = 1400;
const APART = 950;
/** So far inside the land they are (m); so far their middle lies from everything that belongs to a haven and from a waterfall, in a wide gorge and in a narrow one: with that
 * nothing of them is nearer than half a kilometre. */
const INSIDE = 4200, CLEAR = [760, 660] as const;
/** One sees each from so far at least, on both ways (m). */
export const SEEN = 690;
/** So long one remembers what one has passed last (m). */
const MEMORY = 8800;
const TRIES = 44;
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** How far one goes from a place in a direction until so much of the wall (a share of its thickness) lies behind one (m). Infinity: too far. */
export function wallAt(x: number, z: number, nx: number, nz: number, k: 0 | 1, share: number): number {
  const past = (d: number): number => { const c = cutAt(x + nx * d, z + nz * d, k); return c.off - c.wide - share * GORGES[k].wall; }, most = k ? 170 : 330, step = k ? 6 : 10;
  let d = k ? 14 : 40; while (d < most && past(d) < 0) d += step;
  if (d >= most) return Infinity;
  let lo = d - step, hi = d; for (let n = 0; n < 5; n++) { const m = (lo + hi) / 2; if (past(m) < 0) lo = m; else hi = m; }
  return hi;
}

/** From how far along the gorge one sees what stands at a place, `y` high; at most `most` (m). */
export function seenFrom(x0: number, z0: number, k: 0 | 1, tx: number, tz: number, y: number, most: number): number {
  let x = x0, z = z0, seen = 0;
  for (let far = 0; far < most;) {
    // Along the middle of the gorge, a step at a time.
    x += tx * 45; z += tz * 45; far += 45;
    const c = cutAt(x, z, k), m = Math.min(40, c.off * c.real) * 0.7; x -= c.ax * m; z -= c.az * m;
    let sx = -c.az, sz = c.ax; if (sx * tx + sz * tz < 0) { sx = -sx; sz = -sz; } tx = sx; tz = sz;
    if (far < 260) continue;
    const dx = x - x0, dz = z - z0, d = Math.hypot(dx, dz), n = Math.ceil(d / 48); let free = true;
    for (let i = 1; i < n && free; i++) free = wallNear(x0 + dx * i / n, y, z0 + dz * i / n, near, true) && near.d > 5;
    if (free) seen = d; else if (far - seen > 240) break;
  }
  return seen;
}

/** `sheer`: a window could stand there. */
interface Tried extends Spot { good: number; sheer: boolean }
/** What a place in a gorge would carry, or null. */
function* tried(i: number, j: number, x0: number, z0: number, k: 0 | 1, side: 1 | -1, dice: number): Generator<undefined, Tried | null> {
  let x = x0, z = z0, c = cutAt(x, z, k);
  for (let n = 0; n < 6; n++) { const m = Math.min(90, c.off * c.real) * 0.95; x -= c.ax * m; z -= c.az * m; c = cutAt(x, z, k); }
  if (c.off > 2 || c.real > 1.45 || depthOf("canyon", x, z) < INSIDE || x < i * NET || x > (i + 1) * NET || z < j * NET || z > (j + 1) * NET) return null;
  x = Math.round(x); z = Math.round(z); c = cutAt(x, z, k);
  // (Which way "across" points changes in the middle of a gorge: taken as if one stood on the same side of it always.)
  let ax = c.ax * c.side * side, az = c.az * c.side * side; const wide = c.wide * c.real, tx = -az, tz = ax, kind = (k ? NARROW : WIDE)[mod(i + 2 * j, 5)], own = GORGES[k].wall; let sheer = false;
  yield;
  if (k) {
    // Both walls whole and as good as straight, no other gorge near by.
    const c0 = cutAt(x, z, 0); if (c0.off - c0.wide < GORGES[0].wall + 110) return null;
    const reach = kind === "twin" ? 96 : 56;
    for (const way of [1, -1] as const) {
      let least = Infinity, most = 0;
      for (const s of [-reach, -reach / 2, 0, reach / 2, reach]) { const d = wallAt(x + tx * s, z + tz * s, ax * way, az * way, 1, SHELF[1]); if (d === Infinity) return null; least = Math.min(least, d); most = Math.max(most, d); }
      if (most - least > 24 || least < 48 || most > 122) return null;
      for (const s of [-reach, 0, reach]) { const p = cutAt(x + tx * s + ax * way * (most + 62), z + tz * s + az * way * (most + 62), 1); if (p.off - p.wide < own * 1.15) return null; }
      yield;
    }
  } else {
    if (wide < 92) return null;
    const whole = (way: 1 | -1): boolean => {
      let least = Infinity, most = 0;
      for (const s of [-54, -27, 0, 27, 54]) { const px = x + tx * s, pz = z + tz * s, d = wallAt(px, pz, ax * way, az * way, 0, SHELF[0]), e = wallAt(px, pz, ax * way, az * way, 0, 1); if (d === Infinity || e === Infinity || e - d > 118) return false; least = Math.min(least, d); most = Math.max(most, d); for (const a of [d - 8, d + 40, e + 10]) { const q = cutAt(px + ax * way * a, pz + az * way * a, 1); if (q.off - q.wide < GORGES[1].wall + 6) return false; } }
      return most - least < 26 && most < 190;
    };
    if (kind !== "pier") { sheer = whole(1); if (!sheer && whole(-1)) { sheer = true; ax = -ax; az = -az; } if (!sheer && (kind === "window" || kind === "arch")) return null; }
    else if (kind === "pier") { if (wide > 132 || !whole(1) || !whole(-1)) return null; }
    yield;
  }
  // The gorge hardly bends before it: whoever wants to go through has to come into line with it first.
  for (const way of [1, -1]) {
    let px = x, pz = z, ux = tx * way, uz = tz * way;
    for (let n = 0; n < 6; n++) { px += ux * 50; pz += uz * 50; const c = cutAt(px, pz, k), m = Math.min(50, c.off * c.real) * 0.7; px -= c.ax * m; pz -= c.az * m; const sign = -c.az * ux + c.ax * uz < 0 ? -1 : 1; ux = -c.az * sign; uz = c.ax * sign;
      // (And where he has to aim well no wind from a side gorge comes at him.)
      if (!k && kind !== "pillar" && kind !== "pair") for (const v of [-45, 45]) { const w = draughtAt(px + ax * v, FLOOR + 65, pz + az * v); if (Math.abs(w.x * uz - w.z * ux) > 5) return null; }
    }
    if (Math.abs((px - x) * ax + (pz - z) * az) > 62) return null;
  }
  yield;
  const y = FLOOR + (k ? 105 : 85), a = seenFrom(x, z, k, tx, tz, y, 1500); yield;
  if (a < SEEN) return null;
  const b = seenFrom(x, z, k, -tx, -tz, y, 1500); yield;
  if (b < SEEN) return null;
  // Where a side gorge comes in a pillar is seen from three sides.
  const q = cutAt(x, z, 1), mouth = !k && (kind === "pillar" || kind === "pair") && q.off * q.real < 260 ? 0.35 : 0;
  return { i, j, kind, x, z, k, ax, az, wide, sheer, seen: Math.min(a, b), good: Math.min(a, b, 1200) / 1200 + 0.4 * Math.max(a, b) / 1500 + mouth + 0.55 * dice + (k ? 0 : 0.25) };
}

const firsts = new Map<string, Tried | null>(), begun = new Map<string, Generator<undefined, Tried | null>>();
/** The best place of a square, whatever stands in the squares beside it. */
function* first(i: number, j: number): Generator<undefined, Tried | null> {
  const key = i + "," + j, known = firsts.get(key);
  if (known !== undefined) return known;
  // (Asked for by up to nine squares: whoever comes second goes on where the first has got to.)
  let work = begun.get(key); if (!work) begun.set(key, work = find(i, j));
  for (;;) {
    const r = work.next(), done = firsts.get(key);
    if (done !== undefined) return done;
    if (r.done) { begun.delete(key); if (firsts.size > 900) firsts.delete(firsts.keys().next().value!); firsts.set(key, r.value); return r.value; }
    yield;
  }
}
function* find(i: number, j: number): Generator<undefined, Tried | null> {
  if (depthOf("canyon", (i + 0.5) * NET, (j + 0.5) * NET) < INSIDE - NET) return null;
  let list: Tried[] = [];
  for (let n = 0; n < TRIES; n++) {
    const x = (i + 0.06 + 0.88 * rand2(i * 61 + n, j, 801)) * NET, z = (j + 0.06 + 0.88 * rand2(i, j * 61 + n, 802)) * NET;
    if (n % 6 === 5) yield;
    for (const k of [0, 1] as const) {
      const c = cutAt(x, z, k); if (c.off * c.real > (k ? 150 : 260)) continue;
      const t = yield* tried(i, j, x, z, k, rand2(i, j, 803) < 0.5 ? 1 : -1, rand2(i * 61 + n, j * 7 + k, 804)); if (t) list.push(t);
    }
  }
  list = list.sort((a, b) => b.good - a.good);
  for (const t of list) if (yield* clear(t)) return t;
  return null;
}
/** Whether neither a haven nor a waterfall is too near. */
function* clear(t: Tried): Generator<undefined, boolean> {
  const { x, z } = t, room = CLEAR[t.k], DRY = room + 60;
  for (let a = Math.floor((x - DRY) / FALLS); a <= Math.floor((x + DRY) / FALLS); a++) for (let b = Math.floor((z - DRY) / FALLS); b <= Math.floor((z + DRY) / FALLS); b++) { const f = yield* fallAhead(a, b); if (f && Math.hypot(f.x - x, f.z - z) < DRY) return false; }
  while (!havensAhead(x, z, 1500, 0.25)) yield;
  return havensNear(x, z, 1500).every((h) => h.land === "canyon" ? farFrom(h.x, h.z, Math.sin(h.wall), -Math.cos(h.wall), x, z) > room : Math.hypot(h.x - x, h.z - z) > 900);
}
/** The best place of a square, unless a better one lies too near in a square beside it. */
function* stands(i: number, j: number): Generator<undefined, Tried | null> {
  const own = yield* first(i, j); if (!own) return null;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    if (!a && !b) continue;
    const o = yield* first(i + a, j + b);
    if (o && Math.hypot(o.x - own.x, o.z - own.z) < APART && better(o, own)) return null;
  }
  return own;
}
const better = (a: Tried, b: Tried): boolean => a.good > b.good || a.good === b.good && (a.i - b.i || a.j - b.j) > 0;
/** The next one that somebody meets who flies on from here along the gorge, if it is not too far to be remembered. */
function* next(own: Tried, way: 1 | -1): Generator<undefined, Tried | null> {
  let { x, z } = own, tx = -own.az * way, tz = own.ax * way;
  for (let far = 0, n = 0; far < MEMORY; far += 60) {
    x += tx * 60; z += tz * 60;
    const c = cutAt(x, z, own.k), m = Math.min(60, c.off * c.real) * 0.8; x -= c.ax * m; z -= c.az * m;
    let sx = -c.az, sz = c.ax; if (sx * tx + sz * tz < 0) { sx = -sx; sz = -sz; } tx = sx; tz = sz;
    if (++n % 8 === 0) yield;
    const o = yield* stands(Math.floor(x / NET), Math.floor(z / NET)); if (o && o !== own && o.k === own.k && Math.hypot(o.x - x, o.z - z) < 75) return o;
  }
  return null;
}
const kinds = new Map<string, BridgeKind | null>();
/** What it is in the end: two squares that touch never have the same kind, but the next one along the gorge may. Then the lesser of the two becomes something else, or nothing. */
function* kindOf(own: Tried): Generator<undefined, BridgeKind | null> {
  const key = own.i + "," + own.j, known = kinds.get(key); if (known !== undefined) return known;
  const taken: (BridgeKind | null)[] = [];
  for (const way of [1, -1] as const) { const o = yield* next(own, way); if (o && better(o, own)) taken.push(yield* kindOf(o)); }
  const others: readonly BridgeKind[] = own.k ? ["high", "low", "gate", "slant"] : own.sheer ? ["pillar", "pair", "window"] : ["pillar", "pair"], kind = taken.includes(own.kind) ? others.find((k) => !taken.includes(k)) ?? null : own.kind;
  if (kinds.size > 900) kinds.delete(kinds.keys().next().value!);
  kinds.set(key, kind); return kind;
}
/** What stands in a square, or null. */
export function* spotIn(i: number, j: number): Generator<undefined, Spot | null> { const own = yield* stands(i, j), kind = own && (yield* kindOf(own)); return kind ? { ...own!, kind } : null; }
