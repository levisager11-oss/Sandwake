// How the villages on the walls of the gorges are laid out: three ways in which one can have grown, two for those that somebody
// has drawn first, and what is left of one when everybody has gone. See hanging.ts for the space it all lies in.
import type { Lie, Side } from "./hanging-lie";
import { archAt, ceilingAt, clamp, Hanger, rearAt, TAU, WIDE, type Hanging, type Home, type Make } from "./hanging";
import { inX, inZ, outX, outZ, type P3 } from "./stilts";

export type Kind = "warm" | "cold" | "left";

/** The village of a haven: `i`, `j` its square in the net. The same every time. What the walls are like it only knows from `lie`. In small steps. */
export function* hangOut(i: number, j: number, kind: Kind, lie: Lie, far: number): Generator<undefined, Hanging> {
  const mod = (n: number, m: number): number => ((n % m) + m) % m, seed = (i * 8263 + j * 92821) | 0;
  // (Neighbours in the net never get the same one.)
  const [plan, lay] = kind === "cold" ? COLD[mod(i + j, COLD.length)] : GROWN[mod(i + j, GROWN.length)];
  const b = new Hanger(seed, lie, far, plan);
  b.v.strict = kind === "cold"; b.v.left = kind === "left";
  carry(b); yield;
  yield* lay(b);
  if (kind === "left") forsake(b);
  return b.v;
}

// --- What every one of them has ------------------------------------------------------------------------------------
/** What the table rests on: a fan of long timbers from the lower cliff, and posts where the shelf lies under it. */
function carry(b: Hanger): void {
  const { v, lie } = b, put = (x: number, foot: number, z: number, r: number): void => { const y0 = foot + (v.strict ? 0 : b.between(-1.5, 1.5)), x0 = x * 0.80; v.struts.push({ a: [x0, y0, lie.face(1, x0, y0) - 0.6], b: [x, -1.2, z], r }); };
  const rim = (x: number, r: number): number => v.far + Math.sqrt(Math.max(0, r * r - x * x));
  for (let k = -3; k <= 3; k++) { const x = k * 9.2; put(x, -56, rim(x, 32.4), 0.42); put(x, -45, rim(x, 32.4) * 0.45 + v.far * 0.55 + 2, 0.36); put(x, -33, v.far - 6, 0.32); }
  for (const [r, n] of [[31.6, 28], [21, 18]] as const) for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * TAU, x = Math.sin(a) * r, z = v.far + Math.cos(a) * r, y = lie.ground(x, z); if (y > -17) v.struts.push({ a: [x, y - 0.6, z], b: [x, -1.1, z], r: 0.24 }); }
}

