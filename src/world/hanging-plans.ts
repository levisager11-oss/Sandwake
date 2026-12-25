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
  const raise = (x0_: number, y: number, base: number, beside = 0): boolean => {
    const floors = b.chance(0.30 * (o.tall ?? 1)) ? 3 : b.chance(0.62 * (o.tall ?? 1)) ? 2 : 1, hx = b.between(4.2, 8.2) * (o.roomy ?? 1), deep = b.between(5.6, 7.2) * (o.deep ?? 1), up = floors * 2.8 + 2.3;
    // (Beside another one: so far that there is a gap between them, with a plank over it, a few steps or a bridge.)
    const x = beside ? v.decks[base].x + beside * (v.decks[base].hx + hx + b.between(0.7, b.chance(0.3) ? 9 : 3)) : x0_;
    if (x - hx < o.lo || x + hx > o.hi || y < o.low || y + up > o.top) return false;
    const mark = [v.decks.length, v.homes.length, v.struts.length, v.ways.length, b.full.length], n = b.ledge(side, x, y, hx, deep, { up }); if (n < 0) return false;
    // Houses side by side on it, a walk before them.
    let most = 0; for (let a = -hx + 0.25; a < hx - 3;) {
      let wide = Math.min(hx - 0.2 - a, b.between(4.6, 8.4)); if (hx - a - wide < 4.2 && hx - a < 9.4) wide = hx - 0.2 - a; if (wide < 3.2) break;
      if (list.length && b.chance(0.12) && a > -hx + 1) { a += wide; continue; }
      const f = b.chance(0.7) ? floors : Math.max(1, floors - 1), h = b.home(n, a + wide / 2, wide / 2 - 0.1, deep - b.between(1.45, 1.8), { floors: f, high: b.between(2.55, 2.95), ...(o.makes ? { make: b.pick(o.makes) } : {}) }); most = Math.max(most, f * h.high + h.peak + 0.4);
      for (let q = 1; q < f; q++) if (b.chance(0.7)) h.balconies.push(q);
      a += wide + (b.chance(0.5) ? 0.05 : b.between(0.7, 1.6));
    }
    heights.set(n, Math.max(most, 2.6));
    if (base >= 0) {
      const p = v.decks[base], q = v.decks[n], over = Math.abs(q.x - p.x) < p.hx + q.hx - 1.4, w = over ? q.y > p.y ? b.ladder(base, n) : b.ladder(n, base) : b.join(base, n);
      // (No way there that one could go: then it was never built.)
      if (!w || (w.kind === "ladder" && Math.abs(w.a[1] - w.b[1]) > 14.5)) { [v.decks, v.homes, v.struts, v.ways, b.full].forEach((l, k) => { (l as unknown[]).length = mark[k]; }); heights.delete(n); return false; }
    }
    list.push(n); return true;
  };
  for (let t = 0; t < 30 && !list.length; t++) raise(clamp(x0 + b.between(-1, 1) * t * 0.6, o.lo + 4, o.hi - 4), y0 + b.between(-0.6, 0.6) * Math.min(6, t), o.from ?? -1);
  yield;
  for (let t = 0; t < 260 && list.length && list.length < o.n; t++) {
    if (t % 6 === 5) yield;
    const base = b.chance(0.55) ? list[list.length - 1] : b.pick(list), p = v.decks[base];
    if (b.chance(0.52)) { const x = p.x + b.between(-1, 1) * (p.hx + 1.5); if (way > 0) raise(x, p.y + heights.get(base)! + b.between(1.6, 3.2), base); else raise(x, p.y - b.between(8, 13), base); }
    else { const e = b.chance(0.5) ? 1 : -1; raise(0, p.y + b.between(-2.6, 2.6), base, e); }
  }
  return list;
}

/** Tall houses side by side on the edge of a shelf: half of each stands on the rock and half of it out over the gorge, and some floors hang below the edge. */
function along(b: Hanger, side: Side, from: number, to: number, o: { above: readonly [number, number]; below: readonly [number, number]; out?: readonly [number, number]; gap?: number; makes?: readonly Make[] }): Home[] {
  const { lie } = b, list: Home[] = [];
  for (let x = from; x < to - 4.4;) {
    const hx = Math.min((to - x) / 2, b.between(2.8, 4.6)), m = x + hx, [bz, by] = lie.brink(side, m), high = b.between(2.5, 2.85), below = Math.round(b.between(o.below[0] - 0.49, o.below[1] + 0.49)), above = Math.round(b.between(o.above[0] - 0.49, o.above[1] + 0.49)), y = by + 0.7 - below * high, out = b.between(...(o.out ?? [2.4, 3.8]));
    const h = b.perch(side, m, y, hx, Math.max(1.6, Math.abs(bz + side * out - lie.face(side, m, y))), { floors: below + above, high, back: true, ...(o.makes ? { make: b.pick(o.makes) } : {}) });
    if (h) { for (let q = 0; q < h.floors; q++) if (b.chance(q === 0 ? 0.25 : 0.6)) h.balconies.push(q); list.push(h); }
    x += hx * 2 + (b.chance(0.55) ? 0.06 : b.between(0.8, o.gap ?? 2.6));
  }
  return list;
}

