// Where one can walk in the sunken village and what stops one: walls as blocks, everything round as rounds, and in the tower the other way about: there it is
// told where one can stand, step by step up to the bell. And how much daylight gets into the two dark places there are, the tower and the vault.
import { BOATS, clamp, HATCH, LANE, NAVE, openAt, OUTER, POOL, QUAY, quayAt, smooth, STAIR, stepInPool, STONE, topAt, TOWER, VAULT, VAULT_TOP, wayOf, WELL, cutsOf, type Village, type Wall } from "./village-form";

const { abs, hypot, max, min, PI, sqrt } = Math;

// --- What stands in the way --------------------------------------------------------------------------------------------------------

/** An upright block: its middle, the way it runs, half as long and half as thick as it is, from how high to how high. A round has no second half. */
export interface Block { x: number; z: number; ux: number; uz: number; a: number; b: number; low: number; high: number }
/** As near as this one's middle comes to anything (m); what is lower than this over one's feet one steps over, and what is higher than one's head is not there. */
const BODY = 0.34, STEP = 0.42, HEAD = 1.75;

/** Those of a wall: where it goes on without a gap that somebody could walk through. */
function blocksOf(w: Wall): Block[] {
  const { ux, uz } = wayOf(w), cuts = cutsOf(w, 0.7, 8), out: Block[] = [], foot = LANE - 0.2;
  let from = -1, top = 0;
  const end = (to: number): void => { if (from >= 0 && to - from > 0.02) { const m = (from + to) / 2; out.push({ x: w.ax + ux * m, z: w.az + uz * m, ux, uz, a: (to - from) / 2, b: w.half, low: w.foot, high: top }); } from = -1; };
  for (let k = 0; k + 1 < cuts.length; k++) {
    const t = (cuts[k] + cuts[k + 1]) / 2, high = topAt(w, t);
    // (An opening counts if it begins at one's feet and leaves room for one's head.)
    const way = w.gaps.some((g) => { const o = openAt(g, t); return !!o && o[0] < foot + 0.5 && o[1] > foot + HEAD; }), solid = !way && high > foot + 0.25;
    if (!solid) { end(cuts[k]); continue; }
    // (What is much higher than the piece before begins a new one: one can step over the one and not over the other.)
    if (from >= 0 && (high > foot + 1.9) !== (top > foot + 1.9) && min(high, top) < foot + 0.8) end(cuts[k]);
    if (from < 0) { from = cuts[k]; top = high; } else top = max(top, high);
  }
  end(cuts[cuts.length - 1]);
  return out;
}
const box = (x: number, z: number, a: number, b: number, low: number, high: number): Block => ({ x, z, ux: 1, uz: 0, a, b, low, high });
const blocks = new Map<number, readonly Block[]>();
/** Everything in one of the villages that nobody walks through. */
export function blocksIn(v: Village): readonly Block[] {
  const known = blocks.get(v.n); if (known) return known;
  const all = v.walls.filter((w) => w.of !== "tower").flatMap(blocksOf), P = POOL, Q = QUAY, V = VAULT;
  // The tower from outside: its four corners and what stands between them, with the door and the way into the nave left open.
  all.push(...v.walls.filter((w) => w.of === "tower").flatMap(blocksOf));
  // Round the basin, but not where the steps begin.
  all.push(box(P.x - P.a - P.wall / 2, P.z, P.wall / 2, P.b, -3, P.rim + 0.8), box(P.x + P.a + P.wall / 2, P.z, P.wall / 2, P.b, -3, P.rim + 0.8), box(P.x, P.z - P.b - P.wall / 2, P.a + P.wall, P.wall / 2, -3, P.rim + 0.8));
  // The edge of the quay: too high to climb and to step down from; but there are the steps.
  { const s = Q.steps, l = s.x - s.half, r = s.x + s.half; for (const [a, b] of [[Q.x0, l], [r, Q.x1]]) all.push(box((a + b) / 2, Q.edge, (b - a) / 2, 0.12, -2, Q.y + 0.6)); for (const e of [l - 0.2, r + 0.2]) all.push(box(e, Q.edge - s.out / 2, 0.2, s.out / 2, -2, Q.y + 0.6)); all.push(box(Q.x1, (Q.edge + Q.back) / 2, 0.12, (Q.back - Q.edge) / 2, -2, Q.y + 0.6), box(Q.x0, (Q.edge + Q.back) / 2, 0.12, (Q.back - Q.edge) / 2, -2, Q.y + 0.6)); }
  for (const e of [-1, 1]) all.push(box(V.x + e * (V.a + V.wall), V.z, V.wall, V.b, V.foot, VAULT_TOP));
  all.push(box(V.x, V.z + V.b + V.wall, V.a + 2 * V.wall, V.wall, V.foot, VAULT_TOP));
  // Boats: upright blocks along them, a little shorter than they are.
  for (const b of BOATS) all.push({ x: b.x, z: b.z, ux: Math.sin(b.turn), uz: Math.cos(b.turn), a: b.long * 0.42, b: b.wide * 0.86, low: -2, high: LANE + 1.1 });
  blocks.set(v.n, all);
  return all;
}
/** Those that are round: middle, how wide, how high. */
export const ROUNDS: readonly (readonly [number, number, number, number])[] = [[WELL.x, WELL.z, WELL.r, WELL.high], [STONE.x, STONE.z, STONE.base, LANE + 0.75]];