/** Decks of boards up a wall, or down it (`way` -1), each reached from one before, with houses on them. Gives their numbers. */
interface Climb { lo: number; hi: number; low: number; top: number; n: number; way?: 1 | -1; from?: number; tall?: number; makes?: readonly Make[]; deep?: number; roomy?: number }
function* climb(b: Hanger, side: Side, x0: number, y0: number, o: Climb): Generator<undefined, number[]> {
  const { v } = b, way = o.way ?? 1, list: number[] = [], heights = new Map<number, number>();
  const raise = (x: number, y: number, base: number): boolean => {
    const floors = b.chance(0.16 * (o.tall ?? 1)) ? 3 : b.chance(0.48 * (o.tall ?? 1)) ? 2 : 1, hx = b.between(3.2, 6.6) * (o.roomy ?? 1), deep = b.between(5.2, 6.6) * (o.deep ?? 1), up = floors * 2.7 + 2.3;
    if (x - hx < o.lo || x + hx > o.hi || y < o.low || y + up > o.top) return false;
    const mark = [v.decks.length, v.homes.length, v.struts.length, v.ways.length, b.full.length], n = b.ledge(side, x, y, hx, deep, { up }); if (n < 0) return false;
    // Houses side by side on it, a walk before them.
    let most = 0; for (let a = -hx + 0.25; a < hx - 3;) {
      let wide = Math.min(hx - 0.2 - a, b.between(3.9, 6.2)); if (hx - a - wide < 3.6 && hx - a < 7) wide = hx - 0.2 - a; if (wide < 3.2) break;
      if (list.length && b.chance(0.12) && a > -hx + 1) { a += wide; continue; }
      const f = b.chance(0.7) ? floors : Math.max(1, floors - 1), h = b.home(n, a + wide / 2, wide / 2 - 0.1, deep - b.between(1.45, 1.8), { floors: f, ...(o.makes ? { make: b.pick(o.makes) } : {}) }); most = Math.max(most, f * h.high + h.peak + 0.4);
      for (let q = 1; q < f; q++) if (b.chance(0.7)) h.balconies.push(q);
      a += wide + (b.chance(0.5) ? 0.05 : b.between(0.7, 1.6));
    }
    heights.set(n, Math.max(most, 2.6));
    if (base >= 0) {
      const p = v.decks[base], q = v.decks[n], over = Math.abs(q.x - p.x) < p.hx + q.hx - 1.4, w = over ? q.y > p.y ? b.ladder(base, n) : b.ladder(n, base) : b.join(base, n);
      // (No way there that one could go: then it was never built.)
      if (!w || (w.kind === "ladder" && Math.abs(w.a[1] - w.b[1]) > 13)) { [v.decks, v.homes, v.struts, v.ways, b.full].forEach((l, k) => { (l as unknown[]).length = mark[k]; }); heights.delete(n); return false; }
    }
    list.push(n); return true;
  };
  for (let t = 0; t < 30 && !list.length; t++) raise(clamp(x0 + b.between(-1, 1) * t * 0.6, o.lo + 4, o.hi - 4), y0 + b.between(-0.6, 0.6) * Math.min(6, t), o.from ?? -1);
  yield;
  for (let t = 0; t < 260 && list.length && list.length < o.n; t++) {
    if (t % 6 === 5) yield;
    const base = b.chance(0.55) ? list[list.length - 1] : b.pick(list), p = v.decks[base];
    if (b.chance(0.62)) { const x = p.x + b.between(-1, 1) * (p.hx + 1.5); if (way > 0) raise(x, p.y + heights.get(base)! + b.between(1.6, 3.2), base); else raise(x, p.y - b.between(6.6, 10.5), base); }
    else { const e = b.chance(0.5) ? 1 : -1; raise(p.x + e * (p.hx + b.between(4.6, 12)), p.y + b.between(-2.8, 2.8), base); }
  }
  return list;
}

/** Tall houses side by side on the edge of a shelf: half of each stands on the rock and half of it out over the gorge, and some floors hang below the edge. */
function along(b: Hanger, side: Side, from: number, to: number, o: { above: readonly [number, number]; below: readonly [number, number]; out?: readonly [number, number]; gap?: number; makes?: readonly Make[] }): Home[] {
  const { lie } = b, list: Home[] = [];
  for (let x = from; x < to - 4.4;) {
    const hx = Math.min((to - x) / 2, b.between(2.5, 3.9)), m = x + hx, [bz, by] = lie.brink(side, m), high = b.between(2.5, 2.85), below = Math.round(b.between(o.below[0] - 0.49, o.below[1] + 0.49)), above = Math.round(b.between(o.above[0] - 0.49, o.above[1] + 0.49)), y = by + 0.7 - below * high, out = b.between(...(o.out ?? [2.4, 3.8]));
    const h = b.perch(side, m, y, hx, Math.max(1.6, Math.abs(bz + side * out - lie.face(side, m, y))), { floors: below + above, high, back: true, ...(o.makes ? { make: b.pick(o.makes) } : {}) });
    if (h) { for (let q = 0; q < h.floors; q++) if (b.chance(q === 0 ? 0.25 : 0.6)) h.balconies.push(q); list.push(h); }
    x += hx * 2 + (b.chance(0.55) ? 0.06 : b.between(0.8, o.gap ?? 2.6));
  }
  return list;
}

