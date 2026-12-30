// Cloth that hangs: the skirt of the robe, a cloak, the loose end of a head cloth. Nets of points that fall, are held where they are sewn on, and get into
// nothing solid: a knee that comes forward pushes the robe before it, and whoever sits down has it over their thighs and hanging from there.
// Everything in the space of the room (over the figure's height, `scale`), so that what a body does by moving is there by itself. The graphics card lays a
// smooth sheet through the points, and folds where there is more cloth than room for it.
import { noise } from "../../../world/noise";
import { CHEST, EACH, ease, FOOT, FORE, HEAD, mix, NECK, PELVIS, SHIN, SHOULDER, THIGH, TIPS, UPPER } from "../../pilot/form";
import type { Bones } from "../../pilot/bones";
import { AT_CLOAK, AT_SKIRT, AT_TAIL, CLOAK_COLS as CC, CLOAK_ROWS as CR, CLOAK_WIDE, SKIRT_COLS as SC, SKIRT_ROWS as SR, SKIRT_WIDE, TAIL_COLS as TC, TAIL_ROWS as TR, TAIL_WIDE, WAIST } from "./form";
import { onRobe, onShoulders } from "./robes";

const SKIRTS = SC * SR, CLOAKS = CC * CR, FIRST_CLOAK = SKIRTS, FIRST_TAIL = SKIRTS + CLOAKS, ALL = FIRST_TAIL + TC * TR;

/** What somebody's cloth is like: how high its hem is, how far it stands out there, how much of it was gathered under the sash and at the hem (m); the cloak: whether there is one, how long, and how far it comes round to the front (0: it hangs behind the arms, 1: over them); the loose end: where it comes out. */
export interface Hanging { hem: number; flare: number; waist: number; round: number; cloak: boolean; long: number; fore: number; tail: "none" | "breast" | "back"; end: number; girth: number; /** Something lies round the shoulders, under the loose end. */ shawl: boolean }
export interface Swing {
  at: Float64Array; was: Float64Array; /** As it was cut: where each point is on a body that stands straight. */ cut: Float64Array; /** How long the cloth is from one column to the next, for each row. */ wide: Float64Array; cloakWide: Float64Array;
  drop: number; cloakDrop: number; reach: number; of: Hanging; there: boolean; t: number; last: number; x: number; y: number; z: number;
}
const p = { x: 0, y: 0, z: 0 };
export function newSwing(of: Hanging): Swing {
  const cut = new Float64Array(ALL * 3), wide = new Float64Array(SR), cloakWide = new Float64Array(CR), drop = (WAIST - of.hem) / (SR - 1), cloakDrop = of.long / (CR - 1);
  for (let r = 0; r < SR; r++) wide[r] = mix(of.waist, of.round, ease(0, 0.8, r / (SR - 1))) / SC;
  for (let c = 0; c < SC; c++) {
    const a = c / SC * 2 * Math.PI, s = Math.sin(a), k = Math.cos(a); onRobe(WAIST, a, -0.004, p);
    // It lies on the hips, and widens from there: more behind and at the sides than in front.
    for (let r = 0; r < SR; r++) { const v = r / (SR - 1), hips = 0.014 * ease(0, 0.2, v), out = hips + of.flare * v ** 0.8 * (0.84 + 0.16 * Math.abs(s) - 0.12 * k), i = (c * SR + r) * 3; cut[i] = p.x * of.girth + s * out; cut[i + 1] = WAIST - r * drop; cut[i + 2] = p.z * of.girth - k * out; }
  }
  for (let c = 0; c < CC; c++) {
    // It lies over the shoulders, and from their edge on it hangs, a little wider on the way down.
    const half = mix(74, 146, of.fore) * Math.PI / 180, a = Math.PI - (1 - 2 * c / (CC - 1)) * half, s = Math.sin(a), k = Math.cos(a), side = Math.abs(s) ** 2.4, edge = mix(0.15, 0.20, side);
    for (let r = 0, d = 0; r < CR; r++, d += cloakDrop) { const i = (FIRST_CLOAK + c * CR + r) * 3, below = Math.max(0, d - edge); onShoulders(Math.min(d, edge), a, 0.030, p); const out = 0.115 * below + 0.030 * ease(0, 0.2, below); cut[i] = p.x + s * out; cut[i + 1] = p.y - below * 0.985; cut[i + 2] = p.z - k * out; }
  }
  for (let r = 0; r < CR; r++) { let l = 0; for (let c = 1; c < CC; c++) l += gap(cut, FIRST_CLOAK + (c - 1) * CR + r, FIRST_CLOAK + c * CR + r); cloakWide[r] = l / (CC - 1) * mix(1.12, 1.48, ease(0, 0.6, r / (CR - 1))); }
  const back = of.tail === "back", reach = of.end / (TR - 1);
  for (let c = 0; c < TC; c++) for (let r = 0; r < TR; r++) { const i = (FIRST_TAIL + r * TC + c) * 3, u = c / (TC - 1) - 0.5; if (back) { cut[i] = 0.03 - u * 0.12; cut[i + 1] = 1.55 - r * reach; cut[i + 2] = 0.150 + 0.004 * r; } else { cut[i] = -0.085 + u * 0.10; cut[i + 1] = 1.455 - r * reach; cut[i + 2] = -0.160 - 0.012 * r; } }
  return { at: new Float64Array(ALL * 3), was: new Float64Array(ALL * 3), cut, wide, cloakWide, drop, cloakDrop, reach, of, there: false, t: 0, last: 1 / 60, x: 0, y: 0, z: 0 };
}
const gap = (a: Float64Array, i: number, j: number): number => Math.hypot(a[i * 3] - a[j * 3], a[i * 3 + 1] - a[j * 3 + 1], a[i * 3 + 2] - a[j * 3 + 2]);

