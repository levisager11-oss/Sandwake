// The kid as it stands, sewn from tubes, and its basket: one mesh whose points hang on two joints at the most, as those of the aircraft do, so that the same shader draws it.
import { BufferAttribute, BufferGeometry } from "three";
import { on, type PieceName } from "./coat";
import { AT, BASKET, BREAST, EACH, EAR, FLARE, HEAD, HIGH, LEG, LID, LONG, mix, NECK, RUMP, smooth, spot, STRAP, STRAW, TAIL, WIDE } from "./form";

const TAU = 2 * Math.PI;
interface Point { x: number; y: number; z: number; /** The joint it hangs on, and how far on the next one. */ joint: number; next: number; shade: number; u: number; v: number; on: PieceName }
class Net {
  readonly at: number[] = []; readonly normal: number[] = []; readonly uv: number[] = []; readonly tone: number[] = []; readonly joints: number[] = []; readonly weights: number[] = []; readonly index: number[] = [];
  /** A grid of points: `round`: its first column is its last one. `flip` turns it over. */
  lay(nu: number, nv: number, put: (u: number, v: number, p: Point, i: number, j: number) => void, o: { round?: boolean; flip?: boolean } = {}): void {
    const p: Point = { x: 0, y: 0, z: 0, joint: 0, next: 0, shade: 1, u: 0, v: 0, on: "body" }, wide = nu + 1, base = this.at.length / 3, all: number[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      p.next = 0; p.shade = 1; put(i / nu, j / nv, p, i, j); all.push(p.x, p.y, p.z); this.at.push(p.x, p.y, p.z); this.uv.push(...on(p.on, p.u, p.v)); this.tone.push(Math.round(255 * Math.min(1, Math.max(0, p.shade))), 0, 0); this.joints.push(p.joint, p.next > 0 ? p.joint + 1 : 0, 0, 0); this.weights.push(1 - p.next, p.next, 0, 0);
    }
    const g = (i: number, j: number, k: number): number => all[(j * wide + i) * 3 + k], way = o.flip ? -1 : 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      // (Across the seam it goes on, so no edge is seen there; where a ring is drawn together into a point the next one says which way it faces.)
      const i0 = i ? i - 1 : o.round ? nu - 1 : 0, i1 = i < nu ? i + 1 : o.round ? 1 : nu, j0 = Math.max(0, j - 1), j1 = Math.min(nv, j + 1), tight = Math.hypot(g(i1, j, 0) - g(i0, j, 0), g(i1, j, 1) - g(i0, j, 1), g(i1, j, 2) - g(i0, j, 2)) < 1e-4, J = tight ? (j ? j - 1 : 1) : j;
      const a = [0, 1, 2].map((k) => g(i1, J, k) - g(i0, J, k)), b = [0, 1, 2].map((k) => g(i, j1, k) - g(i, j0, k)); let x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; const l = way / (Math.hypot(x, y, z) || 1); x *= l; y *= l; z *= l; this.normal.push(x, y, z);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * wide + i, b = a + 1, c = a + wide, d = c + 1; if (o.flip) this.index.push(a, c, b, b, c, d); else this.index.push(a, b, c, b, d, c); }
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry(), n = this.at.length / 3; g.setAttribute("position", new BufferAttribute(new Float32Array(this.at), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(this.normal), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(this.uv), 2)); g.setAttribute("color", new BufferAttribute(new Uint8Array(this.tone), 3, true));
    g.setAttribute("skinIndex", new BufferAttribute(new Uint8Array(this.joints), 4)); g.setAttribute("skinWeight", new BufferAttribute(new Float32Array(this.weights), 4)); g.setIndex(new BufferAttribute(n > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index), 1)); return g;
  }
}
/** Between the rows of a table, smoothly: the first number of each says where it stands. */
function read(rows: readonly (readonly number[])[], x: number, out: number[]): number[] {
  let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], p = rows[i - 1] ?? a, q = rows[i + 2] ?? b, h = b[0] - a[0], t = Math.min(1, Math.max(0, (x - a[0]) / h)), t2 = t * t, t3 = t2 * t;
  for (let k = 1; k < a.length; k++) { const d = (b[k] - a[k]) / h, d0 = p !== a ? (a[k] - p[k]) / (a[0] - p[0]) : d, d1 = q !== b ? (q[k] - b[k]) / (q[0] - b[0]) : d, m0 = d0 * d > 0 ? 2 * d0 * d / (d0 + d) : 0, m1 = d1 * d > 0 ? 2 * d1 * d / (d1 + d) : 0; out[k - 1] = a[k] * (2 * t3 - 3 * t2 + 1) + m0 * h * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + m1 * h * (t3 - t2); } return out;
}