/** Terraces on the shelf, one behind the other up its slope: gardens, yards, a few houses, and steps between them. `rows`: how many; the first is the one on which one arrives. */
interface Slope { rows: number; from: number; wide: number; soil: number; homes: number; makes?: readonly Make[] }
function* slope(b: Hanger, side: Side, x0: number, o: Slope): Generator<undefined, number[][]> {
  const { v, lie } = b, rows: number[][] = []; let front = o.from;
  for (let r = 0; r < o.rows; r++) {
    const deep = r ? b.between(6.4, 8.2) : 9.4, half = r ? o.wide * b.between(0.78, 1) : Math.min(o.wide, 13), mid = r ? x0 + b.between(-4, 4) : x0, cuts = [-half]; while (r && cuts[cuts.length - 1] < half - 16) cuts.push(cuts[cuts.length - 1] + b.between(10, 19)); cuts.push(half); if (cuts.length > 2 && half - cuts[cuts.length - 2] < 6) cuts.splice(-2, 1);
    const row: number[] = []; let back = front;
    for (let k = 0; k + 1 < cuts.length; k++) {
      const hx = (cuts[k + 1] - cuts[k]) / 2 - (r ? 0.5 : 0), x = mid + (cuts[k] + cuts[k + 1]) / 2, dz = r ? b.between(-0.9, 0.9) : 0, zf = front + dz * side; let y = -1e9;
      for (const a of [-1, -0.5, 0, 0.5, 1]) for (const d of [0, 0.5, 1]) y = Math.max(y, lie.ground(x + a * hx, zf - side * deep * d) + 0.22);
      if (y > lie.heel(side, x)[1] + 1.2) continue;
      const soil = r > 0 && b.chance(o.soil), n = b.terrace(side, x, zf - side * deep / 2, y, hx, deep / 2, side > 0 ? 0 : Math.PI, { soil, rail: !soil, must: true, up: 0.3 }); row.push(n); back = zf - side * deep;
      if (!soil && r && b.chance(o.homes)) for (let a = -hx + 0.8; a < hx - 5;) { const w = b.between(4.4, 6.4), g = b.chance(0.45), floors = b.chance(0.45) ? 2 : 1; if (a + w > hx - 0.5) break; const p = v.decks[n], hz = b.between(2.1, 2.6), c = a + w / 2, z = -p.hz + 0.35 + hz; const hs = { side, x: outX(p, c, z), z: outZ(p, c, z), y, hx: w / 2, hz, turn: p.turn + b.between(-0.03, 0.03), floors, high: b.between(2.45, 2.75), deck: n, back: true, cover: g ? "gable" as const : "shed" as const, ...(o.makes ? { make: b.pick(o.makes) } : {}) }; b.put(hs); b.full.push(b.boxOf(hs, hs.hx, hs.hz, y, y + floors * hs.high + 2)); a += w + b.between(0.9, 5); }
    }
    if (!row.length) break;
    rows.push(row); front = back + side * 0.35; yield;
  }
  // Steps along the walls between them.
  for (let r = 1; r < rows.length; r++) { let done = 0; for (const n of rows[r]) for (const m of rows[r - 1]) {
    const q = v.decks[n], p = v.decks[m], x0_ = Math.max(q.x - q.hx, p.x - p.hx) + 0.4, x1_ = Math.min(q.x + q.hx, p.x + p.hx) - 0.4, rise = q.y - p.y, run = rise * 1.25; if (x1_ - x0_ < run + 1.6 || done > 1) continue;
    const e = b.chance(0.5) ? 1 : -1, xa = b.between(x0_ + 0.4, x1_ - run - 0.4), z = q.z + side * (q.hz + 0.85), foot: P3 = [e > 0 ? xa : xa + run, p.y, z], head: P3 = [e > 0 ? xa + run : xa, q.y, z];
    if (v.homes.some((h) => h.deck === m && [0, 0.3, 0.6, 1].some((t) => { const x = foot[0] + (head[0] - foot[0]) * t; return Math.abs(inX(h, x, z)) < h.hx + 1 && Math.abs(inZ(h, x, z)) < h.hz + 1; }))) continue;
    b.way(m, n, foot, head, 1.4, "steps"); q.gates.push({ x: head[0] + e * 0.8, z: q.z + side * q.hz, wide: 2.4 }, { x: head[0], z: q.z + side * q.hz, wide: 2.4 }); done++;
  } }
  return rows;
}
/** The gangway from the first terrace to the table. */
function arrive(b: Hanger, gate: number): void {
  const { v } = b, p = v.decks[gate], x = clamp(p.x, -9, 9), z = p.z + p.hz, tz = v.far - Math.sqrt(33.4 ** 2 - x * x);
  v.gate = gate; v.gangway = { a: [x, p.y, z - 0.2], b: [x, 0.03, tz] }; p.gates.push({ x, z, wide: 3.4 });
}
/** A stand of beams on the edge of a shelf, and which terrace or none it is joined to. */
function head(b: Hanger, side: Side, x: number, hx: number, deep = 4.4): number { const [, y] = b.lie.brink(side, x); return b.ledge(side, x, y + 0.5, hx, deep, { must: true, up: 2 }); }

