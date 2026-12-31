// The wave that goes through the dunes when something very large swims under them: a back of sand with a steep brow and a long tail, and behind it two ridges that part, with a trough between. And two dents,
// for where it comes up and goes down: a dome that swells, a hollow with a rim round it that caves in again. One formula, for the picture (in the sand's own shader) and for everything that stands or lands on
// the sand. Metres; no picture in here.

/** A place where the sand is pushed up or has fallen in: along a line, so far to both sides of its middle and so wide; how deep it is (less than 0: how high it stands), and how high the rim round it. And for whoever stands on it: how fast it moves along its own line (m/s), how fast it deepens and its rim grows (m/s). */
export interface Dent { x: number; z: number; way: number; long: number; wide: number; deep: number; rim: number; goes: number; sinks: number; grows: number }
/** Where it is, which way it swims (like a heading) and how fast (m/s), how its way bends (1/m, to the right), how high it stands (m; 0: there is none), and how fast it rises (m/s). */
export interface Swell { x: number; z: number; way: number; speed: number; bend: number; high: number; rises: number; readonly dents: readonly [Dent, Dent] }
const noDent = (): Dent => ({ x: 0, z: 0, way: 0, long: 0, wide: 1, deep: 0, rim: 0, goes: 0, sinks: 0, grows: 0 });
export const newSwell = (): Swell => ({ x: 0, z: 0, way: 0, speed: 0, bend: 0, high: 0, rises: 0, dents: [noDent(), noDent()] });
/** The one there is. Whoever swims there sets it, once for every step of the flight. */
export const swell: Swell = newSwell();
/** Nothing of it farther from it than this; and nothing of a dent farther from its middle than that. */
export const REACH = 320, DENTED = 170;
/** The sand lies as the wind has left it. */
export function calmed(s: Swell = swell): void { s.high = s.speed = s.rises = 0; for (const d of s.dents) d.deep = d.rim = d.goes = d.sinks = d.grows = 0; }