/** What cloth may not get into: pieces of limbs, both ends and how thick. */
const SOLIDS = 12, solid = new Float64Array(SOLIDS * 8);
function limb(i: number, b: Bones, w: Stand, from: number, to: number, r0: number, r1: number): void {
  const { spots } = b, a = from * 3, c = to * 3, o = i * 8, x = spots[a], y = spots[a + 1], z = spots[a + 2], dx = spots[c] - x, dz = spots[c + 2] - z;
  solid[o] = w.x + w.cos * x - w.sin * z; solid[o + 1] = w.y + y; solid[o + 2] = w.z + w.sin * x + w.cos * z; solid[o + 3] = w.cos * dx - w.sin * dz; solid[o + 4] = spots[c + 1] - y; solid[o + 5] = w.sin * dx + w.cos * dz; solid[o + 6] = r0; solid[o + 7] = r1;
}
function push(at: Float64Array, k: number, first: number, last: number, more = 0): void {
  for (let o = first * 8; o < last * 8; o += 8) {
    const dx = solid[o + 3], dy = solid[o + 4], dz = solid[o + 5], px = at[k] - solid[o], py = at[k + 1] - solid[o + 1], pz = at[k + 2] - solid[o + 2];
    let t = (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz + 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const x = px - dx * t, y = py - dy * t, z = pz - dz * t, r = solid[o + 6] + (solid[o + 7] - solid[o + 6]) * t + more, d2 = x * x + y * y + z * z; if (d2 >= r * r || d2 < 1e-10) continue;
    const q = r / Math.sqrt(d2); at[k] = solid[o] + dx * t + x * q; at[k + 1] = solid[o + 1] + dy * t + y * q; at[k + 2] = solid[o + 2] + dz * t + z * q;
  }
}
/** Over what lies flat, a thigh of somebody who sits or a shin of somebody cross-legged, cloth lies on top. */
function above(at: Float64Array, k: number, first: number, last: number): void {
  for (let o = first * 8; o < last * 8; o += 8) {
    const dx = solid[o + 3], dy = solid[o + 4], dz = solid[o + 5], l2 = dx * dx + dz * dz, flat = ease(0.70, 0.35, Math.abs(dy) / Math.sqrt(l2 + dy * dy + 1e-9)); if (flat <= 0) continue;
    const px = at[k] - solid[o], pz = at[k + 2] - solid[o + 2]; let t = (px * dx + pz * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const x = px - dx * t, z = pz - dz * t, r = solid[o + 6] + (solid[o + 7] - solid[o + 6]) * t, d2 = x * x + z * z; if (d2 >= r * r) continue;
    const top = solid[o + 1] + dy * t + Math.sqrt(r * r - d2) - at[k + 1]; if (top > 0) at[k + 1] += top * flat;
  }
}
/** Where a body stands and which way it is turned; in its own space how high the floor is, and what it sits or lies on. */
export interface Stand { x: number; y: number; z: number; cos: number; sin: number; floor: number; under: number }

const own = new Float64Array(3);
const carried = (m: Float64Array, i: number, x: number, y: number, z: number): void => { own[0] = m[i] * x + m[i + 3] * y + m[i + 6] * z + m[i + 9]; own[1] = m[i + 1] * x + m[i + 4] * y + m[i + 7] * z + m[i + 10]; own[2] = m[i + 2] * x + m[i + 5] * y + m[i + 8] * z + m[i + 11]; };
/** Where a leg carries a place of the skirt: with the thigh above the knee, with the shin below it. Where a knee is bent so far that the shin goes back under the thigh, what is before it (`front`) does not go along: it falls from the knee to the floor. */
function legged(m: Float64Array, e: number, x: number, y: number, z: number, front: number, floor: number, out: Float64Array): void {
  // (It was cut wide; on a leg it lies close.)
  const side = e ? -0.093 : 0.093, T = (THIGH + e) * 12, U = (SHIN + e) * 12, k = ease(0.60, 0.42, y); x = side + (x - side) * 0.66; z *= 0.66;
  if (k < 1) { carried(m, T, x, y, z); out[0] = own[0]; out[1] = own[1]; out[2] = own[2]; } if (k <= 0) return;
  carried(m, U, x, y, z); let a = own[0], b = own[1], c = own[2]; const tucked = ease(0.20, -0.25, m[T + 3] * m[U + 3] + m[T + 4] * m[U + 4] + m[T + 5] * m[U + 5]) * front;
  if (tucked > 0) { carried(m, T, x, 0.507, z); const far = 0.507 - y, down = Math.min(far, Math.max(0, own[1] - floor)), on = 0.8 * (far - down), l = on / (Math.hypot(m[T + 3], m[T + 5]) || 1); a += (own[0] - m[T + 3] * l - a) * tucked; b += (own[1] - down - b) * tucked; c += (own[2] - m[T + 5] * l - c) * tucked; }
  if (k >= 1) { out[0] = a; out[1] = b; out[2] = c; return; } out[0] += (a - out[0]) * k; out[1] += (b - out[1]) * k; out[2] += (c - out[2]) * k;
}
/** Where both legs are at the height of each row of the skirt (across, back, how thick), for whoever stands or walks: cloth goes round the two of them as round one thing, and none of it slips in between. */
const legsAt = new Float64Array(SR * 6), ways = new Float64Array(SC * 2);
for (let c = 0; c < SC; c++) { ways[c * 2] = Math.sin(c / SC * 2 * Math.PI); ways[c * 2 + 1] = -Math.cos(c / SC * 2 * Math.PI); }
function legs(b: Bones, w: Stand, s: Swing): void {
  const { spots } = b;
  for (let r = 1; r < SR; r++) { const y = WAIST - r * s.drop - (WAIST - 1.0) * (1 - spots[1] / 0.96); for (let e = 0; e < 2; e++) {
    const h = (THIGH + e * EACH) * 3, n = (SHIN + e * EACH) * 3, f = (FOOT + e * EACH) * 3, up = y > spots[n + 1], a = up ? h : n, d = up ? n : f, t = Math.min(1, Math.max(0, (spots[a + 1] - y) / Math.max(0.02, spots[a + 1] - spots[d + 1]))), x = spots[a] + (spots[d] - spots[a]) * t, z = spots[a + 2] + (spots[d + 2] - spots[a + 2]) * t, o = (r * 2 + e) * 3;
    legsAt[o] = w.x + w.cos * x - w.sin * z; legsAt[o + 1] = w.z + w.sin * x + w.cos * z; legsAt[o + 2] = up ? mix(0.128, 0.110, t) : mix(0.110, 0.092, t);
  } }
}
const right = new Float64Array(3), left = new Float64Array(3);
/** How firmly each row of the skirt goes with a raised leg. */
const LIES = [0, 34, 30, 24, 15, 7, 2.5] as const;

/** Moves on by `dt`. The far ones (`plain`) are done with less care. */
export function swing(s: Swing, b: Bones, w: Stand, dt: number, plain: boolean): void {
  const { at, was, cut, of } = s, { m } = b, C = w.cos, S = w.sin, fresh = !s.there || Math.abs(w.x - s.x) + Math.abs(w.z - s.z) + Math.abs(w.y - s.y) > 1.2, h = Math.min(dt, 0.034);
  s.x = w.x; s.y = w.y; s.z = w.z; s.t += dt; s.there = true; if (h <= 0 && !fresh) return;
  for (const e of [0, 1]) { limb(e, b, w, THIGH + e * EACH, SHIN + e * EACH, 0.122, 0.104); limb(2 + e, b, w, SHIN + e * EACH, FOOT + e * EACH, 0.098, 0.078); limb(7 + e, b, w, UPPER + e * EACH, FORE + e * EACH, 0.100, 0.090); limb(9 + e, b, w, FORE + e * EACH, TIPS + e * EACH, 0.090, 0.058); }
  limb(4, b, w, THIGH, THIGH + EACH, 0.134, 0.134); limb(5, b, w, PELVIS, CHEST, 0.190, 0.192); limb(6, b, w, CHEST, NECK, 0.186, 0.120); limb(11, b, w, NECK, HEAD, 0.110, 0.105);
  const steps = plain || dt < 0.021 ? 1 : 2, hh = h / steps, ratio = fresh ? 0 : hh / s.last; s.last = hh || s.last;
  // How far each thigh is raised: a skirt goes along with those that are.
  legs(b, w, s); const lapR = ease(0.90, 0.35, m[THIGH * 12 + 4]), lapL = ease(0.90, 0.35, m[(THIGH + EACH) * 12 + 4]), lies = ease(0.5, 0.1, m[4]);
  for (let n = 0; n < steps; n++) {
    const air = 0.004 * noise(s.t * 0.7, of.end * 9, 661), keep = Math.exp(-4.2 * hh) * (n ? 1 : ratio), g = -9.8 * hh * hh;
    for (let c = 0; c < SC; c++) {
      const first = c * SR, t = first * 3, side = Math.sin(c / SC * 2 * Math.PI), wr = ease(-0.42, 0.42, side), lap = lapR * wr + lapL * (1 - wr);
      for (let r = 0; r < SR; r++) {
        const k = (first + r) * 3, a = cut[k], d = cut[k + 1], e = cut[k + 2];
        if (r === 0 || fresh) { carried(m, 0, a, d, e); const x = own[0], z = own[2]; at[k] = w.x + C * x - S * z; at[k + 1] = w.y + own[1]; at[k + 2] = w.z + S * x + C * z; was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2]; if (r === 0) continue; }
        let gx = 0, gy = 0, gz = 0;
        if (lap > 0) {
          const fore = ease(0.80, 0.10, ways[c * 2 + 1]); if (wr > 0) legged(m, 0, a, d, e, fore, w.floor, right); if (wr < 1) legged(m, EACH, a, d, e, fore, w.floor, left); const l = 1 - wr, x = right[0] * wr + left[0] * l, z = right[2] * wr + left[2] * l; let y = right[1] * wr + left[1] * l;
          // (Between two knees that are apart it sinks in.)
          if (wr > 0 && wr < 1) y -= 4 * wr * l * (0.10 * Math.min(1, Math.abs(right[0] - left[0]) * 1.6) + 0.35 * Math.max(0, Math.abs(right[0] - left[0]) - 0.3)) * ease(0.5, 2.5, r);
          y = Math.max(y, (z > -0.22 ? w.under : w.floor) + 0.014); gx = w.x + C * x - S * z; gy = w.y + y; gz = w.z + S * x + C * z;
          if (fresh) { at[k] += (gx - at[k]) * lap; at[k + 1] += (gy - at[k + 1]) * lap; at[k + 2] += (gz - at[k + 2]) * lap; was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2]; }
        }
        // Its shape as it was cut, hung from the sash: held stiffly above, loosely at the hem, and not at all by somebody who lies.
        const v = r / (SR - 1), vx = (at[k] - was[k]) * keep, vy = (at[k + 1] - was[k + 1]) * keep, vz = (at[k + 2] - was[k + 2]) * keep, lx = a - cut[t], ly = d - cut[t + 1], lz = e - cut[t + 2], stiff = (1 - Math.exp(-(30 * (1 - v) ** 2 + 4.0) * hh)) * (1 - lap) * (1 - lies); was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2];
        let x = at[k] + vx + air * hh * v, y = at[k + 1] + vy + g, z = at[k + 2] + vz; if (lap > 0) { const much = lap * (1 - Math.exp(-LIES[r] * hh)); x += (gx - x) * much; y += (gy - y) * much; z += (gz - z) * much; }
        at[k] = x + (at[t] + C * lx - S * lz - x) * stiff; at[k + 1] = y + (at[t + 1] + ly - y) * stiff; at[k + 2] = z + (at[t + 2] + S * lx + C * lz - z) * stiff;
      }
    }
    for (let pass = plain ? 1 : 0; pass < 2; pass++) {
      for (let c = 0; c < SC; c++) { const o = c * SR, q = (c + 1) % SC * SR; for (let r = 1; r < SR; r++) tie(at, o + r, q + r, s.wide[r]); }
      for (let c = 0; c < SC; c++) {
        const wr = ease(-0.42, 0.42, ways[c * 2]), lap = lapR * wr + lapL * (1 - wr), upright = (1 - lap) * (1 - lies), dx = C * ways[c * 2] - S * ways[c * 2 + 1], dz = S * ways[c * 2] + C * ways[c * 2 + 1];
        for (let r = 1; r < SR; r++) {
          const k = (c * SR + r) * 3; hold(at, k, k - 3, s.drop);
          if (upright > 0) { const o = r * 6, p = at[k] * dx + at[k + 2] * dz, need = Math.max(legsAt[o] * dx + legsAt[o + 1] * dz + legsAt[o + 2], legsAt[o + 3] * dx + legsAt[o + 4] * dz + legsAt[o + 5]) - p; if (need > 0) { at[k] += dx * need * upright; at[k + 2] += dz * need * upright; } }
          if (upright < 0.98) { if (ways[c * 2 + 1] < -0.40 && lies < 0.5) { if (r < 4) above(at, k, 0, 2); else above(at, k, 2, 4); } push(at, k, 0, 5); } rest(at, k, w);
        }
      }
    }
    if (of.cloak) {
      for (let c = 0; c < CC; c++) for (let r = 0; r < CR; r++) {
        const k = (FIRST_CLOAK + c * CR + r) * 3, a = cut[k], d = cut[k + 1], e = cut[k + 2];
        if (r < 2 || fresh) {
          // It lies on the shoulders and goes with them.
          carried(m, CHEST * 12, a, d, e); const far = ease(0.10, 0.22, Math.abs(a)); let x = own[0], y = own[1], z = own[2]; carried(m, (SHOULDER + (a < 0 ? EACH : 0)) * 12, a, d, e); const f = far * (r ? 0.75 : 0.3); x += (own[0] - x) * f; y += (own[1] - y) * f; z += (own[2] - z) * f;
          const X = w.x + C * x - S * z, Y = w.y + y, Z = w.z + S * x + C * z; if (r === 0 || fresh) { at[k] = was[k] = X; at[k + 1] = was[k + 1] = Y; at[k + 2] = was[k + 2] = Z; } else { was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2]; const q = 1 - Math.exp(-28 * hh); at[k] += (X - at[k]) * q; at[k + 1] += (Y - at[k + 1]) * q; at[k + 2] += (Z - at[k + 2]) * q; } continue;
        }
        const o = (FIRST_CLOAK + c * CR + 1) * 3, lx = a - cut[o], ly = d - cut[o + 1], lz = e - cut[o + 2], stiff = (1 - Math.exp(-2.6 * hh)) * (1 - lies), vx = (at[k] - was[k]) * keep, vy = (at[k + 1] - was[k + 1]) * keep, vz = (at[k + 2] - was[k + 2]) * keep; was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2];
        const x = at[k] + vx + air * hh, y = at[k + 1] + vy + g, z = at[k + 2] + vz; at[k] = x + (at[o] + C * lx - S * lz - x) * stiff; at[k + 1] = y + (at[o + 1] + ly - y) * stiff; at[k + 2] = z + (at[o + 2] + S * lx + C * lz - z) * stiff;
      }
      for (let pass = plain ? 1 : 0; pass < 2; pass++) {
        for (let c = 0; c < CC - 1; c++) for (let r = 2; r < CR; r++) tie(at, FIRST_CLOAK + c * CR + r, FIRST_CLOAK + (c + 1) * CR + r, s.cloakWide[r]);
        for (let c = 0; c < CC; c++) for (let r = 2; r < CR; r++) { const k = (FIRST_CLOAK + c * CR + r) * 3; hold(at, k, k - 3, s.cloakDrop); push(at, k, 4, 11); outside(at, k, s, w); rest(at, k, w); }
      }
    }
    if (of.tail !== "none") {
      for (let r = 0; r < TR; r++) for (let c = 0; c < TC; c++) {
        const k = (FIRST_TAIL + r * TC + c) * 3; if (r === 0 || fresh) { carried(m, (of.tail === "back" ? HEAD : CHEST) * 12, cut[k], cut[k + 1], cut[k + 2]); at[k] = was[k] = w.x + C * own[0] - S * own[2]; at[k + 1] = was[k + 1] = w.y + own[1]; at[k + 2] = was[k + 2] = w.z + S * own[0] + C * own[2]; continue; }
        const slow = keep * Math.exp(-4 * hh), vx = (at[k] - was[k]) * slow, vy = (at[k + 1] - was[k + 1]) * slow, vz = (at[k + 2] - was[k + 2]) * slow; was[k] = at[k]; was[k + 1] = at[k + 1]; was[k + 2] = at[k + 2]; at[k] += vx; at[k + 1] += vy + g; at[k + 2] += vz;
      }
      for (let pass = 0; pass < 2; pass++) for (let r = 1; r < TR; r++) {
        for (let c = 0; c < TC; c++) { const k = (FIRST_TAIL + r * TC + c) * 3; hold(at, k, k - TC * 3, s.reach); push(at, k, 5, 7, of.shawl ? 0.034 : 0.022); push(at, k, 4, 12, 0.012); outside(at, k, s, w); rest(at, k, w); }
        const a = (FIRST_TAIL + r * TC) * 3, d = a + 3, x = at[d] - at[a], y = at[d + 1] - at[a + 1], z = at[d + 2] - at[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, q = (l - mix(0.10, 0.15, r / (TR - 1))) / l * 0.5; at[a] += x * q; at[a + 1] += y * q; at[a + 2] += z * q; at[d] -= x * q; at[d + 1] -= y * q; at[d + 2] -= z * q;
      }
    }
  }
}
/** What hangs over the robe stays outside of it: beside the row of the skirt that is as high. */
function outside(at: Float64Array, k: number, s: Swing, w: Stand): void {
  const y = at[k + 1], top = at[1]; if (y > top) return; let r = 0; while (r < SR - 2 && at[(r + 1) * 3 + 1] > y) r++;
  // (From its middle outwards, in the direction of the nearest column.)
  let mx = 0, mz = 0; for (let c = 0; c < SC; c++) { const i = (c * SR + r) * 3; mx += at[i]; mz += at[i + 2]; } mx /= SC; mz /= SC; const dx = at[k] - mx, dz = at[k + 2] - mz, d = Math.sqrt(dx * dx + dz * dz) || 1e-6;
  let best = -2, far = 0; for (let c = 0; c < SC; c++) { const i = (c * SR + r) * 3, x = at[i] - mx, z = at[i + 2] - mz, l = Math.sqrt(x * x + z * z) || 1e-6, q = (x * dx + z * dz) / l / d; if (q > best) { best = q; far = l; } } void w;
  if (best > 0.8 && d < far + 0.022) { const q = (far + 0.022) / d; at[k] = mx + dx * q; at[k + 2] = mz + dz * q; }
}
/** No thread gets longer, and none is pushed together to nothing. */
function hold(at: Float64Array, k: number, o: number, long: number): void {
  const dx = at[k] - at[o], dy = at[k + 1] - at[o + 1], dz = at[k + 2] - at[o + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, q = l > long ? long / l : l < long * 0.7 ? long * 0.7 / l : 1; if (q !== 1) { at[k] = at[o] + dx * q; at[k + 1] = at[o + 1] + dy * q; at[k + 2] = at[o + 2] + dz * q; }
}
/** On the floor it lies, and on what somebody sits on. */
function rest(at: Float64Array, k: number, w: Stand): void {
  let low = w.floor; if (w.under > w.floor) { const x = at[k] - w.x, z = at[k + 2] - w.z, back = -w.sin * x + w.cos * z, aside = w.cos * x + w.sin * z; if (back > -0.24 && back < 0.30 && Math.abs(aside) < 0.6) low = w.under; } low += w.y + 0.013; if (at[k + 1] < low) at[k + 1] = low;
}
/** Two points side by side: never farther apart than the cloth is wide, and not pressed together to nothing. */
function tie(at: Float64Array, i: number, j: number, far: number): void {
  const a = i * 3, b = j * 3, dx = at[b] - at[a], dy = at[b + 1] - at[a + 1], dz = at[b + 2] - at[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, q = l > far ? (l - far) / l * 0.5 : l < far * 0.36 ? (l - far * 0.36) / l * 0.4 : 0; if (!q) return;
  at[a] += dx * q; at[a + 1] += dy * q; at[a + 2] += dz * q; at[b] -= dx * q; at[b + 1] -= dy * q; at[b + 2] -= dz * q;
}

/** The middle of a row of the skirt: for what it shades. */
export function middle(s: Swing, r: number, out: number[]): void { let x = 0, y = 0, z = 0; for (let c = 0; c < SC; c++) { const i = (c * SR + r) * 3; x += s.at[i]; y += s.at[i + 1]; z += s.at[i + 2]; } out[0] = x / SC; out[1] = y / SC; out[2] = z / SC; }
/** Writes the nets for the graphics card, round the place where the figure stands, with a border that carries on their edges; the skirt closes round about. */
export function tellNets(s: Swing, w: Stand, k: number, out: Float32Array, row: number): void {
  const { at } = s; let o = (row + AT_SKIRT + SKIRT_WIDE) * 4;
  for (let r = 0; r < SR; r++) for (let c = 0; c < SKIRT_WIDE; c++, o += 4) { const i = (((c + SC - 1) % SC) * SR + r) * 3; out[o] = (at[i] - w.x) * k; out[o + 1] = (at[i + 1] - w.y) * k; out[o + 2] = (at[i + 2] - w.z) * k; }
  ends(out, row + AT_SKIRT, SKIRT_WIDE, SR);
  if (s.of.cloak) net(at, FIRST_CLOAK, CC, CR, CR, 1, w, k, out, row + AT_CLOAK, CLOAK_WIDE); if (s.of.tail !== "none") net(at, FIRST_TAIL, TC, TR, 1, TC, w, k, out, row + AT_TAIL, TAIL_WIDE);
}
function net(at: Float64Array, first: number, cols: number, rows: number, stepC: number, stepR: number, w: Stand, k: number, out: Float32Array, to: number, wide: number): void {
  for (let r = 0; r < rows; r++) { let o = (to + (r + 1) * wide + 1) * 4; for (let c = 0; c < cols; c++, o += 4) { const i = (first + c * stepC + r * stepR) * 3; out[o] = (at[i] - w.x) * k; out[o + 1] = (at[i + 1] - w.y) * k; out[o + 2] = (at[i + 2] - w.z) * k; } o = (to + (r + 1) * wide) * 4; const e = o + (cols + 1) * 4; for (let q = 0; q < 3; q++) { out[o + q] = 2 * out[o + 4 + q] - out[o + 8 + q]; out[e + q] = 2 * out[e - 4 + q] - out[e - 8 + q]; } }
  ends(out, to, wide, rows);
}
/** A row more at the top and at the bottom. */
function ends(out: Float32Array, to: number, wide: number, rows: number): void { const d = wide * 4; for (let c = 0; c < wide; c++) { const a = (to + c) * 4, e = a + (rows + 1) * d; for (let q = 0; q < 3; q++) { out[a + q] = 2 * out[a + d + q] - out[a + 2 * d + q]; out[e + q] = 2 * out[e - d + q] - out[e - 2 * d + q]; } } }