/** The long bridge from edge to edge, beside the table and lower than that. */
function across(b: Hanger, x0: number, x1: number): [number, number] {
  const { v } = b, p = head(b, 1, x0, 3.1), q = head(b, -1, x1, 3.1), P = v.decks[p], Q = v.decks[q], a = b.edge(p, (x0 + x1) / 2, v.far + 60, 0.4), c = b.edge(q, (x0 + x1) / 2, v.far + 60, 0.4), long = Math.hypot(c[0] - a[0], c[2] - a[2]);
  v.span = { a, b: c, sag: long * (v.strict ? 0.035 : b.between(0.062, 0.075)), wide: 1.1, lost: null };
  P.gates.push({ x: a[0], z: a[2], wide: 2.6 }); Q.gates.push({ x: c[0], z: c[2], wide: 2.6 });
  return [p, q];
}
/** A path over the rubble, beaten or laid with boards: from a stand on the edge to the nearest terrace. */
function link(b: Hanger, deck: number, to: readonly number[]): void {
  const { v } = b, p = v.decks[deck], best = [...to].sort((m, n) => gapOf(v.decks[m], p) - gapOf(v.decks[n], p))[0]; if (best === undefined) return;
  b.join(deck, best, { wide: 1.5, ...(gapOf(v.decks[best], p) > 6.5 ? { kind: "steps" as const } : {}) });
}
const gapOf = (p: { x: number; z: number; hx: number }, q: { x: number; z: number; hx: number }): number => Math.hypot(Math.max(0, Math.abs(p.x - q.x) - p.hx - q.hx), p.z - q.z);

/** Water from a spring high on the wall, led along it in wooden channels that fall a little; where one ends it drops into the next, and at last over the edge. */
function water(b: Hanger, x0: number, y0: number, legs: readonly (readonly [number, number])[]): void {
  const { v, lie } = b; let x = x0, y = y0;
  for (const [to, down] of legs) {
    const path: P3[] = [], n = Math.max(2, Math.round(Math.abs(to - x) / 3.2)), y1 = y - Math.abs(to - x) * 0.045;
    for (let k = 0; k <= n; k++) { const t = k / n, px = x + (to - x) * t, py = y + (y1 - y) * t; path.push([px, py, lie.face(1, px, py) + 0.75 + (k === n ? 0.9 : 0)]); }
    v.channels.push({ path }); for (let k = 0; k < n; k++) b.full.push({ x0: Math.min(path[k][0], path[k + 1][0]), x1: Math.max(path[k][0], path[k + 1][0]), y0: path[k + 1][1] - 0.7, y1: path[k][1] + 0.5, z0: path[k][2] - 1, z1: path[k][2] + 0.6 });
    const e = path[n], fall = Math.min(down, e[1] - 1 - lie.ground(e[0], e[2] + 0.5)); v.drops.push({ x: e[0] + Math.sign(to - x) * 0.4, y: e[1] - 0.1, z: e[2] + 0.15, deep: Math.max(1, fall) });
    b.full.push({ x0: e[0] - 0.8, x1: e[0] + 0.8, y0: e[1] - down, y1: e[1], z0: e[2] - 1, z1: e[2] + 1 });
    x = to; y = e[1] - fall;
  }
}

