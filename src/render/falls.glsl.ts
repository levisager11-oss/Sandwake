// The waterfalls of src/world/falls-site.ts once more, for the graphics card: the ground they change. Change both together.
import { Vector4 } from "three";
import { BEHIND, BROOK, ENDS, FACE, fallAhead, fallIn, FALLS, FAR, FLANK, LEDGE, LEVEL, POOL, STEEP, WIDEST } from "../world/falls-site";
import { FLOOR, GORGES, SHELF } from "../world/lands";

/** So many squares each way with one of them at most are told at once: as many as the widest ring but one can touch. In that one (its points lie farther apart than this, m) nobody could make them out. */
const SIDE = 9, COARSEST = 64;
/** For each square: where it is, and how it is turned (cosine, sine; twice as long if everything lies there as in a mirror). And which square is the first. */
export const fallsUniforms = { uFallAt: { value: new Float32Array(SIDE * SIDE * 4) }, uFallFrom: { value: new Int32Array(2) } };
let told = "";
/** Says which of them lie in a piece of the ground whose points are `point` metres apart, or so near to it that it asks for them. */
export function tellFalls(x0: number, z0: number, x1: number, z1: number, point: number): void {
  const { uFallAt: { value: at }, uFallFrom: { value: from } } = fallsUniforms;
  const a = Math.floor((x0 - 8 * point) / FALLS), b = Math.floor((z0 - 8 * point) / FALLS), c = Math.floor((x1 + 8 * point) / FALLS), d = Math.floor((z1 + 8 * point) / FALLS), key = point > COARSEST ? "" : a + "," + b + "," + c + "," + d;
  if (key && key === told) return;
  told = key; at.fill(1e9); from[0] = key ? a : 1 << 20; from[1] = b;
  if (key) for (let i = a; i <= c && i < a + SIDE; i++) for (let j = b; j <= d && j < b + SIDE; j++) { const f = fallIn(i, j), k = ((j - b) * SIDE + i - a) * 4, long = f && f.side < 0 ? 2 : 1; if (f) { at[k] = f.x; at[k + 1] = f.z; at[k + 2] = f.c * long; at[k + 3] = f.s * long; } }
}
/** So far from the eye the widest ring that knows them reaches, and a square more, so that all are known before any ring asks (m). */
const REACH = 4 * FALLS + FALLS;
const known = new Set<string>(); let work: ReturnType<typeof fallAhead> | null = null, doing = "", rest = "";
/** Finds those that will be asked for before long, in small steps: so many milliseconds at most. */
export function foresee(x: number, z: number, ms: number): void {
  const a = Math.floor(x / FALLS), b = Math.floor(z / FALLS), here = a + "," + b;
  if (rest === here) return;
  const until = performance.now() + ms;
  while (performance.now() < until) {
    if (!work) {
      let least = Infinity; doing = "";
      const n = Math.ceil(REACH / FALLS);
      for (let i = a - n; i <= a + n; i++) for (let j = b - n; j <= b + n; j++) { const d = Math.max(Math.abs(i - a), Math.abs(j - b)); if (d < least && !known.has(i + "," + j)) { least = d; doing = i + "," + j; work = fallAhead(i, j); } }
      if (!work) { rest = here; if (known.size > 500) known.clear(); return; }
    }
    if (work.next().done) { known.add(doing); work = null; }
  }
}
const f = (v: number): string => v.toFixed(6);
/** Where the middle of the brook runs, as `brookAt`. */
const brook = (z: string): string => `(9.0 * sin((${z} + 6.0) / 41.0) * smoothstep(-6.0, 60.0, ${z}) + 3.2 * sin((${z} + 6.0) / 13.7) * smoothstep(0.0, 40.0, ${z}))`;
/** The same for a place `q` in the space of a fall. */
export const BROOK_GLSL = brook("q.z");
/** The edges of the common walls, as shares of the way through them. */
const EDGES = `vec4(0.0, ${f(SHELF[0])}, ${f(SHELF[1])}, 1.0)`;
/** Needs `noise` and what is asked of a land (ASKED_GLSL in lands.glsl.ts). First `fallAt` for a place. The foot of the fall's wall and its rim are the fourth and the fifth that `gPick` can mean:
 * each for itself and measured in metres, for a face only nine metres thick is lost between the points of a wide net, but the way to its edge is as long from wherever one looks. */