/** Keeps a place out of one block. True if it was in it. */
function shove(at: { x: number; z: number }, q: Block): boolean {
  const dx = at.x - q.x, dz = at.z - q.z; if (abs(dx) + abs(dz) > (q.a + q.b + BODY) * 1.5) return false;
  const u = dx * q.ux + dz * q.uz, v = dz * q.ux - dx * q.uz, pu = clamp(u, -q.a, q.a), pv = clamp(v, -q.b, q.b), ou = u - pu, ov = v - pv, far = hypot(ou, ov);
  if (far >= BODY) return false;
  let nu = pu, nv = pv;
  if (far > 1e-6) { nu += ou / far * BODY; nv += ov / far * BODY; }
  // (Right inside: out through one of its long faces, never through an end.)
  else if (q.a < q.b) nu = (u < 0 ? -1 : 1) * (q.a + BODY); else nv = (v < 0 ? -1 : 1) * (q.b + BODY);
  at.x = q.x + nu * q.ux - nv * q.uz; at.z = q.z + nu * q.uz + nv * q.ux;
  return true;
}

// --- The tower ----------------------------------------------------------------------------------------------------------------------

/** A level or a flight one can stand on, in the tower's own space: from where to where, how high at its middle, and how that changes along x and z. */
interface Tread { x0: number; x1: number; z0: number; z1: number; y: number; sx: number; sz: number }
const I = TOWER.in, L = I - 0.38, S = I - STAIR.wide, N = S + 0.10, RUN = 2 * S, R = STAIR.rise, RAMP = R / RUN;
/** How high the landing in each corner lies, one flight after the other; the last flight is shorter. */
export const LANDINGS = [0, 1, 2, 3, 4].map((k) => STAIR.low + R * k), LAST = (TOWER.bell - LANDINGS[4]) / RAMP;
const TREADS: readonly Tread[] = (() => {
  const all: Tread[] = [], add = (x0: number, x1: number, z0: number, z1: number, y: number, sx = 0, sz = 0): void => { all.push({ x0, x1, z0, z1, y, sx, sz }); };
  // The ground, the way in and the way on into the nave.
  add(-L, L, -L, N - 0.45, LANE); add(-L, -S - 0.02, N - 0.5, L, LANE); add(-OUTER - 0.9, -L + 0.1, -0.68, 0.68, LANE); add(L - 0.1, OUTER + 0.9, -0.92, 0.92, LANE);
  // Flight after flight along the four walls: at the back to the right, then along the nave, at the front to the left, and over the door.
  const [, a, b, c, d] = LANDINGS;
  add(-S - 0.05, S + 0.05, N, L, (LANE + a) / 2, RAMP); add(S, L, S, L, a); add(N, L, -S - 0.05, S + 0.05, (a + b) / 2, 0, -RAMP); add(S, L, -L, -S, b);
  add(-S - 0.05, S + 0.05, -L, -N, (b + c) / 2, -RAMP); add(-L, -S, -L, -S, c); add(-L, -N, -S - 0.05, S + 0.05, (c + d) / 2, 0, RAMP); add(-L, -S, S, L, d);
  add(-S - 0.05, -S + LAST + 0.05, N, L, (d + TOWER.bell) / 2, RAMP);
  // Under the bell, round the hole for its rope.
  const y = TOWER.bell, H = HATCH + 0.30;
  add(-S + LAST, L, S - 0.45, L, y); add(-L, L, -L, -H, y); add(-L, -H, -L, S - 0.35, y); add(H, L, -L, S - 0.35, y); add(-L, L, H, S - 0.35, y);
  return all;
})();
const over = (t: Tread, x: number, z: number): number => t.y + t.sx * (x - (t.x0 + t.x1) / 2) + t.sz * (z - (t.z0 + t.z1) / 2);
/** What one may be higher or lower than one's feet and still be what one stands on (m). */
const REACHES = 0.6;
/** The floor under somebody in the tower whose feet are at a height; NaN where there is none. */
export function treadAt(x: number, z: number, y: number): number {
  let best = NaN, least = 1.2;
  for (const t of TREADS) { if (x < t.x0 - 0.25 || x > t.x1 + 0.25 || z < t.z0 - 0.25 || z > t.z1 + 0.25) continue; const h = over(t, clamp(x, t.x0, t.x1), clamp(z, t.z0, t.z1)), off = abs(h - y) + 2 * hypot(x - clamp(x, t.x0, t.x1), z - clamp(z, t.z0, t.z1)); if (off < least) { least = off; best = h; } }
  return best;
}
/** Whether a place belongs to the tower: there it is told where one can stand, and not where not. */
export const inTower = (x: number, z: number): boolean => abs(x - TOWER.x) < OUTER - 0.04 && abs(z - TOWER.z) < OUTER - 0.04;
/** Keeps somebody on what one can stand on in there. */
function keep(at: { x: number; z: number }, y: number): void {
  const x = at.x - TOWER.x, z = at.z - TOWER.z; let nx = x, nz = z, least = Infinity;
  for (const t of TREADS) { const px = clamp(x, t.x0, t.x1), pz = clamp(z, t.z0, t.z1); if (abs(over(t, px, pz) - y) > REACHES) continue; const off = hypot(x - px, z - pz); if (off < least) { least = off; nx = px; nz = pz; } }
  if (least > 0 && least < Infinity) { at.x = TOWER.x + nx; at.z = TOWER.z + nz; }
}

