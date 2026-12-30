// The cave of the last sea. One comes out of a gate of squared stone onto a beach of black sand; a path of slabs leads down to the water, and in it runs the line of blue glaze that has led one all the way. Boats lie there, drawn up for good, but for one.
// Beyond the lamps there is no wall to be seen any more: only water, pillars, and very far out a beam of daylight that falls on it.
import { arch, clamp, mix, PAINTED, smooth, TAU, type Opening, type P3, type Room, type Stuff } from "../form";
import { finish, kit, type Bar } from "../iron/kit";
import { lamp } from "../iron/shell";
import { noise, rand2 } from "../../world/noise";
import { boat, oar, type Hull } from "./boats";
import { groundAt, LAKE, LIGHT, PILLARS, roomFor, rockAt, shoreAt, WAY, wayAt } from "./plan";
import { BLUE, OLD, ROCK, SAND, SEAM, STEP, tunnel } from "./stair";

const GATE = wayAt(WAY.to), FAR = { ...ROCK, tint: [0.301, 0.280, 0.246] as P3 }, SINTER: Stuff = { ...ROCK, tint: [0.52, 0.48, 0.42], shine: 0.22, rough: 0.5 };
/** The path from the gate down into the water: its middle, half its width, where it ends; how high it lies. */
export const PATH = { x: GATE, half: 1.25, from: -25.0, to: -53.4 } as const;
const slope = (z: number): number => mix(0.60, LAKE.water - 0.55, smooth(-36.8, -56.8, z));
/** The floor for whoever walks: the path, or the sand beside it. */
export const beachAt = (x: number, z: number): number => { const g = groundAt(x, z) - 0.03, k = smooth(PATH.half + 1.6, PATH.half + 0.25, Math.abs(x - PATH.x)) * smooth(PATH.to - 2.2, PATH.to + 0.2, z); return mix(g, slope(z) - 0.06, k); };
export const floorAt = (x: number, z: number): number => z > PATH.from - 0.2 ? (z > WAY.to - 0.6 ? 0.6 * smooth(SEAM, WAY.to, z) : 0.6) : Math.abs(x - PATH.x) < PATH.half && z > PATH.to ? slope(z) : beachAt(x, z);
/** The boats on the beach: where, how they are turned (0: the stem to the water), how they lean, how far they have sunk in. */
export const LAID: readonly { hull: Hull; x: number; z: number; turn: number; lean: number; down: number; up?: number }[] = [
  { hull: { long: 8.6, wide: 2.25, deep: 0.92, rises: 1.25, seed: 11, planks: 8, thwarts: [0.24, 0.40, 0.56, 0.72] }, x: 8.4, z: -41.5, turn: 0.32, lean: 0.20, down: 0.12 },
  { hull: { long: 6.2, wide: 1.66, deep: 0.68, rises: 0.85, seed: 23, planks: 6, thwarts: [0.36, 0.64], paint: [0.42, 0.135, 0.075] }, x: -10.6, z: -43.2, turn: -0.28, lean: -0.24, down: 0.08 },
  { hull: { long: 7.4, wide: 2.0, deep: 0.82, rises: 1.05, seed: 37, planks: 7, lost: 4.4, thwarts: [] }, x: -20.0, z: -39.8, turn: 0.55, lean: 0.30, down: 0.34 },
  { hull: { long: 5.4, wide: 1.5, deep: 0.62, rises: 0.70, seed: 41, planks: 6, thwarts: [0.38, 0.66] }, x: 17.8, z: -38.6, turn: -0.75, lean: -0.32, down: 0.10 },
  { hull: { long: 9.4, wide: 2.4, deep: 1.0, rises: 1.35, seed: 53, planks: 8, lost: 5.6, thwarts: [] }, x: 26.5, z: -41.0, turn: 0.15, lean: 0.12, down: 0.55 }];