/** Terraces on the shelf, one behind the other up its slope: gardens, yards, a few houses, and steps between them. `rows`: how many; the first is the one on which one arrives. */
interface Slope { rows: number; from: number; until?: number; wide: number; soil: number; homes: number; makes?: readonly Make[] }
function* slope(b: Hanger, side: Side, x0: number, o: Slope): Generator<undefined, number[][]> {
  const { v, lie } = b, rows: number[][] = []; let front = o.from;
  for (let r = 0; r < o.rows; r++) {
    const deep = r ? b.between(6.4, 8.2) : 9.4, half = r ? o.wide * b.between(0.78, 1) : Math.min(o.wide, 13), mid = r ? x0 + b.between(-4, 4) : x0, cuts = [-half]; while (r && cuts[cuts.length - 1] < half - 16) cuts.push(cuts[cuts.length - 1] + b.between(10, 19)); cuts.push(half); if (cuts.length > 2 && half - cuts[cuts.length - 2] < 6) cuts.splice(-2, 1);
    if (r && (front - side * deep) * side < (o.until ?? -1e9) * side) break;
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
/** Houses like steps on the slope of the shelf, row behind row, each with the roofs of the one before at its feet. `wide`: from where to where at a place (z). Lanes stay free where there are stairs. */
interface Rows { from: number; to: number; wide: (z: number) => readonly [number, number]; /** So many floors stand up over the ground behind them, in the first row and in the last. */ more: readonly [number, number]; lanes?: readonly number[]; makes?: readonly Make[]; pitched?: number; gap?: number }
function* cascade(b: Hanger, side: Side, o: Rows): Generator<undefined, Home[]> {
  const { lie } = b, list: Home[] = [], n = Math.max(1, Math.round((o.from - o.to) * side / 6.5) + 1);
  for (let r = n - 1; r >= 0; r--) {
    const zr = o.from + (n > 1 ? (o.to - o.from) * r / (n - 1) : 0), [lo, hi] = o.wide(zr);
    for (let x = lo + b.between(0, 2.5); x < hi - 4;) {
      let w = Math.min(hi - x, b.between(4.8, 8.8)); const lane = o.lanes?.find((l) => l + 1.3 > x && l - 1.3 < x + w); if (lane !== undefined) { if (lane - 1.3 - x > 4.2) w = lane - 1.3 - x; else { x = lane + 1.3; continue; } }
      const m = x + w / 2, zf = zr + b.between(-1.1, 1.1), hz = b.between(3.3, 3.9), z = zf - side * hz, high = b.between(2.6, 2.9); x += w + (b.chance(o.gap ?? 0.62) ? 0.04 : b.between(0.9, 2.6));
      let low = 1e9, back = -1e9; for (const a of [-1, 0, 1]) { low = Math.min(low, lie.ground(m + a * w * 0.48, zf)); back = Math.max(back, lie.ground(m + a * w * 0.48, zf - side * hz * 1.7)); }
      const y = low - 0.4, floors = Math.max(1, Math.ceil((back + 0.3 - y) / high)) + Math.max(0, Math.round(o.more[0] + (o.more[1] - o.more[0]) * (n > 1 ? r / (n - 1) : 0.5) + b.between(-0.75, 0.75))), h = { side, x: m, z, y, hx: w / 2 - 0.02, hz, turn: (side > 0 ? 0 : Math.PI) + b.between(-0.05, 0.05), floors, high, deck: -1, back: true, jut: 0, lx: 0, lz: 0, make: o.makes ? b.pick(o.makes) : "plaster" as const, ...(b.chance(o.pitched ?? 0) ? {} : { cover: "flat" as const, peak: 0 }) };
      if (floors > 6 || !b.free(b.boxOf(h, h.hx - 0.3, hz - 1.4, y + 0.5, y + floors * high), 0)) continue;
      const q = b.put(h); if (floors > 1 && b.chance(0.25)) q.balconies.push(floors - 1); list.push(q); b.full.push(b.boxOf(h, h.hx, hz, y, y + floors * high + 1));
    }
    yield;
  }
  return list;
}
/** Stairs up the slope through a lane, from a deck to a height behind. */
function stairs(b: Hanger, x: number, from: number, z1: number): void {
  const { v, lie } = b, p = v.decks[from]; let a: P3 = [x, p.y, p.z - p.side * (p.hz - 0.2)], z = a[2]; const n = Math.max(1, Math.round(Math.abs(z1 - z) / 9)), dz = (z1 - z) / n;
  for (let k = 0; k < n; k++) { z += dz; const y = lie.ground(x, z) + 0.25, c: P3 = [x, Math.max(a[1] + 0.3, y), z]; v.ways.push({ from, to: from, a, b: c, wide: 1.9, kind: "steps", lost: false }); a = c; }
  p.gates.push({ x, z: p.z - p.side * p.hz, wide: 2.4 }); b.full.push({ x0: x - 1.1, x1: x + 1.1, y0: p.y - 2, y1: a[1] + 2.4, z0: Math.min(z1, p.z), z1: Math.max(z1, p.z - p.hz) });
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
  const { v, lie } = b, p = v.decks[deck], best = [...to].sort((m, n) => gapOf(v.decks[m], p) - gapOf(v.decks[n], p))[0]; if (best === undefined) return;
  const q = v.decks[best], a = b.edge(best, p.x, q.z, 0.3), c = b.edge(deck, q.x, p.z - p.side * p.hz, 0.3), n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[2] - a[2]) / 7)); let last: P3 = a;
  // (As the slope runs, not straight through the air.)
  for (let k = 1; k <= n; k++) { const t = k / n, x = a[0] + (c[0] - a[0]) * t, z = a[2] + (c[2] - a[2]) * t, next: P3 = k === n ? c : [x, lie.ground(x, z) + 0.28, z]; v.ways.push({ from: best, to: k === n ? deck : best, a: last, b: next, wide: 1.4, kind: "steps", lost: false }); b.full.push({ x0: Math.min(last[0], next[0]) - 0.8, x1: Math.max(last[0], next[0]) + 0.8, y0: Math.min(last[1], next[1]) - 1, y1: Math.max(last[1], next[1]) + 2.2, z0: Math.min(last[2], next[2]) - 0.8, z1: Math.max(last[2], next[2]) + 0.8 }); last = next; }
  p.gates.push({ x: c[0], z: c[2], wide: 2.4 }); q.gates.push({ x: a[0], z: a[2], wide: 2.4 });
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

