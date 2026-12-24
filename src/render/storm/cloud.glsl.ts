// The cloud itself: how thick the dust is at a place, and how light gets through it. Everything here
// happens in the storm's own space: metres along the wall (from the eye), height, metres ahead.
import { CROWN, WIDE } from "./front";

/** How thick the dust is where it is thickest (per metre): one sees about thirty metres. */
export const THICK = 1 / 30;
/** Mean of each channel of the volume, as measured: what stands out of the wall and what is missing are equal. */
export const MEAN = [0.629, 0.572, 0.572] as const;
/** How far the large, middle and small lumps stand out (m): near the sand, and high up. */
export const STAND = { low: [40, 24, 10], high: [250, 120, 46], from: 25, to: 430 } as const;

const list = (v: readonly number[]): string => "vec3(" + v.map((x) => x.toFixed(4)).join(", ") + ")";

export const CLOUD_GLSL = /* glsl */`
uniform sampler2D uFront; uniform sampler3D uVolume;
uniform float uFrontAt, uClose, uSmallPoints;
uniform mat3 uBig, uSmall; uniform vec3 uBigAt, uSmallAt; uniform vec4 uRoll;

// High up the same bulges stand a little farther along the wall, or they would hang there like a curtain.
vec4 frontAt(vec3 q) { return textureLod(uFront, vec2(uFrontAt + (q.x + 0.55 * max(q.y - 190.0, 0.0)) / ${WIDE.toFixed(1)}, 0.5), 0.0); }
// Metres before the smooth front that the lumps stand on: the same rule as in world/storm.ts, and a
// round shoulder that runs back into the top.
float before(vec3 q, vec4 c) {
  float y = max(q.y, 0.0), r = sqrt(y / 420.0), h = y / c.g, h2 = h * h, h5 = h2 * h2 * h;
  float f = q.z - c.r + 90.0 * r * r * r + ${CROWN.toFixed(1)} * h5 * h, g = 0.3214 * r + ${(CROWN * 6).toFixed(1)} * h5 / c.g;
  return f / sqrt(1.0 + g * g);
}
// 0 near the sand, where the storm is where the rules say, to 1 high up, where it billows freely.
float freedom(float y, vec4 c) { return smoothstep(${STAND.from.toFixed(1)}, ${STAND.to.toFixed(1)}, y - c.b); }
// No dust is farther out than this.
float reach(float y, vec4 c) { return mix(75.0, 270.0, freedom(y, c)) + 90.0 * smoothstep(110.0, 50.0, y - c.b); }

// How full of dust a place is, 0 to 1, by the great shapes alone. s: metres before the smooth front.
// Leaves in 'deep' how far inside the billow it is, and in 'soft' over how much its edge thickens (m).
float mass(vec3 q, vec4 c, float s, float lod, out float deep, out float soft, out vec4 n) {
  float k = freedom(q.y, c);
  n = textureLod(uVolume, uBig * q + uBigAt, lod);
  deep = dot(n.rgb - ${list(MEAN)}, mix(${list(STAND.low)}, ${list(STAND.high)}, k)) - s + 14.0; // so that it closes right where the rules let one in
  soft = mix(76.0, 88.0, k) * (0.55 + 1.0 * smoothstep(0.35, 0.65, n.a));
  return clamp(deep / soft + 0.5, 0.0, 1.0);
}
// The same with the small billows that sit on the great ones, and with frayed edges. m: the noise there.
float finer(vec4 m, float k, inout float deep, float soft) {
  deep += dot(m.rgb - ${list(MEAN)}, vec3(36.0, 22.0, 12.0)) * mix(0.55, 1.0, k);
  float full = clamp(deep / soft + 0.5, 0.0, 1.0), torn = (1.0 - smoothstep(0.25, 0.75, m.a)) * 0.55 * (1.0 - full);
  return clamp((full - torn) / (1.0 - torn), 0.0, 1.0);
}
// The small noise rolls: where a great billow stands out it is carried up and forward, in the clefts
// between them down and back. Carried too far it would be torn, so two copies take turns.
// bulk: the great noise there.
vec4 small(vec3 q, float wide, float bulk) {
  vec3 way = vec3(0.0, 1.0, 0.6) * (clamp(bulk, 0.3, 0.9) - 0.58) * 46.0;
  float lod = max(0.0, log2(wide * uSmallPoints));
  vec4 a = textureLod(uVolume, uSmall * (q - way * uRoll.x) + uSmallAt, lod), b = textureLod(uVolume, uSmall * (q - way * uRoll.y) + uSmallAt + 0.37, lod);
  const vec4 mean = vec4(${MEAN[0].toFixed(3)}, ${MEAN[1].toFixed(3)}, ${MEAN[2].toFixed(3)}, 0.5);
  return mean + ((a - mean) * uRoll.z + (b - mean) * (1.0 - uRoll.z)) * uRoll.w;
}
`;
