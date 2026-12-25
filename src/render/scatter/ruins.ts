// Puts a ruin together from its pieces: standing stones along a lost road, a row of columns of which one
// has fallen, the corner of a wall, steps that lead nowhere. Few pieces, large and old. All of it stands
// on one old floor; the dunes have risen over part of it, and sand lies heaped against whatever stands,
// high on the side of the wind and in a long tail behind.
import { height, WIND } from "../../world/dunes";
import { rand2 } from "../../world/noise";
import { block, drum, type Shape } from "./forms";
import { free, type Ruin } from "./place";

/** Room for one ruin. */
export const POINTS_MOST = 7600, INDEX_MOST = 27000;
/** What a point belongs to: old stone (0 to 1, how pale), or sand (2, and up to 3 where it lies thick). */
export const SAND = 2;
/** Nothing stands higher over the sand than this (m), so no one has to fear it. */
export const HIGHEST = 5.8;

export interface Heap {
  at: Float32Array; normal: Float32Array;
  /** Height of the sand under a point, what the point is, and where it lies on its own face (m). */
  base: Float32Array;
  index: Uint16Array; points: number; indices: number;
  /** So many of the indices are stone, which throws shadows; the rest is sand. */
  stone: number;
  /** Middle of the ruin (world), half its length and width along its own directions, and those as an angle. */
  x: number; y: number; z: number; long: number; wide: number; turn: number;
}
export const newHeap = (): Heap => ({ at: new Float32Array(POINTS_MOST * 3), normal: new Float32Array(POINTS_MOST * 3), base: new Float32Array(POINTS_MOST * 4), index: new Uint16Array(INDEX_MOST), points: 0, indices: 0, stone: 0, x: 0, y: 0, z: 0, long: 1, wide: 1, turn: 0 });

const TAU = Math.PI * 2, level = new Float64Array(1200);

/** Something against which sand gathers: place, half width, height the sand reaches. */
interface Stop { x: number; z: number; r: number; high: number }

/** Builds a ruin into `out`, in world places: first its stones, and with `settle` the sand heaped against
 * them. (Two halves, so that no picture has to wait for both.) */