/** Half its width; its brow, its tail; the wake: how far its ridges stand apart at first and how fast they part, how wide they are, how wide the trough; how high ridges and trough are, for each metre of the wave; and where the wake begins and ends. */
export const WIDE = 22, BROW = 18, TAIL = 46, APART = 12, PARTS = 0.32; const RIDGE = 7, TROUGH = 9, RISES = 0.17, SINKS = 0.11, WAKE = [10, 60, 150, 260] as const;
/** Its crest is no line drawn with a ruler: it wavers so far to the sides (m), and is so much higher and lower in places. */
const WAVERS = 2.4, UNEVEN = 0.07;
/** A rim lies so many widths off, and is so wide. */
const RIM = 1.80, THIN = 0.80;
/** No pit in the sand is round: its edge gives way here and there, and what has been thrown out lies in heaps. */
const SLUMPS = 0.12, HEAPED = 0.24;
const bell = (x: number): number => Math.exp(-x * x), smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const waved = (s: Swell, high: number, x: number, z: number): number => {
  const sn = Math.sin(s.way), cs = Math.cos(s.way), dx = x - s.x, dz = z - s.z, a = dx * sn - dz * cs, b0 = dx * cs + dz * sn;
  // (Behind it the way it came by is bent, and the wake lies along that.)
  const t = Math.max(-a, 0), b = b0 - s.bend * t * t * 0.5, back = bell((b + WAVERS * Math.sin(a * 0.093 + 0.7)) / WIDE) * bell(a / (a > 0 ? BROW : TAIL)) * (1 + UNEVEN * Math.sin(b * 0.33 + 1.3 * Math.sin(a * 0.19))), fades = smooth(WAKE[0], WAKE[1], t) * (1 - smooth(WAKE[2], WAKE[3], t)), c = APART + PARTS * t;
  return high * (back + fades * (RISES * (bell((b - c) / RIDGE) + bell((b + c) / RIDGE)) - SINKS * bell(b / TROUGH)));
};
const dented = (d: Dent, deep: number, rim: number, x: number, z: number): number => {
  const sn = Math.sin(d.way), cs = Math.cos(d.way), dx = x - d.x, dz = z - d.z, a0 = dx * sn - dz * cs, a = Math.max(Math.abs(a0) - d.long, 0), b = dx * cs + dz * sn, q = Math.sqrt(a * a + b * b) / d.wide * (1 + SLUMPS * Math.sin(a0 * 0.21 + 1.1 + 1.7 * Math.sin(b * 0.17)));
  return rim * (1 + HEAPED * Math.sin(a0 * 0.23 + 0.9) * Math.sin(b * 0.19 + 2.1)) * bell((q - RIM) / THIN) - deep * bell(q);
};
const far = (x: number, z: number, p: { x: number; z: number }, r: number): boolean => { const dx = x - p.x, dz = z - p.z; return dx * dx + dz * dz > r * r; };
/** How much higher the sand stands there. */
export const swellAt = (x: number, z: number, s: Swell = swell): number => {
  let y = s.high <= 0 || far(x, z, s, REACH) ? 0 : waved(s, s.high, x, z);
  for (const d of s.dents) if ((d.deep !== 0 || d.rim !== 0) && !far(x, z, d, DENTED)) y += dented(d, d.deep, d.rim, x, z);
  return y;
};
/** Whether there is anything of it at all. */
export const stirred = (s: Swell = swell): boolean => s.high > 0 || s.dents.some((d) => d.deep !== 0 || d.rim !== 0);
/** How the sand slopes there because of it. */
export function slopeOf(x: number, z: number, out: { x: number; z: number }, s: Swell = swell): void { const e = 0.5; out.x = (swellAt(x + e, z, s) - swellAt(x - e, z, s)) / (2 * e); out.z = (swellAt(x, z + e, s) - swellAt(x, z - e, s)) / (2 * e); }
/** How fast the sand rises there (m/s): the wave goes on under it, a dome swells, a hollow falls in. */
export function liftAt(x: number, z: number, s: Swell = swell): number {
  let v = 0; const e = 0.5;
  if (s.high > 0 && (s.speed !== 0 || s.rises !== 0) && !far(x, z, s, REACH)) { const sn = Math.sin(s.way) * e, cs = Math.cos(s.way) * e; v -= s.speed * (waved(s, s.high, x + sn, z - cs) - waved(s, s.high, x - sn, z + cs)) / (2 * e); if (s.rises !== 0) v += waved(s, s.rises, x, z); }
  for (const d of s.dents) if ((d.goes !== 0 || d.sinks !== 0 || d.grows !== 0) && !far(x, z, d, DENTED)) { v += dented(d, d.sinks, d.grows, x, z); if (d.goes !== 0) { const sn = Math.sin(d.way) * e, cs = Math.cos(d.way) * e; v -= d.goes * (dented(d, d.deep, d.rim, x + sn, z - cs) - dented(d, d.deep, d.rim, x - sn, z + cs)) / (2 * e); } }
  return v;
}

