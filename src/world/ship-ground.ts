// Where one can walk on the ship and in it, on what, and how dark it is there: worked out once for every quarter of a metre.
// Its floors lie one over the other, so there are three nets: the salt with the hold and the stairs that lead up out of it,
// the deck with the cabin, and the high deck. Two of them share the stairs between them; which one counts is told by how high
// somebody stands.
import type { Crust } from "./ship-crust";
import { BREACH, BULK, CLIMB, DEEP, deckAt, DOOR, DOORWAY, daylight, FALLEN, FORE, FRONT, GAP, half, HOLD, inBreach, INNER, MAIN, mastAt, MIZZEN, onStairs, OUTER, PART, PLANK, POOP, poopAt, ribAt, roomAt, stairAt, sternAt, topAt, type Form, type Hole, type Mast } from "./ship-form";
import { CELL, distance, hull, lies, Net, type Half } from "./giant-ground";
import { late, rest } from "./steps";
import { PLACED, POSTS, type Piece } from "./ship-things";

export { CELL } from "./giant-ground";
/** As near as this one's middle comes to anything (m), and how wide the way has to be for that; and a step one can take from one point to the next. */
const NEAREST = 0.40, ROOM = 0.56, RISE = 0.27;
/** Heights over the floor at which nothing may be in the way. */
const BODY = [0.40, 0.7, 1.0, 1.3, 1.6, 1.88, 2.06] as const;
const { abs, cos, hypot, max, min, sin } = Math;

/** One of its floors: in the space of the place, `u` to the back and `v` to the right. */
export interface Floor {
  /** Metres to where one can stand, less than 0 there. */
  out: Net;
  /** Height in the world; NaN where there is none. (A little beyond its edges it goes on, for whoever asks how steep it is there.) */
  high: Net;
  /** How much daylight there is at the height of one's eyes; metres one has come in from the open, 0 outside. */
  day: Net; deep: Net;
}
const SIZES = [[-37, 41, -23, 13], [-29, 33, -8, 8], [9, 34, -6, 6]] as const;

export interface Ship { form: Form; h: Half; holes: readonly Hole[]; crust: Crust; /** Height of the salt round about. */ level: number }

/** Height in the world of something that is given along the ship, over a place; and where on the ship that is. */
export function over({ h }: Ship, X: number, Z: number, f: (s: number, x: number) => number): [number, number, number] {
  let Y = h.o[1] + 3, s = 0, x = 0;
  for (let k = 0; k < 3; k++) { [s, x] = hull(h, X, Y, Z); Y = lies(h, s, x, f(s, x))[1]; }
  return [Y, s, x];
}

/** What one stands on; NaN: nothing. */
function floorAt(p: Ship, n: number, X: number, Z: number): number {
  const { h, form, level } = p;
  if (n === 0) {
    const [s, x, y] = hull(h, X, level + 0.4, Z);
    // Out of the hold up to the deck, and one step on.
    { const [Y, a, b] = over(p, X, Z, (q) => stairAt(INNER, min(q, INNER.s1))); if (onStairs({ ...INNER, s1: INNER.s1 + 0.9 }, a, b)) return a > INNER.s1 ? over(p, X, Z, deckAt)[0] : max(Y, level + form.drift(s, x)); }
    if (s > HOLD[0] && s < HOLD[1] && abs(x) < half(s, y) - 0.15) return level + form.drift(s, x);
    if (abs(x) < half(s, y) && s > 5 && s < sternAt(y)) return inBreach(s, y, x > 0 ? 1 : -1) ? level + 0.10 : NaN;
    const up = p.crust.up(X, Z);
    // (Over the rail on the side of the wind, and a step onto the deck.)
    { const [Y, a, b] = over(p, X, Z, deckAt); if (abs(a - CLIMB) < 1.7 && b < 0 && abs(b) < half(a, deckAt(a)) + 0.3 && abs(b) > half(a, deckAt(a)) - 1.5) return max(Y, up ? level + up : -1e9); }
    return up > 0 ? level + up : level;
  }
  if (n === 1) {
    { const [Y, s, x] = over(p, X, Z, (q) => stairAt(OUTER, q)); if (onStairs(OUTER, s, x)) return Y; if (s >= OUTER.s1 && onStairs({ ...OUTER, s1: OUTER.s1 + 0.9 }, s, x)) return over(p, X, Z, poopAt)[0]; }
    { const [Y, s, x] = over(p, X, Z, (q) => stairAt(INNER, q)); if (onStairs(INNER, s, x) && s > INNER.s1 - 2.2) return Y; }
    const [Y, s, x] = over(p, X, Z, deckAt), wide = half(s, deckAt(s));
    if (x < 0 && abs(s - CLIMB) < 1.7 && abs(x) > wide - 0.4 && abs(x) < wide + 0.9) { const up = p.crust.up(X, Z); return max(Y, up ? level + up : -1e9); }
    if (s < 5.5 || s > sternAt(deckAt(s)) - 0.2 || abs(x) > wide - 0.12) return NaN;
    // (Nobody steps over a missing plank, not in the dark: the one beside it counts as well.)
    return form.open(s, x) || form.open(s, x - PLANK * 0.6) || form.open(s, x + PLANK * 0.6) ? NaN : Y;
  }
  { const [Y, s, x] = over(p, X, Z, (q) => stairAt(OUTER, q)); if (onStairs(OUTER, s, x) && s > OUTER.s1 - 2.0) return Y; }
  const [Y, s, x] = over(p, X, Z, poopAt);
  return s < POOP + 0.05 || s > sternAt(poopAt(s)) - 0.45 || abs(x) > half(s, poopAt(s)) - 0.2 ? NaN : Y;
}