export function raise(r: Ruin, out: Heap): void {
  out.points = out.indices = 0;
  let count = 0;
  const roll = (): number => rand2(r.seed, count++, 101), floor = height(r.x, r.z);
  const c = Math.cos(r.turn), s = Math.sin(r.turn), place = (u: number, v: number): [number, number] => [r.x + c * u - s * v, r.z + s * u + c * v];
  const stops: Stop[] = [];
  out.x = r.x; out.y = floor; out.z = r.z; out.turn = r.turn; out.long = out.wide = 1;

  /** Adds a piece, turned over by `pitch` and `tip` and then round by `yaw` (against the ruin's own direction). */
  function add(f: Shape, u: number, v: number, y: number, yaw: number, pitch: number, tip: number, tone: number, size = 1): void {
    if (out.points + f.points > POINTS_MOST || out.indices + f.index.length > INDEX_MOST) return;
    const [x, z] = place(u, v), ground = height(x, z);
    yaw -= r.turn;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(tip), sr = Math.sin(tip), first = out.points, off = roll() * 9;
    const m = [cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp, cp * sr, cp * cr, -sp, -sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp];
    for (let i = 0; i < f.points; i++) {
      const o = (first + i) * 3, q = (first + i) * 4, k = i * 3;
      const px = f.at[k] * size, py = f.at[k + 1] * size, pz = f.at[k + 2] * size, nx = f.normal[k], ny = f.normal[k + 1], nz = f.normal[k + 2];
      out.at[o] = x + m[0] * px + m[1] * py + m[2] * pz; out.at[o + 1] = Math.min(y + m[3] * px + m[4] * py + m[5] * pz, ground + HIGHEST); out.at[o + 2] = z + m[6] * px + m[7] * py + m[8] * pz;
      out.normal[o] = m[0] * nx + m[1] * ny + m[2] * nz; out.normal[o + 1] = m[3] * nx + m[4] * ny + m[5] * nz; out.normal[o + 2] = m[6] * nx + m[7] * ny + m[8] * nz;
      out.base[q] = ground; out.base[q + 1] = tone; out.base[q + 2] = f.face[i * 2] + off; out.base[q + 3] = f.face[i * 2 + 1] + off * 1.7;
      out.long = Math.max(out.long, Math.abs(c * (out.at[o] - r.x) + s * (out.at[o + 2] - r.z))); out.wide = Math.max(out.wide, Math.abs(c * (out.at[o + 2] - r.z) - s * (out.at[o] - r.x)));
    }
    for (let i = 0; i < f.index.length; i++) out.index[out.indices + i] = f.index[i] + first;
    out.points += f.points; out.indices += f.index.length;
  }
  const stop = (u: number, v: number, half: number, high: number): void => { const [x, z] = place(u, v); stops.push({ x, z, r: half, high }); };
  /** How high the sand lies on top of the dunes at a place. */
  function heaped(x: number, z: number): number {
    let sum = 0;
    for (const q of stops) {
      const dx = x - q.x, dz = z - q.z;
      if (dx * dx + dz * dz > q.r * q.r * 32) continue;
      const a = (dx * WIND.x + dz * WIND.z) / q.r, b = (dz * WIND.x - dx * WIND.z) / q.r;
      // Short before it, a tail four times as long behind it that grows narrow.
      const t = Math.max(0, a) / 5.2, e = Math.sqrt((a < 0 ? a / 1.9 : t) ** 2 + (b / (1.9 - 1.1 * Math.min(1, t))) ** 2);
      if (e < 1) { const h = q.high * (1 - e) * (1 - e) * (1 + 2 * e); sum += h * h * h; }
    }
    return Math.cbrt(sum);
  }
  /** A cloth of sand over a rectangle of the ruin, `n` by `k` pieces. */
  function cloth(u0: number, u1: number, v0: number, v1: number, n: number, k: number): void {
    const first = out.points;
    if (first + (n + 1) * (k + 1) > POINTS_MOST || out.indices + n * k * 6 > INDEX_MOST) return;
    const N = n + 1, du = (u1 - u0) / n, dv = (v1 - v0) / k;
    for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) {
      const [x, z] = place(u0 + du * i, v0 + dv * j), g = height(x, z), h = heaped(x, z), o = (first + j * N + i) * 3, q = (first + j * N + i) * 4;
      level[j * N + i] = g + h;
      out.at[o] = x; out.at[o + 1] = g + h - 0.05; out.at[o + 2] = z;
      out.base[q] = g; out.base[q + 1] = SAND + Math.min(1, h / 0.5); out.base[q + 2] = out.base[q + 3] = 0;
    }
    // Its slope from one point to the next.
    for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(n, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(k, j + 1), o = (first + j * N + i) * 3;
      const su = (level[j * N + i1] - level[j * N + i0]) / ((i1 - i0) * du), sv = (level[j1 * N + i] - level[j0 * N + i]) / ((j1 - j0) * dv), l = 1 / Math.hypot(su, 1, sv);
      out.normal[o] = -(c * su - s * sv) * l; out.normal[o + 1] = l; out.normal[o + 2] = -(s * su + c * sv) * l;
    }
    out.points += N * (k + 1);
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = first + j * (n + 1) + i, b = a + n + 1; for (const t of [a, b, a + 1, a + 1, b, b + 1]) out.index[out.indices++] = t; }
  }
  /** Foot of something that stands on the old floor, or on the sand where that has sunk away. */
  const foot = (u: number, v: number): number => { const [x, z] = place(u, v); return Math.min(floor, height(x, z)) - 0.35; };
  const sandAt = (u: number, v: number): number => { const [x, z] = place(u, v); return height(x, z) + heaped(x, z); };
  /** A block that has come down and lies half sunk. */
  const fallen = (u: number, v: number, a: number, b: number, d: number): void => {
    stop(u, v, Math.max(a, d) * 0.9, b * 0.9);
    add(block(Math.floor(roll() * 1e5), a, b, d), u, v, sandAt(u, v) - b * 0.32, roll() * TAU, (roll() - 0.5) * 0.26, (roll() - 0.5) * 0.26, 0.35 + 0.4 * roll());
  };
  const cloths: (() => void)[] = [];

  if (r.kind === "posts") {
    // A road once ran here, marked by standing stones.
    const many = 8, bow = (roll() - 0.5) * 0.010;
    for (let n = 0; n < many; n++) {
      const u = (n - (many - 1) / 2) * 15 + (roll() - 0.5) * 2, v = bow * u * u + (roll() - 0.5) * 1.6, [x, z] = place(u, v), tall = 5.0 + 1.2 * roll(), lies = roll() < 0.16, broken = roll() < 0.22;
      const a = 0.72 + 0.16 * roll(), d = 0.46 + 0.1 * roll(), y = foot(u, v), seed = Math.floor(roll() * 1e5), yaw = (roll() - 0.5) * 0.5, l1 = roll() - 0.5, l2 = roll() - 0.5, tone = 0.3 + 0.45 * roll();
      if (y + tall < height(x, z) + 0.5 || !free(x, z, 6)) continue;
      stop(u, v, lies ? 1.9 : 1.15, 0.7 + 0.5 * roll());
      if (lies) add(block(seed, a, tall / 2, d, 0.25, 0.14, true), u, v, sandAt(u, v) - d * 0.35, yaw + 0.8, Math.PI / 2 - 0.07 + 0.1 * l1, 0.1 * l2, tone);
      else { const up = broken ? tall * 0.5 : tall; add(block(seed, a, up / 2, d, broken ? 0.5 : 0.16 + 0.2 * roll(), broken ? 0.06 : 0.16, true), u, v, y + up / 2, yaw, l1 * 0.20, l2 * 0.24, tone); }
      cloths.push(() => cloth(u - 7, u + 7, v - 7, v + 7, 14, 14));
    }
  } else if (r.kind === "columns") {
    // What is left of a hall: five feet of columns, some still carrying their drums. One fell in a piece.
    const gap = 6.4, R = 1.02, H = 0.74;
    const stand = [0, 3, 2, 1, 2].map((n) => Math.max(0, n + Math.floor(roll() * 1.8) - (roll() < 0.3 ? 1 : 0)));
    for (let n = 0; n < 5; n++) {
      const u = (n - 2) * gap, y = foot(u, 0) + 0.2, many = Math.min(3, stand[n]);
      add(block(Math.floor(roll() * 1e5), 1.35, 0.42, 1.35), u, 0, y + 0.42, (roll() - 0.5) * 0.06, 0, 0, 0.4);
      for (let k = 0; k < many; k++) {
        const last = k === many - 1, slip = 0.10 * k;
        add(drum(Math.floor(roll() * 1e5), R - 0.03 * k, H, last && (many < 3 || roll() < 0.6)), u + (roll() - 0.5) * slip, (roll() - 0.5) * slip, y + 0.84 + H + k * H * 1.985, roll() * TAU, 0, 0, 0.45 + 0.3 * roll());
      }
      stop(u, 0, 1.6, 0.9 + 0.5 * roll());
    }
    // The fallen one: its drums still in a row, a little apart, sunk to a third.
    const to = 1.05 + 0.5 * roll(), u0 = -gap * 2 + 1.5, v0 = 3.4;
    for (let k = 0; k < 4; k++) {
      const u = u0 + Math.cos(to) * k * 1.72, v = v0 + Math.sin(to) * k * 1.72 + (roll() - 0.5) * 0.3;
      stop(u, v, 1.25, 0.62);
      add(drum(Math.floor(roll() * 1e5), R - 0.02 * k, H, k === 3), u, v, sandAt(u, v) + R * 0.18, Math.PI / 2 - to + (roll() - 0.5) * 0.22, Math.PI / 2 + (roll() - 0.5) * 0.10, 0, 0.42 + 0.3 * roll());
    }
    fallen(6.5, 4.2, 1.1, 0.5, 0.8); fallen(10, -3.6, 0.8, 0.5, 0.7);
    cloths.push(() => cloth(-20, 20, -9, 15, 34, 20));
  } else if (r.kind === "walls") {
    // The corner of a great house, of blocks a man could not lift. Courses have slipped, and no block
    // stays up that has not two thirds of its length on something.
    const long = 2.5, high = 1.06, thick = 0.62;
    for (const arm of [0, 1]) {
      let under: [number, number][] = [[-99, 99]];
      const many = arm ? 4 : 6;
      for (let k = 0; k < 5; k++) {
        const here: [number, number][] = [], reach = many - k * (1.0 + 0.7 * roll());
        for (let n = 0; n < many; n++) {
          const mid = (n + 0.5 + (k & 1 ? 0.5 : 0) - (arm ? 0 : 0.25)) * long, half = long / 2 * (0.94 + 0.05 * roll()), out_ = (roll() - 0.5) * 0.05 * (k + 1), loose = roll(), seed = Math.floor(roll() * 1e5), tone = 0.35 + 0.35 * roll();
          const held = under.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, mid + half) - Math.max(a, mid - half)), 0) / (2 * half);
          if (mid / long > reach || held < 0.67) continue;
          here.push([mid - half, mid + half]);
          // The upper ones have moved most; the very last sits a little askew.
          const askew = k > 1 && loose < 0.4 ? (loose - 0.2) * 0.35 : (loose - 0.5) * 0.015, u = arm ? out_ : mid, v = arm ? mid + thick : out_;
          add(block(seed, half, high / 2, thick), u, v, foot(u, v) + 0.1 + (k + 0.5) * high * 0.995, (arm ? -Math.PI / 2 : 0) + askew, 0, 0, tone);
        }
        under = here;
      }
    }
    for (let n = 0; n < 6; n++) stop(n * long * 0.9, 0, 1.9, 1.7 - 0.2 * n);
    for (let n = 1; n < 4; n++) stop(0, n * long * 0.95, 1.9, 1.6 - 0.25 * n);
    fallen(9.5, 3.4, 1.2, 0.52, 0.6); fallen(12.5, -2.6, 1.15, 0.5, 0.62); fallen(4.6, 5.4, 0.8, 0.5, 0.6); fallen(-3.4, 9, 1.1, 0.5, 0.62); fallen(15.5, 1.5, 0.6, 0.42, 0.5);
    cloths.push(() => cloth(-13, 24, -12, 20, 32, 28));
  } else {
    // Broad worn steps that climb out of the sand and end in the air, between the stumps of two pillars.
    const rise = 0.40, tread = 1.15, y = foot(0, 0) + 0.1, many = 7;
    for (let n = 0; n < many; n++) {
      // Three or four stones to a step, never joint over joint.
      const cuts = [-4.4, -1.6 + (n & 1 ? 0.9 : -0.3) + 0.3 * roll(), 1.5 + (n & 1 ? 0.6 : -0.5) + 0.3 * roll(), 4.4], gone = n === many - 1 ? 1 + Math.floor(roll() * 2) : n === many - 2 && roll() < 0.6 ? (roll() < 0.5 ? 0 : 2) : -1;
      for (let k = 0; k < 3; k++) {
        const half = (cuts[k + 1] - cuts[k]) / 2, tall = ((n + 1) * rise + 0.35) / 2, seed = Math.floor(roll() * 1e5), sag = roll() * 0.05, tilt = (roll() - 0.5) * 0.02, tone = 0.42 + 0.28 * roll();
        if (k === gone || (n === many - 1 && k === (gone + 1) % 3)) continue;
        add(block(seed, half * 0.992, tall, tread / 2 * 1.02, 0, 0, true), (cuts[k] + cuts[k + 1]) / 2, (n - 3) * tread, y + tall - 0.1 - sag, 0, 0, tilt, tone);
      }
    }
    for (const side of [-1, 1]) {
      const tall = side > 0 ? 4.6 : 2.4 + roll();
      add(block(Math.floor(roll() * 1e5), 0.85, tall / 2, 0.85, 0.3, 0.05, true), side * 5.6, 2.6, y + tall / 2, (roll() - 0.5) * 0.1, (roll() - 0.5) * 0.05, side * 0.03, 0.5);
      stop(side * 5.6, 2.6, 1.7, 1.2);
    }
    for (const u of [-3.6, -1.2, 1.2, 3.6]) stop(u, -3.2, 2.0, 0.85 + 0.5 * roll());
    stop(-4.6, 0, 2.6, 1.7);
    fallen(2.5, 6.8, 1.2, 0.45, 0.6); fallen(-6.8, -3.8, 0.9, 0.45, 0.6);
    cloths.push(() => cloth(-16, 16, -13, 14, 30, 26));
  }
  out.stone = out.indices;
  rest = cloths;
}
let rest: (() => void)[] = [];
export function settle(): void { for (const lay of rest) lay(); rest = []; }
