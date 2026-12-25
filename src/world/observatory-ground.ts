// Where one can walk at the observatory and in it, on what, and how dark it is there: worked out once for every quarter of a metre.
// Its floors lie one over the other, so there are three nets: the ground with the room of the tower and the house, the stair along
// the wall, and the platform with the gallery. The nets share the first and the last steps; which one counts is told by how high
// somebody stands. (As on the ship, see ship-ground.ts.)
import { angleOf, aside, CEILING, CORNICE, DIAL, DOME, DOOR, DRUM, deg, FOOT, GALLERY, GAPS, HEARTH, HIGH, hollow, HOUSE, INNER, lightAt, onStair, outer, paved, PAVED, PIER, PLOT, RING, roomAt, STAIR, stairAt, STEEP, STEPS, stepsAt, stumpAt, TERRACE, tubeAt, TUBE, wallTop, type Home, type Opening } from "./observatory-form";
import { CELL, distance, hull, lies, Net } from "./giant-ground";
import { BLOCKS, PLACED, type Piece } from "./observatory-things";
import { late, rest } from "./steps";

/** As near as this one's middle comes to anything (m), and how wide the way has to be for that; and a step one can take from one point to the next. */
const NEAREST = 0.40, ROOM = 0.56, RISE = 0.27;
/** Heights over the floor at which nothing may be in the way. */
const BODY = [0.40, 0.7, 1.0, 1.3, 1.6, 1.88, 2.06] as const;
const LOWER = [0.40, 0.75] as const; // (what stands in the open stands on the ground)
/** Ground over the crater that is steeper than this nobody steps on. */
const SHEER = 0.40;
const { abs, atan2, cos, hypot, max, min, sin } = Math;

/** One of its floors: in the space of the place, `u` to the back and `v` to the right. */
export interface Floor {
  /** Metres to where one can stand, less than 0 there. */
  out: Net;
  /** Height over the levelled ground; NaN where there is none. */
  high: Net;
  /** 1 where somebody has built it, 0 where it is the ground itself. */
  built: Net;
  /** How much light there is at the height of one's eyes; metres one has come in from the open, 0 outside. */
  day: Net; deep: Net;
}
const SIZES = [[-37, 19.5, -20, 20], [-6, 6, -6, 6], [-6.5, 8.75, -7.5, 7.5]] as const;

/** The steps that belong to the ground as well, and those that belong to the platform as well: up to this angle, and from that one on. */
const LOW = STAIR.from + deg(48), LAST = STAIR.to - deg(28);
/** From here on one can walk under the stair. */
const UNDER = deg(86);
/** A place in the house, as its space has it: along it, across; and how high its floor is there. */
export function inHouse(p: Home, x: number, z: number): [number, number, number] {
  let y = 0, s = 0, u = 0;
  for (let k = 0; k < 3; k++) { [s, u] = hull(p.house, x, y + p.level, z); y = lies(p.house, s, u, 0)[1] - p.level; }
  return [s, u, y];
}
const through = (o: Opening, a: number, r: number, more = 0): boolean => abs(aside(a, o.a)) * r < o.half - more;

let stands = 0;
/** What one stands on, `stands` tells whether somebody has built it; NaN: nothing. */
function floorAt(p: Home, n: number, x: number, z: number, land: (x: number, z: number) => number): number {
  const r = hypot(x, z), a = angleOf(x, z);
  stands = 1;
  if (n === 0) {
    if (r < outer(0) + 0.05) {
      if (r < INNER) { if (r > STAIR.in && a >= STAIR.from && a < UNDER) return a < LOW ? stairAt(a) : NaN; return FOOT; }
      return through(DOOR, a, r) ? FOOT : NaN;
    }
    if (abs(x - STEPS.x) < STEPS.half && z > STEPS.z0 && z < STEPS.z1) return stepsAt(z);
    { const [s, u, y] = inHouse(p, x, z); if (abs(s) < HOUSE.z + HOUSE.wall && abs(u) < HOUSE.x + HOUSE.wall) return y; }
    if (x > PLOT.x0 && x < PLOT.x1 && z > PLOT.z0 && z < PLOT.z1) return 0.12;
    if (paved(x, z)) return PAVED;
    stands = 0; return land(x, z);
  }
  if (n === 1) {
    if (!(onStair(x, z) >= 0)) return NaN;
    if (a >= STAIR.from && a <= STAIR.to) return stairAt(a);
    return a > STAIR.to && a < STAIR.to + deg(20) ? HIGH : aside(a, STAIR.from) < 0 && aside(a, STAIR.from) > -deg(20) ? FOOT : NaN;
  }
  if (r < DRUM - 0.02) return hollow(x, z) ? a > LAST ? stairAt(a) : NaN : HIGH;
  if (r < GALLERY.in) return abs(aside(a, GALLERY.door)) * r < GALLERY.half ? HIGH : NaN;
  return r < GALLERY.out - 0.02 && a > GALLERY.from && a < GALLERY.to ? HIGH - 0.05 : NaN;
}