/** A lift on the own wall between two heights, as near as can be to a place along it where the whole way is free. */
function wind(b: Hanger, x0: number, foot: number, beam: number, reach = 14): void {
  const { v, lie } = b;
  for (let t = 0; t <= reach * 2; t++) {
    const x = x0 + (t % 2 ? 1 : -1) * Math.ceil(t / 2), aside = 2.5, boxes = Array.from({ length: Math.ceil((beam - foot) / 7) }, (_, k) => { const y0 = foot + k * 7 - 1, z = lie.face(1, x, y0); return { x0: x - 1.9, x1: x + aside + 0.9, y0, y1: Math.min(y0 + 7, beam + 2.4), z0: z - 4, z1: z + 3.4 }; });
    if (Math.abs(x) > 69 || !boxes.every((q) => b.free(q, 0.2))) continue;
    b.full.push(...boxes); v.lifts.push({ x, foot, beam, aside }); return;
  }
}

// --- Those that have grown -------------------------------------------------------------------------------------------
/** A town of pale cubes that pours out of a great hollow in the cliff, down the slope and over its edge. */
function* palace(b: Hanger): Generator<undefined, void> {
  const { v, lie } = b, e = b.chance(0.5) ? 1 : -1, mid = e * b.between(3, 8), half = b.between(37, 42), y = Math.max(...[-30, -15, 0, 15, 30].map((x) => lie.heel(1, mid + x)[1])) + 0.6;
  const o = v.hollow = { x0: mid - half, x1: mid + half, y, high: b.between(25, 28), deep: b.between(27, 30), step: b.between(3.2, 3.8), back: 13 };
  b.full.push({ x0: o.x0 - 1, x1: o.x1 + 1, y0: y - 3, y1: y + o.high + 2, z0: -80, z1: lie.face(1, mid, y) + 0.5 });
  yield;
  // The rows of the old town: the farthest back highest.
  const row = (d: number, lift: number, tall: readonly [number, number], gap: number): void => {
    for (let x = o.x0 + 6; x < o.x1 - 8;) {
      const w = b.between(4.2, 7.2), m = x + w / 2, z0 = lie.face(1, m, y), hz = b.between(1.9, 2.5), z = z0 - d - hz + b.between(-0.5, 0.7), base = y + lift, room = Math.min(ceilingAt(o, lie, x, z), ceilingAt(o, lie, x + w, z)) - base, rear = Math.max(rearAt(o, lie, x), rearAt(o, lie, x + w)); x += w + (b.chance(0.62) ? 0.04 : b.between(0.8, gap));
      const floors = Math.min(Math.round(b.between(tall[0] - 0.49, tall[1] + 0.49)), Math.floor((room - 0.7) / 2.35)); if (floors < 1 || z - hz < rear - 1.5) continue;
      if (b.chance(0.13) && room > 8) { v.towers.push({ x: m, z, y: base, r: b.between(1.9, 2.4), high: Math.min(room - 1.2, b.between(7.5, 12)), dice: b.roll() }); continue; }
      b.put({ side: 1, x: m, z, y: base, hx: w / 2, hz, turn: b.between(-0.07, 0.07), floors, high: b.between(2.3, 2.5), deck: -1, back: false, make: "stone", cover: "flat", peak: 0, jut: 0, lx: 0, lz: 0 });
    }
  };
  row(16.5, o.step, [3, 5], 1.4); row(7.4, 0, [1, 3], 3.2); yield;
  const rows = yield* slope(b, 1, -mid * 0.5, { rows: 1, from: 36.5, wide: 33, soil: 0, homes: 0 }), gate = rows[0][0], p = v.decks[gate]; arrive(b, gate);
  const lanes = [p.x + e * 6, p.x - e * 9]; for (const l of lanes) stairs(b, l, gate, lie.heel(1, l)[0] + 0.5);
  water(b, -e * 58, y + b.between(33, 38), [[-e * 47, 14], [-e * 56, 30]]);
  yield* aside(b, [[-e, 46, 68, 3]]);
  yield* cascade(b, 1, { from: 43, to: 30, wide: () => e > 0 ? [22, 68] : [-68, -22], more: [1, 0.6], makes: ["plaster", "plaster", "stone"], pitched: 0.12 });
  yield* cascade(b, 1, { from: 43, to: 30, wide: () => e > 0 ? [-45, -22] : [22, 45], more: [1, 0.6], makes: ["plaster", "plaster", "stone"], pitched: 0.12 });
  yield* cascade(b, 1, { from: 23.5, to: 3, wide: (z) => { const w = 33 + (24 - z) * 0.7; return [mid * 0.6 - w, mid * 0.6 + w]; }, more: [1.2, -0.4], lanes, makes: ["plaster", "plaster", "plaster", "stone"], pitched: 0.08 });
  // On the wall beside the hollow, and over it, as high as people dared.
  yield* climb(b, 1, e * 55, y + 4, { lo: e > 0 ? o.x1 + 0.5 : -70, hi: e > 0 ? 70 : o.x0 - 0.5, low: y - 2, top: 100, n: 4 });
  yield* climb(b, 1, mid + b.between(-9, 9), y + o.high + 6, { lo: o.x0 + 6, hi: o.x1 - 6, low: y + o.high + 3, top: 96, n: 3, tall: 0.7, makes: ["plaster"] });
  yield* edgeOf(b, e, [gate], 3, [2, 3]);
}
/** Gardens on both sides, out where the slope is steepest: for each on which side, from where to where, and how many one over the other. */
function* aside(b: Hanger, list: readonly (readonly [number, number, number, number])[]): Generator<undefined, void> {
  const { lie } = b;
  for (const [e, from, to, n] of list) for (let r = 0, z = 36; r < n; r++) {
    const x0 = from + b.between(0, 3), x1 = to - b.between(0, 6), deep = b.between(6, 7.6); let a = x0;
    while (a < x1 - 5) { const w = Math.min(x1 - a, b.between(9, 17)), m = e * (a + w / 2), zf = z + b.between(-0.7, 0.7); let y = -1e9; for (const p of [-1, 0, 1]) for (const d of [0, 0.5, 1]) y = Math.max(y, lie.ground(m + p * w / 2, zf - deep * d) + 0.2); b.terrace(1, m, zf - deep / 2, y, w / 2 - 0.3, deep / 2, 0, { soil: true, up: 0.3 }); a += w; }
    z -= deep + 0.4; yield;
  }
}
/** What hangs on the edge of the shelf beside the table and below it, the long bridge, and those who live on the other side. */
function* edgeOf(b: Hanger, e: number, all: readonly number[], n: number, tall: readonly [number, number], below: readonly [number, number] = [1, 3]): Generator<undefined, void> {
  const { v } = b, bx = e * b.between(50, 53), [near, over] = across(b, bx, bx * b.between(0.72, 0.9)); link(b, near, all);
  const row = (s: number, from: number, to: number): Home[] => along(b, 1, s > 0 ? from : -to, s > 0 ? to : -from, { above: tall, below });
  // (Water and whatever grows down there comes up on a lift.)
  wind(b, bx + e * 7, -78, v.decks[near].y + 1.5); row(e, 31, Math.abs(bx) - 3.6); row(e, Math.abs(bx) + 3.6, 70); yield; row(-e, 31, 68); yield;
  // Down the lower cliff.
  const down = v.decks[near], lo = 31, hi = 70; yield* climb(b, 1, bx + e * 2, down.y - b.between(9, 11), { lo: e > 0 ? lo : -hi, hi: e > 0 ? hi : -lo, low: -66, top: down.y - 0.5, n, way: -1, from: near });
  yield* climb(b, 1, -e * b.between(42, 50), -b.between(25, 29), { lo: e > 0 ? -hi : lo, hi: e > 0 ? -lo : hi, low: -62, top: -14, n: Math.max(2, n - 1), way: -1 });
  yield* opposite(b, over);
}
/** The hamlet at the other end of the long bridge. */
function* opposite(b: Hanger, over: number): Generator<undefined, void> {
  const { v, lie } = b, q = v.decks[over], hx = q.x, side: Side = -1;
  along(b, side, hx - 24, hx - 3.8, { above: [2, 4], below: [1, 2], out: [2.6, 4] }); along(b, side, hx + 3.8, hx + 17, { above: [2, 3], below: [1, 2], out: [2.6, 4] }); yield;
  const z = lie.brink(side, hx)[0]; yield* cascade(b, side, { from: z + 9, to: z + 16, wide: () => [hx - 26, hx + 22], more: [0.5, 0.5], pitched: 0.3 });
  yield* climb(b, side, hx + b.between(-3, 3), q.y - b.between(9, 11), { lo: hx - 24, hi: hx + 24, low: -58, top: q.y - 0.5, n: 2, way: -1, from: over });
  const heel = lie.heel(side, hx)[1]; yield* climb(b, side, hx - 6, heel + 4, { lo: hx - 28, hi: hx + 28, low: heel + 1, top: 84, n: 3 });
}