/** The body from tail to breast: where along it, how high its back and its belly are, half as wide. */
const TRUNK = [[0, 0.522, 0.514, 0.001], [0.035, 0.562, 0.462, 0.046], [0.12, 0.590, 0.408, 0.078], [0.25, 0.597, 0.392, 0.087], [0.40, 0.582, 0.410, 0.073], [0.56, 0.578, 0.394, 0.079], [0.72, 0.592, 0.372, 0.082], [0.86, 0.607, 0.394, 0.072], [0.95, 0.590, 0.440, 0.050], [1, 0.530, 0.520, 0.001]] as const, FROM = -0.302, TO = 0.262;
/** The head from the crown to the nose: how far along, half as wide, how high over and how low under its middle. */
const SKULL = [[0, 0.001, 0.001, 0.001], [0.04, 0.034, 0.037, 0.030], [0.16, 0.050, 0.053, 0.044], [0.32, 0.052, 0.050, 0.049], [0.48, 0.041, 0.036, 0.043], [0.64, 0.029, 0.026, 0.032], [0.82, 0.0215, 0.021, 0.024], [0.93, 0.0215, 0.019, 0.020], [0.985, 0.014, 0.011, 0.012], [1, 0.001, 0.001, 0.001]] as const, FACE = { long: 0.212, down: -0.30, ahead: 0.954 };
/** On its head: `s` along the face, `x` aside, `h` upwards from its middle line. */
const onHead = (s: number, x: number, h: number): [number, number, number] => { const l = (s - 0.12) * FACE.long; return [x, AT.head[1] + l * FACE.down + h * FACE.ahead, AT.head[2] + l * FACE.ahead - h * FACE.down]; };
/** The legs, along them (0 where they are hung in, 1 at the fetlock): half as wide, half as deep. */
const FORELEG = [[-0.30, 0.006, 0.012], [-0.17, 0.026, 0.046], [0, 0.031, 0.046], [0.20, 0.021, 0.027], [0.42, 0.0135, 0.0165], [0.548, 0.0165, 0.0185], [0.64, 0.0118, 0.0135], [0.86, 0.0095, 0.0105], [1, 0.0130, 0.0145]] as const, HINDLEG = [[-0.24, 0.008, 0.022], [-0.12, 0.031, 0.062], [0.06, 0.039, 0.070], [0.24, 0.028, 0.042], [0.42, 0.0145, 0.020], [0.535, 0.0145, 0.0225], [0.63, 0.0115, 0.0145], [0.86, 0.0100, 0.0110], [1, 0.0135, 0.0150]] as const;