const inPiece = (c: Piece, x: number, z: number): boolean => { const dx = x - c.x, dz = z - c.z, p = dx * cos(c.turn) + dz * sin(c.turn), q = dz * cos(c.turn) - dx * sin(c.turn); return c.round ? hypot(p, q) < c.a : abs(p) < c.a && abs(q) < c.b; };
/** How far a place is from the middle of the telescope's tube (m). */
export function fromTube(x: number, y: number, z: number): number {
  const [ax, ay, az] = tubeAt(-TUBE.back - 0.25), [bx, by, bz] = tubeAt(TUBE.ahead), ex = bx - ax, ey = by - ay, ez = bz - az, t = max(0, min(1, ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / (ex * ex + ey * ey + ez * ez)));
  return hypot(x - ax - ex * t, y - ay - ey * t, z - az - ez * t);
}

/** Whether something of it is there that nobody walks through. */
export function solidAt(p: Home, x: number, y: number, z: number): boolean {
  const r = hypot(x, z);
  if (r < 8.6) {
    const a = angleOf(x, z);
    if (y < HIGH - 0.02) {
      if (r > INNER - 0.04 && r < outer(y) + 0.04) return !(through(DOOR, a, r, 0.03) && y < DOOR.high - 0.1);
      if (r < INNER) {
        if (y > CEILING && !hollow(x, z)) return true;
        const on = onStair(x, z, 0.03);
        if (on >= STAIR.from && on <= STAIR.to) { const top = stairAt(on); if (y < top - 0.06 && (y > top - 0.34 || on < UNDER && y > FOOT)) return true; }
      }
    } else {
      // The low wall and the dome over it; past the way out to the gallery there is nothing over one's head.
      const way = z > 0 && abs(aside(a, GALLERY.door)) * r < GALLERY.half - 0.03;
      if (!way && r < CORNICE + 0.04 && (y < RING + 0.1 ? r > DRUM - 0.03 : hypot(r, (y - RING) / STEEP) > DOME - 0.30 && hypot(r, (y - RING) / STEEP) < DOME + 0.05)) return true;
      if (r < PIER + 0.05 && y < TUBE.y || fromTube(x, y, z) < TUBE.wide + 0.02) return true;
    }
  }
  for (const c of PLACED) if (c.on !== "house" && y < c.h && (c.on === "high") === (y > HIGH - 0.02) && inPiece(c, x, z)) return true;
  if (y > HIGH - 0.1) return false;
  if (abs(abs(x - STEPS.x) - STEPS.half - 0.21) < 0.25 && z > STEPS.z0 - 0.3 && z < STEPS.z1 + 0.2 && y < stepsAt(z) + 0.55) return true;
  if (hypot(x - DIAL.x, z - DIAL.z) < DIAL.r + 0.06 && y < 2.2) return true;
  if (y < TERRACE.high && abs(hypot(x - TERRACE.x, z - TERRACE.z) - TERRACE.r) < TERRACE.thick / 2 + 0.03) { const a = aside(atan2(x - TERRACE.x, -(z - TERRACE.z)), 0); if (a > TERRACE.right[0] && a < TERRACE.right[1] || a > TERRACE.left[0] && a < TERRACE.left[1]) return true; }
  for (const [bx, bz, big] of BLOCKS) if (hypot(x - bx, z - bz) < big * 0.62) return true;
  if (x > 7 && z > 0.5) {
    if (abs(x - HEARTH.x) < HEARTH.a && abs(z - HEARTH.z) < HEARTH.b && y < HEARTH.high) return true;
    const [s, u, v] = hull(p.house, x, y + p.level, z), ds = abs(s) - HOUSE.z, du = abs(u) - HOUSE.x;
    if (ds < HOUSE.wall + 0.03 && du < HOUSE.wall + 0.03) {
      if (ds < -0.03 && du < -0.03) { for (const c of PLACED) if (c.on === "house" && v < c.h && inPiece(c, u, s)) return true; return false; }
      const wall = ds > du ? s < 0 ? 0 : 2 : u > 0 ? 1 : 3, along = ds > du ? u : s;
      return v < wallTop(wall, along) && !GAPS.some((g) => g.wall === wall && abs(along - g.at) < g.half - 0.03 && v > g.low - 0.05 && v < g.high);
    }
    const front = abs(z - PLOT.z0 - 0.25) < 0.28 && x > PLOT.x0 && x < PLOT.x1, side = z > PLOT.z0 && z < PLOT.z1 ? abs(x - PLOT.x1 + 0.25) < 0.28 ? 1 : abs(x - PLOT.x0 - 0.25) < 0.28 ? 2 : 0 : 0;
    if (front || side) return y < stumpAt(front ? 0 : side as 1 | 2, front ? x - PLOT.x0 : z - PLOT.z0);
  }
  return false;
}