/** Houses on beams, one over the other nearly up to the rim, with bridges from flock to flock; under them a street at the foot of the cliff, and gardens down to the edge. */
function* perches(b: Hanger): Generator<undefined, void> {
  const { v, lie } = b, e = b.chance(0.5) ? 1 : -1, foot = lie.heel(1, 0)[0] + 8.5; yield* cascade(b, 1, { from: foot + 6.5, to: foot, wide: () => [-60, 60], more: [0, 1.5], lanes: [0], makes: ["plaster", "mixed", "mixed"], pitched: 0.85, gap: 0.5 });
  const rows = yield* slope(b, 1, 0, { rows: 4, from: 36.5, until: foot + 7.6, wide: 44, soil: 0.8, homes: 0.4 }), gate = rows[0][0], heel = lie.heel(1, 0)[1]; arrive(b, gate);
  water(b, e * 5, b.between(72, 77), [[-e * 6, 18], [e * 4, 16], [-e * 5, 16]]); yield* aside(b, [[-1, 45, 66, 2], [1, 45, 66, 2]]);
  wind(b, -e * 11, heel + 9, b.between(66, 74), 5);
  const left = yield* climb(b, 1, -30, heel + 10, { lo: -69, hi: -7, low: heel + 7, top: 102, n: 8, tall: 1.25 }), right = yield* climb(b, 1, 32, heel + 10, { lo: 7, hi: 69, low: heel + 7, top: 100, n: 8, tall: 1.25 });
  bridges(b, left, right, 3); yield;
  yield* edgeOf(b, e, rows.flat(), 2, [2, 3], [1, 2]);
}
/** Bridges of rope from one flock to the other, where two decks lie about as high. */
function bridges(b: Hanger, left: readonly number[], right: readonly number[], most: number): void {
  const { v } = b, pairs: [number, number, number][] = [];
  for (const l of left) for (const r of right) { const p = v.decks[l], q = v.decks[r], gap = q.x - q.hx - p.x - p.hx; if (gap > 5 && gap < 38 && Math.abs(p.y - q.y) < gap * 0.24) pairs.push([gap + Math.abs(p.y - q.y) * 3, l, r]); }
  pairs.sort((p, q) => p[0] - q[0]); const used: number[] = [];
  for (const [, l, r] of pairs) { const y = (v.decks[l].y + v.decks[r].y) / 2; if (used.length >= most || used.some((o) => Math.abs(o - y) < 9)) continue; const p = v.decks[l], q = v.decks[r]; b.way(l, r, [outX(p, p.hx - 0.1, p.hz * 0.4), p.y, outZ(p, p.hx - 0.1, p.hz * 0.4)], [outX(q, -q.hx + 0.1, q.hz * 0.4), q.y, outZ(q, -q.hx + 0.1, q.hz * 0.4)], 1.1, "hung"); used.push(y); }
}

