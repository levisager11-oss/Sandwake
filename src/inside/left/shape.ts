// The abandoned haven: what its form, its picture and what works in it all have to know. It is the hall of the dunes once more (dunes/hall.ts), and sand has come in: through a break in the dome, down the stair, in at the gate.
// `sand` tells how high it lies. It stands here twice, for whoever walks on it and for the graphics card, which strews it over the floor where it runs out: both have to be the same (tests/left-inside.test.ts asks).
import { GALLERY, HALL, STAIR } from "../dunes/hall";
import { clamp, mix, smooth, type P3 } from "../form";

export const D = Math.PI / 180, BAY = (GALLERY.to - GALLERY.from) / GALLERY.bays;
/** The three doors under the gallery, as angles. */
export const DOORS = [2, 5, 8].map((k) => GALLERY.from + BAY * (k + 0.5));
/** Where the dome has broken in; and the heap that has run in there and still grows, against the pillar below: its top, how steep it is, how far it reaches. */
const HA = GALLERY.from + BAY * 7;
export const HEAP = { x: 9.0 * Math.sin(HA), z: 9.0 * Math.cos(HA), a: HA, k: 0.74, r: 5.0 } as const;
/** The daylight that falls in there: from the middle of the break down to the middle of its spot on the sand, and how wide it is at either end (m). */
const TOP: P3 = [9.15 * Math.sin(HA), 14.76, 9.15 * Math.cos(HA)], SPOT: P3 = [-5.55, 2.62, -5.05], UP: P3 = [TOP[0] - SPOT[0], TOP[1] - SPOT[1], TOP[2] - SPOT[2]], LONG = Math.hypot(...UP);
export const SHAFT = { top: TOP, spot: SPOT, up: [UP[0] / LONG, UP[1] / LONG, UP[2] / LONG] as P3, long: LONG, r0: 1.22, r1: 0.86 } as const;
/** The bell hangs where the wheel stood: how high its axle lies, how far below it are its mouth and its shoulder, how wide its mouth is; the wheel with the rope on the end of the axle. */
export const BELL = { y: 4.22, mouth: 2.10, top: 0.30, r: 0.92, posts: 3.92, /** Where the rope hangs down: x, how far before the axle, and how low. */ rope: 4.40, wheel: 0.62, low: 0.86 } as const;

