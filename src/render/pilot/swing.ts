// The two loose things: the skirts of the coat and the long end of the scarf. Points that fall, are blown about, and hang on
// one another; the skirts want to keep the shape they were cut in, and none may get into a leg, the body or the ground.
// Everything in the world, so that what the pilot does by moving is there by itself.
import { noise } from "../../world/noise";
import { CHEST, COLS, DROP, EACH, ease, HEAD, mix, PELVIS, REACH, REST, ROWS, SHIN, FOOT, TAIL_COLS, TAIL_ROWS, THIGH, UPPER, FORE } from "./form";
import { onTrunk } from "./coat";
import type { Bones } from "./bones";

/** Two points of the scarf with one between them are never closer than this (m). */
const BENDS = 1.72 * REACH;
const PANEL = COLS * ROWS, SKIRTS = 2 * PANEL, SCARF = TAIL_COLS * TAIL_ROWS, ALL = SKIRTS + SCARF;
/** As they were cut, about the hips; and, for the skirts, how far each point is from the one below and beside it. */
const cutAt = new Float64Array(SKIRTS * 3), beside = new Float64Array(SKIRTS);
/** Over how many rows the two panels are sewn together behind, before the slit begins. */
const SEWN = 2;
for (let side = 0, at = [0, 0, 0]; side < 2; side++) for (let c = 0; c < COLS; c++) {
  const u = c / (COLS - 1), a = (side ? -1 : 1) * mix(-0.42, Math.PI + 0.05, u);
  onTrunk(1.06, a, 0.004, at);
  for (let r = 0; r < ROWS; r++) {
    // Wider below: more at the sides and behind than in front.
    const v = r / (ROWS - 1), out = 0.090 * v ** 0.85 * (0.75 + 0.35 * Math.abs(Math.sin(a)) + 0.12 * (1 - Math.cos(a)) / 2), k = (side * PANEL + c * ROWS + r) * 3;
    cutAt[k] = at[0] + Math.sin(a) * out; cutAt[k + 1] = at[1] - r * DROP * 0.985 - REST[PELVIS * 3 + 1]; cutAt[k + 2] = at[2] - Math.cos(a) * out - REST[PELVIS * 3 + 2];
  }
}
for (let i = 0; i < SKIRTS - ROWS; i++) beside[i] = Math.hypot(cutAt[i * 3] - cutAt[(i + ROWS) * 3], cutAt[i * 3 + 1] - cutAt[(i + ROWS) * 3 + 1], cutAt[i * 3 + 2] - cutAt[(i + ROWS) * 3 + 2]);
/** Where the scarf comes out from under its own folds: behind the left shoulder. */
const ROOT = [[-0.105, 1.450, 0.121], [-0.034, 1.457, 0.153]] as const;

export interface Swing { at: Float64Array; was: Float64Array; there: boolean; t: number; last: number }
export const newSwing = (): Swing => ({ at: new Float64Array(ALL * 3), was: new Float64Array(ALL * 3), there: false, t: 0, last: 1 / 60 });

