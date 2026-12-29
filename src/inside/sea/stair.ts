// The way down to the last sea. A round shaft, older than any haven: squared stone where the desert is near, raw rock farther down, and on it the lines the water has left, one below the other. A stair runs down along its wall, two and a quarter turns,
// open to the middle; so one sees from above how deep it goes, and from below how small the daylight has become. At the height of a hand a line of blue glaze is set into the wall: the same blue as the six tiles. It leads down, and on, as far as the water.
import { arch, ASHLAR, clamp, COURSES, mix, round, smooth, TAU, WORN, type Opening, type P3, type Room, type Stuff } from "../form";
import { finish, kit, type Bar } from "../iron/kit";
import { lamp } from "../iron/shell";
import { of } from "../things";
import { noise } from "../../world/noise";
import { SHAFT, STAIR, stairAt, WAY, wayAt } from "./plan";

export const OLD = of(ASHLAR, [0.60, 0.560, 0.490], 1.0, 0.10), ROCK = of(COURSES, [0.430, 0.400, 0.352], 0.72, 0.07), STEP: Stuff = { skin: 1, size: 1.9, tint: [0.47, 0.435, 0.375], shine: 0.10, rough: 0.7 }, SAND = of(WORN, [0.205, 0.200, 0.205], 1.0, 0.10);
/** The glaze of the tiles. (Which of them are cracked and which have fallen out is drawn: GLAZE in render/inside/sea.glsl.ts. It wants to know where on the band a place lies: how far along it, in metres, and across it from 0 to 0.2.) */
export const BLUE: Stuff = { skin: 1, size: 0.5, tint: [0.040, 0.150, 0.420], shine: 0.92, rough: 0.12 };
/** The stone in which they are set. */
const FRAME: Stuff = { skin: 1, size: 0.9, tint: [0.520, 0.480, 0.415], shine: 0.08, rough: 0.9 };
export const SEAM = -14; // where the shaft ends and the cave begins, for whoever draws them (z)
const { r: R, top: TOP, vault, in_: IN, eye, out: OUT, up: UP, gate: HALF, tall: TALL } = SHAFT;

/** How far out the wall of the shaft is: dressed above, raw below, and dressed again where the stair runs along it. */
export function wallAt(a: number, y: number): number {
  const raw = smooth(20, 14.5, y), s = Math.sin(a), c = Math.cos(a); let dressed = 0; for (let n = -1; n <= 3; n++) { const q = a + n * TAU; if (q > STAIR.from - 0.3 && q < STAIR.to + 0.2) dressed = Math.max(dressed, smooth(1.25, 0.7, Math.abs(y - stairAt(q) - 0.95))); }
  return R + raw * (1 - 0.86 * dressed) * (0.20 + 0.40 * noise(s * 2.1 + 3, y * 0.33 + c * 2.1, 881) + 0.13 * noise(s * 6.3, y * 1.1 + c * 6.3, 882)) + 0.02 * raw * noise(s * 17, y * 3 + c * 17, 883);
}
/** The same as it is drawn: a net of flat pieces, which lies a little before or behind the wall that is meant (`many` round, between y0 and y1 so many rows). */
const flat_ = (b: number, y: number, many: number, a0: number, y0: number, high: number): number => { const s = TAU / many, a = a0 + (((b - a0) % TAU) + TAU) % TAU, i = Math.floor((a - a0) / s), f = (a - a0) / s - i, j = Math.floor((y - y0) / high), g = (y - y0) / high - j, w = (p: number, q: number): number => wallAt(a0 + (i + p) * s, y0 + (j + q) * high); return mix(mix(w(0, 0), w(1, 0), f), mix(w(0, 1), w(1, 1), f), g) * Math.cos(s / 2) / Math.cos((f - 0.5) * s); };
const drawnAt = (a: number, y: number): number => y < 6.3 && Math.abs(a % TAU - Math.PI) < 0.70 ? Math.min(...[-0.07, 0, 0.07].flatMap((d) => [-0.25, 0.25].map((h) => wallAt(a + d, y + h)))) - 0.02 : y > 19.2 ? R * Math.cos(TAU / 96) : Math.min(y > 16.2 ? R * Math.cos(TAU / 96) : 9, y > 12.4 ? flat_(a, y, 72, 0, 12.4, 6.8 / 22) : y > 6.2 ? flat_(a, y, 72, 0, 6.2, 6.2 / 22) : flat_(a, y, TAU / ((TAU - 1.24) / 60), Math.PI + 0.62, -0.05, 6.25 / 22));
/** Half the tunnel's outline at a place: how far to the side, how high. */
export function tunnel(t: number, z: number): P3 {
  const [x, y] = arch(WAY.half, WAY.tall, 1)(t), a = t * 9, k = 1 + 0.10 * noise(z * 0.55 + 7, a * 0.5, 884) + 0.045 * noise(z * 1.7, a * 1.4, 885) * (1 - smooth(0.35, 0.02, y)), low = y < 0.02 ? 0 : 1; return [wayAt(z) + x * k, y * (low ? k : 1), z];
}
/** Lines that the water has left, from the time when it stood higher: a pale rim over a dark one. */
export const lines = (y: number, x: number): number => { let s = 1; for (const [h, w] of [[13.8, 0.22], [11.9, 0.10], [9.6, 0.30], [8.9, 0.08], [6.4, 0.16], [4.2, 0.24], [3.6, 0.07], [1.5, 0.12]] as const) { const d = y - h - 0.05 * noise(x * 0.6, h, 886); s *= 1 + 0.42 * Math.exp(-((d / w) ** 2)) - 0.36 * Math.exp(-(((d + 1.6 * w) / (1.5 * w)) ** 2)); } return s; };

