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
const ROOT = [[-0.105, 1.447, 0.136], [-0.034, 1.454, 0.168]] as const;

export interface Swing { at: Float64Array; was: Float64Array; there: boolean; t: number; last: number; x: number; y: number; z: number }
export const newSwing = (): Swing => ({ at: new Float64Array(ALL * 3), was: new Float64Array(ALL * 3), there: false, t: 0, last: 1 / 60, x: 0, y: 0, z: 0 });

/** What the cloth may not get into: pieces of limbs, both ends and how thick. */
const SOLIDS = 9, solid = new Float64Array(SOLIDS * 8);
function limb(i: number, b: Bones, from: number, to: number, r0: number, r1: number): void {
  const { spots } = b, a = from * 3, c = to * 3, o = i * 8;
  solid[o] = spots[a]; solid[o + 1] = spots[a + 1]; solid[o + 2] = spots[a + 2]; solid[o + 3] = spots[c] - spots[a]; solid[o + 4] = spots[c + 1] - spots[a + 1]; solid[o + 5] = spots[c + 2] - spots[a + 2]; solid[o + 6] = r0; solid[o + 7] = r1;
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
 * Where it stands in the world and how it is turned there (where x, y and z of its own space point: upright, unless it sits in
 * something that leans); the wind (m/s); in its own space how high the ground or the seat is under the hips, and under the
 * feet. `laps`: it sits, kneels or climbs, and its coat goes along with its thighs where these are raised.
 */
export interface Stand { x: number; y: number; z: number; turn: Float64Array; windX: number; windZ: number; under: number; floor: number; laps: boolean }

/** No air is felt to come faster than this (m/s): whoever sits on an aircraft sits behind somebody. */
const FELT = 13;
/** How firmly each row of the coat lies on a raised thigh. */
const LIES = [0, 30, 26, 16, 3, 0] as const;
const own = new Float64Array(3), world = new Float64Array(3);
/** From the body's own space into the world. */
function out(w: Stand, x: number, y: number, z: number): void { const t = w.turn; world[0] = t[0] * x + t[3] * y + t[6] * z + w.x; world[1] = t[1] * x + t[4] * y + t[7] * z + w.y; world[2] = t[2] * x + t[5] * y + t[8] * z + w.z; }
/** Where a joint has carried a place of the body as it was cut. */
function carried(m: Float64Array, i: number, x: number, y: number, z: number): void { own[0] = m[i] * x + m[i + 3] * y + m[i + 6] * z + m[i + 9]; own[1] = m[i + 1] * x + m[i + 4] * y + m[i + 7] * z + m[i + 10]; own[2] = m[i + 2] * x + m[i + 5] * y + m[i + 8] * z + m[i + 11]; }
const set = (a: Float64Array, k: number): void => { a[k] = world[0]; a[k + 1] = world[1]; a[k + 2] = world[2]; };
/** Lifts a point onto a floor: so high in the body's own space. */
function rest(at: Float64Array, k: number, w: Stand, high: number): void {
  const t = w.turn, e = (at[k] - w.x) * t[3] + (at[k + 1] - w.y) * t[4] + (at[k + 2] - w.z) * t[5] - high; if (e < 0) { at[k] -= e * t[3]; at[k + 1] -= e * t[4]; at[k + 2] -= e * t[5]; }
}

/** Moves on by `dt`. Without `live` (far away) everything just hangs as it was cut. */
export function swing(s: Swing, b: Bones, w: Stand, dt: number, live: boolean): void {
  const { at, was } = s, { m } = b, { turn: T } = w, up = Math.max(0, m[4]);
  const steps = live ? Math.min(3, Math.max(1, Math.round(dt * 75))) : 1, h = Math.min(dt, 0.05) / steps, fresh = !s.there || !live;
  if (s.there && dt > 0) {
    // Whoever is flown about takes the air along with them, all but as much of it as is felt.
    const dx = w.x - s.x, dy = w.y - s.y, dz = w.z - s.z, v = Math.sqrt(dx * dx + dy * dy + dz * dz) / dt;
    if (v > FELT) { const k = 1 - FELT / v; for (let i = 0; i < ALL * 3; i += 3) { at[i] += dx * k; at[i + 1] += dy * k; at[i + 2] += dz * k; was[i] += dx * k; was[i + 1] += dy * k; was[i + 2] += dz * k; } }
  }
  s.x = w.x; s.y = w.y; s.z = w.z; s.t += dt; s.there = true;
  if (h <= 0 && !fresh) return;
  for (let i = 0; i < SOLIDS; i++) {
    const e = (i & 1) * EACH;
    if (i < 2) limb(i, b, THIGH + e, SHIN + e, 0.118, 0.098); else if (i < 4) limb(i, b, SHIN + e, FOOT + e, 0.094, 0.076); else if (i === 4) limb(i, b, THIGH, THIGH + EACH, 0.128, 0.128);
    else if (i === 5) limb(i, b, PELVIS, CHEST, 0.150, 0.150); else if (i === 6) limb(i, b, CHEST, HEAD, 0.190, 0.152); else limb(i, b, UPPER + e, FORE + e, 0.085, 0.075);
    const o = i * 8, dx = solid[o + 3], dy = solid[o + 4], dz = solid[o + 5]; out(w, solid[o], solid[o + 1], solid[o + 2]); set(solid, o);
    solid[o + 3] = T[0] * dx + T[3] * dy + T[6] * dz; solid[o + 4] = T[1] * dx + T[4] * dy + T[7] * dz; solid[o + 5] = T[2] * dx + T[5] * dy + T[8] * dz;
  }
  const ratio = fresh ? 0 : h / s.last; s.last = h || s.last;
  const wind = Math.hypot(w.windX, w.windZ), px = REST[0], py = REST[1], pz = REST[2];
  for (let n = 0; n < steps; n++) {
    const keep = Math.exp(-3.4 * h) * (n ? 1 : ratio), g = -9.8 * h * h, gust = 1 + 0.45 * noise(s.t * 1.1, 3.1, 611) + 0.25 * noise(s.t * 3.7, 5.7, 612), drag = 0.75 * h * h * gust;
    for (let side = 0; side < 2; side++) for (let c = 0; c < COLS; c++) {
      const first = side * PANEL + c * ROWS, q = (THIGH + side * EACH) * 12, lap = w.laps ? ease(0.75, 0.10, m[q + 4]) : 0, t = first * 3, beat = noise(s.t * 2.3 + c * 0.31, side * 4 + 0.5, 613);
      for (let r = 0; r < ROWS; r++) {
        const k = (first + r) * 3, a = cutAt[k], d = cutAt[k + 1], e = cutAt[k + 2];
        if (r === 0 || fresh) { carried(m, 0, a + px, d + py, e + pz); out(w, own[0], own[1], own[2]); set(at, k); set(was, k); if (r === 0) continue; }
        // Round a raised thigh it lies as it lay round the hanging one: over it in front, and under it behind, where one sits on it.
        if (lap > 0) {
          carried(m, q, a + px, d + py, e + pz); out(w, own[0], Math.max(own[1], w.under + 0.014), own[2]);
          if (fresh) { at[k] += (world[0] - at[k]) * lap; at[k + 1] += (world[1] - at[k + 1]) * lap; at[k + 2] += (world[2] - at[k + 2]) * lap; was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2]; }
        }
        // Its shape as it was cut, hung from the belt: held stiffly above, loosely at the hem, and not at all by somebody who lies.
        const lx = a - cutAt[t], ly = d - cutAt[t + 1], lz = e - cutAt[t + 2], v = r / (ROWS - 1);
        const vx = (at[k] - was[k]) * keep, vy = (at[k + 1] - was[k + 1]) * keep, vz = (at[k + 2] - was[k + 2]) * keep; was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2];
        const flap = 1 + 0.5 * v * beat, stiff = (1 - Math.exp(-(34 * (1 - v) ** 2 + 5.5) * h)) * up * up * (1 - lap);
        let x = at[k] + vx + w.windX * drag * flap, y = at[k + 1] + vy + g, z = at[k + 2] + vz + w.windZ * drag * flap;
        if (lap > 0) { const much = lap * (1 - Math.exp(-LIES[r] * h)); x += (world[0] - x) * much; y += (world[1] - y) * much; z += (world[2] - z) * much; }
        at[k] = x + (at[t] + T[0] * lx + T[3] * ly + T[6] * lz - x) * stiff; at[k + 1] = y + (at[t + 1] + T[1] * lx + T[4] * ly + T[7] * lz - y) * stiff; at[k + 2] = z + (at[t + 2] + T[2] * lx + T[5] * ly + T[8] * lz - z) * stiff;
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
        const x = at[k] - w.x, y = at[k + 1] - w.y, z = at[k + 2] - w.z, on = x * T[3] + y * T[4] + z * T[5]; rest(at, k, w, (w.under > w.floor && x * x + y * y + z * z - on * on < 0.09 ? w.under : w.floor) + 0.012);
      }
    }
    // --- The scarf: light, so the wind has it; waves run down it ---
    const light = Math.exp(-2.2 * h) * (n ? 1 : ratio), nx = -w.windZ / (wind || 1), nz = w.windX / (wind || 1);
    for (let r = 0; r < TAIL_ROWS; r++) { const some = noise(s.t * 1.9, r * 0.35, 614), other = noise(s.t * 2.6, r * 0.4, 615); for (let c = 0; c < TAIL_COLS; c++) {
      const k = (SKIRTS + r * TAIL_COLS + c) * 3, o = ROOT[c];
      if (r === 0 || fresh) { carried(m, CHEST * 12, o[0], o[1] - r * REACH, o[2] + r * 0.012); out(w, own[0], own[1], own[2]); set(at, k); set(was, k); if (r === 0) continue; }
      const vx = (at[k] - was[k]) * light, vy = (at[k + 1] - was[k + 1]) * light, vz = (at[k + 2] - was[k + 2]) * light, per = 1 / (h || 1); was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2];
      const ax = w.windX * gust - vx * per, ay = -vy * per, az = w.windZ * gust - vz * per, speed = Math.sqrt(ax * ax + ay * ay + az * az), pull = (0.9 + 0.20 * speed) * h * h, v = r / (TAIL_ROWS - 1);
      const wave = s.t * (4.2 + 0.33 * wind) - r * 0.95 + c * 0.5, beat = Math.min(26, 1.5 * wind) * h * h * (0.25 + 0.75 * v), aside = (Math.sin(wave) + 1.2 * some) * beat, lift = (0.55 * Math.sin(wave * 0.73 + 1.2 + c * 0.7) + 0.45 * (c ? some : other) + 0.28) * beat;
      at[k] += vx + ax * pull + nx * aside; at[k + 1] += vy + g + ay * pull + lift; at[k + 2] += vz + az * pull + nz * aside;
    } }
    for (let pass = 0; pass < 2; pass++) for (let r = 1; r < TAIL_ROWS; r++) {
      const i = SKIRTS + r * TAIL_COLS, wide = mix(0.085, 0.150, Math.min(1, r / 3));
      for (let c = 0; c < TAIL_COLS; c++) {
        const k = (i + c) * 3, p = k - TAIL_COLS * 3; push(at, k, 5, 9); if (r > 4) push(at, k, 4, 5);
        rest(at, k, w, w.floor + 0.015);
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