/** In small steps. `land`: height of the bare ground over what has been levelled. */
export function* explore(p: Home, land: (x: number, z: number) => number): Generator<void | undefined, readonly Floor[]> {
  const nets = SIZES.map(([u0, u1, v0, v1]) => ({ u0, v0, nu: Math.round((u1 - u0) / CELL) + 1, nv: Math.round((v1 - v0) / CELL) + 1 }));
  const net = (n: number): Net => new Net(nets[n].nu, nets[n].nv, nets[n].u0, nets[n].v0, CELL);
  // The ground is asked for once in every metre: that is as fine as it is.
  const [u0, u1, v0, v1] = SIZES[0], bare = new Net(Math.ceil(u1 - u0) + 2, Math.ceil(v1 - v0) + 2, u0 - 0.5, v0 - 0.5, 1);
  for (let j = 0; j < bare.nv; j++) for (let i = 0; i < bare.nu; i++) { bare.at[j * bare.nu + i] = land(bare.v0 + j, bare.u0 + i); if (late()) yield* rest(); }
  const on = (x: number, z: number): number => bare.read(z, x), sheer = (x: number, z: number): boolean => z > 8 && hypot(on(x + 0.4, z) - on(x - 0.4, z), on(x, z + 0.4) - on(x, z - 0.4)) / 0.8 > SHEER;
  const all: { high: Net; built: Net; can: Uint8Array; from: Float32Array }[] = [];
  let work = 0;
  for (const [n, { u0, v0, nu, nv }] of nets.entries()) {
    const N = nu * nv, high = net(n), built = net(n), stone = new Uint8Array(N);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const o = j * nu + i, x = v0 + j * CELL, z = u0 + i * CELL, y = floorAt(p, n, x, z, on);
      high.at[o] = y; built.at[o] = stands;
      if (late()) yield* rest();
      if (y !== y || !stands && sheer(x, z)) { stone[o] = 1; continue; }
      for (const b of stands ? BODY : LOWER) if (solidAt(p, x, y + b, z)) { stone[o] = 1; break; }
    }
    // Beside a drop nobody stands: the lower side of it is a wall, the upper one an edge.
    const edge = stone.slice();
    for (let j = 1; j < nv - 1; j++) { for (let i = 1; i < nu - 1; i++) { const o = j * nu + i, y = high.at[o]; if (!stone[o] && [1, -1, nu, -nu].some((e) => high.at[o + e] > y + 0.40)) edge[o] = 1; } if (late()) yield* rest(); }
    // As near as one's shoulders allow; and nothing so narrow that one would be stuck in it.
    const from = yield* distance(edge, nu, nv), wide = new Uint8Array(N), can = new Uint8Array(N);
    for (let k = 0; k < N; k++) wide[k] = from[k] >= ROOM ? 1 : 0;
    const back = yield* distance(wide, nu, nv);
    for (let k = 0; k < N; k++) can[k] = from[k] >= NEAREST && back[k] <= ROOM - NEAREST + 0.08 ? 2 : 0;
    all.push({ high, built, can, from });
    yield;
  }
  /** The same place on the floor above or below, or -1. */
  const other = (n: number, k: number, m: number): number => { const a = nets[n], b = nets[m], i = k % a.nu, j = (k - i) / a.nu, q = i + Math.round((a.u0 - b.u0) / CELL), r = j + Math.round((a.v0 - b.v0) / CELL); return q < 0 || r < 0 || q >= b.nu || r >= b.nv ? -1 : r * b.nu + q; };
  const steps = (n: number): number[] => [1, -1, nets[n].nu, -nets[n].nu];
  // Only what one gets to from the open, on ground one can step to.
  let edge: [number, number][] = [];
  { const { nu, nv } = nets[0], { can } = all[0]; for (let k = 0; k < nu * nv; k++) { const i = k % nu, j = (k - i) / nu; if (can[k] && (i === 0 || j === 0 || j === nv - 1)) { can[k] = 1; edge.push([0, k]); } } }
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
  const floors: Floor[] = [], inside = all.map(({ can }) => new Uint8Array(can.length));
  for (const [n, { high, built, can, from }] of all.entries()) {
    const { nu, nv, u0, v0 } = nets[n], N = nu * nv, out = net(n), day = net(n), deep = net(n);
    for (let k = 0; k < N; k++) can[k] = can[k] === 1 ? 1 : 0;
    const a = yield* distance(can, nu, nv), b = yield* distance(can.map((v) => v ? 0 : 1), nu, nv);
    for (let k = 0; k < N; k++) out.at[k] = a[k] > 0 ? a[k] - CELL / 2 : CELL / 2 - b[k];
    yield;
    deep.at.fill(1e9); day.at.fill(1);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const o = j * nu + i, y = high.at[o];
      if (y !== y || a[o] > 1) continue;
      const x = v0 + j * CELL, z = u0 + i * CELL, room = built.at[o] ? roomAt(p, x, y + 1.6, z) : null;
      if (room) { inside[n][o] = 1; if (from[o] > 0.05) { const l = lightAt(p.holes, room, z, x, y + 1.6, null); day.at[o] = (l.sky + 0.5 * l.fire) * 4; } }
      else if (can[o]) deep.at[o] = 0;
      if (late()) yield* rest();
    }
    floors.push({ out, high, built, day, deep });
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
    const { nu, nv } = nets[n], N = nu * nv;
    const spread = function* (at: Float32Array, none: (v: number) => boolean, may: (k: number) => boolean, runs: number): Generator<void | undefined, void> {
      for (let run = 0; run < runs; run++) {
        const was = at.slice(), take = (q: number): void => { if (!none(was[q])) { sum += was[q]; c++; } };
        let sum = 0, c = 0;
        for (let k = nu + 1; k < N - nu - 1; k++) { if (none(was[k]) && may(k)) { sum = c = 0; take(k - 1); take(k + 1); take(k - nu); take(k + nu); if (c) at[k] = sum / c; } if ((k & 255) === 255 && late()) yield* rest(); }
      }
    };
    yield* spread(f.day.at, (v) => v >= 0.9999, (k) => inside[n][k] === 1 || f.high.at[k] !== f.high.at[k], 3);
    yield* spread(f.deep.at, (v) => v > 1e8, () => true, 3);
    if (n) { yield* spread(f.high.at, (v) => v !== v, () => true, 4); f.built.at.fill(1); }
    for (let k = 0; k < N; k++) if (f.deep.at[k] > 1e8) f.deep.at[k] = 0;
    yield;
  }
  return floors;
}