/** Keeps a walker whose feet are at `y` out of everything, in the village's own space. */
export function keepOut(v: Village, at: { x: number; z: number }, y: number): void {
  if (inTower(at.x, at.z)) { keep(at, y); return; }
  const all = blocksIn(v);
  for (let run = 0; run < 3; run++) {
    let moved = false;
    for (const q of all) if (y + STEP < q.high && y + HEAD > q.low && shove(at, q)) moved = true;
    for (const [x, z, r, high] of ROUNDS) { const d = hypot(at.x - x, at.z - z); if (y + STEP < high + 0.4 && d < r + BODY) { const k = (r + BODY) / max(d, 1e-6); at.x = x + (at.x - x) * k; at.z = z + (at.z - z) * k; moved = true; } }
    if (!moved) break;
  }
}
/** What one stands on that somebody has built: the tower's stair, the steps of the basin; -Infinity where it is the ground. */
export function floorIn(x: number, z: number, y: number | undefined): number {
  if (inTower(x, z)) { const t = treadAt(x - TOWER.x, z - TOWER.z, y ?? LANE); return t === t ? t : -Infinity; }
  if (abs(x - POOL.x) < POOL.a && abs(z - POOL.z) < POOL.b) return stepInPool(z);
  if (abs(x - POOL.x) < POOL.a + POOL.apron && abs(z - POOL.z) < POOL.b + POOL.apron) return POOL.flags;
  return -Infinity;
}
/** How much higher than the ground lies what an aircraft can stand on there as well. */
export const deckAt = (x: number, z: number, ground: number): number => max(0, quayAt(x, z) - ground);

// --- Light -----------------------------------------------------------------------------------------------------------------------------

