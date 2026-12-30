// What is special about the rooms of the hanging village for whoever draws them: the beds of the rock and their colours, wicker, rope and wool close by, the great cloth, the gaps between the boards, where the sun comes in, and the canyon outside, that one looks into through
// all of it: worked out for every ray that leaves the house, so that it moves as it should when one walks by.
import { BANNER, BAYS, CRACK, FRONT, front, GALLERY, HATCH, HOLE, KITCHEN, L2, L3, LOOKOUT, LOOM, STAIR1, STAIR2, VEILS, CLEFT, floorAt, ofFront, WINCH } from "../../inside/canyon/plan";
import { LINES, TIDE as CAVE } from "../../inside/canyon/tide";
import { LONG, RUG, WHEEL } from "../../inside/canyon/winch";
import { f, PLAIN_SUN, type Look } from "./room.glsl";
import { Vector4 } from "three";

const ROPE_TOP = WHEEL.y;
/** The beds, as in inside/canyon/rock.ts. */
const BEDS = /* glsl */`
float heave(vec2 q) { return 0.10 * sin(q.x * 0.7 + q.y * 0.9) + 0.06 * sin(q.x * 1.9 - q.y * 1.3); }
float bedAt(float y) { return y * 1.25 + 0.45 * sin(y * 1.1) + 0.3 * sin(y * 2.3 + 1.0); }
vec3 dyeOf(float n) { float h = fract(n * 0.61803 + 0.137); return h < 0.18 ? vec3(0.795, 0.685, 0.535) : h < 0.36 ? vec3(0.690, 0.500, 0.305) : h < 0.56 ? vec3(0.680, 0.455, 0.360) : h < 0.78 ? vec3(0.590, 0.345, 0.240) : h < 0.90 ? vec3(0.750, 0.585, 0.480) : vec3(0.445, 0.245, 0.185); }
/** The colour of the rock at a height counted in beds; \`w\`: how many of them lie in one pixel. */
/** In every bed many thin ones, each a little harder and paler than the next, and a dark joint where one ends: sharp lines that run on round every corner. (y: how high, w: how high a pixel is there, by how many metres they lie apart.) */
float thinBeds(float y, float w, float each) { y /= each; w /= each; float k = y + 0.65 * sin(y * 0.72), i = floor(k), q = k - i, thin = clamp(1.25 - 1.0 * w, 0.0, 1.0), dice = fract(sin(i * 12.9898) * 43758.5453); q = min(q, 1.0 - q) / (1.0 + 0.47 * cos(y * 0.72)); return (1.0 + 0.62 * (dice - 0.5) * thin) * (1.0 - 0.38 * thin * smoothstep(0.12 + 1.2 * w, 0.02, q) * step(0.3, fract(dice * 7.0))); }
vec3 bedded(float k, float w) { float n = floor(k), e = k - n, s = clamp(w, 0.012, 1.0); return mix(mix(dyeOf(n), dyeOf(n + 1.0), 0.5 * smoothstep(1.0 - s, 1.0, e)), dyeOf(n - 1.0), 0.5 * smoothstep(s, 0.0, e)); }
`;
/** How deep it is out there, how bright; and what of it one sees through a gap a finger wide: no more than its colours. */
const OPEN = /* glsl */`
uniform float uOpened;
const float RIM = 34.0, DEEP = -94.0;
/** How bright all this is to somebody who looks out of a room: eyes that are used to the shade could not see anything out there, if it were as bright as it is. */
const float OUT = 0.40;
float dusk() { return mix(1.0, 0.42, smoothstep(0.20, 0.32, uLampTint.r)); } // (At night there is a moon out there, and lamps in here.)
vec3 hazy(vec3 d) { return uSkyTint * mix(vec3(0.62, 0.70, 0.84) * 0.72, vec3(0.295, 0.350, 0.420) * 0.80, smoothstep(0.05, -0.75, d.y)) + uSunTint_ * vec3(0.070, 0.060, 0.048) * (1.0 + 2.5 * pow(max(dot(d, uSunAt), 0.0), 6.0)) * smoothstep(-1.0, -0.1, d.y); }
vec3 glimpse(vec3 o, vec3 d) { float t = (DEEP - o.y) / min(d.y, -0.01), q = d.x > 0.0 ? max(1.6 - o.x, 0.3) / max(d.x, 0.01) : (o.x + 60.0) / max(-d.x, 0.01); bool near = d.x > 0.0 && q < t; t = min(t, q); vec3 p = o + d * t, dye = near ? bedded(bedAt(p.y * 0.45 + 2.0), 0.4) * 0.55 : vec3(0.42, 0.29, 0.20); return mix(dye * (uSkyTint * 0.5 + uSunTint_ * 0.12), hazy(d), 1.0 - exp(-max(t - 6.0, 0.0) * 0.0062)) * dusk(); }
`;
/** The canyon, for a ray from `o` that goes to `d`: the wall opposite, what lies behind that, the river far below, towers in between, the rock one hangs on, haze between all of it. Heights and widths in metres, as from the house. */
const OUTSIDE = /* glsl */`
float pixel_ = 0.0016; // (how wide a pixel is, as an angle)
/** A valley comes in there from the side, and through it one sees how the land goes on. */
float valley(float z) { float k = clamp(1.0 - abs(z + 47.0 + 3.0 * sin(z * 0.21)) / 21.0, 0.0, 1.0); return k * k * (3.0 - 2.0 * k); }
/** The wall opposite is one picture, 256 by 128 m (tools/stone/canyon.py): how far out its face lies so far along and so high up. */
vec3 farUv(vec2 zy, float lod) { float e = 0.5 * exp2(lod) / 512.0; return vec3(zy.x / 256.0 + 0.11, clamp((zy.y - DEEP) / 128.0, e, 1.0 - e), 4.0); }
float farAt(vec2 zy, float lod) { return -72.0 - 0.36 * (zy.y - DEEP) + 6.0 * sin(zy.x * 0.0113 + 1.0) - 24.0 * valley(zy.x) * smoothstep(-70.0, 20.0, zy.y) + 50.0 * textureLod(uStone, farUv(zy, lod), lod).b; }
float rim(float z) { return RIM - 3.6 + 2.0 * sin(z * 0.027 + 2.2) + 1.6 * smoothstep(0.1, 0.6, sin(z * 0.045 + 0.4)) + 0.5 * sin(z * 0.31) + 0.35 * sin(z * 0.83 + 1.0) - 26.0 * valley(z); }
/** The beds of all these walls: the same on both sides of the canyon and on what stands in it. (\`w\`: how high a pixel is there.) */
vec3 strata(float z, float y, float w) {
  float a = (z / 256.0 + 0.11) * 6.2831853, e = 0.25 + w, l = clamp(log2(14.4 * w), 0.0, 9.0); vec4 g = textureLod(uStone, vec3(z / 71.0 + 0.37 * floor(y / 35.5), y / 35.5, 0.0), l); y += 2.2 * (textureLod(uStone, vec3(z / 60.0, y / 30.0, 3.0), 3.0).a - 0.53) + 1.1 * sin(a + 0.7) + 0.5 * sin(3.0 * a + 2.0) - DEEP; vec3 c = vec3(0.41, 0.255, 0.205);
  c = mix(c, vec3(0.57, 0.315, 0.205), smoothstep(13.0 - e, 13.0 + e, y)); c = mix(c, vec3(0.69, 0.450, 0.310), smoothstep(34.0 - e, 34.0 + e, y)); c = mix(c, vec3(0.76, 0.565, 0.405), smoothstep(52.0 - e, 54.0 + e, y)); c = mix(c, vec3(0.50, 0.275, 0.195), smoothstep(71.0 - e, 71.0 + e, y)); c = mix(c, vec3(0.80, 0.665, 0.490), smoothstep(80.0 - e, 80.0 + e, y)); c = mix(c, vec3(0.67, 0.440, 0.310), smoothstep(97.0 - e, 98.0 + e, y)); c = mix(c, vec3(0.82, 0.700, 0.530), smoothstep(114.0 - e, 114.0 + e, y));
  c = mix(c, vec3(0.62, 0.435, 0.32), 0.22); return c * c * 1.40 * mix(vec3(1.0), vec3(1.08, 0.90, 0.80), smoothstep(0.35, 0.65, g.b)) * (0.30 + 1.25 * g.a) * thinBeds(y + 0.4 * (g.b - 0.5), w, 1.18);
}
/** The rock one hangs on, below the ledge on which the struts of the house stand: there it draws back, so that one looks past its edge into the air; far down it comes out again, as what has fallen off it. */
float nearAt(vec2 zy, float lod) { return 5.2 + 7.5 * smoothstep(-9.0, -26.0, zy.y) - 15.5 * pow(clamp((-52.0 - zy.y) / 42.0, 0.0, 1.0), 1.5) + 0.8 * sin(zy.x * 0.21) - 3.4 * textureLod(uStone, vec3(zy.x / 80.0, zy.y / 40.0, 4.0), lod).b; }
/** Something round in every square of so many metres, if the dice say so: where in it one is, against its middle; how large it is; and the dice. */
vec4 one(vec2 p, float size, out vec3 h) { vec2 a = p / size, i = floor(a); h = fract(sin(vec3(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)), dot(i, vec2(113.5, 271.9)))) * 43758.5453); return vec4((fract(a) - 0.5) * size - (h.yz - 0.5) * size * 0.42, size * mix(0.11, 0.27, h.y * h.z + 0.3 * h.y), fract(h.x * 17.0 + h.z)); }
/** A tower of rock that stands in the canyon by itself: its middle (x, z), how thick it is at its top, how high that lies. How far it is, or 900; how much of the pixel it fills; which way it faces there. */
float cover_; vec3 face_;
float towerAt(vec2 a, float y, vec4 c, float lod) { float k = turnOf(a), e = smoothstep(3.0, 2.2, abs(k)); /* (Behind it, where its picture begins and ends, it is plain.) */ return (c.z + 0.045 * (c.w - y) + 0.11 * max(-66.0 - y, 0.0) + 11.0 * e * (textureLod(uStone, farUv(vec2(k * 9.0 + c.x * 3.0, y), lod), lod).b - 0.46) + e * (textureLod(uStone, vec3(k * 0.45, y / 13.0, 0.0), lod + 2.5).b - 0.6)) * sqrt(clamp((c.w + 7.0 * e * (textureLod(uStone, farUv(vec2(k * 9.0 + c.x * 3.0, c.w - 4.0), 2.5), 2.5).b - 0.5) - y) / 0.9, 0.0, 1.0)) - max(y - c.w, 0.0); }
float tower(vec3 o, vec3 d, vec4 c) {
  cover_ = 0.0; vec2 q = o.xz - c.xy; float side = length(d.xz), m = dot(q, d.xz) / max(side, 1e-4), R = c.z + 20.0, h = m * m - dot(q, q) + R * R; if (h < 0.0 || side < 0.05) return 900.0;
  float t = (-m - sqrt(h)) / side, end = (sqrt(h) - m) / side, best = 9.0, at = t, t0 = t, t1 = -1.0; if (t < 0.0) return 900.0;
  for (int i = 0; i < 25; i++) { vec3 p = o + d * t; vec2 a = p.xz - c.xy; float g = length(a) - towerAt(a, p.y, c, max(log2(max(5.0 * pixel_ * t, 1.0)), 2.0)); if (g > 0.0) { t0 = t; if (t1 < 0.0 && t < end && g / t < best) { best = g / t; at = t; } } else t1 = t; t = t1 < 0.0 ? t + max(g / (side + 0.9 * abs(d.y) + 0.35), 1.0) : 0.5 * (t0 + t1); }
  if (t1 > 0.0) { best = 0.0; at = t; } cover_ = smoothstep(1.6 * pixel_, 0.0, best); vec3 p = o + d * at; face_ = normalize(vec3(p.x - c.x, 0.0, p.z - c.y)); return cover_ > 0.0 ? at : 900.0;
}
vec3 outside(vec3 o, vec3 d, bool house) {
  vec3 sky = uSkyTint * mix(1.10, 0.70, clamp(d.y * 1.3, 0.0, 1.0)) * vec3(1.0, 1.0, 1.03), haze = hazy(d); float glare = pow(max(dot(d, uSunAt), 0.0), 90.0);
  // (Along the canyon one sees as far as the air lets one: there is no line where the ground ends and the sky begins.)
  if (!house) sky = mix(haze, sky, smoothstep(0.0, 0.22, d.y));
  // (Whoever looks through a doorway of the rock does not look out: there the rooms are, dim from here; only in the cave high up, once its hanging is drawn aside, there is daylight. But for the one window that looks to the table with the aircraft: from across the room it is too bright to see through.)
  if (house && o.y > 0.0 && d.x > -0.98) { float e = d.x > 0.0 ? (${f(CLEFT.east + 0.3)} - o.x) / d.x : 900.0, s = d.z > 0.0 ? (${f(CLEFT.south + 0.3)} - o.z) / d.z : d.z < 0.0 ? (${f(CLEFT.north - 0.3)} - o.z) / d.z : 900.0; vec3 q = o + d * min(e, s); if (d.z > 0.0 && s < e && abs(q.x - ${f(LOOKOUT.x)}) < 0.8 && q.y > ${f(LOOKOUT.sill - 0.4)} && q.y < ${f(LOOKOUT.sill + LOOKOUT.high + 0.4)}) return (uSkyTint * mix(1.25, 0.95, clamp(d.y, 0.0, 1.0)) * (d.y < 0.0 ? vec3(0.95, 0.82, 0.66) : vec3(1.0)) + uSunTint_ * 0.6 * pow(max(dot(d, uSunAt), 0.0), 90.0)) * 1.9 * dusk(); if (d.z < 0.0 && s < e && q.y > ${f(L3)} && abs(q.x - ${f(HATCH.x)}) < 0.9) return (uSkyTint * vec3(0.105, 0.100, 0.088) + uSunTint_ * 0.012 + uLampTint * 0.06) * (1.0 + 4.0 * uOpened * smoothstep(${f(L3 + 1.4)}, ${f(L3 - 1.0)}, o.y)) / OUT * dusk(); if (q.y > 0.0 && q.y < 13.0 && (e < s || q.x > -5.3)) return (uSkyTint * vec3(0.0085, 0.0060, 0.0038) + uLampTint * vec3(0.085, 0.048, 0.024)) * (0.6 + 0.4 * smoothstep(0.0, 0.5, abs(d.y))) / OUT; }
  float t = 900.0; vec3 n = vec3(1.0, 0.0, 0.0), p; float kind = 0.0; vec3 c = sky + uSunTint_ * 0.8 * glare, back = c; // (0 sky, 1 the wall opposite, 2 the ground, 3 the rock one hangs on, 4 a tower)
  // (Haze: the farther away and the deeper down, the more of it.)
  #define HAZED(c, t, y) mix(c, haze, 1.0 - exp(-max(t - 6.0, 0.0) * (0.0031 + 0.0036 * smoothstep(8.0, -80.0, y)) * (house ? 1.0 : 0.55)))
  float far = 1.0; if (d.y < -0.004) { t = (DEEP - o.y) / d.y; kind = 2.0; }
  float lean = length(d.yz);
  if (d.x < -0.012) {
    // (From outside step by step, never farther than the wall could reach out; once one has got behind its face, halfway back, again and again.)
    float q = (-15.0 - o.x) / d.x, q0 = q, q1 = -1.0; for (int i = 0; i < 24; i++) { p = o + d * q; float gap = p.x - farAt(p.zy, max(log2(max(4.0 * pixel_ * q / max(-d.x, 0.12), 1.0)) + 0.5, 0.8)); if (gap > 0.0) q0 = q; else q1 = q; q = q1 < 0.0 ? min(q + gap / (0.95 * lean - d.x), 1500.0) : 0.5 * (q0 + q1); } p = o + d * q;
    if (q < t) { far = smoothstep(-1.0, 1.0, (rim(p.z) - p.y) / (0.7 * pixel_ * q + 0.02)); if (far > 0.0) { t = q; kind = 1.0; }
      // (Over its rim, and up the valley: the next wall, paler, and one behind it.)
      if (far < 1.0 && d.y > -0.45) for (int i = 0; i < 2; i++) { float r = i < 1 ? (-520.0 - o.x) / d.x : (-190.0 - o.x) / d.x; vec3 w = o + d * r; float z = w.z * (i < 1 ? 0.35 : 0.8) + 40.0, top = i < 1 ? 30.0 + 22.0 * smoothstep(-0.10, 0.16, sin(z * 0.071 + 0.6)) + 9.0 * smoothstep(0.2, 0.5, sin(z * 0.19)) + 2.5 * sin(z * 0.43) : 7.0 + 14.0 * smoothstep(-0.05, 0.20, sin(z * 0.093 + 2.0)) + 5.0 * smoothstep(0.1, 0.4, sin(z * 0.23 + 1.0)) + 1.2 * sin(z * 0.61), e = smoothstep(-1.0, 1.0, (top - w.y) / (pixel_ * r)); vec4 g = textureLod(uStone, farUv(vec2(z, w.y - (i < 1 ? 40.0 : 6.0)), 2.0), 2.0); vec3 m = normalize(vec3(0.6, g.gr * 2.0 - 1.0)), dye = strata(z, w.y - (i < 1 ? 40.0 : 6.0), 3.0) * (0.3 + 1.3 * g.a); back = mix(back, mix(dye * (uSkyTint * 0.7 + uSunTint_ * 0.5 * max(dot(m, uSunAt), 0.0)), haze, i < 1 ? 0.78 : 0.52), e); } if (far <= 0.0 && d.y > -0.45) { c = back; kind = 0.0; }
    }
  }
  // (A window of a room looks past the rock it is in.)
  if (house && d.x > -0.16 && d.y < 0.0) { float q = 0.0; for (int i = 0; i < 16; i++) { p = o + d * q; q += (nearAt(p.zy, max(3.2 - 0.25 * float(i), log2(max(12.8 * pixel_ * q, 1.0)))) - p.x) / (d.x + 0.85 * lean); } if (q > 0.6 && q < t) { t = q; kind = 3.0; } }
  if (kind > 0.5) {
    p = o + d * t; float slant = kind > 1.5 && kind < 2.5 ? abs(d.y) : abs(d.x), wide = pixel_ * t, open, lit; vec3 dye, lamps_ = vec3(0.0);
    if (kind < 1.5) {
      // (What faces the river sideways, in the gullies, is seen along its depth, and what lies on a step from above: each has its grain where it lies, or it would be drawn out into stripes.)
      float lod = max(log2(4.0 * wide / max(slant, 0.25)), 0.0); vec3 uv = farUv(p.zy, lod); vec4 g = textureLod(uStone, uv, max(lod, 1.5)); float up = g.g * 2.0 - 1.0, along = g.r * 2.0 - 1.0; vec2 at = up > 0.50 ? vec2(p.z, p.x) : vec2(p.z - sign(along) * p.x, p.y); vec4 f = textureGrad(uStone, vec3(at / vec2(19.0, 9.5), 0.0), vec2(wide / 19.0, 0.0), vec2(0.0, wide / max(up > 0.50 ? abs(d.y) : slant, 0.16) / 9.5));
      // (From here one texel of it is as broad as a man is tall: its edges are broken by the finer rock.)
      g = textureLod(uStone, uv + vec3((f.rg - 0.5) * vec2(0.0065, 0.010), 0.0), lod); up = g.g * 2.0 - 1.0; along = g.r * 2.0 - 1.0; float rubble = max(smoothstep(0.20, 0.55, up), 0.85 * smoothstep(28.0, 12.0, p.y - DEEP)); n = vec3(sqrt(max(1.0 - up * up - along * along, 0.05)), up, along); n = normalize(n + vec3(0.0, f.g - 0.5, f.r - 0.5) * 1.5 + vec3(0.0, 0.0, 24.0 * (valley(p.z + 1.0) - valley(p.z - 1.0)) * 0.5 * smoothstep(-70.0, 20.0, p.y)));
      dye = mix(strata(p.z, p.y, wide / max(slant, 0.4)), vec3(0.56, 0.375, 0.255) * (0.8 + 0.4 * f.g), 0.80 * rubble) * (0.25 + 1.45 * g.a) * (0.40 + 1.05 * f.a) * (0.62 + 0.62 * f.b); open = mix(0.40, 1.0, smoothstep(DEEP, 15.0, p.y)) * (0.35 + 1.05 * g.a);
      // The sun: over the rock one hangs on it comes down this wall as it climbs; and every ledge and buttress throws its own shadow.
      lit = uSunAt.x > 0.01 ? smoothstep(-2.5, 2.5, p.y - (RIM - 2.0 + 5.0 * sin(p.z * 0.07) + 1.5 * sin(p.z * 0.23) + p.x * uSunAt.y / uSunAt.x)) : 0.0;
      if (lit > 0.0) { float s = 0.9; for (int i = 0; i < 8; i++) { vec3 q = p + uSunAt * s; lit *= 1.0 - smoothstep(0.15, 0.55 + 0.10 * s, farAt(q.zy, clamp(log2(s * 0.7), lod, max(lod, 4.0))) - q.x) * smoothstep(RIM + 6.0, RIM - 4.0, q.y); s *= 1.75; } }
      // (There, too, somebody lives: doors in the rock, and at night a light in some of them.)
      { vec2 a = vec2(p.z / 6.3, p.y / 7.7), i = floor(a), h = fract(sin(vec2(dot(i, vec2(12.99, 78.23)), dot(i, vec2(39.35, 11.13)))) * 43758.5), e = (fract(a) - 0.5 - 0.5 * (h.yx - 0.5)) * vec2(6.3, 7.7); if (h.x < 0.15 && p.y > -42.0 && p.y < 16.0) { float w = wide + 0.10, door = smoothstep(0.55 + w, 0.55 - w, length(vec2(e.x, max(e.y - 0.45, 0.0)))) * smoothstep(-1.0 - w, -1.0 + w, e.y) * smoothstep(0.45, 0.2, abs(up)) * smoothstep(0.60, 0.40, abs(along)); dye *= 1.0 - 0.80 * door; if (h.x < 0.08) lamps_ = door * vec3(1.0, 0.60, 0.28) * max(uLampTint.r - 0.16, 0.0) * 9.0; } }
    } else if (kind < 2.5) {
      // The floor of the canyon: sand and stones, a river that is green where it is deep and white where it runs over a bar, small fields beside it, trees, boulders at the foot of the rock; everything with its shadow.
      float lod = clamp(log2(34.0 * wide / max(slant, 0.04)), 0.0, 9.0); vec4 g = textureLod(uStone, vec3(p.xz / 30.0, 3.0), lod), g2 = textureLod(uStone, vec3(p.zx / vec2(210.0, 105.0), 3.0), max(lod - 2.8, 0.0)); n = normalize(vec3(g.r - 0.5, 1.0, g.g - 0.5)); float mid = (-18.5 + 6.0 * sin(p.z * 0.031 + 0.4) + 3.0 * sin(p.z * 0.083)), side = p.x - mid, off = abs(side) + 6.0 * (g2.a - 0.5) + 1.2 * (g.a - 0.5), w = 0.4 + wide, river = smoothstep(4.6 + w, 4.6 - w, off), wet = smoothstep(7.0, 4.6, off), bush = smoothstep(13.0, 6.5, off + 8.0 * (g2.b - 0.5)); vec2 slope_ = uSunAt.xz / max(uSunAt.y, 0.30);
      dye = vec3(0.62, 0.455, 0.315) * (0.40 + 0.60 * g.a + 0.60 * g2.a) * mix(1.0, 0.62, wet); dye = mix(dye, vec3(0.20, 0.215, 0.10) * (0.5 + g.a), 0.65 * bush); lit = smoothstep(-6.0, 6.0, p.y + (uSunAt.x > 0.0 ? 2.9 - p.x : p.x + 80.0) * uSunAt.y / max(abs(uSunAt.x), 0.05) - RIM + 5.0 * sin(p.z * 0.07) + 3.0 * sin(p.z * 0.19 + 1.0)); open = 0.55;
      { // (Fields: plots between low banks, each with another crop, in furrows.)
        vec2 f = vec2(p.z + 0.25 * side, side - 7.4) / vec2(6.2, 3.7), i = floor(f), e = abs(fract(f) - 0.5) * vec2(6.2, 3.7); float here = step(0.0, f.y) * step(f.y, 2.0) * step(0.25, fract(sin(dot(floor((f.x + 40.0) / 5.0) * vec2(1.0), vec2(41.3, 17.7))) * 437.5)), h = fract(sin(dot(i, vec2(12.99, 78.23))) * 4375.5), bank = smoothstep(2.88 + 0.2, 2.88 - w, e.x) * smoothstep(1.62 + 0.2, 1.62 - w, e.y), rows = 1.0 + 0.30 * sin(p.x * 9.0) * smoothstep(0.5, 0.12, wide);
        dye = mix(dye, (h < 0.42 ? vec3(0.17, 0.24, 0.075) : h < 0.70 ? vec3(0.29, 0.31, 0.10) : h < 0.86 ? vec3(0.42, 0.33, 0.13) : vec3(0.34, 0.225, 0.15)) * rows * (0.7 + 0.6 * g.a), here * bank * 0.92); bush *= 1.0 - here; }
      { float runs = uSeconds * 0.9, s1 = textureLod(uStone, vec3((p.z - runs * 1.0) / 46.0, side / 15.0, 3.0), max(lod, 1.0)).a, s2 = textureLod(uStone, vec3((p.z - runs * 1.7) / 19.0, side / 9.0 + 0.3, 3.0), max(lod, 1.0)).a, white = smoothstep(0.60, 0.74, 0.55 * s1 + 0.45 * s2 + 0.16 * smoothstep(0.62, 0.80, g2.a)); dye = mix(dye, mix(vec3(0.115, 0.215, 0.185) * (0.75 + 0.5 * s2), vec3(0.88, 0.92, 0.90), 0.85 * white), river); }
      // (Trees along the water, boulders where they have rolled to; and small stuff in between.)
      { vec3 h; for (int i = 0; i < 2; i++) { vec4 o1 = one(p.xz + (i < 1 ? vec2(0.0) : vec2(3.1, 1.7)), i < 1 ? 6.3 : 2.5, h); float tree = step(o1.w, 0.15 + bush), some = tree > 0.5 ? 0.12 + 0.62 * bush : 0.10 + 0.55 * smoothstep(-10.0, -4.0, p.x); if (h.x > some || river > 0.5) continue; float r = o1.z, tall = r * (tree > 0.5 ? 2.1 : 0.8), d = length(o1.xy) * (1.0 + 0.5 * (g.a - 0.5)), dark = smoothstep(r + w, r - w, length(o1.xy + slope_ * tall * 0.6)) * 0.62, on = smoothstep(r + 0.5 * w, r - 0.5 * w, d); vec3 m = normalize(vec3(o1.x, sqrt(max(r * r - d * d, 0.02 * r * r)), o1.y));
        dye *= 1.0 - dark * lit; dye = mix(dye, tree > 0.5 ? mix(vec3(0.115, 0.160, 0.052), vec3(0.235, 0.255, 0.085), o1.w * 3.0) * (0.55 + 0.9 * g.a) : vec3(0.56, 0.40, 0.29) * (0.7 + 0.5 * g.a), on); n = normalize(mix(n, m, on)); } }
    } else {
      vec2 gx = vec2(wide, 0.0), gy = vec2(0.0, wide / max(slant, 0.12)); vec4 g = textureGrad(uStone, vec3(p.z / 80.0, p.y / 40.0, 4.0), gx / vec2(80.0, 40.0), gy / vec2(80.0, 40.0)), f = textureGrad(uStone, vec3(p.zy / vec2(15.0, 7.5), 0.0), gx / vec2(15.0, 7.5), gy / vec2(15.0, 7.5)); float fallen = smoothstep(-52.0, -66.0, p.y + 5.0 * (g.b - 0.5)); n = normalize(vec3(-1.0, (g.g - 0.42) * 1.6 + (f.g - 0.5) * 2.0 + 0.9 * fallen, (g.r - 0.5) * 1.6 + (f.r - 0.5) * 2.0));
      dye = mix(strata(p.z, p.y, wide / max(slant, 0.06)), vec3(0.50, 0.350, 0.245) * (0.7 + 0.6 * f.a), 0.85 * fallen) * (0.35 + 1.2 * g.a) * (0.40 + 1.0 * f.a) * (0.60 + 0.62 * f.b); lit = uSunAt.x < -0.01 ? smoothstep(-3.0, 3.0, p.y - (RIM - (72.0 + p.x) * uSunAt.y / -uSunAt.x)) * smoothstep(0.0, 2.0, (p.x + 7.9) * uSunAt.y / uSunAt.x - p.y) : 0.0; open = 0.55 * (0.4 + 1.0 * g.a) * mix(1.0, 0.30, smoothstep(-46.0, -16.0, p.y)); /* (Up there it lies in the shade of the ledge over it.) */
      { vec3 h; vec4 o1 = one(p.zy * vec2(1.0, 1.6), 5.2, h); float on = smoothstep(o1.z + wide, o1.z - wide, length(o1.xy) * (1.0 + 0.6 * (f.a - 0.5))) * step(h.x, 0.75) * smoothstep(-66.0, -74.0, p.y); dye = mix(dye, vec3(0.60, 0.44, 0.32) * (0.5 + 0.8 * f.a), on * 0.8); n = normalize(mix(n, vec3(-0.5, 0.9, 0.0) + vec3(0.0, o1.y, o1.x) / o1.z * 0.8, on)); }
    }
    // (What the walls throw to each other: warm light in every shadow.)
    vec3 k = dye * (uSkyTint * (0.62 + 0.38 * n.y) * open + uSunTint_ * 0.55 * lit * max(dot(n, uSunAt), 0.0)) + dye * dye * uSunTint_ * 0.075 * open + lamps_; k = HAZED(k, t, p.y); c = kind < 1.5 ? mix(d.y < -0.004 && far >= 1.0 ? k : back, k, far) : k;
  }
  if (d.x < -0.012) for (int i = 0; i < 2; i++) {
    vec4 w = i < 1 ? vec4(-47.0, 15.0, 2.4, 2.0) : vec4(-36.0, -40.0, 4.4, 13.0); float q = tower(o, d, w); if (q > t || cover_ <= 0.0) continue; p = o + d * q; float wide = pixel_ * q; vec2 a = p.xz - w.xy; float lod = max(log2(5.0 * wide / max(-dot(face_, d), 0.15)), 0.0), z = turnOf(a) * 9.0 + w.x * 3.0; vec4 g = textureLod(uStone, farUv(vec2(z, p.y), lod), lod), f = textureGrad(uStone, vec3(vec2(z, p.y) / vec2(17.0, 8.5), 0.0), vec2(wide / 17.0, 0.0), vec2(0.0, wide / max(length(d.xz), 0.16) / 8.5));
    n = normalize(face_ + vec3(0.0, (g.g - 0.5) * 1.5 + (f.g - 0.5) * 2.0, 0.0) + vec3(-face_.z, 0.0, face_.x) * ((g.r - 0.5) * 1.7 + (f.r - 0.5) * 2.0)); vec3 dye = mix(strata(z, p.y, wide), vec3(0.50, 0.33, 0.22), 0.3 + 0.6 * smoothstep(-58.0, -76.0, p.y)) * (0.25 + 1.45 * g.a) * (0.30 + 1.15 * f.a) * (0.62 + 0.62 * f.b); float open = mix(0.45, 1.0, smoothstep(DEEP, 10.0, p.y)) * (0.35 + 1.05 * g.a), lit = smoothstep(-4.0, 3.0, p.y + 30.0 * uSunAt.y / max(length(uSunAt.xz), 0.05) - RIM);
    vec3 k = dye * (uSkyTint * (0.62 + 0.38 * n.y) * open + uSunTint_ * 0.55 * lit * max(dot(n, uSunAt), 0.0)) + dye * dye * uSunTint_ * 0.075 * open; c = mix(c, HAZED(k, q, p.y), cover_);
  }
  return c * dusk();
}
`;
const n = (v: readonly number[]): string => "vec4(" + v.map(f).join(", ") + ")", SN = -Math.cos(FRONT.turn), CS = -Math.sin(FRONT.turn);
/** Where the sun reaches: through the openings of the front, less through the cloths before them; through the crack over the loom; and what stands in its way. */
const SUN = /* glsl */`
const vec4 BAY[${BAYS.length}] = vec4[${BAYS.length}](${BAYS.map((b) => n([b.s, b.half, b.y0, b.y0 + b.tall - b.half])).join(", ")}), VEIL[${VEILS.length}] = vec4[${VEILS.length}](${VEILS.map((b) => n([b.s0, b.s1, b.y0, b.y1])).join(", ")});
vec2 hole(vec3 q) { return vec2(9.0, 0.0); }
float within(float v, vec2 r, float e) { return smoothstep(r.x - e, r.x + e, v) * smoothstep(r.y + e, r.y - e, v); }
bool second(vec2 q) { return q.x > ${f(GALLERY.west)} && !(q.x > ${f(STAIR1.x0)} && q.y > ${f(STAIR1.z1)} && q.y < ${f(GALLERY.well[2])}) || q.y > ${f(GALLERY.north)}; }
vec2 atFront(vec2 q) { q -= vec2(${f(FRONT.x)}, ${f(FRONT.z)}); return vec2(q.x * ${f(SN)} - q.y * ${f(CS)}, q.x * ${f(CS)} + q.y * ${f(SN)}); }
float sunlit(vec3 p) {
  if (uSunAt.y <= 0.003) return 0.0; float lit = 0.0, out_ = -uSunAt.x * ${f(CS)} - uSunAt.z * ${f(SN)};
  if (out_ > 0.015) {
    vec2 a = atFront(p.xz); float t = a.y / out_, e = 0.012 + 0.0055 * t; vec3 q = p + uSunAt * t; float s = atFront(q.xz).x, y = q.y;
    if (t > 0.02) {
      for (int i = 0; i < ${BAYS.length}; i++) { vec4 b = BAY[i]; vec2 a = vec2(s - b.x, y); lit = max(lit, smoothstep(b.y + e, b.y - e, length(vec2(a.x, max(0.0, y - b.w)))) * smoothstep(b.z - e, b.z + e, y)); } for (int i = 0; i < ${VEILS.length}; i++) lit *= 1.0 - 0.86 * within(s, VEIL[i].xy, e) * within(y, VEIL[i].zw, e);
      // (The thin poles across them, and the stair that goes up before them.)
      float rungs = min(min(abs(y - 3.0 - 0.04 * (s - 5.0)), abs(y - 5.2 - 0.03 * (s - 7.0))), abs(y - 11.0)); lit *= 1.0 - clamp(0.06 / (2.0 * e), 0.0, 1.0) * smoothstep(0.03 + e, 0.025, rungs);
      vec3 m = p + uSunAt * (a.y - 0.75) / out_; float k = atFront(m.xz).x, h = m.y - ${f(L2)} - (k - ${f(STAIR2.s0)}) * ${f((L3 - L2) / (STAIR2.s1 - STAIR2.s0))}; if (a.y > 0.8 && k > ${f(STAIR2.s0)} && k < ${f(STAIR2.s1)}) lit *= 1.0 - 0.8 * smoothstep(0.30 + e, 0.20, abs(h + 0.05)); if (a.y > ${f(GALLERY.top)} && k > ${f(STAIR2.s1)} && abs(m.y - ${f(L3)}) < 0.1 + 0.75 * uSunAt.y / out_) lit = 0.0;
    }
  }
  { float t = (${f(CRACK.y)} - p.y) / uSunAt.y, r = (${f(CRACK.under)} - p.y) / uSunAt.y, e = 0.03 + 0.0055 * t; vec3 q = p + uSunAt * t, u = p + uSunAt * r; if (t > 0.0) lit = max(lit, within(q.x, vec2(${f(CRACK.x0)}, ${f(CRACK.x1)}), e) * within(q.z, vec2(${f(CRACK.z0)}, ${f(CRACK.z1)}), e) * (r > 0.0 ? within(u.x, vec2(${f(CRACK.x0 + 0.2)}, ${f(CRACK.x1 - 0.2)}), e) * within(u.z, vec2(${f(CRACK.z0)}, ${f(CRACK.z1)}), e) : 1.0)); }
  if (lit <= 0.0) return 0.0;
  // The floors, and the cloth on the loom.
  if (p.y < ${f(L3 - 0.06)}) { vec2 q = atFront((p + uSunAt * (${f(L3)} - p.y) / uSunAt.y).xz); if (q.x > ${f(STAIR2.s1)} && q.y > 0.0 && q.y < (q.x < ${f(GALLERY.till)} ? ${f(GALLERY.broad)} : ${f(GALLERY.top)})) return 0.0; }
  if (p.y < ${f(L2 - 0.06)}) { if (second((p + uSunAt * (${f(L2)} - p.y) / uSunAt.y).xz)) return 0.0; }
  if (p.y < -0.05) { vec2 q = (p + uSunAt * -p.y / uSunAt.y).xz; if (atFront(q).y > 0.0 && q.x < ${f(CLEFT.east)} && !(q.x > ${f(HOLE.x0)} && q.x < ${f(HOLE.x1)} && q.y > ${f(HOLE.z0)} && q.y < ${f(HOLE.z1)}) && !(q.y < ${f(LOOM.edge)} && q.x > ${f(LOOM.left)} && q.x < ${f(LOOM.right)})) return 0.0; }
  { float t = (${f(LOOM.z)} - p.z) / (abs(uSunAt.z) < 1e-4 ? 1e-4 : uSunAt.z); vec3 q = p + uSunAt * t; if (t > 0.06 && t < 60.0 && q.x > ${f(LOOM.x0)} && q.x < ${f(LOOM.x1)} && q.y < ${f(LOOM.top)}) { if (q.y < 5.8) return 0.0; lit *= 0.72; } }
  return lit;
}
`;
/** What moves beside the winch. Of one mesh are the ropes that end at the wheels under the roof, the net of stones, the long cloth and its rod: which of them a point belongs to its x tells (inside/canyon/winch.ts). `uHung`: the lower ends of the ropes; where the net is, and how far it has turned; and of the cloth how much has come off the roll (m), how far its foot has swung (m), how much it flaps.
    By itself (`put.z` above 50; `put.x`: how far it is drawn up, in folds) the hanging high up: it stirs, though there is no window near, and gives way to whoever walks through. */