/** `fine`: from close by; else as it is seen from where one flies. */
export function sewCalf(fine: boolean): BufferGeometry {
  const n = new Net(), r = [0, 0, 0, 0], f = <T>(a: T, b: T): T => fine ? a : b;
  // --- The body. (Round it from below over its right side and its back to below again.)
  n.lay(f(14, 8), f(13, 6), (u, v, p) => {
    const s = mix(v, smooth(0, 1, v), 0.35); read(TRUNK, s, r); const a = -Math.PI / 2 - u * TAU, c = Math.cos(a), h = Math.sin(a), mid = (r[0] + r[1]) / 2 + 0.014 * (r[0] - r[1]), tall = (r[0] - r[1]) / 2; p.x = c * r[2] * (h < 0 ? 1 - 0.10 * h * h : 1 - 0.22 * h * h * h); p.y = mid + h * tall; p.z = mix(FROM, TO, s);
    p.joint = RUMP; p.next = smooth(-0.13, 0.05, p.z); p.on = "body"; p.u = s; p.v = u; p.shade = 0.82 + 0.18 * smooth(-0.9, 0.2, h);
  }, { round: true, flip: true });
  // --- The neck: out of the breast and into the skull, deep below, narrow above.
  n.lay(f(10, 6), f(5, 3), (u, v, p) => {
    const a = -Math.PI / 2 - u * TAU, c = Math.cos(a), h = Math.sin(a), t = mix(-0.24, 1.0, v), q = Math.max(0, t), wide = mix(0.060, 0.034, q ** 0.8), deep = mix(0.078, 0.038, q ** 0.7), y = mix(AT.neck[1], AT.head[1] - 0.006, t), z = mix(AT.neck[2], AT.head[2] + 0.006, t) + 0.018 * Math.sin(Math.PI * q);
    // (Its rings stand across it.)
    p.x = c * wide; p.y = y + h * deep * 0.40; p.z = z - h * deep * 0.917; if (v < 0.3) { p.joint = BREAST; p.next = smooth(0, 0.28, v); } else { p.joint = NECK; p.next = 0.6 * smooth(0.72, 1.0, v); } p.on = "neck"; p.u = v; p.v = u; p.shade = 0.78 + 0.22 * smooth(0, 0.3, v) * smooth(-1, 0, h);
  }, { round: true, flip: true });
  // --- The head, and in it the eyes.
  n.lay(f(12, 7), f(10, 6), (u, v, p) => {
    const s = v; read(SKULL, s, r); const a = -Math.PI / 2 - u * TAU, c = Math.cos(a), h = Math.sin(a), [x, y, z] = onHead(s, c * r[0] * (1 - 0.12 * Math.max(0, h) ** 3), h * (h > 0 ? r[1] : r[2])); p.x = x; p.y = y; p.z = z; p.joint = HEAD; p.on = "head"; p.u = s; p.v = u; p.shade = 0.84 + 0.16 * smooth(-1, 0.1, h);
  }, { round: true, flip: true });
  // (The lids are the same once more, a hair's breadth before them.)
  for (const e of [1, -1]) for (const lid of [false, true]) n.lay(f(8, 6), lid ? 2 : f(3, 2), (u, v, p) => { const a = u * TAU * -e, d = Math.sin(v * Math.PI / 2 * 0.96), q = lid ? 0.0228 : 0.0200, [x, y, z] = onHead(0.355 + Math.cos(a) * d * q / FACE.long, e * (0.0365 + (lid ? 0.0188 : 0.0140) * Math.cos(v * Math.PI / 2)), 0.0165 + Math.sin(a) * d * q * 0.94); p.x = x; p.y = y; p.z = z; p.joint = lid ? LID : HEAD; p.on = lid ? "lid" : "eye"; p.u = 0.5 + 0.5 * d * Math.cos(a) * e; p.v = 0.5 - 0.5 * d * Math.sin(a); }, { round: true, flip: true });
  // --- Its ears: large leaves, hollow in front. (Each on a joint of its own; as they are sewn they stand up and out.)
  for (const [k, e] of [[0, 1], [1, -1]] as const) for (const inner of [false, true]) n.lay(f(4, 2), f(5, 3), (u, v, p) => {
    const w = (u * 2 - 1), t = v, long = 0.178, wide = 0.040 * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t)) ** 0.75 * (1 - 0.15 * t) + 0.007 * (1 - t), hollow = 0.022 * (1 - w * w) * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85)), lies = [0.62 * e, 0.785, -0.02], x = w * wide;
    p.x = e * AT.ear[0] + lies[0] * long * t + e * x * 0.77; p.y = AT.ear[1] - 0.012 + lies[1] * long * t - x * 0.60; p.z = AT.ear[2] - hollow + 0.02 * t * t + (inner ? 0.0022 : -0.0022) * (1 - Math.abs(w)) + 0.010 * w * w * (1 - t); p.joint = EAR + k; p.on = inner ? "in" : "out"; p.u = u; p.v = t; p.shade = mix(0.72, 1, smooth(0, 0.35, t));
  }, { flip: inner !== e > 0 });
  // --- The tail, with its tuft.
  n.lay(f(5, 4), f(5, 3), (u, v, p) => { const a = -Math.PI / 2 - u * TAU, q = mix(0.013, 0.0085, smooth(0, 0.45, v)) + 0.012 * smooth(0.42, 0.68, v) * (1 - v) * 2.4, end = v === 1 ? 0.001 : q; p.x = Math.cos(a) * end; p.y = AT.tail[1] + 0.012 - 0.135 * v; p.z = AT.tail[2] + 0.012 - 0.030 * Math.sin(v * 2.2) + Math.sin(a) * end; p.joint = TAIL; p.on = "tail"; p.u = v; p.v = u; }, { round: true });
  // --- The legs: long, thin, with knees; and small hooves in two halves.
  for (let l = 0; l < 4; l++) {
    const [a, b, c, d] = [0, 1, 2, 3].map((k) => spot(l, k as 0)), knee = Math.hypot(a[1] - b[1], a[2] - b[2]), shank = Math.hypot(b[1] - c[1], b[2] - c[2]), half = knee / (knee + shank), first = LEG + l * EACH, rows = l < 2 ? FORELEG : HINDLEG, lo = rows[0][0];
    n.lay(f(8, 4), f(9, 6), (u, v, p) => {
      const t = mix(lo, 1, v), low = t > half, k = low ? (t - half) / (1 - half) : t / half, from = low ? b : a, to = low ? c : b, ang = -Math.PI / 2 - u * TAU, w = Math.cos(ang), h = Math.sin(ang); read(rows, t, r); const dy = to[1] - from[1], dz = to[2] - from[2], len = Math.hypot(dy, dz);
      // (Round it: outside, front, inside, behind. Sand outside, cream inside.)
      const x = from[0] + (to[0] - from[0]) * k + (l % 2 ? -1 : 1) * (h * r[0] - 0.034 * smooth(0.05, lo, t)), side = w * r[1]; p.x = x; p.y = from[1] + dy * k + side * dz / len * -1; p.z = from[2] + dz * k + side * dy / len; const bends = 0.10; p.joint = first; p.next = smooth(half - bends, half + bends, t); p.on = "leg"; p.u = Math.max(0, t); p.v = u; p.shade = mix(0.72, 1, smooth(-0.1, 0.25, t));
    }, { round: true, flip: l % 2 === 0 });
    n.lay(f(6, 4), 3, (u, v, p) => { const ang = -Math.PI / 2 - u * TAU, w = Math.cos(ang), h = Math.sin(ang), k = Math.min(1, v * 1.5), q = [0.0115, 0.0125, 0.0145, 0.001][Math.round(v * 3)], z = q * (v > 0.5 && v < 1 ? 1.35 : 1.05); p.x = mix(c[0], d[0], k) + (l % 2 ? -1 : 1) * h * q; p.y = mix(c[1] + 0.006, 0.002, k); p.z = mix(c[2], d[2] - 0.010, k) + w * z; p.joint = first + 1; p.next = smooth(0.0, 0.34, v); p.on = v < 0.4 ? "leg" : "hoof"; p.u = v < 0.2 ? 1 : v < 0.4 ? 0 : v < 1 ? 0.6 : 1; if (p.on === "leg" && v > 0) p.on = "hoof"; p.v = u; }, { round: true, flip: l % 2 === 1 });
  }
  basket(n, fine); return n.geometry();
}
/** Woven, with a plaited rim, straw in it, and straps: four short ones to the hull, and two long ones on which it is let down (each as long as 1, to be drawn out). */
function basket(n: Net, fine: boolean): void {
  const nu = fine ? 20 : 12, wall = (off: number) => (u: number, v: number, p: Point): void => { const a = u * TAU, r = mix(1, FLARE, v) + 0.03 * Math.sin(v * Math.PI) - off; p.x = Math.cos(a) * WIDE * r; p.y = HIGH * v; p.z = Math.sin(a) * LONG * r; p.joint = BASKET; p.on = "wall"; p.u = u; p.v = 1 - v; };
  n.lay(nu, fine ? 3 : 1, (u, v, p) => { wall(0)(u, v, p); p.shade = 0.75 + 0.25 * v; }, { round: true, flip: true }); n.lay(nu, 1, (u, v, p) => { wall(0.05)(u, mix(0.3, 1, v), p); p.shade = 0.45 + 0.5 * v; }, { round: true });
  n.lay(fine ? 4 : 3, nu, (u, v, p) => { const a = v * TAU, b = u * TAU, q = 0.021, r = FLARE - 0.025; p.x = Math.cos(a) * (WIDE * r + Math.cos(b) * q); p.y = HIGH + Math.sin(b) * q; p.z = Math.sin(a) * (LONG * r + Math.cos(b) * q); p.joint = BASKET; p.on = "plait"; p.u = (v * nu) % 2 < 1 ? 0 : 1; p.v = u; });
  n.lay(fine ? 12 : 8, 2, (u, v, p, i, j) => { const a = u * TAU, r = 0.02 + 0.52 * j; p.x = Math.cos(a) * WIDE * r; p.y = STRAW + (j ? 0.018 * Math.sin(i * 4 + j) : 0); p.z = Math.sin(a) * LONG * r; p.joint = BASKET; p.on = "straw"; p.u = 0.5 + 0.48 * Math.cos(a) * v; p.v = 0.5 + 0.48 * Math.sin(a) * v; p.shade = 0.55 + 0.25 * (1 - v); });
  const strip = (joint: number, a: readonly number[], b: readonly number[], x: number, z: number): void => { for (const way of [1, -1]) n.lay(1, 1, (u, v, p) => { const w = (u - 0.5) * way; p.x = mix(a[0], b[0], v) + w * x + way * 0.003 * (z ? 1 : 0); p.y = mix(a[1], b[1], v) + (z ? 0 : way * 0.004); p.z = mix(a[2], b[2], v) + w * z; p.joint = joint; p.on = "plait"; p.u = 0.1 + 0.12 * u; p.v = v; p.shade = 0.9; }); };
  for (const x of [-1, 1]) for (const z of [-1, 1]) strip(BASKET, [x * WIDE * FLARE * 0.80, HIGH, z * LONG * FLARE * 0.62], [x * WIDE * 0.72, -0.1, z * LONG * 0.88], 0, 0.045);
  for (const k of [0, 1]) strip(STRAP + k, [0, 0, 0], [0, 0, 1], 0.035, 0);
}