// --- Those that have grown -------------------------------------------------------------------------------------------
/** A whole town in one great hollow of the cliff, stone upon stone up to its roof, with gardens on the slope below it. */
function* palace(b: Hanger): Generator<undefined, void> {
  const { v, lie } = b, e = b.chance(0.5) ? 1 : -1, mid = e * b.between(3, 8), half = b.between(35, 40), y = Math.max(...[-30, -15, 0, 15, 30].map((x) => lie.heel(1, mid + x)[1])) + 0.6;
  const o = v.hollow = { x0: mid - half, x1: mid + half, y, high: b.between(23, 26), deep: b.between(27, 30), step: b.between(3.2, 3.8), back: 13 };
  b.full.push({ x0: o.x0 - 1, x1: o.x1 + 1, y0: y - 3, y1: y + o.high + 2, z0: -80, z1: lie.face(1, mid, y) + 1 });
  yield;
  // The rows of the town: the farthest back highest.
  const row = (d: number, lift: number, tall: readonly [number, number], gap: number): void => {
    for (let x = o.x0 + 6; x < o.x1 - 8;) {
      const w = b.between(3.8, 6.6), m = x + w / 2, z0 = lie.face(1, m, y), hz = b.between(1.9, 2.5), z = z0 - d - hz + b.between(-0.5, 0.7), base = y + lift, room = Math.min(ceilingAt(o, lie, x, z), ceilingAt(o, lie, x + w, z)) - base, rear = Math.max(rearAt(o, lie, x), rearAt(o, lie, x + w)); x += w + (b.chance(0.62) ? 0.04 : b.between(0.8, gap));
      const floors = Math.min(Math.round(b.between(tall[0] - 0.49, tall[1] + 0.49)), Math.floor((room - 0.7) / 2.35)); if (floors < 1 || z - hz < rear - 1.5) continue;
      if (b.chance(0.13) && room > 8) { v.towers.push({ x: m, z, y: base, r: b.between(1.9, 2.4), high: Math.min(room - 1.2, b.between(7.5, 12)), dice: b.roll() }); continue; }
      b.put({ side: 1, x: m, z, y: base, hx: w / 2, hz, turn: b.between(-0.07, 0.07), floors, high: b.between(2.3, 2.5), deck: -1, back: false, make: "stone", cover: "flat", peak: 0, jut: 0, lx: 0, lz: 0 });
    }
  };
  row(16.5, o.step, [3, 4], 1.4); row(7.4, 0, [1, 3], 3.2); yield;
  const rows = yield* slope(b, 1, -mid * 0.5, { rows: 5, from: 36.5, wide: 33, soil: 0.62, homes: 0.5, makes: ["stone", "plaster", "plaster"] });
  arrive(b, rows[0][0]);
  const all = rows.flat();
  water(b, -e * 52, y + b.between(31, 35), [[-e * 38, 11], [-e * 50, 30]]);
  // On the wall on both sides of the hollow, and over it, as high as people dared.
  yield* climb(b, 1, e * 51, y + 3, { lo: e > 0 ? o.x1 + 0.5 : -60, hi: e > 0 ? 60 : o.x0 - 0.5, low: y - 2, top: 100, n: 3 });
  yield* climb(b, 1, mid + b.between(-9, 9), y + o.high + 5, { lo: o.x0 + 6, hi: o.x1 - 6, low: y + o.high + 3, top: 92, n: 3, tall: 0.5, makes: ["stone", "plaster", "boards"] });
  yield* edgeOf(b, e, all, 3);
}
/** What hangs on the edge of the shelf beside the table and below it, the long bridge, and those who live on the other side. */
function* edgeOf(b: Hanger, e: number, all: readonly number[], n: number, tall: readonly [number, number] = [2, 3]): Generator<undefined, void> {
  const { v } = b, bx = e * b.between(47, 50), [near, over] = across(b, bx, bx * b.between(0.72, 0.9)); link(b, near, all);
  along(b, 1, e > 0 ? 33 : -bx * -1 + 0, e > 0 ? bx - 4 : -33, { above: tall, below: [1, 2] }); yield;
  const lo = e > 0 ? -58 : 33, hi = e > 0 ? -33 : 58; along(b, 1, lo, hi, { above: tall, below: [1, 3] }); yield;
  // Down the lower cliff.
  const down = v.decks[near]; yield* climb(b, 1, bx + e * 2, down.y - b.between(9, 10), { lo: e > 0 ? 31 : -60, hi: e > 0 ? 60 : -31, low: -66, top: down.y - 0.5, n, way: -1, from: near });
  yield* climb(b, 1, -e * b.between(42, 48), -b.between(24, 27), { lo, hi, low: -62, top: -14, n: Math.max(2, n - 1), way: -1 });
  yield* opposite(b, over);
}
/** The hamlet at the other end of the long bridge. */
function* opposite(b: Hanger, over: number): Generator<undefined, void> {
  const { v, lie } = b, q = v.decks[over], hx = q.x, side: Side = -1;
  along(b, side, hx - 20, hx - 4.4, { above: [2, 3], below: [1, 2], out: [2.6, 4] }); along(b, side, hx + 4.4, hx + 13, { above: [1, 3], below: [1, 2], out: [2.6, 4] }); yield;
  yield* climb(b, side, hx + b.between(-3, 3), q.y - b.between(9, 10), { lo: hx - 24, hi: hx + 24, low: -58, top: q.y - 0.5, n: 2, way: -1, from: over });
  const heel = lie.heel(side, hx)[1]; yield* climb(b, side, hx - 6, heel + 4, { lo: hx - 26, hi: hx + 26, low: heel + 1, top: 84, n: 3 });
}