/** Houses as tall as towers all along the edge of the shelf, half of them over nothing, more behind them, and far up on the wall a white one as large as all of these together. */
function* eaves(b: Hanger): Generator<undefined, void> {
  const { v, lie } = b, e = b.chance(0.5) ? 1 : -1, rows = yield* slope(b, 1, 0, { rows: 1, from: 36.5, wide: 32, soil: 0, homes: 0 }), gate = rows[0][0], p = v.decks[gate], lanes = [p.x - e * 3]; arrive(b, gate);
  stairs(b, lanes[0], gate, lie.heel(1, 0)[0] + 2); water(b, e * 56, b.between(50, 55), [[e * 40, 14], [e * 54, 15]]);
  yield* citadel(b, -e * b.between(4, 9), b.between(41, 45)); wind(b, e * 14, lie.heel(1, 0)[1] + 8, b.between(48, 54), 12); yield* aside(b, [[e, 24, 48, 1], [-e, 46, 68, 1]]);
  yield* cascade(b, 1, { from: 30, to: 10, wide: () => [-60, 60], more: [1.2, 0.8], lanes, makes: ["plaster", "plaster", "mixed"], pitched: 0.75, gap: 0.5 });
  yield* climb(b, 1, -e * 40, lie.heel(1, 0)[1] + 5, { lo: -70, hi: 70, low: lie.heel(1, 0)[1] + 2, top: 66, n: 5 });
  yield* edgeOf(b, e, [gate], 5, [3, 5], [1, 3]);
}
/** The white one: blocks that lean on each other and on the cliff, on beams as thick as a man. */
function* citadel(b: Hanger, x: number, y: number): Generator<undefined, void> {
  const list: readonly (readonly [number, number, number, number, number])[] = [[0, 0, 7.4, 9.5, 6], [-12.6, -2.6, 5.6, 7.6, 5], [12.2, -5, 5.2, 8.2, 5], [-20.6, 1, 3, 6, 3], [19.6, 3.4, 2.8, 5.6, 3]];
  for (const [dx, dy, hx, deep, floors] of list) { const h = b.perch(1, x + dx, y + dy, hx, deep, { floors, high: 3.1, make: "plaster", cover: "flat", peak: 0, jut: 0, lx: 0, lz: 0, dice: 0.97 }); if (h) h.balconies.push(floors - 1, ...(b.chance(0.6) ? [1] : [])); yield; }
}