/** Where one's own boat lies: its stem already in the water, beside the end of the path. */
export const BERTH = { x: PATH.x + 2.45, z: -51.6, turn: 0.10 } as const;
/** And where those of friends lie, who have come along: a place for each seat of the group. Whoever is alone has the first one. */
export const BERTHS = [BERTH, { x: PATH.x + 5.1, z: -51.1, turn: 0.04 }, { x: PATH.x + 7.75, z: -50.9, turn: 0.16 }, { x: PATH.x + 10.4, z: -50.4, turn: 0.02 }] as const;
/** Lamps on low stones along the path, one on a post in the water at its end. */
const LAMPS: readonly (readonly [number, number, number])[] = [[PATH.x - 1.75, -30.4, 0.72], [PATH.x + 1.75, -36.2, 0.66], [PATH.x - 1.75, -42.0, 0.60], [PATH.x + 1.70, -47.2, 0.55]], POST = [PATH.x - 1.55, -52.2] as const;
/** The whole picture of the six tiles: its middle, how large, how high over the ground; it looks to the water. */
export const PICTURE = { x: 7.4, z: -26.35, wide: 4.8, high: 3.2, low: 1.25 } as const;

const ROUND: (readonly [number, number, number])[] = [...LAMPS.map(([x, z]) => [x, z, 0.24] as const), [POST[0], POST[1], 0.16], [GATE - 1.62, -25.2, 0.62], [GATE + 1.62, -25.2, 0.62]];
for (const { hull, x, z, turn } of LAID) for (const t of [-0.40, -0.24, -0.08, 0.08, 0.24, 0.40]) ROUND.push([x - Math.sin(turn) * hull.long * t * -1, z - Math.cos(turn) * hull.long * t, hull.wide * 0.5 * (1 - 1.1 * Math.abs(t) ** 1.6) + 0.10]);
for (const x of [PICTURE.x - 2.2, PICTURE.x - 1.1, PICTURE.x, PICTURE.x + 1.1, PICTURE.x + 2.2]) ROUND.push([x, -25.6, 0.95]);

/** Keeps whoever walks on the beach, on the path and in the gate. */
export function seaCaveSolid(p: { x: number; z: number }, _y: number): void {
  const B = 0.30; if (p.z > -26.0) { const m = p.z > WAY.to ? wayAt(p.z) : GATE, h = WAY.half - B - 0.08; if (p.z > WAY.to || Math.abs(p.x - m) < WAY.half + 0.15) { p.x = clamp(p.x, m - h, m + h); return; } p.z = -26.0; }
  for (const [x, z, r] of ROUND) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1e-6, w = r + B; if (d < w) { p.x = x + dx / d * w; p.z = z + dz / d * w; } }
  // (Into the water only as far as one's ankles; and not into the rock on either side.)
  const deep = shoreAt(p.x) - 1.7, on = Math.abs(p.x - PATH.x) < PATH.half; p.z = Math.max(p.z, on ? Math.max(PATH.to + 3.0, deep) : deep); const front = -26.0 - 0.8 * smooth(6, 16, Math.abs(p.x - GATE)); if (Math.abs(p.x - GATE) > WAY.half + 0.1) p.z = Math.min(p.z, front);
  const left = roomFor(p.x, p.z); if (left < 2.2 && Math.abs(p.x) > 18) p.x -= Math.sign(p.x) * Math.min(0.4, 2.2 - left); p.x = clamp(p.x, -34, 34);
}