/** Houses on beams, one over the other up to the rim: two flocks of them, with bridges from one to the other, and a street at the foot of the cliff. */
function* perches(b: Hanger): Generator<undefined, void> {
  const { v, lie } = b, e = b.chance(0.5) ? 1 : -1, rows = yield* slope(b, 1, 0, { rows: 6, from: 36.5, wide: 31, soil: 0.45, homes: 0.6 }); arrive(b, rows[0][0]);
  const heel = lie.heel(1, 0)[1]; water(b, e * 3, b.between(66, 70), [[-e * 6, 16], [e * 3, 14], [-e * 4, 14]]);
  const left = yield* climb(b, 1, -28, heel + 4, { lo: -58, hi: -7.5, low: heel + 1, top: 100, n: 7, tall: 1.2 }), right = yield* climb(b, 1, 29, heel + 5, { lo: 7.5, hi: 58, low: heel + 1, top: 98, n: 7, tall: 1.2 });
  bridges(b, left, right, 3); yield;
  yield* edgeOf(b, e, rows.flat(), 2, [1, 2]);
}
/** Bridges of rope from one flock to the other, where two decks lie about as high. */
function bridges(b: Hanger, left: readonly number[], right: readonly number[], most: number): void {
  const { v } = b, pairs: [number, number, number][] = [];
  for (const l of left) for (const r of right) { const p = v.decks[l], q = v.decks[r], gap = q.x - q.hx - p.x - p.hx; if (gap > 5 && gap < 34 && Math.abs(p.y - q.y) < gap * 0.22) pairs.push([gap + Math.abs(p.y - q.y) * 3, l, r]); }
  pairs.sort((p, q) => p[0] - q[0]); const used: number[] = [];
  for (const [, l, r] of pairs) { const y = (v.decks[l].y + v.decks[r].y) / 2; if (used.length >= most || used.some((o) => Math.abs(o - y) < 9)) continue; const p = v.decks[l], q = v.decks[r]; b.way(l, r, [outX(p, p.hx - 0.1, p.hz * 0.4), p.y, outZ(p, p.hx - 0.1, p.hz * 0.4)], [outX(q, -q.hx + 0.1, q.hz * 0.4), q.y, outZ(q, -q.hx + 0.1, q.hz * 0.4)], 1.1, "hung"); used.push(y); }
}