// --- Those that somebody has drawn first ---------------------------------------------------------------------------
/** Three galleries, dead level, of cells that are all alike, black and one like the other over the whole width of the wall. */
function* ranks(b: Hanger): Generator<undefined, void> {
  const { v, lie } = b, heel = Math.max(...[-40, -20, 0, 20, 40].map((x) => lie.heel(1, x)[1])); yield* stern(b);
  let last = -1; for (let n = 0; n < 3; n++) {
    const y = heel + 5 + n * 17, list: number[] = [];
    for (let k = -4; k <= 4; k++) { const d = b.ledge(1, k * 11.4, y, 5.7, 7.2, { must: true, up: 7 }); list.push(d); for (const a of [-2.85, 2.85]) b.home(d, a, 2.45, 5.2, { floors: 1, high: 3.4, make: "black", cover: "shed", peak: 2.4, jut: 0, lx: 0, lz: 0, dice: 0.4 }); if (k > -4) b.join(list[k + 3], d, { kind: "walk", wide: 2 }); yield; }
    // One straight flight from each to the next, at the left end and then at the right.
    if (last >= 0) { const e = n % 2 ? -1 : 1, i = n % 2 ? 7 : 1, p = v.decks[last + i], x1 = p.x + e * 17, to = list[clamp(Math.round(x1 / 11.4) + 4, 0, 8)], q = v.decks[to], z1 = outZ(q, 0, q.hz - 0.2); b.way(last + i, to, [p.x, p.y, outZ(p, 0, p.hz - 0.7)], [x1, q.y, z1], 1.6, "steps"); }
    last = list[0];
  }
}
/** One pale wall without anything on it, as high as the cliff allows, on a row of piers; every window is a slit, and one line of light goes up through all of it. */
function* face(b: Hanger): Generator<undefined, void> {
  const { v, lie } = b, heel = Math.max(...[-30, -15, 0, 15, 30].map((x) => lie.heel(1, x)[1])); yield* stern(b);
  const y = heel + 9, z = Math.max(...[-30, -15, 0, 15, 30].map((x) => lie.face(1, x, y)));
  for (const [x, hx, floors, out, dy] of [[0, 15, 11, 9.5, 0], [-24.5, 9.3, 7, 7, 4], [24.5, 9.3, 7, 7, 4], [-42.6, 8.6, 4, 5, 8], [42.6, 8.6, 4, 5, 8]]) {
    const hz = (out + 16) / 2; b.put({ side: 1, x, z: z + out - hz, y: y + dy, hx, hz, turn: 0, floors, high: 4, deck: -1, back: false, make: "blocks", cover: "none", peak: 0, jut: 0, lx: 0, lz: 0, dice: x ? 0.3 : 0.99 }); b.full.push({ x0: x - hx, x1: x + hx, y0: heel - 2, y1: y + dy + floors * 4 + 2, z0: z - 20, z1: z + out });
    const n = Math.round(hx / 2.6); for (let k = 0; k <= n; k++) { const px = x + (k / n - 0.5) * 2 * (hx - 1.1), pz = z + out - 2; v.piers.push({ x: px, z: pz, low: lie.ground(px, pz + 1.4) - 1, high: y + dy, hx: 0.8, hz: 1.7 }); }
  }
  yield;
}
/** What both have: one straight flight of steps up the shelf, a level bridge, and a block of the same kind on the other side. */
function* stern(b: Hanger): Generator<undefined, void> {
  const { v, lie } = b; let last = -1, front = 36.5;
  for (let r = 0; r < 4; r++) { const deep = r ? 5 : 9.4, z = front - deep / 2; if (r && z - deep / 2 < lie.heel(1, 0)[0] + 2.5) break; let y = -1e9; for (const a of [-1, 0, 1]) for (const d of [-1, 0, 1]) y = Math.max(y, lie.ground(a * 11, z + d * deep / 2) + 0.25); const n = b.terrace(1, 0, z, y, 11, deep / 2, 0, { must: true, rail: true }); if (last < 0) arrive(b, n); else b.way(last, n, [0, v.decks[last].y, v.decks[last].z - v.decks[last].hz + 0.4], [0, y, z + deep / 2 - 0.1], 3.4, "steps"); last = n; const next = (r < 3 ? 6.6 : 0); front = z - deep / 2 - next; yield; }
  // On both sides of it the same black sheds as on the wall, in line.
  for (const e of [-1, 1]) for (const z of [22, 7]) for (let k = 0; k < 4; k++) { const x = e * (21 + k * 11.4); let y = -1e9; for (const p of [-1, 0, 1]) for (const d of [-1, 0, 1]) y = Math.max(y, lie.ground(x + p * 5.4, z + d * 4.4) + 0.25); if (b.free(b.boxOf({ x, z, turn: 0 }, 5.4, 4.4, y, y + 3), 0)) { const n = b.terrace(1, x, z, y, 5.4, 4.4, 0, { must: true, up: 6 }); for (const a of [-2.7, 2.7]) b.put({ side: 1, x: x + a, z: z - 1, y, hx: 2.3, hz: 3, turn: 0, floors: 1, high: 3.4, deck: n, back: true, make: "black", cover: "shed", peak: 2.4, jut: 0, lx: 0, lz: 0, dice: 0.4 }); } }
  const [, over] = across(b, 49, 44); link(b, v.decks.length - 2, [v.gate]);
  for (const x of [20, 30]) { const [bz, by] = lie.brink(-1, x), hz = 5; b.put({ side: -1, x, z: bz - 4 + hz, y: by - 5, hx: 4.4, hz, turn: Math.PI, floors: 5, high: 4, deck: -1, back: true, make: "blocks", cover: "none", peak: 0, jut: 0, lx: 0, lz: 0, dice: 0.3 }); }
  void over;
}

