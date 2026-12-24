// The cloud itself: how thick the dust is at a place, and how light gets through it. Everything here
// happens in the storm's own space: metres along the wall (from the eye), height, metres ahead.
import { CROWN, LOOSE, WIDE } from "./front";

/** How thick the dust is where it is thickest (per metre): one sees about thirty metres. */
export const THICK = 1 / 30;
/** Mean of each channel of the volume, as measured: what stands out of the wall and what is missing are equal. */
export const MEAN = [0.629, 0.572, 0.572] as const;
/** How far the large, middle and small lumps stand out (m): near the sand, and high up. */
export const STAND = { low: [40, 24, 10], high: [240, 135, 52], from: LOOSE[0], to: LOOSE[1] } as const;

const list = (v: readonly number[]): string => "vec3(" + v.map((x) => x.toFixed(4)).join(", ") + ")";

export const CLOUD_GLSL = /* glsl */`
uniform sampler2D uFront; uniform sampler3D uVolume;
uniform float uFrontAt, uClose, uSmallPoints;
uniform mat3 uBig, uSmall; uniform vec3 uBigAt, uSmallAt; uniform vec4 uRoll;

// The wall at a place along it, both rows of the strip (see front.ts). High up the bulges of the front
// stand a little farther along the wall, or they would hang there like a curtain. The heads do not.
struct Wall { vec4 c, e; };
Wall wallAt(vec3 q) {
  float u = uFrontAt + q.x / ${WIDE.toFixed(1)}, aside = 0.55 * max(q.y - 190.0, 0.0) / ${WIDE.toFixed(1)};
  return Wall(textureLod(uFront, vec2(u + aside, 0.25), 0.0), textureLod(uFront, vec2(u, 0.75), 0.0));
}
// How far the wall stands out at a height, besides what the rules know: its belly, and its head that topples forward.
float outward(float y, Wall w) {
  float h = min(y / w.e.w, 1.15), u = (y - w.c.b - w.e.z) / 170.0;
  return w.e.x * h * h + w.e.y * exp(-u * u) * smoothstep(40.0, 200.0, y - w.c.b);
}
// Metres before the smooth front that the lumps stand on: near the sand the same rule as in
// world/storm.ts, and a round shoulder that runs back into the top.
float before(vec3 q, Wall w) {
  float y = max(q.y, 0.0), r = sqrt(y / 420.0), h = y / w.e.w, h2 = h * h, h5 = h2 * h2 * h;
  float f = q.z - w.c.r - outward(y, w) + 90.0 * r * r * r + ${CROWN.toFixed(1)} * h5 * h, g = 0.3214 * r - 2.0 * w.e.x * min(h, 1.0) / w.e.w + ${(CROWN * 6).toFixed(1)} * h5 / w.e.w;
  return f / sqrt(1.0 + g * g);
}
// The way the smooth front faces there (along the wall, up, ahead). Close by its folds count for more than they are.
vec3 facing(vec3 q, Wall w) {
  float y = max(q.y, 0.0), r = sqrt(y / 420.0), h = y / w.e.w, h2 = h * h, u = (y - w.c.b - w.e.z) / 170.0;
  return normalize(vec3(-(1.0 + 1.6 * uClose) * w.c.g, 0.3214 * r - 2.0 * w.e.x * min(h, 1.0) / w.e.w + ${(CROWN * 6).toFixed(1)} * h2 * h2 * h / w.e.w + w.e.y * exp(-u * u) * u / 85.0, 1.0));
}
// 0 near the sand, where the storm is where the rules say, to 1 high up, where it billows freely.
float freedom(float y, Wall w) { return smoothstep(${STAND.from.toFixed(1)}, ${STAND.to.toFixed(1)}, y - w.c.b); }
// No dust is farther out than this.
float reach(float y, Wall w) { return mix(75.0, 250.0, freedom(y, w)) + 90.0 * smoothstep(110.0, 50.0, y - w.c.b); }

// How full of dust a place is, 0 to 1, by the great shapes alone. s: metres before the smooth front.
// Leaves in 'deep' how far inside the billow it is, and in 'soft' over how much its edge thickens (m).
float mass(vec3 q, Wall w, float s, float lod, out float deep, out float soft, out vec4 n) {
  float k = freedom(q.y, w);
  // The lumps belong to the wall: they are carried along where it swells, leans over and sinks.
  vec3 p = vec3(q.x, q.y * pow(1120.0 / w.e.w, 0.75), q.z - w.c.r - outward(max(q.y, 0.0), w));
  n = textureLod(uVolume, uBig * p + uBigAt, lod);
  vec3 out_ = (n.rgb - ${list(MEAN)}) * mix(${list(STAND.low)}, ${list(STAND.high)}, k);
  // Smaller ones sit on greater ones and never float loose before them, nor any of them above the top.
  out_.r *= out_.r > 0.0 ? 1.0 - 0.4 * smoothstep(0.80, 1.0, q.y / w.e.w) : 1.0;
  deep = out_.r - s + 14.0; // so that it closes right where the rules let one in
  deep += out_.g * (out_.g > 0.0 ? smoothstep(-170.0, -20.0, deep) : 1.0);
  deep += out_.b * (out_.b > 0.0 ? smoothstep(-85.0, -10.0, deep) : 1.0);
  soft = mix(76.0, 88.0, k) * (0.55 + 1.0 * smoothstep(0.35, 0.65, n.a));
  return clamp(deep / soft + 0.5, 0.0, 1.0);
}
// The same with the small billows that sit on the great ones, and with frayed edges. m: the noise there.
float finer(vec4 m, float k, inout float deep, float soft) {
  float more = dot(m.rgb - ${list(MEAN)}, vec3(36.0, 22.0, 12.0)) * mix(0.55, 1.0, k);
  deep += more * (more > 0.0 ? smoothstep(-70.0, -10.0, deep) : 1.0);
  float full = clamp(deep / soft + 0.5, 0.0, 1.0), torn = (1.0 - smoothstep(0.25, 0.75, m.a)) * 0.55 * (1.0 - full);
  return clamp((full - torn) / (1.0 - torn), 0.0, 1.0);
}
// The small noise rolls: where a great billow stands out it is carried up and forward, in the clefts
// between them down and back. Carried too far it would be torn, so two copies take turns.
// bulk: the great noise there.
vec4 small(vec3 q, float wide, float bulk) {
  vec3 way = vec3(0.0, 1.0, 0.6) * (clamp(bulk, 0.3, 0.9) - 0.58) * 62.0;
  float lod = max(0.0, log2(wide * uSmallPoints));
  vec4 a = textureLod(uVolume, uSmall * (q - way * uRoll.x) + uSmallAt, lod), b = textureLod(uVolume, uSmall * (q - way * uRoll.y) + uSmallAt + 0.37, lod);
  const vec4 mean = vec4(${MEAN[0].toFixed(3)}, ${MEAN[1].toFixed(3)}, ${MEAN[2].toFixed(3)}, 0.5);
  return mean + ((a - mean) * uRoll.z + (b - mean) * (1.0 - uRoll.z)) * uRoll.w;
}
`;