/** Houses as tall as towers all along the edge of the shelf, half of them over nothing, a second street behind them, and far up on the wall one white house alone. */
function* eaves(b: Hanger): Generator<undefined, void> {
  const { v, lie } = b, e = b.chance(0.5) ? 1 : -1, rows = yield* slope(b, 1, 0, { rows: 4, from: 36.5, wide: 32, soil: 0.35, homes: 1, makes: ["plaster", "plaster", "mixed"] }); arrive(b, rows[0][0]);
  const heel = lie.heel(1, 0)[1]; water(b, e * 34, b.between(48, 52), [[e * 18, 13], [e * 32, 14]]);
  yield* climb(b, 1, -e * b.between(9, 15), b.between(45, 49), { lo: -46, hi: 46, low: 40, top: 96, n: 3, tall: 1.6, makes: ["plaster"] });
  yield* climb(b, 1, -e * 34, heel + 4, { lo: -58, hi: 58, low: heel + 1, top: 62, n: 6 });
  yield* edgeOf(b, e, rows.flat(), 6, [3, 4]);
  void v;
}

// --- Those that somebody has drawn first ---------------------------------------------------------------------------
/** Three galleries, dead level, of cells that are all alike, black and one like the other over the whole width of the wall. */
function* ranks(b: Hanger): Generator<undefined, void> {
  const { v, lie } = b, heel = Math.max(...[-40, -20, 0, 20, 40].map((x) => lie.heel(1, x)[1])); yield* stern(b);
  let last = -1; for (let n = 0; n < 3; n++) {
    const y = heel + 5 + n * 17, list: number[] = [];
    for (let k = -4; k <= 4; k++) { const d = b.ledge(1, k * 11.4, y, 5.7, 7.2, { must: true, up: 7 }); list.push(d); for (const a of [-2.85, 2.85]) b.home(d, a, 2.45, 5.2, { floors: 1, high: 3.4, make: "black", cover: "shed", peak: 2.4, jut: 0, lx: 0, lz: 0, dice: 0.4 }); if (k > -4) b.join(list[k + 3], d, { kind: "walk", wide: 2 }); yield; }
    if (last >= 0) { const i = n % 2 ? 7 : 1, p = v.decks[last + i], q = v.decks[list[i]], e = n % 2 ? -1 : 1, x = p.x; b.way(last + i, list[i], [x + e * 0, p.y, outZ(p, 0, p.hz - 0.7)], [x + e * 17, q.y, outZ(v.decks[list[i + (e > 0 ? 1 : -1)]], 0, q.hz + 0.1)], 1.6, "steps"); }
    last = list[0];
  }
}
/** One pale wall without anything on it, as high as the cliff allows, on a row of piers; every window is a slit, and one door leads in. */
function* face(b: Hanger): Generator<undefined, void> {
  const { v, lie } = b, heel = Math.max(...[-30, -15, 0, 15, 30].map((x) => lie.heel(1, x)[1])); yield* stern(b);
  const y = heel + 9, z = Math.max(...[-30, -15, 0, 15, 30].map((x) => lie.face(1, x, y)));
  for (const [x, hx, floors, out] of [[0, 19, 9, 9.5], [-27, 8, 7, 7.5], [27, 8, 7, 7.5]]) { const hz = (out + 14) / 2; b.put({ side: 1, x, z: z + out - hz, y, hx, hz, turn: 0, floors, high: 4, deck: -1, back: false, make: "black", cover: "none", peak: 0, jut: 0, lx: 0, lz: 0, dice: 0.3 }); b.full.push({ x0: x - hx, x1: x + hx, y0: heel - 2, y1: y + floors * 4 + 2, z0: z - 20, z1: z + out }); }
  yield; void v;
}
/** What both have: one straight flight of steps up the shelf, a level bridge, and a block of the same kind on the other side. */
function* stern(b: Hanger): Generator<undefined, void> {
  const { v, lie } = b; let last = -1, front = 36.5; const top = Math.max(...[-6, 0, 6].map((x) => lie.heel(1, x)[1])) + 0.6;
  for (let r = 0; r < 4; r++) { const deep = r ? 5 : 9.4, z = front - deep / 2; let y = -1e9; for (const a of [-1, 0, 1]) for (const d of [-1, 0, 1]) y = Math.max(y, lie.ground(a * 11, z + d * deep / 2) + 0.25); y = Math.min(y, top); const n = b.terrace(1, 0, z, y, 11, deep / 2, 0, { must: true, rail: true }); if (last < 0) arrive(b, n); else b.way(last, n, [0, v.decks[last].y, v.decks[last].z - v.decks[last].hz + 0.4], [0, y, z + deep / 2 - 0.1], 3.4, "steps"); last = n; const next = (r < 3 ? 6.6 : 0); front = z - deep / 2 - next; yield; }
  const [, over] = across(b, 49, 44); link(b, v.decks.length - 2, [v.gate]);
  for (const x of [20, 30]) { const [bz, by] = lie.brink(-1, x), hz = 5; b.put({ side: -1, x, z: bz - 4 + hz, y: by - 5, hx: 4.4, hz, turn: Math.PI, floors: 5, high: 3.6, deck: -1, back: true, make: "black", cover: "none", peak: 0, jut: 0, lx: 0, lz: 0, dice: 0.3 }); }
  void over;
}