const f = (v: number): string => v.toFixed(3), f6 = (v: number): string => v.toFixed(6);
/** So many widths off nothing of a dent is left (less than a millimetre). And how steep a metre of the wave is at the most, and a metre of rim over a metre of width (tests/swell.test.ts looks for steeper places). */
const NOTHING = 4.9, STEEP_WAVE = 0.075, STEEP_RIM = 1.6;
/** The same for the graphics card, in the scene's own metres. `uSwellA`: where it is (xy), sine and cosine of its way; `uSwellB`: bend, height; of each dent `uDentA`: the same as of the wave, `uDentB`: how long, how wide, how deep, its rim. */
export const SWELL_GLSL = /* glsl */`
uniform highp vec4 uSwellA, uDentA[2], uDentB[2]; uniform highp vec2 uSwellB;
float bell(float x) { return exp(-x * x); }
float dentAt(float x, float z, vec4 A, vec4 B) {
  float dx = x - A.x, dz = z - A.y, a0 = dx * A.z - dz * A.w, a = max(abs(a0) - B.x, 0.0), b = dx * A.w + dz * A.z;
  if (a * a + b * b > ${f(NOTHING * NOTHING)} * B.y * B.y) return 0.0;
  float q = sqrt(a * a + b * b) / B.y * (1.0 + ${f(SLUMPS)} * sin(a0 * 0.21 + 1.1 + 1.7 * sin(b * 0.17)));
  return B.w * (1.0 + ${f(HEAPED)} * sin(a0 * 0.23 + 0.9) * sin(b * 0.19 + 2.1)) * bell((q - ${f(RIM)}) / ${f(THIN)}) - B.z * bell(q);
}
float waveAt(float x, float z) {
  float dx = x - uSwellA.x, dz = z - uSwellA.y, a = dx * uSwellA.z - dz * uSwellA.w, b0 = dx * uSwellA.w + dz * uSwellA.z, t = max(-a, 0.0), b = b0 - uSwellB.x * t * t * 0.5;
  if (a > ${f(3.3 * BROW)} || abs(b) > ${f(3.3 * WIDE)} + 0.18 * t) return 0.0;
  float back = bell((b + ${f(WAVERS)} * sin(a * 0.093 + 0.7)) / ${f(WIDE)}) * bell(a / (a > 0.0 ? ${f(BROW)} : ${f(TAIL)})) * (1.0 + ${f(UNEVEN)} * sin(b * 0.33 + 1.3 * sin(a * 0.19))), fades = smoothstep(${f(WAKE[0])}, ${f(WAKE[1])}, t) * (1.0 - smoothstep(${f(WAKE[2])}, ${f(WAKE[3])}, t)), c = ${f(APART)} + ${f(PARTS)} * t;
  return uSwellB.y * (back + fades * (${f(RISES)} * (bell((b - c) / ${f(RIDGE)}) + bell((b + c) / ${f(RIDGE)})) - ${f(SINKS)} * bell(b / ${f(TROUGH)})));
}
float swellAt(float x, float z) {
  float y = uSwellB.y > 0.0 ? waveAt(x, z) : 0.0;
  if (uDentB[0].z != 0.0 || uDentB[0].w != 0.0) y += dentAt(x, z, uDentA[0], uDentB[0]);
  if (uDentB[1].z != 0.0 || uDentB[1].w != 0.0) y += dentAt(x, z, uDentA[1], uDentB[1]);
  return y;
}
// How it slopes there, worked out in one go: every point of the sand near the whale asks for it, and four heights for one slope were half of what that sand cost.
vec2 dentSlope(float x, float z, vec4 A, vec4 B) {
  float dx = x - A.x, dz = z - A.y, a0 = dx * A.z - dz * A.w, a = max(abs(a0) - B.x, 0.0), b = dx * A.w + dz * A.z;
  if (a * a + b * b > ${f(NOTHING * NOTHING)} * B.y * B.y) return vec2(0.0, 0.0);
  float r = sqrt(a * a + b * b), away = 1.0 / max(r, 0.001), at = a0 * 0.21 + 1.1 + 1.7 * sin(b * 0.17), wide = 1.0 + ${f(SLUMPS)} * sin(at), gives = r * ${f(SLUMPS)} * cos(at);
  float q = r / B.y * wide, qa = ((a0 < 0.0 ? -a : a) * away * wide + gives * 0.21) / B.y, qb = (b * away * wide + gives * 0.289 * cos(b * 0.17)) / B.y;
  float u = a0 * 0.23 + 0.9, v = b * 0.19 + 2.1, heaps = 1.0 + ${f(HEAPED)} * sin(u) * sin(v), g = (q - ${f(RIM)}) / ${f(THIN)}, rim = B.w * bell(g), pit = 2.0 * B.z * q * bell(q) - ${f(2 / THIN)} * g * heaps * rim;
  float sa = pit * qa + rim * ${f(HEAPED * 0.23)} * cos(u) * sin(v), sb = pit * qb + rim * ${f(HEAPED * 0.19)} * sin(u) * cos(v);
  return vec2(sa * A.z + sb * A.w, sb * A.z - sa * A.w);
}
vec2 waveSlope(float x, float z) {
  float dx = x - uSwellA.x, dz = z - uSwellA.y, a = dx * uSwellA.z - dz * uSwellA.w, b0 = dx * uSwellA.w + dz * uSwellA.z, t = max(-a, 0.0), b = b0 - uSwellB.x * t * t * 0.5, bt = uSwellB.x * t;
  if (a > ${f(3.3 * BROW)} || abs(b) > ${f(3.3 * WIDE)} + 0.18 * t) return vec2(0.0, 0.0);
  float l = a > 0.0 ? ${f6(1 / BROW)} : ${f6(1 / TAIL)}, u = (b + ${f(WAVERS)} * sin(a * 0.093 + 0.7)) / ${f(WIDE)}, ua = (bt + ${f6(WAVERS * 0.093)} * cos(a * 0.093 + 0.7)) / ${f(WIDE)}, p = b * 0.33 + 1.3 * sin(a * 0.19), n = 1.0 + ${f(UNEVEN)} * sin(p), m = ${f(UNEVEN)} * cos(p), e = bell(u) * bell(a * l);
  float sa = e * (m * (0.33 * bt + 0.247 * cos(a * 0.19)) - 2.0 * n * (u * ua + a * l * l)), sb = e * (m * 0.33 - ${f6(2 / WIDE)} * n * u);
  if (t > ${f(WAKE[0])}) {
    float c = ${f(APART)} + ${f(PARTS)} * t, r1 = (b - c) / ${f(RIDGE)}, r2 = (b + c) / ${f(RIDGE)}, r3 = b / ${f(TROUGH)}, e1 = ${f(RISES)} * bell(r1), e2 = ${f(RISES)} * bell(r2), e3 = ${f(SINKS)} * bell(r3), k1 = ${f6(2 / RIDGE)} * r1 * e1, k2 = ${f6(2 / RIDGE)} * r2 * e2, k3 = ${f6(2 / TROUGH)} * r3 * e3;
    float i = clamp((t - ${f(WAKE[0])}) / ${f(WAKE[1] - WAKE[0])}, 0.0, 1.0), o = clamp((t - ${f(WAKE[2])}) / ${f(WAKE[3] - WAKE[2])}, 0.0, 1.0), si = i * i * (3.0 - 2.0 * i), so = 1.0 - o * o * (3.0 - 2.0 * o), fades = si * so, slower = 6.0 * i * (1.0 - i) / ${f(WAKE[1] - WAKE[0])} * so - 6.0 * o * (1.0 - o) / ${f(WAKE[3] - WAKE[2])} * si;
    sa += fades * (k3 * bt - k1 * (bt + ${f(PARTS)}) - k2 * (bt - ${f(PARTS)})) - slower * (e1 + e2 - e3); sb += fades * (k3 - k1 - k2);
  }
  return vec2(uSwellB.y * (sa * uSwellA.z + sb * uSwellA.w), uSwellB.y * (sb * uSwellA.z - sa * uSwellA.w));
}
// How steep all of it can be at the most: where the sun stands higher than that nothing of it throws a shadow.
float steepest() { return uSwellB.y * ${f(STEEP_WAVE)} + (abs(uDentB[0].z) + ${f(STEEP_RIM)} * uDentB[0].w) / max(uDentB[0].y, 1.0) + (abs(uDentB[1].z) + ${f(STEEP_RIM)} * uDentB[1].w) / max(uDentB[1].y, 1.0); }
bool swells(vec2 p) { vec2 d = p - uSwellA.xy, e = p - uDentA[0].xy, g = p - uDentA[1].xy; return uSwellB.y > 0.0 && dot(d, d) < ${f(REACH * REACH)} || uDentB[0].z * uDentB[0].z + uDentB[0].w > 0.0 && dot(e, e) < ${f(DENTED * DENTED)} || uDentB[1].z * uDentB[1].z + uDentB[1].w > 0.0 && dot(g, g) < ${f(DENTED * DENTED)}; }
vec2 swellSlope(vec2 p) {
  vec2 s = uSwellB.y > 0.0 ? waveSlope(p.x, p.y) : vec2(0.0);
  if (uDentB[0].z != 0.0 || uDentB[0].w != 0.0) s += dentSlope(p.x, p.y, uDentA[0], uDentB[0]);
  if (uDentB[1].z != 0.0 || uDentB[1].w != 0.0) s += dentSlope(p.x, p.y, uDentA[1], uDentB[1]);
  return s;
}
`;