const pole = front(BANNER.s, BANNER.top, BANNER.o), MANY = /* glsl */`
uniform vec3 uEyeAt; uniform float uSeconds, uDraught; uniform vec4 uHung[6];
/** How far the long cloth is out of the plumb line, so far below its pole. */
float swings(float m) { float k = m / ${f(LONG)}; vec4 h = uHung[5]; return h.y * k * k + h.z * 0.16 * sin(m * 2.1 - uSeconds * 6.0) * k + 0.030 * uDraught * (sin(uSeconds * 0.9 - m * 0.55) + 0.4 * sin(uSeconds * 2.1 - m * 1.3)) * k; }
void many(inout vec3 at, inout vec3 up, vec3 put) {
  if (put.z < 50.0) {
    if (at.x < 500.0) { float k = floor(at.x / 100.0 + 0.5); vec4 h = k < 1.5 ? uHung[0] : k < 2.5 ? uHung[1] : k < 3.5 ? uHung[2] : uHung[3]; at.x += h.x - 100.0 * k; at.z += h.z; at.y = min(at.y + h.y, ${f(ROPE_TOP)}); return; }
    if (at.x < 1500.0) { float c = cos(uHung[4].w), s = sin(uHung[4].w); at.x -= 1000.0; at = vec3(c * at.x + s * at.z, at.y, c * at.z - s * at.x) + uHung[4].xyz; up = vec3(c * up.x + s * up.z, up.y, c * up.z - s * up.x); return; }
    // (What has not come off the roll yet lies round it, every turn inside of the one before.)
    const vec3 X = vec3(${f(SN)}, 0.0, ${f(-CS)}), Z = vec3(${f(CS)}, 0.0, ${f(SN)}); float off = uHung[5].x, rest = ${f(LONG)} - off, r = sqrt(0.0010 + rest * 0.0034); vec3 q, w;
    if (at.x < 2500.0) { float m = -at.y; q = vec3(at.x - 2000.0, 0.0, at.z); w = up; if (m <= off) { q.y = -m; q.z = at.z * min(1.0, 3.0 * (off - m) + 1.0 - step(0.01, rest)) + swings(m); } else { float a = (m - off) / r, k = r * (1.0 - 0.6 * (m - off) / max(rest, 0.01)), c = cos(a), s = sin(a); q.y = -off - k * s; q.z = r - k * c + swings(off); w = vec3(up.x, c * up.y - s * up.z, c * up.z + s * up.y); } }
    else { q = vec3(at.x - 3000.0, at.y - off, at.z + r + swings(off)); w = up; }
    at = vec3(${pole.map(f).join(", ")}) + X * q.x + Z * q.z + vec3(0.0, q.y, 0.0); up = X * w.x + Z * w.z + vec3(0.0, w.y, 0.0); return;
  }
  float thin = up.z > 0.0 ? 0.012 : -0.012; at.z -= thin; // (Both of its sides move as one.)
  float h = ${f(RUG.high)}, low = put.x * (h - 0.34), free = 1.0 - at.y / h, w = uSeconds * 1.05; at.z += 0.10 * put.x * sin(at.y * 15.0) * (0.3 + free); at.y = low + at.y * (h - low) / h;
  vec2 d = at.xz - (uEyeAt - uPlace[3].xyz).xz; float far = length(d), near = 1.0 - smoothstep(0.35, 1.0, far), tall = abs(uEyeAt.y - uPlace[3].y - 1.6) < 1.5 ? 1.0 : 0.0; at.z += (0.045 * (sin(w + at.x * 1.7) + 0.5 * sin(w * 2.3 + at.x * 3.1 + at.y)) * uDraught + 0.05) * free * free * (1.0 - 0.7 * put.x); at.xz += d / max(far, 0.05) * near * tall * 0.62 * smoothstep(0.0, 0.35, free); at.z += thin;
}
`;
/** Light in the dust: how far one looks through each of the slanting columns that come in through the arches, up to what one sees behind them. */
const SHAFTS = /* glsl */`
float shafts(vec3 o, vec3 d, float far) {
  float out_ = -uSunAt.x * ${f(CS)} - uSunAt.z * ${f(SN)}; if (uSunAt.y <= 0.01 || out_ < 0.05) return 0.0; vec2 a = atFront(o.xz), b = vec2(d.x * ${f(SN)} - d.z * ${f(CS)}, d.x * ${f(CS)} + d.z * ${f(SN)}); float ks = (uSunAt.x * ${f(SN)} - uSunAt.z * ${f(CS)}) / out_, ky = uSunAt.y / out_, all = 0.0;
  vec2 q0 = vec2(a.x + a.y * ks, o.y + a.y * ky), q1 = vec2(b.x + b.y * ks, d.y + b.y * ky); q1 += vec2(lessThan(abs(q1), vec2(1e-4))) * 1e-4;
  if (b.y < 0.0) far = min(far, a.y / -b.y);
  for (int i = 0; i < 6; i++) { vec4 w = BAY[i]; vec2 lo = (vec2(w.x - w.y, w.z) - q0) / q1, hi = (vec2(w.x + w.y, w.w + w.y * 0.8) - q0) / q1, n0 = min(lo, hi), n1 = max(lo, hi); float t0 = max(max(n0.x, n0.y), 0.0), t1 = min(min(n1.x, n1.y), far); /* (Below the upper gallery there is none of what comes in over it.) */ if (i > 3) { float t = (${f(L3)} - o.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y); if (d.y > 0.0) t0 = max(t0, t); else t1 = min(t1, t); } float l = max(0.0, t1 - t0); vec3 p = o + d * 0.5 * (t0 + t1); all += l * smoothstep(0.0, 1.6, l) * (0.8 + 0.2 * sin(dot(p, vec3(1.3, 2.1, 0.7)) + uSeconds * 0.3) * sin(dot(p, vec3(-0.7, 1.1, 1.9)) - uSeconds * 0.2)); }
  // (Behind the cloths that hang before them there is less.)
  for (int j = 0; j < ${VEILS.length}; j++) { vec4 w = VEIL[j]; vec2 lo = (w.xz - q0) / q1, hi = (w.yw - q0) / q1, n0 = min(lo, hi), n1 = max(lo, hi); float l = max(0.0, min(min(n1.x, n1.y), far) - max(max(n0.x, n0.y), 0.0)); all -= 0.68 * l * smoothstep(0.0, 1.6, l); } all = max(all, 0.0);
  return all * (0.50 + 1.1 * pow(max(dot(d, uSunAt), 0.0), 4.0));
}
/** Daylight that falls out of the cave high up, once the hanging before it is drawn (uOpened): how bright it is there, and what of it one sees in the dust. */
const vec3 MOUTH = vec3(${f(HATCH.x)}, ${f(L3 + 1.35)}, ${f(CLEFT.north + 0.12)});
// (It is meant for whoever looks up from below, where it is the one bright place under a dark roof; to whoever stands before it it is a gleam.)
vec3 daylight() { return (uSkyTint * vec3(1.05, 0.96, 0.80) + uSunTint_ * 0.10 + uLampTint * 0.5) * uOpened * mix(0.16, 1.0, smoothstep(${f(L3 + 1.5)}, ${f(L3 - 3)}, uEyeAt.y)); }
float bent(float x) { return x / (1.0 + 0.6366 * abs(x)); } // (near enough an arc tangent)
vec3 air(vec3 o, vec3 d, float far) { vec3 c = uSunTint_ * uDust * shafts(o, d, far); if (uOpened > 0.0) { vec3 q = MOUTH - o; float b = dot(q, d), h = sqrt(max(dot(q, q) - b * b, 0.0) + 0.09); c += daylight() * 0.045 * max(bent((far - b) / h) + bent(b / h), 0.0) / h * exp(-0.22 * h); } return c; }
`;
/** What the shared shader does not know: rock in beds, wicker, rope, skeins, what is woven. */
const WITHIES = /* glsl */`
/** Wicker, s wide its strands: every one goes over one stake and under the next. Its slopes, how much light gets into it, how pale each strand is. */
vec4 withies(vec2 lay, float s) { float j = floor(lay.y / s), r = fract(lay.y / s) - 0.5, w = lay.x / (s * 3.4) + mod(j, 2.0); return vec4(0.55 * sin(3.14159265 * w), -r * 2.4, (0.22 + 0.78 * sqrt(max(0.0, 1.0 - 3.6 * r * r))) * (0.72 + 0.27 * cos(3.14159265 * w)), 0.62 + 0.75 * fract(sin(j * 12.99 + floor(lay.x / 0.55 + j * 0.37) * 78.23) * 4375.5)); }
`;
/** Where the water once stood the rock has lost its colour: how it looks then (h: how high over the floor of the cave). */
const PALE_ROCK = /* glsl */`vec3 paleRock(vec3 c, float h, float a) { float grey = dot(c, vec3(0.4, 0.45, 0.15)); return vec3(0.60, 0.555, 0.475) * (0.62 + 0.75 * a) * mix(vec3(1.0), vec3(0.86, 0.95, 0.93), smoothstep(1.6, 0.2, h)) + 0.12 * (grey - 0.4); }
`;
export const STUFF = /* glsl */`
  float px_ = max(length(lx), length(ly)), bk_ = bedAt(vPos.y + heave(vPos.xz)), bw_ = fwidth(bk_); vec2 ledge = vPos.xz * vec2(0.42, 0.84), ledge_x = dFdx(ledge), ledge_y = dFdy(ledge);
#ifdef GLOWS
  // (Small things take their light from the air of the room: here all of it has been thrown back by red rock.)
  if (vGlow.w > 2.5) colour *= LOOSE_;
#endif
#ifndef MOVES // (Rock, lime, skeins on their bars, mud: none of it is on anything that moves.)
  if (skin == 10 || skin == 13 && vHow.z > 0.0305 && vHow.z < 0.0315) {
    // (What the stone tool made is one grey rock; here every bed gets its colour, a little uneven, and the rain has drawn dark skins down over some of it.)
    // (On top of a ledge, where a picture that hangs on the wall would be drawn out into stripes, it is worn stone, seen from above.)
    vec3 far = colour / max(vTint, vec3(0.02)); float top = smoothstep(0.40, 0.70, abs(n.y)); if (top > 0.0) { vec4 worn_ = textureGrad(uStone, vec3(ledge, 3.0), ledge_x, ledge_y); far = mix(far, vec3(0.42 + 1.05 * worn_.a), top); slope = mix(slope, (worn_.rg - 0.5) * 1.2, top); shade = mix(shade, 0.70 + 0.30 * worn_.b, top); }
    vec2 a = lay * vec2(0.19, 0.045), b = lay * vec2(0.31, 0.62); float skin_ = textureGrad(uStone, vec3(a, 3.0), lx * vec2(0.19, 0.045), ly * vec2(0.19, 0.045)).a, blot = textureGrad(uStone, vec3(b, 3.0), lx * vec2(0.31, 0.62), ly * vec2(0.31, 0.62)).a - 0.5; float k = bk_ + 0.16 * blot;
    float fine = floor(k * 5.0 + 0.4 * blot), tone = 1.0 + 0.16 * (fract(fine * 0.61803) - 0.5) * smoothstep(0.35, 0.05, bw_ * 5.0); colour = bedded(k, bw_ * 1.4) * tone * far * (1.0 + 0.5 * blot); colour *= mix(vec3(1.0), vec3(0.50, 0.43, 0.42), smoothstep(0.60, 0.80, skin_) * 0.75 * (1.0 - top)); colour = mix(colour, vec3(0.62, 0.46, 0.33) * (0.6 + 0.7 * g.a), 0.55 * smoothstep(0.35, 0.8, n.y)); shade = mix(1.0, shade, 0.66);
#ifdef LIME
    // Where they live they have washed the rock with lime, up to where a hand reaches, with a line of blue along its edge; every spring again, and by winter some of it has come off. (And over the hearth there is soot.)
    if (vPos.y > -0.1 && vPos.y < 3.4 && (vPos.x > 3.6 || vPos.z > 5.2) && atFront(vPos.xz).y > -0.1) {
      vec2 a2 = vec2(0.19, 0.27), b2 = vec2(1.1, 1.7); float w1 = textureGrad(uStone, vec3(lay * a2 + 0.2, 3.0), lx * a2, ly * a2).a, w2 = textureGrad(uStone, vec3(lay * b2, 3.0), lx * b2, ly * b2).a - 0.5, up = 2.12 + 0.07 * sin(lay.x * 0.9) + 0.03 * sin(lay.x * 2.9 + 1.0) - vPos.y, on = smoothstep(-0.01, 0.02, up + 0.07 * w2) * (1.0 - smoothstep(0.65, 0.69, w1 + 0.22 * w2 + 0.10 * smoothstep(0.55, 0.0, vPos.y))), line = smoothstep(0.115, 0.10, up + 0.03 * w2) * smoothstep(-0.02, 0.0, up);
      vec3 lime = mix(vec3(0.74, 0.665, 0.55), vec3(0.15, 0.25, 0.345), 0.85 * line) * (0.90 + 0.35 * w2) * (0.72 + 0.36 * w1) * (0.80 + 0.28 * g.a); lime *= mix(vec3(0.62, 0.52, 0.42), vec3(1.0), smoothstep(0.0, 0.7, vPos.y + 0.5 * w2)); colour = mix(colour, lime, on); slope *= 1.0 - 0.35 * on; shade = mix(shade, 1.0, 0.3 * on);
      colour *= mix(1.0, 0.16, step(6.0, vPos.x) * smoothstep(1.05, 0.15, length((vPos.zy - vec2(HEARTH, 2.45)) * vec2(0.75, 0.9 - 0.25 * step(2.45, vPos.y))) + 0.5 * w2));
    }
#endif
  } else
#endif
  if (skin == 15 && vHow.z > 0.065 && vHow.z < 0.075) {
    float near = smoothstep(0.75, 0.25, px_ / vHow.y); vec4 w = withies(lay, vHow.y); slope = w.xy * near * vHow.w; colour = vTint * mix(1.0, w.w, 0.75 * near + 0.1) * (0.82 + 0.4 * g.a); shade = mix(0.62, w.z, near);
  } else if (skin == 15 && vHow.z > 0.045 && vHow.z < 0.055) {
    float s = 0.020, near = smoothstep(0.9, 0.3, px_ / s), a = lay.x / s + lay.y / 0.028, r = fract(a) - 0.5; slope = vec2(-r * 1.6, -r * 1.2) * near; colour = vTint * (0.8 + 0.4 * g.a) * mix(0.8, 0.5 + 0.6 * sqrt(max(0.0, 1.0 - 3.6 * r * r)), near);
  }
#ifndef MOVES
  else if (skin == 15 && vHow.z > 0.085 && vHow.z < 0.095) {
    // A skein: hundreds of threads side by side, some drawn tighter than others.
    // (They lie in strands, no two of them as thick; a thread is wound round all of them, so that they stay together.)
    vec2 a = vec2(2.7, 0.19), b = vec2(8.3, 0.41); float s1 = textureGrad(uSkins, vec3(lay * a, 1.0), lx * a, ly * a).a - 0.5, s2 = textureGrad(uSkins, vec3(lay * b + 0.3, 1.0), lx * b, ly * b).a - 0.5, near = smoothstep(0.0040, 0.0012, px_), thick = smoothstep(0.020, 0.005, px_), r = sin(lay.x * 1100.0 + s1 * 14.0 + lay.y * 30.0), w = lay.x * 84.0 + s1 * 9.0 + 1.1 * sin(lay.y * 4.0 + lay.x * 3.0), cut = pow(0.5 + 0.5 * cos(w), 6.0), tie = smoothstep(0.013 + px_, 0.009, abs(lay.y - 0.585 - 0.006 * sin(lay.x * 9.0)));
    colour = vTint * (1.0 + 0.9 * s1 + 0.9 * s2 * thick) * (0.97 + 0.12 * r * near) * (1.0 - 0.50 * cut * thick); colour = mix(colour, vec3(0.70, 0.60, 0.45) * (0.8 + 0.4 * r * near + 0.6 * s2), 0.85 * tie); slope = vec2(1.2 * s1 + 1.6 * s2 * thick + 0.35 * r * near - 0.9 * cut * sin(w) * thick, 0.8 * tie * sin((lay.y - 0.585) * 200.0)); shade *= 1.0 - 0.25 * cut * thick;
  }
#endif
  else if (skin == 15 && vHow.z > 0.105 && vHow.z < 0.115) {
    vec2 a = vec2(0.31, 5.3); float s1 = textureGrad(uSkins, vec3(lay * a, 1.0), lx * a, ly * a).a - 0.5, near = smoothstep(0.0036, 0.0012, px_), r = sin(lay.y * 900.0 + lay.x * 40.0 + s1 * 6.0), turns = lay.y * 330.0 + 3.0 * sin(lay.x * 6.0) + s1 * 5.0, thick = smoothstep(0.012, 0.004, px_); colour = vTint * (1.0 + 0.9 * s1) * (0.92 + 0.22 * r * near) * (1.0 + 0.26 * sin(turns) * thick); slope = vec2(0.0, 1.2 * s1 + 0.5 * r * near + 0.8 * cos(turns) * thick);
  } else if (skin == 14 && vHow.z < 0.001) {
    // Woven, not painted: the threads of the warp stand out as ribs, and every shoot of wool has had a bath of its own.
    float rib = 0.0052, near = smoothstep(1.1, 0.35, px_ * WIDE / rib), a = lay.x * WIDE / rib, row = lay.y * HIGH / 0.0026, bath = fract(sin(floor(row * 0.11) * 12.9898) * 43758.5453) - 0.5, spun = textureGrad(uSkins, vec3(lay * vec2(3.0, 40.0), 1.0), lx * vec2(3.0, 40.0), ly * vec2(3.0, 40.0)).a - 0.5;
    slope = slope * 0.35 + vec2(-0.75 * sin(6.2831853 * a), 0.25 * sin(6.2831853 * (row + 0.5 * floor(a)))) * near; colour *= 1.42 * (1.0 + 0.10 * bath + 0.34 * spun) * (1.0 - near * (0.34 * (0.5 - 0.5 * cos(6.2831853 * a)) + 0.12 * (0.5 - 0.5 * cos(6.2831853 * (row + 0.5 * floor(a))))));
  }
#if defined(HURDLE) && !defined(MOVES)
  if (skin == 12) {
    // Mud on wicker: here thicker, there thinner, brown where rain has run in over a sill; and where a piece has dropped off one sees what holds it.
    vec2 a = vec2(0.23, 0.31), b = vec2(1.3, 1.9), r = vec2(0.52, 0.055), e = vec2(0.115, 0.175); float slow = textureGrad(uStone, vec3(lay * a, 3.0), lx * a, ly * a).a - 0.5, mid = textureGrad(uStone, vec3(lay * b, 3.0), lx * b, ly * b).a - 0.5, run = textureGrad(uStone, vec3(lay * r, 3.0), lx * r, ly * r).a, off_ = textureGrad(uStone, vec3(lay * e + 0.37, 3.0), lx * e, ly * e).a + 0.17 * mid + 0.10 * slow;
    colour *= (1.0 + 0.70 * slow) * (1.0 + 0.45 * mid); colour = mix(colour, colour * vec3(0.66, 0.57, 0.48), 0.75 * smoothstep(0.55, 0.72, run)); float bare = smoothstep(0.690, 0.700, off_) * step(0.93, abs(dot(n.xz, vec2(${f(CS)}, ${f(SN)})))), rim = exp(-abs(off_ - 0.690) * 70.0) * step(0.93, abs(dot(n.xz, vec2(${f(CS)}, ${f(SN)})))), near = smoothstep(0.75, 0.25, px_ / 0.030); vec4 w = withies(lay, 0.030); colour *= 1.0 + 0.16 * rim * (1.0 - bare);
    colour = mix(colour, vec3(0.42, 0.29, 0.17) * mix(1.0, w.w, 0.8 * near), bare); slope = mix(slope, w.xy * near, bare); shade = mix(shade, mix(0.55, w.z, near) * (1.0 - 0.65 * rim), bare);
  }
#endif
`;
/** The gaps between the boards of the lowest floor, all of it that hangs in the air: they are as deep as the boards are thick, and light comes up through every one of them. Whoever looks along a gap looks down through it; aslant one sees only the edge of the next board, on which some of that light lies; where a joist lies below, nothing. (Only at one's feet: from farther off a bright line on the floor looks like a mistake.) */
const GAPS = /* glsl */`
#ifndef MOVES
  if (skin == 11 && n.y > 0.9 && abs(vPos.y) < 0.02 && vPos.x < 3.4 && vPos.z < ${f(CLEFT.south)}) {
    float a = lay.y / 0.2, j = floor(a + 0.5), off = (a - j) * 0.2, h = fract(sin(j * 12.9898) * 43758.5453), w = 0.0026 + 0.0026 * h + 0.0014 * sin(vPos.z * 0.8 + j * 2.4), px2 = max(gap_, 0.0005), here = clamp((w + px2 * 0.5 - abs(off)) / px2, 0.0, 1.0) * min(1.0, 2.0 * w / px2);
    if (here > 0.0) { float shift = -dot(v, normalize(B)) / max(v.y, 0.08) * 0.040, through_ = clamp(1.0 - abs(shift) / (2.0 * w), 0.0, 1.0) * smoothstep(3.2, 1.8, dist), joist = smoothstep(0.62, 0.68, abs(fract((vPos.z + 0.35) / 1.45) - 0.5) * 1.45); vec3 below = glimpse(vPos, -v) * OUT;
      c = mix(c, mix(colour * uSkyTint * 0.105 * dusk() * (1.0 - 0.65 * clamp(abs(shift) / 0.050, 0.0, 1.0)) + c * 0.25, below * 0.72, through_ * sqrt(through_)) * (1.0 - 0.85 * joist), here * (1.0 - smoothstep(3.0, 3.4, vPos.x))); }
  }
  // (What lies out there stands in the light of the canyon, not in that of the room: and what lies under the house in its shade.)
  if (skin == 10) { float in_ = atFront(vPos.xz).y, out_ = vPos.y < -0.3 ? 1.0 : step(in_, -0.45);
    vec3 q = vPos - uSunAt * vPos.y / max(uSunAt.y, 0.02), rock = mix(colour, dot(colour, vec3(0.35, 0.50, 0.15)) * vec3(1.46, 0.88, 0.62), 0.60) * (0.45 + 1.0 * g.a) * thinBeds(vPos.y + heave(vPos.xz) + 0.25 * (g.b - 0.5), bw_ * 0.8, 0.62); float free = vPos.y > -0.3 ? 1.0 : uSunAt.y > 0.0 && uSunAt.x < 0.0 ? smoothstep(0.4, -0.6, atFront(q.xz).y) : 0.0, open = vPos.y > -0.3 || in_ < 0.0 ? 1.0 : 0.16 + 0.44 * smoothstep(-1.0, -10.0, vPos.y) + 0.25 * max(n.y, 0.0);
    c = mix(c, rock * shade * (uSkyTint * (0.50 + 0.30 * N.y) * open + uSunTint_ * (0.055 * open + 0.55 * free * max(dot(N, uSunAt), 0.0))) * OUT * dusk(), out_); }
#endif
  if (uOpened > 0.0 && atFront(vPos.xz).y > -0.2) { vec3 q = MOUTH - vPos; float e = dot(q, q); c += colour * shade * daylight() * (0.25 + 0.75 * max(dot(N, q) / sqrt(e), 0.0)) * 1.7 / (e + 1.1) * smoothstep(-0.3, 0.6, vPos.z - ${f(CLEFT.north)}); }
  c += air(uEyeAt, -v, dist);
`;
/** Where the water stood: on each line it has left a pale crust and a dark thread under it, and small shells that sat there in their thousands; and all the rock up to the last line is bleached. (Lines of water are level, whatever the rock does.) */
const TIDES = /* glsl */`
  float fw = fwidth(vPos.y) + 0.001;
  if (skin == 10) {
    float h = vPos.y - ${f(L3)}, crust = 0.0, wet = 0.0, near_ = 0.0; vec2 a = lay * vec2(0.9, 1.7); float blot = textureGrad(uStone, vec3(a, 3.0), lx * vec2(0.9, 1.7), ly * vec2(0.9, 1.7)).a; const float LINE[${LINES.length}] = float[${LINES.length}](${LINES.map(f).join(", ")});
    for (int i = 0; i < ${LINES.length}; i++) { float d = LINE[i] - h + 0.010 * sin(lay.x * 2.3 + float(i) * 2.0) * (blot - 0.2), wide = 0.045 + 0.085 * fract(float(i) * 0.618 + 0.3); crust = max(crust, smoothstep(-fw, fw, d) * smoothstep(wide * (0.5 + 1.2 * blot), 0.0, d) * (0.55 + 0.45 * fract(float(i) * 0.377))); wet = max(wet, smoothstep(0.045, 0.0, abs(d - wide * 1.25)) * 0.6); near_ = max(near_, smoothstep(0.16, 0.02, abs(d - 0.05))); }
    float under = smoothstep(${f(LINES[LINES.length - 1] + 0.02)}, ${f(LINES[LINES.length - 1] - 0.03)}, h), in2 = smoothstep(13.1, 14.1, vPos.z + 0.5 * (blot - 0.5)); crust *= in2; wet *= in2; near_ *= in2; colour = mix(colour, paleRock(colour, h, g.a), 0.90 * under); shade = mix(shade, 1.0, 0.65 * under); slope *= 1.0 - 0.45 * under; colour *= 1.0 - 0.62 * wet * under; colour = mix(colour, vec3(0.96, 0.925, 0.845) * (0.74 + 0.42 * blot), 0.95 * crust); colour = mix(colour, vec3(0.20, 0.225, 0.15) * (0.6 + 0.8 * blot), 0.55 * smoothstep(0.50, 0.05, h) * step(0.0, h) * (1.0 - crust));
    // (Barnacles: rings with a dark mouth, side by side.)
    vec2 c = lay / 0.030 + 0.55 * vec2(sin(lay.y * 41.0 + 2.0 * blot), sin(lay.x * 37.0)), i2 = floor(c); vec2 e = fract(c) - 0.5; float dice = fract(sin(dot(i2, vec2(12.9898, 78.233))) * 43758.5453), size = 0.16 + 0.24 * dice; e += 0.42 * (vec2(fract(dice * 3.7), fract(dice * 7.3)) - 0.5); float l = length(e) / size, some = step(0.52, dice * near_ * (0.35 + 1.3 * blot)) * smoothstep(0.42, 0.18, px_ / 0.030) * under; float ring_ = smoothstep(1.0, 0.75, l), mouth = smoothstep(0.42, 0.28, l); colour = mix(colour, vec3(0.80, 0.76, 0.67) * (1.0 - 0.75 * mouth), some * ring_); slope = mix(slope, e / max(l * size, 0.01) * (l > 0.35 ? 0.9 : -0.9), some * ring_ * step(0.2, l));
  }
`;
/** What hoists has marks on it, red wool wound round it at every arm's length: so whoever turns the winch sees it run, past their eyes down to the drum, and up again with the basket. (Ropes that move themselves take their marks along.) */
const MARKS = /* glsl */`  if (skin == 15 && vHow.z > 0.045 && vHow.z < 0.055) { bool runs = vLight.x > 0.0 && abs(vPos.z - 1.80) < 0.11 && vPos.x > ${f(WHEEL.x + WHEEL.r - 0.05)} && vPos.x < ${f(WINCH.x - 0.05)} && vPos.y > 1.05; if (runs || vLight.x == 0.0) { float m = abs(fract((lay.x + (runs ? uWound * ${f(2.9 / 1.1 / Math.PI / 2)} : 0.0)) / 1.45) - 0.5) * 1.45, e = 0.004 + px_, on = smoothstep(0.052 + e, 0.052 - e, m), t = 0.5 + 0.5 * sin(lay.x * 900.0); colour = mix(colour, vec3(0.46, 0.050, 0.030) * (0.75 + 0.5 * mix(0.5, t, smoothstep(0.004, 0.001, px_))), on); shade = mix(shade, 1.0, 0.5 * on); } }
`;
/** In the wall of the hall, on the way to the cave: rock that has its colour at the edge of the arch, and has lost it where the cave begins. */
const MOUTH_ROCK = `#ifndef MOVES
  if (skin == 10 && vPos.y > ${f(L3 - 0.1)} && vPos.z < ${f(CLEFT.north + 0.05)} && vPos.z > ${f(CLEFT.north - 0.9)} && abs(vPos.x - ${f(HATCH.x)}) < 0.75) { float blot = textureGrad(uStone, vec3(lay * vec2(0.9, 1.7), 3.0), lx * vec2(0.9, 1.7), ly * vec2(0.9, 1.7)).a - 0.5, far_ = smoothstep(${f(CLEFT.north + 0.05)}, ${f(CLEFT.north - 0.68)}, vPos.z + 0.55 * blot); colour = mix(colour, paleRock(colour, vPos.y - ${f(L3)}, g.a), 0.90 * far_); shade = mix(shade, 1.0, 0.65 * far_); slope *= 1.0 - 0.45 * far_; }
#endif
`;
/** How things look that stand out there: for whoever draws them as forms. */
export const CANYON_HAZE = BEDS + OPEN;
export const CANYON_OUT = BEDS + OPEN + OUTSIDE, CANYON_AIR = SHAFTS, CANYON_SUN = SUN;
/** `WIDE`, `HIGH`: how large the pictures hang there (m). */
export const HALL: Look = { moving: [2, 3, 13, 14, 15],
  sun: SUN, many: MANY, uniforms: () => ({ uOpened: { value: 0 }, uWound: { value: 0 }, uHung: { value: Array.from({ length: 6 }, () => new Vector4()) } }), within: "p.x < 7.0 && p.z > -6.1 && p.z < 8.4", dust: 0.0042, ends: "smoothstep(-0.2, 0.1, vW.y)", panes: "false", stones: "canyon", paints: "canyon",
  reach: (x, y, z, _t, room) => { const [, o] = ofFront(x, z); void room; return x > 6.5 || z < -6.4 || z > 6.2 || o < 0 || Math.abs(y - L2) < 0.12 && floorAt(x, z, L2) === L2 || Math.abs(y - L3) < 0.12 && floorAt(x, z, L3) === L3; },
  own: { head: "#define LOOSE_ vec3(1.30, 1.02, 0.74)\n#define HURDLE\n#define LIME\n#define HEARTH " + f(KITCHEN.z) + "\n#define WIDE 6.4\n#define HIGH 3.2\n" + WITHIES + BEDS + PALE_ROCK + OPEN + SHAFTS + "uniform float uWound;\n", stuff: STUFF + MOUTH_ROCK + MARKS + "  float gap_ = length(vec2(lx.y, ly.y));\n", last: GAPS,
    // (Woven, and with the daylight behind it: the long cloth.)
    glows: "if (skin == 14 && vGlow.w > 1.5) glows = colour * (uSkyTint * 0.40 + uSunTint_ * 0.42 * max(dot(-n, uSunAt), 0.0) * sunlit(vPos - n * 0.03));",
    moves: { head: "uniform float uWound;\n", how: `vec2 o = vec2(${f(WHEEL.x)}, ${f(WHEEL.y)}), d = p.xy - o; float c = cos(uWound), s = sin(uWound); p.xy = o + vec2(c * d.x + s * d.y, c * d.y - s * d.x);` } },
};
/** The rooms behind the doors: the same rock, clay and wool, and a few round holes at most. */
const HEAD = "#define LOOSE_ vec3(1.30, 1.02, 0.74)\n#define WIDE 6.4\n#define HIGH 3.2\n" + WITHIES + BEDS + PALE_ROCK;
export const CELL: Look = { sun: PLAIN_SUN, panes: "skin == 10", ends: "smoothstep(13.97, 14.03, vW.z)", dust: 0.012, stones: "canyon", paints: "canyon", own: { head: HEAD, stuff: STUFF } };
export const TIDE: Look = { ...CELL, /* (The way in lies behind rock.) */ sun: PLAIN_SUN.replace("float lit = 0.0;", `float lit = 0.0; if (p.z < ${f(CAVE.z - CAVE.r + 0.35)} && abs(p.x) < ${f(CAVE.half + 0.14)} && p.y < ${f(L3 + CAVE.tall + 0.14)}) return 0.0;`), dust: 0.020, ends: `smoothstep(${f(CAVE.r + 0.1)}, ${f(CAVE.r - 0.9)}, length(vW.xz - vec2(0.0, ${f(CAVE.z)}))) * smoothstep(${f(L3 - 0.1)}, ${f(L3 + 1.1)}, vW.y)`, reach: (x, y, z) => y < L3 || Math.hypot(x, z - CAVE.z) > CAVE.r + 0.1, own: { head: HEAD, stuff: STUFF.replace("heave(vPos.xz)", `heave(vec2(${f(HATCH.x)} - vPos.x, ${f(CLEFT.north + 12.6)} - vPos.z))`) /* (The beds run on from the hall into the cave, and that lies the other way round.) */ + TIDES } };