/** A hole through which the day gets in: its middle, the way in, how large it is (m2). */
interface Hole { x: number; y: number; z: number; nx: number; ny: number; nz: number; much: number }
export type Room = "tower" | "vault";
const T = TOWER, half = T.in + T.wall, hole = (x: number, y: number, z: number, nx: number, ny: number, nz: number, much: number): Hole => ({ x, y, z, nx, ny, nz, much });
export const HOLES: Readonly<Record<Room, readonly Hole[]>> = {
  tower: [
    hole(T.x - half, LANE + 1.4, T.z, 1, 0, 0, 5.4), hole(T.x + half, LANE + 1.8, T.z, -1, 0, 0, 8.4), hole(T.x + 0.6, 8.0, T.z - half, 0, 0, 1, 0.9), hole(T.x - 0.4, 4.8, T.z + half, 0, 0, -1, 0.9), hole(T.x + half, 10.0, T.z - 0.7, -1, 0, 0, 0.9), hole(T.x - half, 12.4, T.z + 0.7, 1, 0, 0, 0.9),
    // (Down through the hole under the bell.)
    hole(T.x, T.bell, T.z, 0, -1, 0, 1.5),
  ],
  vault: [hole(VAULT.x, 0.9, VAULT.z - VAULT.b, 0, 0, 1, 9.5), hole(VAULT.x + 0.4, VAULT_TOP - 0.3, VAULT.hole.z, 0, -1, 0, 1.9)],
};
/** In which of the dark places a spot is, or in none. */
export function roomAt(x: number, y: number, z: number): Room | null {
  if (abs(x - T.x) < T.in + 0.5 && abs(z - T.z) < T.in + 0.5 && y < T.bell - 0.05) return "tower";
  if (abs(x - VAULT.x) < VAULT.a + 0.12 && z > VAULT.z - VAULT.b + 0.05 && z < VAULT.z + VAULT.b + 0.1 && y < VAULT.spring + sqrt(max(0, (VAULT.a + 0.12) ** 2 - (x - VAULT.x) ** 2))) return "vault";
  return null;
}
/** How much of the day there is at a spot that looks along n (null: to all sides), 0 to 1. */
export function dayIn(room: Room, x: number, y: number, z: number, n: readonly [number, number, number] | null): number {
  let sum = room === "tower" ? 0.022 : 0.016;
  for (const h of HOLES[room]) {
    const dx = h.x - x, dy = h.y - y, dz = h.z - z, q = dx * dx + dy * dy + dz * dz + 0.05, l = sqrt(q), out = max(0, -(dx * h.nx + dy * h.ny + dz * h.nz) / l), on = n ? max(0, (dx * n[0] + dy * n[1] + dz * n[2]) / l * 0.8 + 0.2) : 0.62;
    // (The stair stands between a spot high up and the doors below.)
    const past = room === "tower" && abs(dy) > 3.6 ? 0.45 : 1;
    sum += h.much * out * on * past / (PI * q + h.much);
  }
  return min(1, sum * 1.15);
}
/** How dark it is for somebody whose eyes are there, 0 to 1; and how well they are out of the wind. */
export function darkAt(x: number, y: number, z: number): number { const r = roomAt(x, y, z); return r ? smooth(0.26, 0.045, dayIn(r, x, y, z, null)) : 0; }
export function shelterAt(x: number, y: number, z: number): number {
  if (abs(x - T.x) < T.in && abs(z - T.z) < T.in) return y < T.bell ? 1 : 0.5;
  if (roomAt(x, y, z) === "vault") return smooth(VAULT.z - VAULT.b, VAULT.z - VAULT.b + 3, z);
  return abs(x - NAVE.x) < NAVE.a && abs(z - NAVE.z) < NAVE.b ? 0.25 : 0;
}

// --- For whoever flies -----------------------------------------------------------------------------------------------------------------------
const boxFar = (x: number, y: number, z: number, a: number, h: number, b: number): number => { const dx = abs(x) - a, dz = abs(z) - b, dy = y - h; return hypot(max(0, dx), max(0, dy), max(0, dz)) + min(0, max(dx, dy, dz)); };
/** Metres to what is solid of it, less than 0 in it: houses and nave as if they had their roofs, the tower with its spire. */
export function stoneAt(v: Village, x: number, y: number, z: number): number {
  const tx = x - T.x, tz = z - T.z, slim = clamp((y - T.top) / (T.spire - T.top), 0, 1), w = OUTER * (1 - slim);
  let d = min(boxFar(tx, y, tz, OUTER, T.top, OUTER), y > T.top ? hypot(max(0, max(abs(tx), abs(tz)) - w), max(0, y - T.spire)) * 0.94 - 0.05 : 1e9);
  const under = (over_: number, gable: number, wide: number, across: number): number => over_ + (gable - over_) * clamp(1 - abs(across) / wide, 0, 1);
  d = min(d, boxFar(x - NAVE.x, y, z - NAVE.z, NAVE.a + 0.9, under(NAVE.eaves, 10.2, NAVE.b + 0.9, z - NAVE.z), NAVE.b + 0.9) * 0.9);
  for (const h of v.houses) { const dx = x - h.x, dz = z - h.z, c = Math.cos(h.turn), s = Math.sin(h.turn), a = dx * c + dz * s, b = dz * c - dx * s; d = min(d, boxFar(a, y, b, h.hx + 0.6, under(h.eaves, h.ridge, h.hz + 0.6, b), h.hz + 0.6) * 0.82); }
  return min(d, boxFar(x - VAULT.x, y, z - VAULT.z, VAULT.a + 2 * VAULT.wall, VAULT_TOP + 0.4, VAULT.b + VAULT.wall), hypot(max(0, hypot(x - STONE.x, z - STONE.z) - STONE.r), max(0, y - STONE.top)));
}
