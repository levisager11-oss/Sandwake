// The downs behind the cliffs, and the sand below them. Short grass over long swells of chalk: greener where the ground dips, bleached where it rises, blown bare in the lee of a rise and along the edge; and the wind from the sea runs
// over all of it in bands. Few colours that change slowly, so that one sees how the land lies.

/** Needs GROUND_GLSL, GROWN_GLSL, STEEP_NOISE_GLSL and `uChop` of SEA_GLSL. */
export const DOWNS_GLSL = /* glsl */`
// colour: of the ground; lean: how what grows and lies there slopes; under: how much shade there is between it.
struct Lies { vec3 colour; vec2 lean; float under; };
// Tufts of so many metres: value, and how it slopes. (Worked out, not looked up: a picture that comes back every few metres stands in rows however one bends it.)
vec3 tufts(vec2 p, float wide, vec2 way, float size, uint seed) {
  float left = 1.0 - smoothstep(0.07, 0.42, size / wide); if (left <= 0.0) return vec3(0.0);
  vec3 n = sloped(vec2(way.x * p.x + way.y * p.y, 0.62 * (way.x * p.y - way.y * p.x)) / wide, seed) * left; n.z *= 0.62;
  return vec3(n.x, way.x * n.y - way.y * n.z, way.y * n.y + way.x * n.z);
}
// size: of a pixel (m); in_: how far in from the edge one is (m); whole: less than 1 where the dunes begin: there only grass stands on them; broad: clouds kilometres wide, mid: some ten metres wide.
Lies downs(vec2 at, float size, float steep, float in_, float whole, vec4 broad, vec4 mid) {
  Lies o; const vec2 WAY = vec2(-0.45, -0.89); // (the wind)
  // How high a place lies among its neighbours, and how it slopes: the same two swells of which the ground is made. (Not read off the net, whose squares would show.)
  vec3 one = sloped(at / 900.0, 459u), two = sloped(at / 270.0, 460u); float rise = 0.70 * one.x + 0.45 * two.x, lee = -dot(one.yz * ${(30 / 900).toFixed(6)} + two.yz * ${(13 / 270).toFixed(6)}, WAY);
  float green = smoothstep(0.26, -0.34, rise + 0.9 * (broad.y - 0.5) + 0.45 * (mid.y - 0.5) + 0.8 * lee);
  vec3 grass = mix(vec3(0.470, 0.415, 0.275), vec3(0.262, 0.258, 0.150), 0.92 * green);
  // (Each size a little weaker than the next larger one is steep: alone each of them would be the coat of an animal, and only together they are grass.)
  vec3 a = tufts(at, 7.3, vec2(0.80, 0.60), size, 520u), b = tufts(at, 2.6, vec2(0.45, 0.89), size, 521u), c = tufts(at, 0.92, vec2(0.17, 0.98), size, 522u), d = tufts(at, 0.33, vec2(0.71, 0.70), size, 523u), e = tufts(at, 0.12, vec2(0.05, 1.00), size, 526u), h = tufts(at, 0.043, vec2(0.32, 0.95), size, 527u);
  float tone = 0.14 * a.x + 0.13 * b.x + 0.17 * c.x + 0.20 * d.x + 0.24 * e.x + 0.26 * h.x; vec2 tips = 0.040 * a.yz + 0.045 * b.yz + 0.075 * c.yz + 0.10 * d.yz + 0.13 * e.yz + 0.15 * h.yz;
  // The wind in it: long bands that run inland, stronger here and weaker there. Where they press the grass down it shines.
  float gust = textureLod(uChop, vec2(-2.0 * vGround.x + vGround.y, -vGround.x - 2.0 * vGround.y) / 1024.0 + 0.05 * (mid.yz - 0.5) - vec2(0.0, uTime * 0.0196667), max(log2(size * 1.1), 2.6)).z - 0.5;
  gust *= 1.0 + 3.0 * (mid.z - 0.5);
  grass *= 1.0 + 1.4 * gust + 1.15 * tone + 0.30 * (mid.z - 0.5);
  grass = mix(grass, vec3(0.560, 0.500, 0.345), clamp(1.6 * gust, 0.0, 0.35));
  // Bare: chalk and pale sand, where the wind that comes over a rise has torn the turf; on what is steep; and along the edge. Grass stands into it in tufts.
  float torn = 1.9 * lee + 1.5 * (broad.z - 0.5) + 1.3 * (mid.y - 0.5) + 0.8 * smoothstep(0.24, 0.50, steep) * smoothstep(140.0, 70.0, in_) + 0.55 * smoothstep(26.0, 3.0, in_ + 26.0 * (mid.z - 0.5)) - 0.74 - 1.2 * (1.0 - whole);
  float bare = 0.92 * smoothstep(-0.12, 0.40, torn - 0.9 * tone);
  vec3 chalk = mix(vec3(0.660, 0.605, 0.500), vec3(0.540, 0.480, 0.375), clamp(0.5 + 1.6 * (mid.z - 0.5) + 0.35 * a.x, 0.0, 1.0)) * (1.0 + 0.45 * tone);
  o.colour = mix(grass, chalk, bare);
  float stands = 1.0 - 0.8 * bare;
  o.lean = tips * stands + 0.35 * gust * WAY; o.under = clamp(-1.3 * tone, 0.0, 0.5) * stands;
  return o;
}
// Sand before the cliffs: pale and smooth, a little darker and coarser towards the rock, with a thin line of weed where the highest waves have left it.
Lies sands(vec2 at, float size, float up, float line, float out_, vec4 mid) {
  Lies o; vec3 a = tufts(at, 3.1, vec2(0.98, 0.17), size, 524u), b = tufts(at, 0.31, vec2(0.90, 0.42), size, 525u);
  float stony = smoothstep(26.0, 2.0, out_ + 30.0 * (mid.y - 0.5) + 3.0 * a.x);
  o.colour = mix(mix(vec3(0.640, 0.560, 0.430), vec3(0.560, 0.485, 0.365), clamp(0.5 + 1.4 * (mid.z - 0.5), 0.0, 1.0)), vec3(0.400, 0.355, 0.290), stony * 0.75) * (1.0 + 0.05 * a.x + (0.06 + 0.35 * stony) * b.x);
  float weed = smoothstep(0.10, 0.0, abs(up - line - 0.35 * (mid.y - 0.5) - 0.10 * a.x)) * smoothstep(-0.05, 0.35, b.x + 0.8 * a.x);
  o.colour = mix(o.colour, vec3(0.130, 0.100, 0.055), 0.75 * weed);
  o.lean = 0.05 * a.yz + (0.05 + 0.35 * stony) * b.yz; o.under = clamp(-0.8 * b.x, 0.0, 0.6) * stony;
  return o;
}
`;