/** What the cloth may not get into: pieces of limbs, both ends and how thick. */
const SOLIDS = 9, solid = new Float64Array(SOLIDS * 8);
function limb(i: number, b: Bones, from: number, to: number, r0: number, r1: number, x: number, y: number, z: number): void {
  const { spots } = b, a = from * 3, c = to * 3, o = i * 8;
  solid[o] = spots[a] + x; solid[o + 1] = spots[a + 1] + y; solid[o + 2] = spots[a + 2] + z; solid[o + 3] = spots[c] - spots[a]; solid[o + 4] = spots[c + 1] - spots[a + 1]; solid[o + 5] = spots[c + 2] - spots[a + 2]; solid[o + 6] = r0; solid[o + 7] = r1;
}
function push(at: Float64Array, k: number, first: number, last: number): void {
  for (let i = first; i < last; i++) {
    const o = i * 8, dx = solid[o + 3], dy = solid[o + 4], dz = solid[o + 5], px = at[k] - solid[o], py = at[k + 1] - solid[o + 1], pz = at[k + 2] - solid[o + 2];
    let t = (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz + 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const x = px - dx * t, y = py - dy * t, z = pz - dz * t, r = solid[o + 6] + (solid[o + 7] - solid[o + 6]) * t, d2 = x * x + y * y + z * z;
    if (d2 >= r * r || d2 < 1e-10) continue;
    const q = r / Math.sqrt(d2); at[k] = solid[o] + dx * t + x * q; at[k + 1] = solid[o + 1] + dy * t + y * q; at[k + 2] = solid[o + 2] + dz * t + z * q;
  }
}

/**
 * Where it stands in the world and which way it faces; the wind (m/s); how high the ground or the seat is under the hips and
 * under the feet. `laps`: it sits, kneels or climbs, and its coat goes along with its thighs where these are raised.
 */
export interface Stand { x: number; y: number; z: number; yaw: number; windX: number; windZ: number; under: number; floor: number; laps: boolean }

/** Moves on by `dt`. Without `live` (far away) everything just hangs as it was cut. */
export function swing(s: Swing, b: Bones, w: Stand, dt: number, live: boolean): void {
  const { at, was } = s, { m } = b, cy = Math.cos(w.yaw), sy = Math.sin(w.yaw), hx = b.spots[0], hy = b.spots[1], hz = b.spots[2], up = Math.max(0, m[4]);
  // (The body is turned into the world: its limbs, the belt from which the skirts hang, the shoulder of the scarf.)
  const X = (x: number, z: number): number => x * cy - z * sy + w.x, Z = (x: number, z: number): number => x * sy + z * cy + w.z;
  const steps = live ? Math.min(3, Math.max(1, Math.round(dt * 75))) : 1, h = Math.min(dt, 0.05) / steps, fresh = !s.there || !live;
  s.t += dt; s.there = true;
  if (h <= 0 && !fresh) return;
  for (let i = 0; i < SOLIDS; i++) {
    const e = (i & 1) * EACH;
    if (i < 2) limb(i, b, THIGH + e, SHIN + e, 0.118, 0.098, 0, 0, 0); else if (i < 4) limb(i, b, SHIN + e, FOOT + e, 0.094, 0.076, 0, 0, 0); else if (i === 4) limb(i, b, THIGH, THIGH + EACH, 0.128, 0.128, 0, 0, 0.0);
    else if (i === 5) limb(i, b, PELVIS, CHEST, 0.150, 0.150, 0, 0, 0); else if (i === 6) limb(i, b, CHEST, HEAD, 0.176, 0.148, 0, 0, 0.004); else limb(i, b, UPPER + e, FORE + e, 0.085, 0.075, 0, 0, 0);
    const o = i * 8, x = solid[o], z = solid[o + 2], dx = solid[o + 3], dz = solid[o + 5]; solid[o] = X(x, z); solid[o + 1] += w.y; solid[o + 2] = Z(x, z); solid[o + 3] = dx * cy - dz * sy; solid[o + 5] = dx * sy + dz * cy;
  }
  const ratio = fresh ? 0 : h / s.last; s.last = h || s.last;
  const wind = Math.hypot(w.windX, w.windZ); let lapX = 0, lapY = 0, lapZ = 0;
  for (let n = 0; n < steps; n++) {
    const keep = Math.exp(-3.4 * h) * (n ? 1 : ratio), g = -9.8 * h * h, gust = 1 + 0.45 * noise(s.t * 1.1, 3.1, 611) + 0.25 * noise(s.t * 3.7, 5.7, 612), drag = 0.75 * h * h * gust;
    for (let side = 0; side < 2; side++) for (let c = 0; c < COLS; c++) {
      const first = side * PANEL + c * ROWS, q = (THIGH + side * EACH) * 12, lap = w.laps ? ease(0.75, 0.10, m[q + 4]) : 0;
      for (let r = 0; r < ROWS; r++) {
        const i = first + r, k = i * 3, a = cutAt[k], d = cutAt[k + 1], e = cutAt[k + 2];
        if (r === 0) {
          const x = m[0] * a + m[3] * d + m[6] * e + hx, y = m[1] * a + m[4] * d + m[7] * e + hy, z = m[2] * a + m[5] * d + m[8] * e + hz;
          was[k] = at[k] = X(x, z); was[k + 1] = at[k + 1] = y + w.y; was[k + 2] = at[k + 2] = Z(x, z);
          continue;
        }
        // Its shape as it was cut, hung from the belt: held stiffly above, loosely at the hem, and not at all by somebody who lies.
        const t = first * 3, lx = a - cutAt[t], ly = d - cutAt[t + 1], lz = e - cutAt[t + 2], v = r / (ROWS - 1);
        if (fresh) { const x = m[0] * a + m[3] * d + m[6] * e + hx, y = m[1] * a + m[4] * d + m[7] * e + hy, z = m[2] * a + m[5] * d + m[8] * e + hz; was[k] = at[k] = X(x, z); was[k + 1] = at[k + 1] = y + w.y; was[k + 2] = at[k + 2] = Z(x, z); }
        // Round a raised thigh it lies as it lay round the hanging one: over it in front, and under it behind, where one sits on it.
        if (lap > 0) { const u = a, f = d + REST[1], g = e + REST[2]; lapX = m[q] * u + m[q + 3] * f + m[q + 6] * g + m[q + 9]; lapY = m[q + 1] * u + m[q + 4] * f + m[q + 7] * g + m[q + 10] + w.y; const lz = m[q + 2] * u + m[q + 5] * f + m[q + 8] * g + m[q + 11]; lapZ = Z(lapX, lz); lapX = X(lapX, lz); if (lapY < w.under + 0.014) lapY = w.under + 0.014; if (fresh) { was[k] = at[k] += (lapX - at[k]) * lap; was[k + 1] = at[k + 1] += (lapY - at[k + 1]) * lap; was[k + 2] = at[k + 2] += (lapZ - at[k + 2]) * lap; } }
        const vx = (at[k] - was[k]) * keep, vy = (at[k + 1] - was[k + 1]) * keep, vz = (at[k + 2] - was[k + 2]) * keep; was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2];
        const flap = 1 + 0.5 * v * noise(s.t * 2.3 + c * 0.31, side * 4 + v, 613), stiff = (1 - Math.exp(-(34 * (1 - v) ** 2 + 5.5) * h)) * up * up * (1 - lap);
        let x = at[k] + vx + w.windX * drag * flap, y = at[k + 1] + vy + g, z = at[k + 2] + vz + w.windZ * drag * flap;
        if (lap > 0) { const much = lap * (1 - Math.exp(-[0, 30, 26, 16, 3, 0][r] * h)); x += (lapX - x) * much; y += (lapY - y) * much; z += (lapZ - z) * much; }
        x += (at[t] + lx * cy - lz * sy - x) * stiff; y += (at[t + 1] + ly - y) * stiff; z += (at[t + 2] + lx * sy + lz * cy - z) * stiff;
        at[k] = x; at[k + 1] = y; at[k + 2] = z;
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let side = 0; side < 2; side++) {
        const o = side * PANEL;
        for (let c = 0; c < COLS - 1; c++) for (let r = 1; r < ROWS; r++) tie(at, o + c * ROWS + r, o + (c + 1) * ROWS + r, beside[o + c * ROWS + r]);
      }
      // Sewn together behind, down to the slit.
      for (let r = 1; r <= SEWN; r++) { const i = ((COLS - 1) * ROWS + r) * 3, j = (PANEL + (COLS - 1) * ROWS + r) * 3; for (let q = 0; q < 3; q++) { const mid = (at[i + q] + at[j + q]) / 2; at[i + q] = at[j + q] = mid; } }
      for (let i = 0; i < SKIRTS; i++) {
        const r = i % ROWS; if (!r) continue;
        // No thread gets longer; then out of what is solid; and on the ground, and on what somebody sits on, it lies.
        const k = i * 3, p = k - 3, dx = at[k] - at[p], dy = at[k + 1] - at[p + 1], dz = at[k + 2] - at[p + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, q = l > DROP ? DROP / l : l < DROP * 0.8 ? DROP * 0.8 / l : 1;
        if (q !== 1) { at[k] = at[p] + dx * q; at[k + 1] = at[p + 1] + dy * q; at[k + 2] = at[p + 2] + dz * q; }
        push(at, k, 0, 5);
        const x = at[k] - w.x, z = at[k + 2] - w.z, floor = x * x + z * z < 0.09 && w.under > w.floor ? w.under : w.floor; if (at[k + 1] < floor + 0.012) at[k + 1] = floor + 0.012;
      }
    }
    // --- The scarf: light, so the wind has it; waves run down it ---
    const light = Math.exp(-2.2 * h) * (n ? 1 : ratio), c0 = CHEST * 12, nx = -w.windZ / (wind || 1), nz = w.windX / (wind || 1);
    for (let r = 0; r < TAIL_ROWS; r++) for (let c = 0; c < TAIL_COLS; c++) {
      const k = (SKIRTS + r * TAIL_COLS + c) * 3, o = ROOT[c];
      if (r === 0 || fresh) {
        const y0 = o[1] - r * REACH, z0 = o[2] + r * 0.012, x = m[c0] * o[0] + m[c0 + 3] * y0 + m[c0 + 6] * z0 + m[c0 + 9], y = m[c0 + 1] * o[0] + m[c0 + 4] * y0 + m[c0 + 7] * z0 + m[c0 + 10], z = m[c0 + 2] * o[0] + m[c0 + 5] * y0 + m[c0 + 8] * z0 + m[c0 + 11];
        was[k] = at[k] = X(x, z); was[k + 1] = at[k + 1] = y + w.y; was[k + 2] = at[k + 2] = Z(x, z);
        if (r === 0) continue;
      }
      const vx = (at[k] - was[k]) * light, vy = (at[k + 1] - was[k + 1]) * light, vz = (at[k + 2] - was[k + 2]) * light, own = 1 / (h || 1); was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2];
      const ax = w.windX * gust - vx * own, ay = -vy * own, az = w.windZ * gust - vz * own, speed = Math.sqrt(ax * ax + ay * ay + az * az), pull = (0.9 + 0.20 * speed) * h * h, v = r / (TAIL_ROWS - 1);
      const wave = s.t * (4.2 + 0.33 * wind) - r * 0.95 + c * 0.5, beat = Math.min(26, 1.5 * wind) * h * h * (0.25 + 0.75 * v), aside = (Math.sin(wave) + 0.6 * noise(s.t * 1.9, r * 0.35, 614) * 2) * beat, lift = (0.55 * Math.sin(wave * 0.73 + 1.2 + c * 0.7) + 0.45 * noise(s.t * 2.6 + c, r * 0.4, 615) + 0.28) * beat;
      at[k] += vx + ax * pull + nx * aside; at[k + 1] += vy + g + ay * pull + lift; at[k + 2] += vz + az * pull + nz * aside;
    }
    for (let pass = 0; pass < 2; pass++) for (let r = 1; r < TAIL_ROWS; r++) {
      const i = SKIRTS + r * TAIL_COLS, wide = mix(0.085, 0.150, Math.min(1, r / 3));
      for (let c = 0; c < TAIL_COLS; c++) {
        const k = (i + c) * 3, p = k - TAIL_COLS * 3; push(at, k, 5, 9); if (r > 4) push(at, k, 4, 5);
        if (at[k + 1] < w.floor + 0.015) at[k + 1] = w.floor + 0.015;
        const dx = at[k] - at[p], dy = at[k + 1] - at[p + 1], dz = at[k + 2] - at[p + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, q = l > REACH ? REACH / l : l < REACH * 0.75 ? REACH * 0.75 / l : 1;
        at[k] = at[p] + dx * q; at[k + 1] = at[p + 1] + dy * q; at[k + 2] = at[p + 2] + dz * q;
        // (Wool that is folded over itself opens again: it never bends sharply.)
        if (r > 1) { const j = p - TAIL_COLS * 3, x = at[k] - at[j], y = at[k + 1] - at[j + 1], z = at[k + 2] - at[j + 2], f = Math.sqrt(x * x + y * y + z * z) || 1e-6, o = f < BENDS ? (BENDS / f - 1) * 0.5 : 0; if (o) { at[k] += x * o; at[k + 1] += y * o; at[k + 2] += z * o; } }
      }
      // Its two edges stay as far apart as the cloth is wide.
      const a = i * 3, c = a + 3, dx = at[c] - at[a], dy = at[c + 1] - at[a + 1], dz = at[c + 2] - at[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, q = (l - wide) / l * 0.5;
      at[a] += dx * q; at[a + 1] += dy * q; at[a + 2] += dz * q; at[c] -= dx * q; at[c + 1] -= dy * q; at[c + 2] -= dz * q;
    }
  }
}
/** Two points of the coat side by side: never farther apart than the cloth is wide, and not pressed together to nothing. */
function tie(at: Float64Array, i: number, j: number, far: number): void {
  const a = i * 3, b = j * 3, dx = at[b] - at[a], dy = at[b + 1] - at[a + 1], dz = at[b + 2] - at[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
  const q = l > far ? (l - far) / l * 0.5 : l < far * 0.62 ? (l - far * 0.62) / l * 0.4 : 0; if (!q) return;
  at[a] += dx * q; at[a + 1] += dy * q; at[a + 2] += dz * q; at[b] -= dx * q; at[b + 1] -= dy * q; at[b + 2] -= dz * q;
}

/** Writes the nets for the graphics card, round the place where the pilot stands, with a border that carries on their edges. */
export function tellNets(s: Swing, x: number, y: number, z: number, out: Float32Array, skirt: number, tail: number): void {
  const { at } = s;
  for (let side = 0; side < 2; side++) net(at, side * PANEL * 3, COLS, ROWS, ROWS * 3, 3, x, y, z, out, skirt + side * (COLS + 2) * (ROWS + 2) * 4);
  net(at, SKIRTS * 3, TAIL_COLS, TAIL_ROWS, 3, TAIL_COLS * 3, x, y, z, out, tail);
}
function net(at: Float64Array, from: number, cols: number, rows: number, stepC: number, stepR: number, x: number, y: number, z: number, out: Float32Array, to: number): void {
  const wide = cols + 2, one = (c: number, r: number, q: number): number => at[from + c * stepC + r * stepR + q], shift = [x, y, z];
  for (let q = 0; q < 3; q++) {
    for (let r = 0; r < rows; r++) {
      const o = to + ((r + 1) * wide) * 4 + q;
      for (let c = 0; c < cols; c++) out[o + (c + 1) * 4] = one(c, r, q) - shift[q];
      out[o] = 2 * out[o + 4] - out[o + 8]; out[o + (cols + 1) * 4] = 2 * out[o + cols * 4] - out[o + (cols - 1) * 4];
    }
    for (let c = 0; c < wide; c++) { const o = to + c * 4 + q, d = wide * 4; out[o] = 2 * out[o + d] - out[o + 2 * d]; out[o + (rows + 1) * d] = 2 * out[o + rows * d] - out[o + (rows - 1) * d]; }
  }
}
