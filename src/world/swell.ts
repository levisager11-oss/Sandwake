// The wave that goes through the dunes when something very large swims under them: a back of sand with a steep brow and a long tail, and behind it two ridges that part, with a trough between. One formula, for the picture (in the sand's own shader) and for everything that stands or lands on
// the sand. Metres; no picture in here.

/** Where it is, which way it swims (like a heading) and how fast (m/s), how its way bends (1/m, to the right), and how high it stands (m; 0: there is none). */
export interface Swell { x: number; z: number; way: number; speed: number; bend: number; high: number }
/** The one there is. Whoever swims there sets it, once for every step of the flight. */
export const swell: Swell = { x: 0, z: 0, way: 0, speed: 0, bend: 0, high: 0 };
/** Nothing of it farther from it than this. */
export const REACH = 320;

/** Half its width; its brow, its tail; the wake: how far its ridges stand apart at first and how fast they part, how wide they are, how wide the trough; how high ridges and trough are, for each metre of the wave; and where the wake begins and ends. */
const WIDE = 22, BROW = 18, TAIL = 46, APART = 12, PARTS = 0.32, RIDGE = 7, TROUGH = 9, RISES = 0.17, SINKS = 0.11, WAKE = [10, 60, 150, 260] as const;
const bell = (x: number): number => Math.exp(-x * x), smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ask = (s: Swell, x: number, z: number): number => {
  const sn = Math.sin(s.way), cs = Math.cos(s.way), dx = x - s.x, dz = z - s.z, a = dx * sn - dz * cs, b0 = dx * cs + dz * sn;
  // (Behind it the way it came by is bent, and the wake lies along that.)
  const t = Math.max(-a, 0), b = b0 - s.bend * t * t * 0.5, back = bell(b / WIDE) * bell(a / (a > 0 ? BROW : TAIL)), fades = smooth(WAKE[0], WAKE[1], t) * (1 - smooth(WAKE[2], WAKE[3], t)), c = APART + PARTS * t;
  return s.high * (back + fades * (RISES * (bell((b - c) / RIDGE) + bell((b + c) / RIDGE)) - SINKS * bell(b / TROUGH)));
};
/** How much higher the sand stands there. */
export const swellAt = (x: number, z: number, s: Swell = swell): number => { if (s.high <= 0) return 0; const dx = x - s.x, dz = z - s.z; return dx * dx + dz * dz > REACH * REACH ? 0 : ask(s, x, z); };
/** How the sand slopes there because of it. */
export function slopeOf(x: number, z: number, out: { x: number; z: number }, s: Swell = swell): void { const e = 0.5; out.x = (swellAt(x + e, z, s) - swellAt(x - e, z, s)) / (2 * e); out.z = (swellAt(x, z + e, s) - swellAt(x, z - e, s)) / (2 * e); }
/** How fast the sand rises there (m/s): the wave goes on under it. */
const lean = { x: 0, z: 0 };
export function liftAt(x: number, z: number, s: Swell = swell): number { if (s.high <= 0 || s.speed === 0) return 0; const dx = x - s.x, dz = z - s.z; if (dx * dx + dz * dz > REACH * REACH) return 0; slopeOf(x, z, lean, s); return -s.speed * (lean.x * Math.sin(s.way) - lean.z * Math.cos(s.way)); }

const f = (v: number): string => v.toFixed(3);
/** The same for the graphics card, in the scene's own metres. `uSwellA`: where it is (xy), sine and cosine of its way; `uSwellB`: bend, height. */
export const SWELL_GLSL = /* glsl */`
uniform highp vec4 uSwellA; uniform highp vec2 uSwellB;
float bell(float x) { return exp(-x * x); }
float swellAt(float x, float z) {
  float dx = x - uSwellA.x, dz = z - uSwellA.y, a = dx * uSwellA.z - dz * uSwellA.w, b0 = dx * uSwellA.w + dz * uSwellA.z;
  float t = max(-a, 0.0), b = b0 - uSwellB.x * t * t * 0.5, back = bell(b / ${f(WIDE)}) * bell(a / (a > 0.0 ? ${f(BROW)} : ${f(TAIL)})), fades = smoothstep(${f(WAKE[0])}, ${f(WAKE[1])}, t) * (1.0 - smoothstep(${f(WAKE[2])}, ${f(WAKE[3])}, t)), c = ${f(APART)} + ${f(PARTS)} * t;
  return uSwellB.y * (back + fades * (${f(RISES)} * (bell((b - c) / ${f(RIDGE)}) + bell((b + c) / ${f(RIDGE)})) - ${f(SINKS)} * bell(b / ${f(TROUGH)})));
}
bool swells(vec2 p) { vec2 d = p - uSwellA.xy; return uSwellB.y > 0.0 && dot(d, d) < ${f(REACH * REACH)}; }
vec2 swellSlope(vec2 p) { return vec2(swellAt(p.x + 0.5, p.y) - swellAt(p.x - 0.5, p.y), swellAt(p.x, p.y + 0.5) - swellAt(p.x, p.y - 0.5)); }
`;