type Lay = readonly [string, (b: Hanger) => Generator<undefined, void>];
const GROWN: readonly Lay[] = [["palace", palace], ["perches", perches], ["eaves", eaves]], COLD: readonly Lay[] = [["ranks", ranks], ["face", face]];

/** What years without anybody do to one, and the night on which everybody left: a piece of the cliff came down through the middle of it. Beams stick out of
 * the rock with nothing on them, the long bridge has parted, decks hang from one side, roofs have fallen in. */
function forsake(b: Hanger): void {
  const { v, lie } = b, sick = new Set<number>(), gone = new Set<number>(), way = b.chance(0.5) ? 1 : -1, mid = way * b.between(14, 24), half = b.between(9.5, 12.5);
  /** Where it came down: a little wider the farther down. */
  const struck = (x: number, z: number, room: number): boolean => Math.abs(x - mid - (z + 10) * 0.12 * way) < half + Math.max(0, z) * 0.10 + room;
  v.span.lost = [b.between(0.30, 0.38), b.between(0.66, 0.8)];
  v.decks.forEach((p, n) => { if (p.kind !== "beams") return; if (p.side > 0 && p.y > 0 && struck(p.x, p.z, p.hx * 0.35)) { gone.add(n); p.gone = 1; p.rail = false; return; } p.gone = b.between(0.10, 0.36); if (p.hx > 3 && b.chance(0.3)) { sick.add(n); p.sx = b.between(0.05, 0.16) * (b.chance(0.5) ? 1 : -1); p.sz = -b.between(0.02, 0.12); p.gone += 0.15; } });
  v.homes = v.homes.filter((h) => !(h.side > 0 && h.y > -4 && (gone.has(h.deck) || struck(h.x, h.z, h.hx * 0.2))));
  for (const h of v.homes) {
    h.ruin = b.chance(0.2) ? b.between(0.1, 0.3) : b.between(0.52, 1); if (h.side > 0 && h.y > -4 && struck(h.x, h.z, h.hx + 4)) h.ruin = Math.max(h.ruin, 0.9);
    const p = v.decks[h.deck]; if (p && sick.has(h.deck)) { h.lx -= p.sx; h.lz -= p.sz; h.y += p.sx * inX(p, h.x, h.z) + p.sz * inZ(p, h.x, h.z); h.ruin = Math.max(h.ruin, 0.5); }
    else if (h.deck < 0 && !h.back && h.make !== "stone" && b.chance(0.4)) { h.lx += b.between(-0.12, 0.12); h.lz += b.between(0, 0.10); }
    h.balconies = h.balconies.filter(() => b.chance(0.4));
  }
  let fell = 0; for (const w of v.ways) if (gone.has(w.from) || gone.has(w.to) || (w.kind !== "steps" && b.chance(w.kind === "hung" ? 0.7 : 0.45)) || (w.kind === "steps" && struck(w.a[0], w.a[2], -1)) || (!fell && w.kind === "ladder")) { w.lost = true; fell++; }
  v.struts = v.struts.filter((s) => s.r > 0.23 || b.chance(0.82)); v.drops = v.drops.slice(0, 1);
  // What has come down lies on the shelf, the largest pieces farthest out.
  for (let k = 0; k < 30; k++) {
    const t = b.roll(), [bz] = lie.brink(1, mid), [hz] = lie.heel(1, mid), z = hz + 3 + (bz - hz - 5) * t ** 0.8, x = mid + (z + 10) * 0.12 * way + b.between(-1, 1) * (half + z * 0.12) * 0.95, r = (k < 7 ? b.between(2.4, 4.4) : b.between(0.7, 2.2)); if (Math.hypot(x, z - v.far) < WIDE + r + 2) continue;
    v.boulders.push({ x, z, y: lie.ground(x, z) + r * 0.35, hx: r * b.between(0.8, 1.3), hy: r * b.between(0.55, 0.9), hz: r * b.between(0.7, 1.1), turn: b.roll() * TAU, tip: b.between(-0.5, 0.5) });
  }
}
export const HANGING_PLANS = { grown: GROWN.map((p) => p[0]), cold: COLD.map((p) => p[0]) };
export { archAt, WIDE };