const inPiece = (c: Piece, s: number, x: number): boolean => { const p = (s - c.s) * cos(c.turn) + (x - c.x) * sin(c.turn), q = (x - c.x) * cos(c.turn) - (s - c.s) * sin(c.turn); return c.round ? hypot(p, q) < c.a : abs(p) < c.a && abs(q) < c.b; };
const nearMast = (m: Mast, s: number, x: number, y: number): boolean => y < m.top && hypot(x, s - mastAt(m, y)[2]) < m.r + 0.06;

/** Whether something of it is there that nobody walks through. */
export function solidAt(form: Form, s: number, x: number, y: number): boolean {
  const wide = half(s, y), off = abs(x) - wide, side = x > 0 ? 1 : -1, deck = deckAt(s, x);
  if (off < 0.7) {
    // What hangs before the bow, and lies on the rail there.
    const [a, b] = FALLEN, t = max(0, min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1]) + (s - a[2]) * (b[2] - a[2])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2)));
    if (hypot(x - a[0] - (b[0] - a[0]) * t, y - a[1] - (b[1] - a[1]) * t, s - a[2] - (b[2] - a[2]) * t) < 0.42) return true;
  }
  if (off > 0.10 || s < 2 || s > sternAt(y) + 0.15) return false;
  if (off > -DEEP - (s < BULK && y < deck - 0.2 ? 0.55 : 0.05)) return y < topAt(s) && !(inBreach(s, y, side) && s > ribAt(BREACH.k) + 0.15 && s < ribAt(BREACH.k + BREACH.many) - 0.15) && !(side < 0 && abs(s - CLIMB) < 1.75 && y > deckAt(s) - 0.3);
  if (s > sternAt(y) - 0.35 && y < topAt(s)) return true;
  if (nearMast(MAIN, s, x, y) || nearMast(MIZZEN, s, x, y) || nearMast(FORE, s, x, y)) return true;
  // The stairs from below, and the decks.
  for (const q of [INNER, OUTER]) if (onStairs(q, s, x, 0.02)) { const top = stairAt(q, s); if (y > top - 0.32 && y < top - 0.06) return true; if (y < top - 0.3 && y > (q === INNER ? -9 : deck) && s < q.s0 + 2.2) return true; }
  if (y > deck - 0.36 && y < deck - 0.05 && s > 5 && !form.open(s, x)) return true;
  if (s > POOP - 0.1 && y > poopAt(s, x) - 0.30 && y < poopAt(s, x) - 0.05) return true;
  if (y < deck) {
    if (s > HOLD[1] || s < HOLD[0]) return true;
    if (abs(s - BULK) < 0.14) return !(abs(x - GAP.x) < GAP.half && y < GAP.high - 1.5);
    for (const [ps, px] of POSTS) if (hypot(s - ps, x - px) < 0.20) return true;
  } else if (s > FRONT - 0.1 && y < poopAt(s, x)) {
    if (abs(s - FRONT) < 0.12) return !(abs(x - DOOR.x) < DOOR.half && y < deck + DOOR.high);
    if (abs(s - PART) < 0.12) return !(abs(x - DOORWAY.x) < DOORWAY.half && y < deck + DOORWAY.high);
  }
  for (const c of form.cargo) if (y < deck - 1 && y < c.h - 1.4 && inPiece({ ...c, on: "hold", round: c.kind !== "crate" }, s, x)) return true;
  for (const c of PLACED) { const foot = c.on === "poop" ? poopAt(s, x) : c.on === "deck" ? deck : -9; if (y > foot - 0.05 && y < (c.on === "hold" ? c.h - 1.4 : foot + c.h) && (c.on !== "hold" || y < deck - 1) && inPiece(c, s, x)) return true; }
  return false;
}