export const FALLS_GLSL = /* glsl */`
uniform vec4 uFallAt[${SIDE * SIDE}]; uniform ivec2 uFallFrom;
// Where the place lies in the space of the fall of its square (xy), how far behind the foot of its wall (z) and how far through it, from its foot (0) to its rim (1). Far away from all of them x is 1e4.
// And how far behind the foot and the rim of it (m), face and flanks alike.
vec4 gFall = vec4(1e4); vec2 gEdges = vec2(-1e4);
float fallThick(float ax) { return 9.0 + 9.0 * smoothstep(16.0, 42.0, ax); }
void fallAt(vec2 w) {
  gFall = vec4(1e4);
  ivec2 c = ivec2(floor(w / ${FALLS.toFixed(1)})) - uFallFrom;
  if (c.x < 0 || c.y < 0 || c.x >= ${SIDE} || c.y >= ${SIDE}) return;
  vec4 at = uFallAt[c.y * ${SIDE} + c.x]; vec2 d = w - at.xy;
  if (dot(d, d) >= ${f(FAR * FAR)}) return;
  float side = 1.0; if (dot(at.zw, at.zw) > 2.0) { at.zw *= 0.5; side = -1.0; }
  vec2 p = vec2(dot(d, at.zw) * side, at.z * d.y - at.w * d.x); float ax = abs(p.x), bent = 4.2 * noise(w / 27.0, 491u) + 1.5 * noise(w / 9.3, 492u);
  float s = p.y - ${f(FACE)} + 10.0 * smoothstep(8.0, 40.0, ax) + smoothstep(17.0, 34.0, ax) * bent;
  float thick = fallThick(ax), a = s / thick, b = ax > ${f(WIDEST + 60)} ? -9.0 : (${f(FLANK.x)} + ${f(FLANK.slant)} * (min(p.y, ${f(FLANK.until)}) - ${f(FLANK.z)}) - ax + 0.5 * bent + 9.0 * noise(w / 67.0, 499u)) / ${f(FLANK.thick)}, k = max(0.0, 1.0 - abs(a - b) / ${f(FLANK.round)});
  k *= k * ${f(FLANK.round / 4)};
  gFall = vec4(p, s, min(a, b) - k); gEdges = min(vec2(s, s - thick), (b - vec2(0.0, 1.0)) * ${f(FLANK.thick / Math.hypot(1, FLANK.slant))}) - k * thick;
}
// How much of its benches the plateau has there.
float fallRough() { return gFall.x > 9e3 ? 1.0 : smoothstep(${f(LEVEL.from)}, ${f(LEVEL.to)}, length(vec2(gFall.x, gFall.y - clamp(gFall.y, 0.0, ${f(LEVEL.long)})))); }
// Whether its wall has the edge that is nearest (3: its foot, 4: its rim), and not one of the two gorges (-1; one, two: how far a place lies from the middle of each).
int fallNearest(float one, float two) {
  float away = min(one, two), ax = abs(gFall.x);
  if (gFall.x > 9e3 || away > 2.05 || gFall.y > ${f(BEHIND)}) return -1;
  // (On top of it there is nothing but its rim. Its foot is no edge where it has come up high in the common wall.)
  if (gFall.w > 1.0) return 4;
  float low = away < 1.15 ? abs(gEdges.x) : 1e9, mine = min(low, abs(gEdges.y));
  vec4 a = abs(${EDGES} - (one - 1.0)) * ${f(GORGES[0].wall)}, b = abs(${EDGES} - (two - 1.0)) * ${f(GORGES[1].wall)}; a = min(a, b);
  return ax > ${f(STEEP + 14)} && mine > min(min(a.x, a.y), min(a.z, a.w)) ? -1 : mine < low ? 4 : 3;
}
// What a gorge has of edges beside it: only the rim, where a flank already stands higher than the shelf; and in a net so wide that a single point in the corner would go down to the shelf while all round it go up to the rims.
void fallLeaves(inout vec4 lines) { if (gFall.x > 9e3 || gFall.w > 1.0) return; if (gFall.w > 0.45) lines.xyz = vec3(1e9); else if (gPoint > 20.0 && gFall.w > -2.0) lines.yz = vec2(1e9); }
float poolFar(vec2 p) {
  p.y = (p.y - ${f(POOL.z)}) * 1.12; float r = length(p) + 1e-3; p /= r; vec2 q = p * p;
  return r - ${f(POOL.r)} - 1.3 * (0.54 * p.x * (3.0 - 4.0 * q.x) + 0.84 * p.y * (4.0 * q.y - 3.0)) - 0.8 * p.x * (5.0 - q.x * (20.0 - 16.0 * q.x));
}
float falls(float h, float top, vec2 w) {
  if (gFall.x > 9e3) return h;
  float x = gFall.x, z = gFall.y, ax = abs(x), s = gFall.z, u = clamp(min(gFall.w, (${f(BEHIND)} - z) / ${f(FLANK.thick)}), 0.0, 1.0);
  if (ax < ${f(WIDEST)} && z < ${f(BEHIND)} && z > -116.0) {
    float low = ${f(FLOOR + LEDGE)} + 0.4 * noise(w / 17.0, 493u) + 4.5 * smoothstep(-15.0, 1.0, s) * smoothstep(17.0, 33.0, ax) - 0.7 * (1.0 - smoothstep(15.0, 20.0, ax)) * smoothstep(-19.0, -16.0, z);
    low = min(min(low, h), ${f(FLOOR)} + 0.40 * max(0.0, poolFar(gFall.xy)));
    if (z < ${f(POOL.z)} && z > -114.0) low = min(low, ${f(FLOOR)} + 0.42 * max(0.0, abs(x + 5.5 * sin((z - ${f(POOL.z)}) / 17.0) * (1.0 - smoothstep(-50.0, -24.0, z))) - 2.4 - 0.7 * sin(z / 5.3)));
    float gone = (1.0 - smoothstep(${f(STEEP)}, ${f(ENDS)}, ax)) * (1.0 - clamp(s / fallThick(ax), 0.0, 1.0)) * smoothstep(-116.0, -98.0, z);
    h = max(h + (low - h) * gone, low + (top - low) * (u + 0.075 * sin(u * 18.849555921538759) * (1.0 - u * u)));
  }
  if (z > ${f(FACE)} && z < ${f(BROOK + 20)}) {
    // (Its bed is too narrow for a net whose points lie far apart.)
    h -= 2.5 * small_() * (1.0 - smoothstep(${f(BROOK - 70)}, ${f(BROOK + 12)}, z)) * (1.0 - smoothstep(1.7, 5.4 + 1.2 * noise(w / 11.0, 494u), abs(x - ${brook("z")})));
  }
  return h;
}
`;

