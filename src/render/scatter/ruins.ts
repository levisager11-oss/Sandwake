// Puts a ruin together from its pieces: rows of posts, broken columns, the corner of a wall, a fallen
// statue's face, a hand. All of it stands on one old floor, and the dunes have risen over part of it.
import { height, WIND } from "../../world/dunes";
import { noise, rand2 } from "../../world/noise";
import { block, drift, drum, face, finger, type Shape } from "./forms";
import { free, type Ruin } from "./place";

/** Room for one ruin. */
export const POINTS_MOST = 12000, INDEX_MOST = 40000;
/** What a point belongs to: old stone (0 to 1, how pale), sand (2, and up to 3 where it lies
 * thick). 10 more for the shadow it throws. */
export const SAND = 2, CAST = 10;
/** Nothing stands higher over the sand than this (m), so no one has to fear it. */
export const HIGHEST = 5.8;

export interface Heap { at: Float32Array; normal: Float32Array; base: Float32Array; index: Uint16Array; points: number; indices: number }
export const newHeap = (): Heap => ({ at: new Float32Array(POINTS_MOST * 3), normal: new Float32Array(POINTS_MOST * 3), base: new Float32Array(POINTS_MOST * 4), index: new Uint16Array(INDEX_MOST), points: 0, indices: 0 });

const TAU = Math.PI * 2;
let kit: { blocks: Shape[]; drums: Shape[]; broken: Shape[]; face: Shape; rough: Shape; fingers: Shape[]; drift: Shape } | null = null;
/** The pieces are shaped once, behind the loading screen. */
export function pieces(fine: boolean): void {
  kit = {
    blocks: [0, 1, 2, 3, 4, 5].map(block), drums: [0, 1, 2].map((s) => drum(s, false)), broken: [3, 4, 5].map((s) => drum(s, true)),
    face: face(fine), rough: face(false), fingers: [1, 0.56, 1].map(finger), drift: drift(),
  };
}