/** Which direction, counted on from turn to turn, whoever stands at `a` at the height `y` is at on the stair; or where the landing is. */
export function turnAt(a: number, y: number): number { let best = 0, off = 1e9; for (let n = -1; n <= 3; n++) { const q = a + n * TAU; if (q < LANDING || q > STAIR.to + 0.02) continue; const d = Math.abs(stairAt(q) - y); if (d < off - 1e-6) { off = d; best = q; } } return off < 1e9 ? best : NaN; }
/** The landing at the top begins here (radians); on that side a low wall shuts it off. */
export const LANDING = -0.86;
const inGate = (x: number, z: number): boolean => z > 0 && Math.abs(x) < HALF + 0.4 && Math.hypot(x, z) > R - 0.32;

export function stairShaft(): Room {
  const k = kit(), openings: Opening[] = [], last = () => k.surfaces[k.surfaces.length - 1], ways = arch(HALF, TALL, 1), door = arch(WAY.half, WAY.tall, 1);
  // --- The wall. Seen from inside: to the right is towards smaller angles. -----------------------------------------------------------------------------
  const SIDES = 48, step = TAU / SIDES, at = (a: number, y: number, in_ = 0): P3 => round(a, wallAt(a, y) - in_, y);
  // (Above: its opening to the outside is cut out of the row it lies in: whoever comes in there comes through a piece with a hole.)
  const gateRow = (t: number): P3 => { const [x, y] = ways(t); return [x, TOP + y, Math.sqrt(R * R - x * x)]; };
  { // Round the gate: from the opening's edge out to a frame of the wall, as wide as eight sides.
    const e = 4 * step, y0 = TOP, y1 = TOP + 4.2, box = (t: number): [number, number] => { const all = 2 * (y1 - y0) + 2 * e * R, s = t * all; return s < y1 - y0 ? [-e, y0 + s] : s < y1 - y0 + 2 * e * R ? [-e + (s - (y1 - y0)) / R, y1] : [e, y1 - (s - (y1 - y0) - 2 * e * R)]; };
    // (Seen from inside the right-hand side is that of -x.)
    k.add("wall gate", OLD, 40, 5, (u, v) => { const t = 1 - u, [a, y] = box(t), g = gateRow(t), w = at(a, y), q = v; const x = mix(g[0], w[0], q), yy = mix(g[1], w[1], q), l = Math.min(R, Math.abs(x) < R ? R : R); return [x, yy, Math.sqrt(Math.max(0, l * l - x * x))]; }, (p) => [-Math.atan2(p[0], p[2]) * R, p[1]]);
    k.add("wall top", OLD, SIDES - 8, 4, (u, v) => at(mix(TAU - e, e, u), mix(TOP - 0.02, y1, v)), (p, u) => [-mix(TAU - e, e, u) * R, p[1]]);
  }
  for (const [n, y0, y1, rows] of [[0, 23.4, TOP - 0.02, 7], [1, 16.2, 23.4, 9]] as const) k.add("wall stone " + n, OLD, SIDES, rows, (u, v) => { const a = TAU * (1 - u), low = n ? 16.2 + 0.6 * Math.floor(2.4 + 1.9 * noise(Math.sin(a) * 2.6, Math.cos(a) * 2.6 + 5, 887)) : y0, y = mix(low, y1, v), [x, , z] = at(a, y, n && v < 0.02 ? 0.10 : 0); return [x, y, z]; }, (p, u) => [u * TAU * R, p[1]]);
  for (const [n, y0, y1] of [[0, 12.4, 19.2], [1, 6.2, 12.4]] as const) { k.add("wall rock " + n, ROCK, 72, 22, (u, v) => { const y = mix(y0, y1, v); return at(TAU * (1 - u), y, y > 16.4 ? -0.35 * smooth(16.4, 19.2, y) : 0); }, (p, u) => [u * TAU * R, p[1]]); last().soiled = (p) => lines(p[1], p[0] + p[2]); }
  { // The lowest part, with the way out: again a piece round the opening, and the rest.
    const e = 0.62, y1 = 6.2, mid = Math.PI, frame = (t: number): [number, number] => { const all = 2 * y1 + 2 * e * R, s = t * all; return s < y1 ? [-e, s] : s < y1 + 2 * e * R ? [-e + (s - y1) / R, y1] : [e, y1 - (s - y1 - 2 * e * R)]; }, zw = WAY.from;
    // (Seen from inside, looking towards -z, the right-hand side is that of +x.)
    k.add("wall way", ROCK, 44, 9, (u, v) => { const [b, y] = frame(u), w = at(mid - b, y), g = tunnel(u, zw); if (v < 1e-6) return g; const x = mix(g[0], w[0], v), yy = mix(g[1], w[1], v), a = Math.atan2(x, -Math.sqrt(Math.max(0.01, R * R - x * x))), d = wallAt(a < 0 ? a + TAU : a, yy), q = Math.min(1, v * 6), [px, , pz] = round(a, mix(Math.hypot(g[0], zw), d, q), 0); return [px, yy, pz]; }, (p) => [-Math.atan2(p[0], p[2]) * R, p[1]]); last().soiled = (p) => lines(p[1], p[0] + p[2]);
    k.add("wall low", ROCK, 60, 22, (u, v) => at(mix(mid - e + TAU, mid + e, u), mix(-0.05, y1, v)), (p, u) => [-mix(mid - e + TAU, mid + e, u) * R, p[1]]); last().soiled = (p) => lines(p[1], p[0] + p[2]) * mix(0.72, 1, smooth(0, 1.2, p[1]));
  }
  // --- The vault, and the hole in it through which daylight comes ----------------------------------------------------------------------------------------
  k.add("vault", OLD, SIDES, 16, (u, v) => { const q = v * Math.PI / 2 * 0.985, d = R * Math.cos(q), y = TOP + 4.18 + (vault - 0.9) * Math.sin(q), a = TAU * (1 - u); return [Math.sin(a) * d, y, Math.cos(a) * d]; }, (_, u, v) => [u * TAU * R * (1 - 0.6 * v), TOP + 4.2 + v * 5.6]);
  openings.push({ kind: "hole", at: [0, TOP + 4.18 + vault - 0.9, 0], n: [0, 1, 0], r: eye });
  // --- Outside: steps that lead up into the light ----------------------------------------------------------------------------------------------------------
  const STEPS = 11, first = 5.35, tread = (OUT - first) / STEPS;
  k.add("steps up", STEP, 2, STEPS * 2, (u, v) => { const n = v * STEPS * 2, i = Math.floor(n / 2 + 1e-6), f = n - 2 * i; return [mix(HALF + 0.1, -HALF - 0.1, u), TOP + UP / STEPS * (i + Math.min(1, f)), first + tread * (i + Math.max(0, f - 1))]; }, (p) => [p[0], p[2] + p[1]]);
  k.level("gate floor", STEP, -HALF - 0.1, HALF + 0.1, R - 0.12, first + 0.01, TOP, true, 0.8);
  // (They begin right at the edge of the opening, which bends with the wall.)
  const mouth = (x: number): number => Math.sqrt(R * R - x * x) - 0.004;
  for (const e of [-1, 1]) k.add("gate side " + e, OLD, 6, 5, (u, v) => { const z = e < 0 ? mix(OUT, mouth(HALF), u) : mix(mouth(HALF), OUT, u); return [e * HALF, mix(TOP - 0.05, TOP + TALL - HALF + UP * smooth(first, OUT, z), v), z]; }, (p) => [p[2] * -e, p[1]]);
  k.add("gate vault", OLD, 14, 6, (u, v) => { const a = Math.PI * u, z = mix(OUT, mouth(HALF * Math.cos(a)), v); return [HALF * Math.cos(a), TOP + TALL - HALF + UP * smooth(first, OUT, z) + HALF * Math.sin(a), z]; }, (p, u) => [u * Math.PI * HALF, p[2]]);
  // (The sky at its end: thin, and white with daylight.)
  k.add("day", { skin: 1, size: 1, tint: [0.02, 0.02, 0.02], shine: 0, rough: 0.1 }, 1, 1, (u, v) => [mix(HALF + 0.3, -HALF - 0.3, u), mix(TOP + UP - 0.4, TOP + UP + TALL + 0.6, v), OUT - 0.03]); last().lets = [3.0, 3.0, 3.0];
  // --- The stair -------------------------------------------------------------------------------------------------------------------------------------------
  { const n = STAIR.steps, per = n / 3, W = R - 0.02, A = (i: number): number => mix(STAIR.to, STAIR.from, i / n), rise = TOP / n; // (`i`: so many steps up)
    for (let q = 0; q < 3; q++) {
      const rows: P3[][] = []; for (let i = q * per; i < (q + 1) * per; i++) { const a = A(i), b = A(i + 1), sag = (t: number): number => -0.028 * Math.sin(Math.PI * t) * (0.6 + 0.8 * Math.abs(noise(i * 0.37, 1, 888))), row = (w: number, y: number, worn = 1): P3[] => [0, 0.3, 0.62, 1].map((t) => { const d = mix(wallAt(w, y + 0.3) + 0.03, IN - 0.02, t); return [Math.sin(w) * d, y + worn * sag(t), Math.cos(w) * d]; }); rows.push(row(a, i * rise, i === 0 ? 0 : 1), row(a, (i + 1) * rise), row(b, (i + 1) * rise)); }
      k.net("stair " + q, STEP, rows, (_, u, v) => [u * 1.5, v * per * 0.48], { spread: [2.2, 17] }); last().soiled = (p) => mix(0.86, 1, smooth(2.2, 0.2, Math.abs(Math.hypot(p[0], p[2]) - 3.75) * 4)) * mix(0.72, 1, smooth(4, 24, p[1]));
      const curb = (y: number, d: number) => Array.from({ length: per + 1 }, (_, j): P3 => { const i = q * per + j, w = A(i), yy = i * rise + y; return [Math.sin(w) * d, yy, Math.cos(w) * d]; });
      // (Seen from the middle of the shaft: to the right it goes up. A curb as high as a shin, worn round by knees and ropes.)
      k.net("curb " + q, OLD, [curb(-0.34, IN), curb(0.30, IN - 0.01), curb(0.36, IN + 0.05), curb(0.35, IN + 0.17), curb(0.05, IN + 0.20)], (p, u, v) => [u * per * 0.32, p[1] * 1.2 + v], { spread: [13, 1.1] });
      k.net("under the stair " + q, ROCK, [curb(-0.34, IN), curb(-0.42, (IN + R) / 2), curb(-0.36, W + 0.4)].map((row) => [...row].reverse()), (_, u, v) => [u * per * 0.4, v * 1.6], { spread: [14, 1.4] });
    }
  }
  { // The blue line: a course of old tiles, set in a frame of stone. It begins beside the opening one has come in by, goes down with the stair, and at its foot runs on along the wall to where the way begins.
    const from = Math.asin(HALF / R) + 0.05, to = STAIR.to + (Math.PI - Math.asin(WAY.half / R) - 0.055 - STAIR.to % TAU), long = (a: number): number => { const s = clamp(a, STAIR.from, STAIR.to); return (a - s + (s - from)) * R * (a > STAIR.from ? 1.02 : 1); };
    // From below: how high, and how far it stands out of the wall. Its tiles lie a little deeper than the stone round them.
    const edge: [number, number][] = [[0.925, -0.10], [0.930, 0.024], [0.942, 0.034], [0.962, 0.034], [0.974, 0.024], [0.980, 0.004]], rows = [...edge, ...edge.map(([y, o]): [number, number] => [2.150 - y, o]).reverse()], parts = 4, many = 46;
    for (let q = 0; q < parts; q++) {
      /* (Seen from the middle: to the right it goes up.) */ const A = (t: number): number => mix(to, from, (q + t) / parts), at = Array.from({ length: many + 1 }, (_, j) => { const a = A(j / many), y = stairAt(a); return { a, y, d: Math.min(...[0.95, 1.08, 1.21].map((h) => drawnAt(a, y + h))) }; }), line = (y: number, o: number): P3[] => at.map((p) => [Math.sin(p.a) * (p.d - o), p.y + y, Math.cos(p.a) * (p.d - o)]);
      const s0 = long(A(0)), s1 = long(A(1)), run = Math.abs(s1 - s0); k.net("blue frame " + q, FRAME, rows.map(([y, o]) => line(y, o)), (_, u, v) => [mix(s0, s1, u), v * 0.5], { spread: [run, 0.6] }); last().soiled = (p) => mix(0.80, 1, smooth(4, 24, p[1]));
      k.net("blue " + q, BLUE, [line(0.979, 0.017), line(1.171, 0.017)], (_, u, v) => [mix(s0, s1, u), v * 0.2], { spread: [run, 0.4] });
    }
    // Both its ends are shut by a stone.
    k.bars("blue ends", FRAME, [from, to].map((a): Bar => { const y = stairAt(a), d = Math.min(drawnAt(a, y + 0.95), drawnAt(a, y + 1.21)); return { at: [round(a, d + 0.02, y + 0.900), round(a, d + 0.02, y + 1.250)], r: 0.045, flat: 0.058, up: round(a, 1, 0), sawn: true }; }), 8);
  }
  // The landing at the top, and the low wall that ends it on the other side.
  k.add("landing", STEP, 14, 4, (u, v) => { const a = mix(STAIR.from + 0.02, LANDING, u), d = mix(IN - 0.02, R + 0.02, v); return [Math.sin(a) * d, TOP, Math.cos(a) * d]; }, (p) => [p[0], p[2]]);
  { const rim = (y: number, d: number) => Array.from({ length: 13 }, (_, j): P3 => { const w = mix(STAIR.from, LANDING, j / 12); return [Math.sin(w) * d, TOP + y, Math.cos(w) * d]; }); k.net("landing curb", OLD, [rim(-0.36, IN), rim(0.30, IN - 0.01), rim(0.36, IN + 0.05), rim(0.35, IN + 0.17), rim(-0.02, IN + 0.20)], (p, u, v) => [u * 5, p[1] * 1.2 + v], { spread: [4.2, 1.1] });
    k.net("under the landing", ROCK, [rim(-0.36, IN), rim(-0.40, R + 0.1)].map((row) => [...row].reverse()), (_, u, v) => [u * 5, v * 1.6]); const e = LANDING, q = (d: number, y: number, w: number): P3 => [Math.sin(e + w) * d, TOP + y, Math.cos(e + w) * d]; k.net("landing end", OLD, [[q(R + 0.1, -0.38, 0), q(IN - 0.01, -0.38, 0)], [q(R + 0.1, 0.95, 0), q(IN - 0.01, 0.95, 0)], [q(R + 0.1, 0.95, 0.07), q(IN - 0.01, 0.95, 0.07)], [q(R + 0.1, -0.02, 0.07), q(IN - 0.01, -0.02, 0.07)]].map((r) => r.reverse()), (_, u, v) => [u * 1.5, v * 2.8], { spread: [1.6, 3] }); }
  // --- Its foot: worn rock, and a bowl in the middle, where drops have fallen for longer than anybody has counted ------------------------------------------
  k.add("foot", STEP, 32, 12, (u, v) => { const a = TAU * u, d = mix(0, R + 0.35, 1 - v), rim = 1.35 + 0.10 * noise(Math.sin(a) * 1.5, Math.cos(a) * 1.5, 889); return [Math.sin(a) * d, d < rim ? -0.26 * (1 - (d / rim) ** 2.4) : 0.030 * Math.exp(-(((d - rim) / 0.16) ** 2)) + 0.012 * noise(Math.sin(a) * d * 1.4, Math.cos(a) * d * 1.4, 890) * smooth(R, 3.6, d), Math.cos(a) * d]; }, (p) => [p[0], p[2]]); last().soiled = (p) => mix(0.55, 1, smooth(1.0, 2.4, Math.hypot(p[0], p[2])));
  // --- The way to the beach, as far as the first bend ------------------------------------------------------------------------------------------------------
  k.add("way", ROCK, 22, 14, (u, v) => { const p = tunnel(1 - u, mix(WAY.from, SEAM, v)); return p; }, (p, u) => [p[2], u * 6.4]); last().soiled = (p) => mix(0.80, 1, smooth(0, 1, p[1]));
  { const s = last(); s.at = (u, v) => tunnel(u, mix(SEAM, WAY.from, v)); s.lay = (p, u) => [p[2], u * 6.4]; }
  k.add("way floor", STEP, 3, 10, (u, v) => { const z = mix(WAY.from + 0.35, SEAM, v), x = wayAt(z); return [mix(x - WAY.half * 1.12, x + WAY.half * 1.12, u), 0.004, z]; }, (p) => [p[0], p[2]]);
  for (const e of [-1, 1]) k.net("blue way " + e, BLUE, [0.98, 1.165].map((y) => Array.from({ length: 25 }, (_, j): P3 => { const f = e > 0 ? j / 24 : 1 - j / 24, z = mix(SEAM, WAY.from, f), t = e > 0 ? 1 - y / 6.6 : y / 6.6, p = tunnel(clamp(t, 0, 1), z); return [p[0] - e * 0.03, y, z]; })), (_, u, v) => [u * 10.2, v * 0.2], { spread: [10, 0.4] });
  // (A rib of squared stone at the bend.)
  { const f = door, ring = (d: number, z: number): P3[] => Array.from({ length: 19 }, (_, i) => { const [x, y] = f(i / 18), s = 1 + d; return [wayAt(z) + x * s, y * s - (y < 0.01 ? 0.02 : 0), z]; }); k.net("rib", OLD, [ring(0.16, SEAM + 0.28), ring(-0.06, SEAM + 0.28), ring(-0.06, SEAM - 0.02)].map((r) => r), (_, u, v) => [u * 6.4, v * 0.8], { spread: [6.4, 1.2] }); }
  // --- Lamps: two to every turn and a little more, each in a hollow over the blue line; and one at the foot ----------------------------------------------------------------
  for (const a of [1.7, 3.5, 5.2, 7.0, 8.7, 10.4, 12.0, 13.5].map((q) => STAIR.from + q)) { const y = stairAt(a) + 1.75, d = wallAt(a, y) - 0.17, [x, , z] = round(a, d, 0); lamp(k, [x, y, z], 2.3); const b: Bar = { at: [round(a, d + 0.26, y - 0.19), round(a, d - 0.14, y - 0.19)], r: 0.13, flat: 0.022 }; k.bars("sill " + a.toFixed(1), OLD, [b], 4); }
  lamp(k, [wayAt(-10) + WAY.half * 0.86, 1.72, -10], 2.0); lamp(k, [Math.sin(2.55) * 4.05, 0.17, Math.cos(2.55) * 4.05], 2.4);
  finish(k.surfaces);
  return {
    name: "sea-stair", surfaces: k.surfaces, lamps: k.lamps, openings, side: 1024, white: [0.84, 1.0, 1.28], eyes: [2.7, 3.6], burn: [0.9, 1.0], gate: { x: 0, z: 6.5, yaw: 0, y: TOP + UP * (6.5 - first) / (OUT - first) },
    beyond: [{ sheet: [[wayAt(SEAM) + 1.8, -0.1, SEAM - 0.02], [wayAt(SEAM) - 1.8, -0.1, SEAM - 0.02], [wayAt(SEAM) + 1.8, 3.4, SEAM - 0.02], [wayAt(SEAM) - 1.8, 3.4, SEAM - 0.02]], glow: { at: [wayAt(SEAM - 1.4), 1.6, SEAM - 1.4], size: 0.2, light: [0.10, 0.11, 0.12] } }],
    floor(x, z, y) {
      if (inGate(x, z) && y > TOP - 1) return TOP + (z > first ? UP * clamp(Math.ceil((z - first) / tread) / STEPS, 0, 1) : 0); if (z < WAY.from && y < 3) return 0;
      const d = Math.hypot(x, z); if (d > IN - 0.05) { let best = 0; const a = Math.atan2(x, z); for (let n = -1; n <= 3; n++) { const q = a + n * TAU; if (q < LANDING || q > STAIR.to) continue; const h = stairAt(q); if (h <= y + 0.62 && h > best) best = h; } return best; } return 0;
    },
    solid(p, y) {
      const B = 0.30; let d = Math.hypot(p.x, p.z);
      if (y > TOP - 0.7 && p.z > 0 && Math.abs(p.x) < HALF && d > R - 0.55) { p.x = clamp(p.x, -HALF + B, HALF - B); if (d > R - 0.2 || Math.abs(p.x) < HALF - B) { p.z = Math.min(p.z, OUT - 0.9); return; } }
      if (p.z < WAY.from + 0.6 && y < 1 && Math.abs(p.x - wayAt(p.z)) < WAY.half + 0.2) { const m = wayAt(p.z); p.x = clamp(p.x, m - WAY.half + B + 0.06, m + WAY.half - B - 0.06); return; }
      const a = Math.atan2(p.x, p.z), q = turnAt(a, y), on = y > 0.45 || !Number.isNaN(q) && Math.abs(stairAt(q) - y) < 0.4 && stairAt(q) > 0.02 && d > IN - 0.1; let far = R - B - 0.05, near = 0, turn = a;
      if (on) { near = IN + 0.20 + B * 0.7; if (!Number.isNaN(q) && q < LANDING + 0.10) turn = LANDING + 0.10; }
      // (Under the lowest steps nobody can stand; one comes to them from the side where they end.)
      else { const low = STAIR.to % TAU, back = ((low - a) % TAU + TAU) % TAU; if (back < 1.02 && back > 0.03 && d > IN - B) { if (back < 0.16 && d > IN + 0.15) { /* (on the first step) */ } else far = IN - B; } }
      if (d > far) { p.x = Math.sin(turn) * far; p.z = Math.cos(turn) * far; } else if (d < near || turn !== a) { d = Math.max(d, near); p.x = Math.sin(turn) * d; p.z = Math.cos(turn) * d; }
    },
    probes: { from: [-4.6, 0, -14.5], to: [4.6, TOP + 3, 9.4], step: 1.15, up: 1.55 },
  };
}