/** Long swells and small ones, -1 to 1. */
export const swell = (x: number, z: number): number => Math.sin(x * 0.9 + 1.3 * Math.sin(z * 0.7 + 0.5)) * Math.cos(z * 0.8 + 1.1 * Math.sin(x * 0.6 + 2.0));
export const chop = (x: number, z: number): number => Math.sin(x * 2.3 + 0.9 * Math.sin(z * 1.9) + 1.0) * Math.sin(z * 2.6 + 0.8 * Math.sin(x * 2.1 + 0.4));
/** Nothing below 0, and round there. */
const soft = (v: number, w: number): number => w * Math.log(1.0 + Math.exp(v / w));
/** How high the sand lies on the floor of the hall; below 0 where one still sees its slabs. */
export function sand(x: number, z: number): number {
  const s = swell(x, z), q = chop(x, z), r = Math.sqrt(x * x + z * z); let h = 0.040 + 0.075 * s + 0.020 * q;
  // It gathers along the wall and round the well; the great heap; what has blown in at the gate; what has come down the stair.
  h += (0.17 + 0.10 * s) * Math.exp((Math.min(r, 12.7) - 12.7) * 2.4) + (0.10 + 0.08 * s) * Math.exp((3.55 - r) * 3.2);
  h += HEAP.k * soft(HEAP.r + 0.10 * s + 0.03 * q - Math.sqrt((x - HEAP.x) ** 2 + (z - HEAP.z) ** 2 + 0.30), 0.32);
  h += 0.36 * Math.exp(-x * x * 0.22 - (z - 15.4) ** 2 * 0.10) + 0.50 * Math.exp(-((x - 2.5) ** 2 + (z - 11.5) ** 2) * 0.55);
  // Before the doors there is little: there is always a breath of air.
  for (const a of DOORS) { const c = Math.cos(a), n = Math.sin(a), along = x * n + z * c, across = Math.abs(x * c - z * n); h = mix(h, Math.min(h, 0.05 + 0.03 * q), smooth(2.6, 1.0, across) * smooth(8.0, 9.6, along)); h -= 0.17 * smooth(1.25, 0.90, across) * smooth(11.7, 12.5, along); }
  return h;
}
const f = (v: number): string => v.toFixed(5);
export const SAND_GLSL = /* glsl */`
float swell(float x, float z) { return sin(x * 0.9 + 1.3 * sin(z * 0.7 + 0.5)) * cos(z * 0.8 + 1.1 * sin(x * 0.6 + 2.0)); }
float chop(float x, float z) { return sin(x * 2.3 + 0.9 * sin(z * 1.9) + 1.0) * sin(z * 2.6 + 0.8 * sin(x * 2.1 + 0.4)); }
float soft_(float v, float w) { return w * log(1.0 + exp(min(v / w, 40.0))); }
float ramp_(float a, float b, float v) { float t = clamp((v - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
float door_(float h, float q, float x, float z, float n, float c) { float along = x * n + z * c, across = abs(x * c - z * n); h = mix(h, min(h, 0.05 + 0.03 * q), ramp_(2.6, 1.0, across) * ramp_(8.0, 9.6, along)); return h - 0.17 * ramp_(1.25, 0.90, across) * ramp_(11.7, 12.5, along); }
float sand(float x, float z) {
  float s = swell(x, z), q = chop(x, z), r = sqrt(x * x + z * z), h = 0.040 + 0.075 * s + 0.020 * q, hx = x - ${f(HEAP.x)}, hz = z - ${f(HEAP.z)}, gx = x - 2.5, gz = z - 11.5, wz = z - 15.4;
  h += (0.17 + 0.10 * s) * exp((min(r, 12.7) - 12.7) * 2.4) + (0.10 + 0.08 * s) * exp((3.55 - r) * 3.2);
  h += ${f(HEAP.k)} * soft_(${f(HEAP.r)} + 0.10 * s + 0.03 * q - sqrt(hx * hx + hz * hz + 0.30), 0.32);
  h += 0.36 * exp(-x * x * 0.22 - wz * wz * 0.10) + 0.50 * exp(-(gx * gx + gz * gz) * 0.55);
  ${DOORS.map((a) => `h = door_(h, q, x, z, ${f(Math.sin(a))}, ${f(Math.cos(a))});`).join(" ")}
  return h;
}
`;
/** What lies on the stair, over the line on which one walks up it: deep along the wall, nothing at its open side; and up on the gallery, over its floor. `a`, `r`: round the middle. */
export function onStair(a: number, r: number): number { const x = Math.sin(a) * r, z = Math.cos(a) * r, t = clamp((a - STAIR.from) / (STAIR.to - STAIR.from), 0, 1); return -0.10 + (0.50 + 0.10 * swell(x, z)) * smooth(10.95, 12.3, r + 0.35 * chop(x * 0.6, z * 0.6)) + 0.10 * smooth(0.7, 1, t); }
export function aloft(a: number, r: number): number {
  const x = Math.sin(a) * r, z = Math.cos(a) * r, s = swell(x, z), hx = 10.35 * Math.sin(HA), hz = 10.35 * Math.cos(HA);
  return -0.05 + 0.03 * s + 0.74 * soft(1.75 + 0.2 * s - Math.sqrt((x - hx) ** 2 + (z - hz) ** 2 + 0.2), 0.25) + 0.42 * Math.exp(-(((a - STAIR.to) * r / 1.5) ** 2) - ((r - 12.5) / 1.1) ** 2);
}
/** The drift before the door to the hidden room, in the space of that door (x to its right as one comes, z outwards from the middle of the hall): it fills the arch up to its tip. The bell makes it run like water; `gone`: 0 it stands, 1 all of it has run out. */
export const DRIFT = { x: 4.4, z0: 7.4, z1: 13.95, top: 13.0 } as const;
export function drift(x: number, z: number, gone: number): number {
  const k = mix(0.76, 0.055, gone), r = mix(4.05, 6.2, gone), d = Math.sqrt(x * x * 0.85 + (z - DRIFT.top) ** 2 + 0.10); return k * soft(r - d + 0.16 * Math.sin(x * 2.1 + z * 0.7) * Math.sin(z * 1.7 + 0.6), mix(0.22, 0.5, gone)) - 0.02 - 0.34 * smooth(13.45, 13.95, z);
}
export const DRIFT_GLSL = /* glsl */`
float soft_(float v, float w) { return w * log(1.0 + exp(min(v / w, 40.0))); }
float drift(float x, float z, float gone) { float k = mix(0.76, 0.055, gone), r = mix(4.05, 6.2, gone), t = z - ${f(DRIFT.top)}, d = sqrt(x * x * 0.85 + t * t + 0.10); return k * soft_(r - d + 0.16 * sin(x * 2.1 + z * 0.7) * sin(z * 1.7 + 0.6), mix(0.22, 0.5, gone)) - 0.02 - 0.34 * smoothstep(13.45, 13.95, z); }
`;
/** One foot of whoever has come in here before: where, which way, which foot. */
export interface Print { x: number; z: number; yaw: number; left: boolean }
/** Smoothly through these points, a foot every 0.7 m. */
export function steps(points: readonly (readonly [number, number])[], stride = 0.70): Print[] {
  const n = points.length - 1, at = (t: number): [number, number] => { const k = clamp(t, 0, 0.99999) * n, i = Math.floor(k), g = k - i, p = (j: number): readonly [number, number] => points[clamp(j, 0, n)], one = (c: 0 | 1): number => { const a = p(i - 1)[c], b = p(i)[c], d = p(i + 1)[c], e = p(i + 2)[c]; return 0.5 * (2 * b + (d - a) * g + (2 * a - 5 * b + 4 * d - e) * g * g + (3 * b - a - 3 * d + e) * g ** 3); }; return [one(0), one(1)]; };
  const out: Print[] = []; let [x, z] = at(0), long = 0; for (let i = 1; i <= n * 60; i++) { const [px, pz] = at(i / (n * 60)), d = Math.hypot(px - x, pz - z); long += d; if (long >= stride) { long -= stride; const yaw = Math.atan2(px - x, -(pz - z)), left = out.length % 2 === 0, e = (left ? -1 : 1) * 0.095; out.push({ x: px + Math.cos(yaw) * e, z: pz + Math.sin(yaw) * e, yaw: yaw + (left ? -0.10 : 0.10) + 0.05 * Math.sin(i), left }); } x = px; z = pz; } return out;
}
/** The way they took: from the gate round the well to the door, and nobody has come back. `j`: which door it is. */
export function trailTo(j: number): Print[] {
  const P = (d: number, r: number): [number, number] => [Math.sin(d * D) * r, Math.cos(d * D) * r], a = DOORS[j] / D;
  const over = j === 2 ? [P(1, 14.6), P(1, 11.2), P(-14, 8.4), P(-42, 7.0), P(-66, 7.6), P(a - 360, 9.2), P(a - 360, 10.9)] : j === 0 ? [P(1, 14.6), P(2, 11.2), P(14, 8.6), P(44, 6.9), P(80, 6.9), P(104, 7.9), P(a, 9.4), P(a, 10.9)] : [P(1, 14.6), P(2, 11.2), P(14, 8.4), P(44, 6.6), P(85, 6.3), P(125, 6.5), P(160, 7.2), P(182, 8.3), P(a - 1, 9.4), P(a, 10.9)];
  return steps(over);
}
export { GALLERY, HALL, STAIR };