/** In small steps. */
export function* explore(p: Ship): Generator<void | undefined, readonly Floor[]> {
  const { h, form, level } = p, nets = SIZES.map(([u0, u1, v0, v1]) => ({ u0, v0, nu: Math.round((u1 - u0) / CELL) + 1, nv: Math.round((v1 - v0) / CELL) + 1 }));
  const net = (n: number): Net => new Net(nets[n].nu, nets[n].nv, nets[n].u0, nets[n].v0, CELL);
  const all: { high: Net; can: Uint8Array; from: Float32Array}[] = [];
  let work = 0;
  for (const [n, { u0, v0, nu, nv }] of nets.entries()) {
    const N = nu * nv, high = net(n), stone = new Uint8Array(N);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const o = j * nu + i, X = v0 + j * CELL, Z = u0 + i * CELL, y = floorAt(p, n, X, Z);
      high.at[o] = y;
      if (late()) yield* rest();
      if (y !== y) { stone[o] = 1; continue; }
      const [s, x] = hull(h, X, y + 1.2, Z);
      if (s < -6 || s > 68 || abs(x) > half(s, 0) + (s < 14 ? 13 : 1.6)) continue;
      for (const b of BODY) if (solidAt(form, ...hull(h, X, y + b, Z))) { stone[o] = 1; break; }
    }
    // Beside a drop nobody stands: the lower side of it is a wall, the upper one an edge.
    const edge = stone.slice();
    for (let j = 1; j < nv - 1; j++) { for (let i = 1; i < nu - 1; i++) { const o = j * nu + i, y = high.at[o]; if (!stone[o] && [1, -1, nu, -nu].some((e) => high.at[o + e] > y + 0.40)) edge[o] = 1; } if (late()) yield* rest(); }
    // As near as one's shoulders allow; and nothing so narrow that one would be stuck in it.
    const from = yield* distance(edge, nu, nv), wide = new Uint8Array(N), can = new Uint8Array(N);
    for (let k = 0; k < N; k++) wide[k] = from[k] >= ROOM ? 1 : 0;
    const back = yield* distance(wide, nu, nv);
    for (let k = 0; k < N; k++) can[k] = from[k] >= NEAREST && back[k] <= ROOM - NEAREST + 0.08 ? 2 : 0;
    all.push({ high, can, from });
    yield;
  }
  /** The same place on the floor above or below, or -1. */
  const other = (n: number, k: number, m: number): number => { const a = nets[n], b = nets[m], i = k % a.nu, j = (k - i) / a.nu, q = i + Math.round((a.u0 - b.u0) / CELL), r = j + Math.round((a.v0 - b.v0) / CELL); return q < 0 || r < 0 || q >= b.nu || r >= b.nv ? -1 : r * b.nu + q; };
  const steps = (n: number): number[] => [1, -1, nets[n].nu, -nets[n].nu];
  // Only what one gets to from the open, on ground one can step to.
  let edge: [number, number][] = [];
  { const { nu, nv } = nets[0], { can } = all[0]; for (let k = 0; k < nu * nv; k++) { const i = k % nu, j = (k - i) / nu; if (can[k] && (i === 0 || j === 0 || i === nu - 1 || j === nv - 1)) { can[k] = 1; edge.push([0, k]); } } }
  while (edge.length) {
    const next: [number, number][] = [];
    for (const [n, k] of edge) {
      const { can, high } = all[n];
      for (const e of steps(n)) { const q = k + e; if (can[q] === 2 && abs(high.at[q] - high.at[k]) < RISE) { can[q] = 1; next.push([n, q]); } }
      for (const m of [n - 1, n + 1]) if (all[m]) { const q = other(n, k, m); if (q >= 0 && all[m].can[q] === 2 && abs(all[m].high.at[q] - high.at[k]) < 0.06) { all[m].can[q] = 1; next.push([m, q]); } }
      if ((++work & 63) === 0 && late()) yield* rest();
    }
    edge = next;
  }
  const floors: Floor[] = [];
  const inside = all.map(({ can }) => new Uint8Array(can.length));
  for (const [n, { high, can, from }] of all.entries()) {
    const { nu, nv, u0, v0 } = nets[n], N = nu * nv, out = net(n), day = net(n), deep = net(n);
    for (let k = 0; k < N; k++) can[k] = can[k] === 1 ? 1 : 0;
    const a = yield* distance(can, nu, nv), b = yield* distance(can.map((v) => v ? 0 : 1), nu, nv);
    for (let k = 0; k < N; k++) out.at[k] = a[k] > 0 ? a[k] - CELL / 2 : CELL / 2 - b[k];
    yield;
    deep.at.fill(1e9); day.at.fill(1);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const o = j * nu + i, y = high.at[o];
      if (y !== y || a[o] > 1) continue;
      const [s, x, q] = hull(h, v0 + j * CELL, y + 1.6, u0 + i * CELL), room = roomAt(s, x, q);
      if (room) { inside[n][o] = 1; if (from[o] > 0.05) day.at[o] = daylight(p.holes, room, s, x, q, null) * 4; }
      else if (can[o]) deep.at[o] = 0;
      if (late()) yield* rest();
    }
    floors.push({ out, high, day, deep });
    // (Only from where the open begins.)
    for (let k = nu + 1; k < N - nu - 1; k++) if (deep.at[k] === 0 && [1, -1, nu, -nu, nu + 1, nu - 1, 1 - nu, -nu - 1].some((e) => inside[n][k + e])) edge.push([n, k]);
    yield;
  }
  // How far in one is, along the ways one can walk.
  while (edge.length) {
    const next: [number, number][] = [];
    for (const [n, k] of edge) {
      const { nu } = nets[n], { deep } = floors[n];
      for (let c = -1; c < 2; c++) for (let e = -1; e < 2; e++) { const q = k + c * nu + e, to = deep.at[k] + CELL * (c && e ? 1.4142 : 1); if (inside[n][q] && all[n].can[q] && to < deep.at[q] - 1e-4) { deep.at[q] = to; next.push([n, q]); } }
      for (const m of [n - 1, n + 1]) if (floors[m]) { const q = other(n, k, m); if (q >= 0 && inside[m][q] && all[m].can[q] && abs(floors[m].high.at[q] - floors[n].high.at[k]) < 0.06 && deep.at[k] < floors[m].deep.at[q] - 1e-4) { floors[m].deep.at[q] = deep.at[k]; next.push([m, q]); } }
      if ((++work & 63) === 0 && late()) yield* rest();
    }
    edge = next;
  }
  // (Nobody stands in a wall; but what is read between two points must not come out of one.)
  for (const [n, f] of floors.entries()) {
    const { nu, nv } = nets[n], N = nu * nv, spread = (at: Float32Array, none: (v: number) => boolean, may: (k: number) => boolean, runs: number): void => { for (let run = 0; run < runs; run++) { const was = at.slice(); for (let k = nu + 1; k < N - nu - 1; k++) if (none(was[k]) && may(k)) { let sum = 0, c = 0; for (const q of [k - 1, k + 1, k - nu, k + nu]) if (!none(was[q])) { sum += was[q]; c++; } if (c) at[k] = sum / c; } } };
    spread(f.day.at, (v) => v >= 0.9999, (k) => inside[n][k] === 1 || f.high.at[k] !== f.high.at[k], 3); yield;
    spread(f.deep.at, (v) => v > 1e8, () => true, 3); yield;
    if (n) spread(f.high.at, (v) => v !== v, () => true, 4);
    for (let k = 0; k < N; k++) if (f.deep.at[k] > 1e8) f.deep.at[k] = 0;
    yield;
  }
  return floors;
}