/** The fall one is near to, for everything that is drawn round it: its zero in the scene, and 1 if there is one; how it is turned (cosine, sine), whether it lies there as in a mirror (1 or -1), and
 * whether one looks into the cave (then the common wall is left out before it); from which height on the sun reaches it (in the middle, and more for each metre to the left), how soft that edge is, and how high the wall is as a share of 207 m. */
export const fallHere = { uFallHere: { value: new Vector4(0, 0, 0, 0) }, uFallWay: { value: new Vector4(1, 0, 1, 0) }, uFallSun: { value: new Vector4(-1e4, 0, 1, 1) } };

/** The common wall round a fall: for the canyon's ground (canyon.glsl.ts), and the light on it for whatever else stands there. */
export const FALL_WALL_GLSL = /* glsl */`
uniform vec4 uFallHere, uFallWay, uFallSun;
// Where a place in the scene lies in the space of the fall, and how high over its ledge (y).
vec3 byFall(vec3 p) { vec3 d = p - uFallHere.xyz; return vec3(dot(d.xz, uFallWay.xy) * uFallWay.z, d.y, uFallWay.x * d.z - uFallWay.y * d.x); }
// Which way that wall faces there, taken as a whole: on one as steep as this every small bend would turn a whole stripe of it away from the light. Nothing beside it.
// (And never as much along the one axis of the world as along the other: there the skins on it, which are laid on from one of the two sides, would change with every bend.)
vec3 fallFaces(vec3 q) {
  float ax = abs(q.x), in_ = (${f(FLANK.x)} + ${f(FLANK.slant)} * (min(q.z, ${f(FLANK.until)}) - ${f(FLANK.z)}) - ax) / ${f(FLANK.thick)} - q.y / (207.0 * uFallSun.w);
  vec2 o = mix(vec2(0.0, -1.0), vec2(q.x < 0.0 ? -${f(1 / Math.hypot(1, FLANK.slant))} : ${f(1 / Math.hypot(1, FLANK.slant))}, -${f(FLANK.slant / Math.hypot(1, FLANK.slant))}), step(${f(STEEP)}, ax)) * (ax < ${f(STEEP)} ? 1.0 : 1.0 - smoothstep(0.35, 0.60, abs(in_)));
  vec3 n = vec3(uFallWay.x * o.x * uFallWay.z - uFallWay.y * o.y, 0.12 * length(o), uFallWay.y * o.x * uFallWay.z + uFallWay.x * o.y);
  float tie = abs(n.x) - abs(n.z); if (abs(tie) < 0.25) { float more = (tie < 0.0 ? -1.0 : 1.0) * (0.25 - abs(tie)) * 0.5; n.xz += sign(n.xz) * vec2(more, -more) * length(o); }
  return n;
}
// The edge of the light on a wall as steep as this: straight, not in teeth (the net knows one height for each place only).
float fallSun(vec3 q) { return smoothstep(-uFallSun.z, uFallSun.z, q.y + uFallHere.y - uFallSun.x - uFallSun.y * q.x); }
// How much grows at a height of it: most in the spray at its foot, then on each of its ledges, whence it hangs down in tongues; and never where the water itself runs.
float grows(vec3 q, float tuft, float tongue) {
  float side = abs(q.x), near = smoothstep(88.0, 26.0, side), foot = smoothstep(34.0, 4.0, q.y + 0.35 * side) * smoothstep(58.0, 22.0, length(vec2(q.x, q.z + 16.0)));
  float long_ = 5.0 + 60.0 * max(tongue - 0.36, 0.0); vec3 off = vec3(50.0, 116.0, 178.0) * uFallSun.w - q.y + (tuft - 0.5) * 5.0, hang = smoothstep(vec3(-1.5), vec3(1.0), off) * (1.0 - smoothstep(vec3(0.35 * long_), vec3(long_), off));
  float rim = smoothstep(-26.0, -6.0, q.y - 212.0 * uFallSun.w + (tongue - 0.5) * 34.0) * near;
  return clamp((max(foot * mix(1.02, 0.62 + 0.55 * (tongue - 0.4), smoothstep(2.0, 6.0, q.y)), max(max(hang.x, hang.y), max(hang.z, rim)) * near * 1.05) - 0.62 + (tuft - 0.5) * 2.3 + (tongue - 0.5) * 0.7) * 2.3, 0.0, 1.0);
}
`;