export function seaCave(): Room {
  const k = kit(), openings: Opening[] = [], last = () => k.surfaces[k.surfaces.length - 1], door = arch(WAY.half, WAY.tall, 1);
  // --- The way, from the bend on, and the gate ------------------------------------------------------------------------------------------------------------
  const Z1 = WAY.to + 0.7, rise = (z: number): number => 0.6 * smooth(SEAM, WAY.to, z), T = (u: number, z: number): P3 => { const p = tunnel(u, z); return [p[0], p[1] + rise(z), p[2]]; };
  k.add("way", ROCK, 22, 18, (u, v) => T(u, mix(Z1, SEAM, v)), (p, u) => [p[2], u * 6.4]); last().soiled = (p) => mix(0.80, 1, smooth(0, 1, p[1]));
  k.add("way floor", STEP, 3, 16, (u, v) => { const z = mix(SEAM, WAY.to - 0.9, v), x = wayAt(z); return [mix(x - WAY.half * 1.12, x + WAY.half * 1.12, u), rise(z) + 0.004, z]; }, (p) => [p[0], p[2]]);
  for (const e of [-1, 1]) k.net("blue way " + e, BLUE, [0.98, 1.165].map((y) => Array.from({ length: 31 }, (_, j): P3 => { const f = e > 0 ? j / 30 : 1 - j / 30, z = mix(Z1, SEAM, f), t = e > 0 ? 1 - y / 6.6 : y / 6.6, p = T(clamp(t, 0, 1), z); return [p[0] - e * 0.03, y + rise(z), z]; })), (_, u, v) => [u * 10, v * 0.2], { spread: [11, 0.4] });
  { const y0 = 0.6, ring = (d: number, z: number, sink = 0): P3[] => Array.from({ length: 25 }, (_, i) => { const [x, y] = arch(WAY.half + d, WAY.tall + d, 1)(1 - i / 24); return [GATE + x, y0 + (y < 0.01 ? -0.1 - sink : y), z]; });
    k.net("gate", OLD, [ring(-0.06, Z1 - 0.4), ring(-0.06, -25.62), ring(0.0, -25.70), ring(0.80, -25.70), ring(0.86, -25.62), ring(0.86, -23.4)], (p, u, v) => [u * 7.2, v * 3.4], { spread: [7.2, 3.6] });
    // (A second, narrower band round it, that stands out a little: and in it the blue line runs up the one side and down the other.)
    k.net("blue gate", BLUE, [ring(0.33, -25.70), ring(0.33, -25.725), ring(0.47, -25.725), ring(0.47, -25.70)], (_, u, v) => [u * 7, v * 0.2], { spread: [7.2, 0.4] }); }
  // --- The rock all round. Seen from inside the right is towards smaller angles. (All of it is called a vault: the hole for the light is cut into it.) -------------
  const low = (x: number): number => { const q = Math.abs(x - GATE), h = WAY.half + 0.5; return q >= h ? 0 : 0.6 + WAY.tall - WAY.half + Math.sqrt(h * h - q * q); };
  const ring = (name: string, stuff: Stuff, a1: number, a0: number, nu: number, vs: readonly number[], spread: [number, number], gate = false): void => {
    k.net(name, stuff, vs.map((v, j) => Array.from({ length: nu + 1 }, (_, i): P3 => { const a = mix(a1, a0, i / nu); let w = v; if (gate) { const p = rockAt(a, v), over = low(p[0]); if (p[1] < over) { let lo = v, hi = 0.5; for (let n = 0; n < 22; n++) { const m = (lo + hi) / 2; if (rockAt(a, m)[1] < over) lo = m; else hi = m; } w = hi + j * 1e-4; } } return rockAt(a, w); })), (p) => { if (vs[0] > 0.3) return [p[0], p[2]]; const a = Math.atan2(p[0] - LAKE.x, p[2] - LAKE.z); return [-a * 100, p[1] * 1.25]; }, { spread });
  };
  // (Towards its highest place the pieces have to become short: there the hole is.)
  const TIP = [0.92, 0.945, 0.965, 0.979, 0.989, 0.996, 1], near = [...Array.from({ length: 22 }, (_, i) => 0.012 * i), ...Array.from({ length: 12 }, (_, i) => 0.27 + 0.055 * i), ...TIP], far = [...Array.from({ length: 21 }, (_, i) => 0.92 * (i / 21) ** 1.12), ...TIP];
  // (Each in two pieces: a wall, and a ceiling, on which the rock lies as one sees it from below.)
  const wall = (vs: readonly number[]): number[] => vs.filter((v, i) => v <= 0.56 || vs[i - 1] <= 0.56), roof = (vs: readonly number[]): number[] => vs.filter((v) => v > 0.56);
  ring("vault over the lake", ROCK, 0.42, -0.42, 40, roof(near), [16, 8]); last().soiled = () => 0.7; for (const [n, a1, a0, nu] of [["left", 1.35, 0.41, 30], ["right", -0.41, -1.35, 30], ["far left", Math.PI, 1.35, 40], ["far right", -1.35, -Math.PI, 40]] as const) ring("vault roof " + n, FAR, a1, a0, nu, roof(far), [12, 7]);
  ring("vault over the beach", ROCK, 0.42, -0.42, 84, wall(near), [46, 24], true); last().soiled = (p) => mix(1, 0.70, smooth(0.22, 0.42, Math.abs(Math.atan2(p[0] - LAKE.x, p[2] - LAKE.z)))); ring("vault left", FAR, 1.35, 0.41, 34, wall(far), [22, 12]); ring("vault right", FAR, -0.41, -1.35, 34, wall(far), [22, 12]);
  ring("vault far left", FAR, Math.PI, 1.35, 44, wall(far), [17, 7]); ring("vault far right", FAR, -1.35, -Math.PI, 44, wall(far), [17, 7]);
  openings.push({ kind: "hole", at: [LIGHT.x, rockAt(Math.atan2(LIGHT.x - LAKE.x, LIGHT.z - LAKE.z), 0.985)[1], LIGHT.z], n: [0, 1, 0], r: LIGHT.r });
  for (const [i, { x, z, r, whole }] of PILLARS.entries()) {
    const P = (a: number, y: number, h: number, from: number, s: number): P3 => { const w = 1 + 0.9 * Math.exp(-(y + 1) / 2.6) + (whole ? 1.5 * Math.exp(-(h - y) / 7) : 0), q = r * w * s * (1 + 0.22 * noise(Math.sin(a) * 1.3 + i * 5, Math.cos(a) * 1.3 + y * 0.12, 911) + 0.09 * noise(Math.sin(a) * 4 + i, Math.cos(a) * 4 + y * 0.7, 912)); void from; return [x + Math.sin(a) * q, y, z + Math.cos(a) * q]; };
    if (whole) k.net("pillar " + i, FAR, Array.from({ length: 19 }, (_, j) => { const y = -2 + 50 * (j / 18) ** 1.5; return Array.from({ length: 17 }, (_, u) => P(TAU * u / 16, y, 44, 0, 1)); }), (_, u, v) => [u * r * 8, v * 50], { spread: [7, 12] });
    else { const top = 5.5 + 2 * (i % 2); k.net("stump " + i, SINTER, Array.from({ length: 13 }, (_, j) => { const t = j / 12, y = -2 + (top + 2) * t, s = Math.sqrt(Math.max(0, 1 - t ** 2.6)); return Array.from({ length: 21 }, (_, u) => P(TAU * u / 20, y, 99, 0, s)); }), (_, u, v) => [u * r * 8, v * 9], { spread: [6, 4] }); k.net("over stump " + i, FAR, Array.from({ length: 11 }, (_, j) => { const t = j / 10, y = mix(top + 5, 44, t), s = Math.sqrt(t) * (0.35 + t); return Array.from({ length: 21 }, (_, u) => P(TAU * u / 20, y, 44, 0, s)); }), (_, u, v) => [u * r * 8, v * 30], { spread: [5, 8] }); }
  }
  // Drops that have become stone: over the beach, and farther out.
  for (const [name, many, a, v0, v1, size] of [["icicles near", 36, 0.30, 0.16, 0.52, 1.0], ["icicles far", 40, 0.95, 0.42, 0.86, 2.3]] as const) { const list: Bar[] = []; for (let i = 0; i < many; i++) { const p = rockAt(mix(-a, a, rand2(i, 1, 921)), mix(v0, v1, rand2(i, 2, 921))), l = size * (0.7 + 3.0 * rand2(i, 3, 921) ** 3), r = l * 0.075 + 0.05 * size, b = (q: number): number => 0.03 * l * noise(i * 3.1, q * 2, 922); list.push({ at: [[p[0], p[1] + 0.9 * size, p[2]], [p[0], p[1] - 0.1 * l, p[2]], [p[0] + b(0.4), p[1] - 0.45 * l, p[2] + b(1.4)], [p[0] + b(0.8), p[1] - 0.8 * l, p[2] + b(1.8)], [p[0] + b(1), p[1] - l, p[2] + b(2)]], r: [r * 1.7, r, r * 0.62, r * 0.32, 0.004] }); } k.bars(name, SINTER, list, size > 2 ? 5 : 6, { spread: [2.0, 16] }); }
  // --- The beach --------------------------------------------------------------------------------------------------------------------------------------------
  k.add("sand", SAND, 72, 40, (u, v) => { const s = 1 - u * 2, x = PATH.x + 46 * Math.sign(s) * (0.45 * Math.abs(s) + 0.55 * Math.abs(s) ** 2.2), z = mix(-64, -23.6, v ** 0.92); return [x, Math.abs(x - PATH.x) < PATH.half + 0.3 && z > PATH.to ? beachAt(x, z) - 0.05 : beachAt(x, z), z]; }, (p) => [p[0], p[2]], ); last().soiled = (p) => { const d = p[2] - shoreAt(p[0]); return mix(0.52, 1, smooth(-0.4, 1.5, d + 0.35 * noise(p[0] * 0.9, 4, 923))); }; last().spread = [46, 24];
  // (The path: slabs, laid side by side across it, every one a little askew; and in its middle the blue line.)
  { const list = 46, long = (PATH.from - PATH.to) / list; for (const [n, from, to] of [[0, 0, 23], [1, 23, 46]] as const) for (const e of [-1, 1]) { const rows: P3[][] = []; for (let i = to - 1; i >= from; i--) { const z0 = PATH.from - i * long, z1 = z0 - long + 0.025, y = slope((z0 + z1) / 2) + 0.012 * noise(i * 2.7, e, 924), t = 0.010 * noise(i * 1.9, e + 5, 925), w = PATH.half + 0.07 * noise(i * 1.3, e * 2, 926), x0 = 0.125; const row = (z: number, d: number): P3[] => { const all: P3[] = [[PATH.x + e * w, y - 0.16, z], [PATH.x + e * w, y - 0.012 + d, z], [PATH.x + e * (w - 0.02), y + t + d, z], [PATH.x + e * (w + x0) / 2, y + d - 0.006, z], [PATH.x + e * x0, y + d, z], [PATH.x + e * x0, y - 0.05, z]]; return e > 0 ? all : all.reverse(); }; rows.push(row(z1, -0.07), row(z1 + 0.012, 0), row(z0 - 0.012, 0), row(z0, -0.07)); } k.net(`path ${n} ${e}`, { ...OLD, tint: [0.50, 0.465, 0.41] }, rows, (p) => [p[0] * 1.05 + 3 * Math.floor(p[2] / long + 0.5) * 0.37, p[2] * 1.02], { spread: [1.9, 15] }); }
    k.net("blue path", BLUE, Array.from({ length: 61 }, (_, i) => { const z = mix(PATH.to, PATH.from + 0.4, i / 60), y = slope(z) - 0.004; return [[PATH.x + 0.125, y, z], [PATH.x - 0.125, y, z]] as P3[]; }), (p) => [p[2], (PATH.x + 0.125 - p[0]) * 0.8], { spread: [0.5, 29] }); }
  // --- The boats, drawn up ---------------------------------------------------------------------------------------------------------------------------------
  for (const [i, { hull, x, z, turn, lean, down }] of LAID.entries()) { const c = Math.cos(turn), s = Math.sin(turn), cl = Math.cos(lean), sl = Math.sin(lean), g0 = beachAt(x + s * hull.long * 0.36, z + c * hull.long * 0.36), g1 = beachAt(x - s * hull.long * 0.36, z - c * hull.long * 0.36), tilt = Math.atan2(g1 - g0, hull.long * 0.72), ct = Math.cos(tilt), st = Math.sin(tilt); boat(k, "boat " + i, hull, ([px, py, pz]) => { const ax = cl * px - sl * py, ay = sl * px + cl * py + Math.abs(sl) * hull.wide * 0.34, by = ct * ay - st * pz * 1, bz = st * ay + ct * pz; return [x + c * ax + s * bz, (g0 + g1) / 2 + by - down, z - s * ax + c * bz]; }); }
  // Oars that lean where somebody has put them, and coils of rope.
  for (const [i, x, z, a, lean] of [[0, -9.2, -40.6, 0.5, 1.12], [1, -9.0, -40.9, 0.62, 1.10], [2, 9.9, -38.0, -0.6, 1.0]] as const) { const y = beachAt(x, z), c = Math.cos(a), s = Math.sin(a), cl = Math.cos(lean), sl = Math.sin(lean); oar(k, "oar " + i, ([px, py, pz]) => { const u = px + 0.62; return [x + (u * cl - py * sl) * c - pz * s, y + u * sl + py * cl, z + (u * cl - py * sl) * s + pz * c]; }); }
  for (const [i, x, z] of [[0, PATH.x + 1.9, -40.2], [1, -7.6, -46.0]] as const) { const y = beachAt(x, z), at: P3[] = Array.from({ length: 72 }, (_, j) => { const a = j * 0.44, q = 0.30 - 0.0016 * j + 0.012 * Math.sin(j * 1.7); return [x + Math.sin(a) * q, y + 0.02 + 0.0010 * j + 0.006 * Math.sin(j * 0.9), z + Math.cos(a) * q]; }); k.bars("rope " + i, { skin: 1, size: 0.4, tint: [0.36, 0.28, 0.185], shine: 0.02, rough: 0.9 }, [{ at, r: 0.017 }], 5, { spread: [0.3, 9] }); }
  // --- The whole picture, on a wall of its own ------------------------------------------------------------------------------------------------------------------
  { const { x, z, wide, high, low: y } = PICTURE, w = wide / 2; k.box("picture wall", OLD, x, 0, z + 0.62, w + 0.55, y + high + 0.55, 0.62, 0, { worn: 0.05 }); k.add("picture", { skin: PAINTED, size: 0, tint: [1, 1, 1], shine: 0.45, rough: 0.35 }, 1, 1, (u, v) => [mix(x + w, x - w, u), mix(y, y + high, v), z - 0.02], (_, u, v) => [u, v]); k.net("blue frame", BLUE, [0, 0.03].map((d) => { const a = 0.05 + (d ? 0.12 : 0), q: [number, number][] = [[w + a, y - a], [-w - a, y - a], [-w - a, y + high + a], [w + a, y + high + a], [w + a, y - a]]; return q.map(([px, py]): P3 => [x + px, py, z - 0.03]); }).reverse(), (_, u, v) => [u * 14, v * 0.2], { spread: [14, 0.4] }); }
  for (const e of [-1, 1]) { const x = PICTURE.x + e * (PICTURE.wide / 2 + 0.95), z = PICTURE.z - 0.45, y = beachAt(x, z); k.turned("bowl foot " + e, OLD, x, y - 0.1, z, [[0.24, 0], [0.22, 0.12], [0.15, 0.24], [0.14, 0.78], [0.24, 0.92], [0.27, 0.98], [0.0, 0.985]], { round: 20 }); lamp(k, [x, y + 1.06, z], 4.2); }
  // --- Lamps -------------------------------------------------------------------------------------------------------------------------------------------------
  for (const [x, z, h] of LAMPS) { const y = beachAt(x, z); k.box(`stone ${z}`, OLD, x, y - 0.12, z, 0.17, h + 0.12, 0.17, 0.3 * z, { worn: 0.03 }); lamp(k, [x, y + h + 0.17, z], 3.0); }
  { const [x, z] = POST, y = beachAt(x, z); k.log("post", { skin: 2, size: 1.4, tint: [0.16, 0.115, 0.08], shine: 0.1, rough: 1.0 }, [x, y - 0.2, z], [x + 0.06, 2.35, z + 0.03], 0.085, 0.065, 12); k.bars("post arm", OLD, [{ at: [[x + 0.05, 2.18, z + 0.03], [x + 0.05, 2.24, z - 0.30], [x + 0.05, 2.22, z - 0.52]], r: 0.026, flat: 0.03 }], 8); lamp(k, [x + 0.05, 1.72, z - 0.50], 4.0, 0.46); }
  for (const e of [-1, 1]) { const x = GATE + e * 1.62; k.bars("gate bracket " + e, OLD, [{ at: [[x, 2.42, -25.62], [x, 2.42, -26.02]], r: 0.09, flat: 0.03 }], 4); lamp(k, [x, 2.62, -25.88], 2.8); }
  for (const [i, t, y] of [[0, 0.05, 1.55], [1, 0.08, 1.1]] as const) { const { hull, x, z, turn } = LAID[i], pz = hull.long * (0.5 - t) - 0.5; lamp(k, [x + Math.sin(turn) * pz, beachAt(x, z) + y, z + Math.cos(turn) * pz], 2.2, 0.0); }
  finish(k.surfaces);
  return {
    name: "sea-cave", surfaces: k.surfaces, lamps: k.lamps, openings, side: 1024, white: [0.84, 1.0, 1.28], eyes: [4.2, 4.6], burn: [1.0, 1.0], bounces: 4, gate: { x: GATE, z: -27, yaw: 0 },
    beyond: [{ sheet: [[wayAt(SEAM) - 1.8, -0.1, SEAM + 0.02], [wayAt(SEAM) + 1.8, -0.1, SEAM + 0.02], [wayAt(SEAM) - 1.8, 3.4, SEAM + 0.02], [wayAt(SEAM) + 1.8, 3.4, SEAM + 0.02]], glow: { at: [wayAt(SEAM + 1.4), 1.6, SEAM + 1.4], size: 0.2, light: [0.5, 0.31, 0.155] } }],
    floor: (x, z) => floorAt(x, z),
    solid: seaCaveSolid,
    probes: { from: [-94, -1, -262], to: [94, 11, -14], step: 4, up: 4 },
  };
}