/** Builds a ruin into `out`, world places. */
export function raise(r: Ruin, out: Heap): void {
  out.points = out.indices = 0;
  if (!kit) pieces(true);
  const K = kit!, dice = (n: number): number => rand2(r.seed, n, 101), floor = height(r.x, r.z);
  let count = 0;
  const roll = (): number => dice(count++);

  /** Adds a piece: stretched by (a, b, c), turned over by `pitch` and `roll`, then round by `yaw`, at a place. */
  function add(s: Shape, x: number, y: number, z: number, a: number, b: number, c: number, yaw: number, pitch: number, tip: number, tone: number, shadow: Shape | null = s): void {
    const ground = height(x, z), sx = (height(x + 2, z) - height(x - 2, z)) / 4, sz = (height(x, z + 2) - height(x, z - 2)) / 4, zero = ground - sx * x - sz * z;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(tip), sr = Math.sin(tip);
    // Rows of yaw * pitch * roll.
    const m = [cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp, cp * sr, cp * cr, -sp, -sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp];
    for (const [form, cast] of [[s, 0], [shadow, CAST]] as const) {
      if (!form || out.points + form.points > POINTS_MOST || out.indices + form.index.length > INDEX_MOST) continue;
      const first = out.points;
      for (let i = 0; i < form.points; i++) {
        const px = form.at[i * 3] * a, py = form.at[i * 3 + 1] * b, pz = form.at[i * 3 + 2] * c, nx = form.normal[i * 3] / a, ny = form.normal[i * 3 + 1] / b, nz = form.normal[i * 3 + 2] / c, o = (first + i) * 3;
        out.at[o] = x + m[0] * px + m[1] * py + m[2] * pz; out.at[o + 1] = y + m[3] * px + m[4] * py + m[5] * pz; out.at[o + 2] = z + m[6] * px + m[7] * py + m[8] * pz;
        const X = m[0] * nx + m[1] * ny + m[2] * nz, Y = m[3] * nx + m[4] * ny + m[5] * nz, Z = m[6] * nx + m[7] * ny + m[8] * nz, l = 1 / Math.hypot(X, Y, Z);
        out.normal[o] = X * l; out.normal[o + 1] = Y * l; out.normal[o + 2] = Z * l;
        const q = (first + i) * 4;
        out.base[q] = zero; out.base[q + 1] = sx; out.base[q + 2] = sz; out.base[q + 3] = tone + cast;
      }
      for (let i = 0; i < form.index.length; i++) out.index[out.indices + i] = form.index[i] + first;
      out.points += form.points; out.indices += form.index.length;
    }
  }
  const stone = (): Shape => K.blocks[Math.floor(roll() * 6)];
  /** Sand that has gathered behind something, lying on the slope as it is. */
  function bank(x: number, z: number, long: number, wide: number, high: number, turned = 0): void {
    const a = Math.atan2(WIND.z, WIND.x) + turned, first = out.points, f = K.drift;
    if (first + f.points > POINTS_MOST) return;
    add(f, x, 0, z, long, high, wide, -a, 0, 0, SAND, null);
    const sx = out.base[first * 4 + 1], sz = out.base[first * 4 + 2];
    for (let i = first; i < out.points; i++) {
      const n = i * 3;
      out.at[n + 1] += height(out.at[n], out.at[n + 2]) - 0.05;
      out.base[i * 4 + 3] = SAND + f.at[(i - first) * 3 + 1]; // it frays out where it is thin
      // Its own slope and the ground's together.
      const y = Math.max(0.2, out.normal[n + 1]), nx = out.normal[n] / y - sx, nz = out.normal[n + 2] / y - sz, l = 1 / Math.hypot(nx, 1, nz);
      out.normal[n] = nx * l; out.normal[n + 1] = l; out.normal[n + 2] = nz * l;
    }
  }
  /** Foot of something that stands on the old floor, or on the sand where that has sunk away. */
  const foot = (x: number, z: number): number => Math.min(floor, height(x, z) - 0.25);
  const c = Math.cos(r.turn), s = Math.sin(r.turn), place = (u: number, v: number): [number, number] => [r.x + c * u - s * v, r.z + s * u + c * v];
  const rubble = (many: number, u: number, v: number, wide: number, size: number): void => {
    for (let n = 0; n < many; n++) {
      const [x, z] = place(u + (roll() - 0.5) * wide, v + (roll() - 0.5) * wide), k = size * (0.45 + 0.75 * roll()), y = height(x, z);
      add(stone(), x, y + k * 0.12, z, k * (0.8 + 0.7 * roll()), k * 0.55, k * (0.6 + 0.5 * roll()), roll() * TAU, (roll() - 0.5) * 1.1, (roll() - 0.5) * 1.1, 0.3 + 0.5 * roll());
      if (roll() < 0.4) bank(x, z, k * 4.5, k * 2.6, k * 0.6);
    }
  };

  if (r.kind === "posts") {
    // A road once ran here, marked by standing stones.
    const many = 13, bow = (roll() - 0.5) * 0.012;
    for (let n = 0; n < many; n++) {
      const u = (n - (many - 1) / 2) * 16.5, [x, z] = place(u + (roll() - 0.5) * 1.6, bow * u * u + (roll() - 0.5) * 1.4);
      const tall = 4.4 + 1.5 * roll(), y = foot(x, z), fallen = roll() < 0.2, turn = -r.turn + (roll() - 0.5) * 0.3;
      if (y + tall < height(x, z) + 0.3 || !free(x, z, 6)) { count += 6; continue; }
      if (fallen) add(stone(), x, height(x, z) + 0.12, z, 0.66, tall / 2, 0.44, turn + 0.7 * (roll() - 0.5), Math.PI / 2 - 0.08 + 0.1 * roll(), 0, 0.3 + 0.4 * roll());
      else {
        const cut = roll() < 0.25 ? 0.4 + 0.35 * roll() : 1, up = tall * cut;
        add(stone(), x, y + up / 2 - 0.4, z, 0.70, up / 2 + 0.4, 0.46, turn, (roll() - 0.5) * 0.26, (roll() - 0.5) * 0.22, 0.3 + 0.5 * roll());
      }
      bank(x, z, 4 + 4 * roll(), 2.4, 0.5 + 0.5 * roll());
    }
  } else if (r.kind === "columns") {
    const many = 9, gap = 5.4, high = roll() < 0.5 ? 1 : -1;
    for (const row of [0, 1]) for (let n = 0; n < many; n++) {
      if (row === 1 && roll() < 0.55) { count += 4; continue; }
      const u = (n - (many - 1) / 2) * gap, [x, z] = place(u, row * 9.5), y = foot(x, z), share = 0.5 + 0.5 * high * u / (many * gap / 2);
      const drums = Math.max(0, Math.min(4, Math.round(share * 4.4 + (roll() - 0.5) * 2.4 - row * 1.2)));
      if (!free(x, z, 6)) continue;
      add(stone(), x, y + 0.15, z, 1.05, 0.35, 1.05, -r.turn, 0, 0, 0.35);
      for (let k = 0; k < drums; k++) {
        const last = k === drums - 1, shape = last && roll() < 0.6 ? K.broken[Math.floor(roll() * 3)] : K.drums[Math.floor(roll() * 3)], thin = 0.80 - 0.02 * k;
        add(shape, x + (roll() - 0.5) * 0.06 * k, y + 0.5 + 0.62 + k * 1.24, z + (roll() - 0.5) * 0.06 * k, thin, 0.62, thin, roll() * TAU, (roll() - 0.5) * 0.02, (roll() - 0.5) * 0.02, 0.45 + 0.3 * roll());
      }
      if (roll() < 0.6) bank(x, z, 5 + 3 * roll(), 3, 0.8);
    }
    // One lies where it fell, its drums still in a row.
    const lie = -r.turn + 1.2 + roll(), [fx, fz] = place(-high * gap * 2.2, 4.4);
    for (let k = 0; k < 4; k++) { const x = fx + Math.cos(-lie) * k * 1.42, z = fz + Math.sin(-lie) * k * 1.42; add(K.drums[k % 3], x, height(x, z) + 0.22, z, 0.78, 0.6, 0.78, lie + Math.PI / 2 + (roll() - 0.5) * 0.2, Math.PI / 2 + (roll() - 0.5) * 0.15, 0, 0.5); }
    rubble(6, 0, 5, 26, 0.8);
  } else if (r.kind === "walls") {
    // The corner of a great house: highest where its two walls hold each other.
    const course = 0.92;
    for (const arm of [0, 1]) {
      const many = arm ? 8 : 12, long = 1.9;
      for (let n = arm; n < many; n++) {
        const share = 1 - n / many, top = Math.max(0, Math.min(6, Math.round(6.2 * share ** 0.8 + (roll() - 0.5) * 1.8)));
        for (let k = 0; k < top; k++) {
          const u = (n + (k & 1 ? 0.5 : 0) * (n + 1 < many ? 1 : 0)) * long, [x, z] = arm ? place(0, u) : place(u, 0), y = foot(x, z) + k * course;
          if (y + course < height(x, z) - 0.2) { count += 3; continue; }
          add(stone(), x + (roll() - 0.5) * 0.08, y + course / 2, z + (roll() - 0.5) * 0.08, long / 2 * 1.06, course / 2 * 1.13, 0.64, -r.turn + (arm ? -Math.PI / 2 : 0) + (roll() - 0.5) * 0.02, 0, 0, 0.35 + 0.35 * roll());
        }
      }
    }
    rubble(13, 9, 7, 17, 1.0);
    const [x, z] = place(3, 2); bank(x, z, 15, 9, 2.0);
  } else if (r.kind === "face") {
    // It lies on its back, one cheek under the sand, and looks past you into the sky.
    const size = 5.8, y = height(r.x, r.z), tip = (roll() < 0.5 ? 1 : -1) * (0.22 + 0.16 * roll());
    add(K.face, r.x, y + 1.5, r.z, size, size, size * 1.05, r.turn, -0.98 - 0.16 * roll(), tip, 0.66, K.rough);
    rubble(7, 0, 0, 19, 0.9);
    const back = Math.atan2(WIND.z, WIND.x);
    bank(r.x - Math.cos(back) * 1.5, r.z - Math.sin(back) * 1.5, 14, 9, 1.7);
  } else {
    // Four fingers and a thumb reach out of the sand; one has broken off.
    const y = height(r.x, r.z), tall = 5.6, lost = 1 + Math.floor(roll() * 3);
    for (let n = 0; n < 4; n++) {
      const [x, z] = place((n - 1.5) * 1.72, -0.25 * (n - 1.5) ** 2), k = tall * [0.93, 1, 0.95, 0.76][n];
      add(K.fingers[n === lost ? 1 : 0], x, y - 0.5, z, k * 1.12, k, k * 1.12, -r.turn + (n - 1.5) * -0.12, 0.10 * roll(), (n - 1.5) * -0.075, 0.6);
    }
    const [x, z] = place(-4.3, 1.9);
    add(K.fingers[2], x, y - 0.6, z, 4.6, 3.9, 4.6, -r.turn + 0.9, 0.12, 0.30, 0.6);
    rubble(5, 2, 1, 15, 0.8);
    bank(r.x, r.z, 13, 8.5, 1.3);
  }
  // Nothing above the promised height: what is too high was not there.
  for (let i = 0; i < out.points; i++) { const o = i * 3, g = out.base[i * 4] + out.base[i * 4 + 1] * out.at[o] + out.base[i * 4 + 2] * out.at[o + 2]; if (out.at[o + 1] > g + HIGHEST) out.at[o + 1] = g + HIGHEST - 0.1 * noise(out.at[o], out.at[o + 2], 99); }
}