type Lay = readonly [string, (b: Hanger) => Generator<undefined, void>];
const GROWN: readonly Lay[] = [["palace", palace], ["perches", perches], ["eaves", eaves]], COLD: readonly Lay[] = [["ranks", ranks], ["face", face]];

/** What years without anybody do to one: the long bridge has parted, ladders have dropped, decks hang from one beam, houses have come down. */
function forsake(b: Hanger): void {
  const { v } = b, sick = new Set<number>();
  v.span.lost = [b.between(0.30, 0.38), b.between(0.66, 0.8)];
  v.decks.forEach((p, n) => { if (p.kind !== "beams") return; p.gone = b.between(0.10, 0.36); if (p.hx > 3 && b.chance(0.3)) { sick.add(n); p.sx = b.between(0.05, 0.16) * (b.chance(0.5) ? 1 : -1); p.sz = -b.between(0.02, 0.12); p.gone += 0.15; } });
  for (const h of v.homes) {
    h.ruin = b.chance(0.26) ? b.between(0.1, 0.3) : b.between(0.35, 1); if (h.make === "stone") h.ruin *= 0.75;
    const p = v.decks[h.deck]; if (p && sick.has(h.deck)) { h.lx -= p.sx; h.lz -= p.sz; h.y += p.sx * inX(p, h.x, h.z) + p.sz * inZ(p, h.x, h.z); h.ruin = Math.max(h.ruin, 0.5); }
    else if (h.deck < 0 && h.side && !h.back && h.make !== "stone" && b.chance(0.4)) { h.lx += b.between(-0.12, 0.12); h.lz += b.between(0, 0.10); }
    h.balconies = h.balconies.filter(() => b.chance(0.5));
  }
  let fell = 0; for (const w of v.ways) if (w.kind !== "steps" && b.chance(w.kind === "hung" ? 0.7 : 0.45) || (!fell && w.kind === "ladder")) { w.lost = true; fell++; }
  v.struts = v.struts.filter((s) => s.r > 0.23 || b.chance(0.82)); v.drops = v.drops.slice(0, 1);
}
export const HANGING_PLANS = { grown: GROWN.map((p) => p[0]), cold: COLD.map((p) => p[0]) };
export { archAt, WIDE };
