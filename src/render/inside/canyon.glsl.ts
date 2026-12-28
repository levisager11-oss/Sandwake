// What is special about the rooms of the hanging village for whoever draws them: the beds of the rock and their colours, wicker, rope and wool close by, the great cloth, the gaps between the boards, where the sun comes in, and the canyon outside, that one looks into through
// all of it: worked out for every ray that leaves the house, so that it moves as it should when one walks by.
import { BAYS, CRACK, FRONT, GALLERY, HATCH, HOLE, L2, L3, LOOKOUT, LOOM, STAIR1, STAIR2, VEILS, CLEFT, floorAt, ofFront } from "../../inside/canyon/plan";
import { LINES, TIDE as CAVE } from "../../inside/canyon/tide";
import { RUG, WHEEL } from "../../inside/canyon/winch";
import { f, PLAIN_SUN, type Look } from "./room.glsl";

const ROPE_TOP = WHEEL.y;
/** The beds, as in inside/canyon/rock.ts. */
const BEDS = /* glsl */`
float heave(vec2 q) { return 0.10 * sin(q.x * 0.7 + q.y * 0.9) + 0.06 * sin(q.x * 1.9 - q.y * 1.3); }
float bedAt(float y) { return y * 1.25 + 0.45 * sin(y * 1.1) + 0.3 * sin(y * 2.3 + 1.0); }
vec3 dyeOf(float n) { float h = fract(n * 0.61803 + 0.137); return h < 0.18 ? vec3(0.795, 0.685, 0.535) : h < 0.36 ? vec3(0.690, 0.500, 0.305) : h < 0.56 ? vec3(0.680, 0.455, 0.360) : h < 0.78 ? vec3(0.590, 0.345, 0.240) : h < 0.90 ? vec3(0.750, 0.585, 0.480) : vec3(0.445, 0.245, 0.185); }
/** The colour of the rock at a height counted in beds; \`w\`: how many of them lie in one pixel. */
vec3 bedded(float k, float w) { float n = floor(k), e = k - n, s = clamp(w, 0.012, 1.0); return mix(mix(dyeOf(n), dyeOf(n + 1.0), 0.5 * smoothstep(1.0 - s, 1.0, e)), dyeOf(n - 1.0), 0.5 * smoothstep(s, 0.0, e)); }
`;
/** The canyon, for a ray from `o` that goes to `d`: the wall opposite, the river far below, the rock one hangs on, haze between all of it. Heights and widths in metres, as from the house. */
const OUTSIDE = /* glsl */`
const float RIM = 34.0, DEEP = -94.0;
/** How bright all this is to somebody who looks out of a room: eyes that are used to the shade could not see anything out there, if it were as bright as it is. */
const float OUT = 0.40;
float dusk() { return mix(1.0, 0.42, smoothstep(0.20, 0.32, uLampTint.r)); } // (At night there is a moon out there, and lamps in here.)
float farWall(float y, float z) { float k = bedAt(y * 0.17 + 5.0), n = floor(k), e = k - n; return -74.0 - 9.0 * sin(z * 0.023 + 0.9) - 5.0 * sin(z * 0.061 + 2.0) - 1.6 * sin(z * 0.19 + n) - 0.9 * sin(z * 0.47 + n * 2.0) - (y - DEEP) * 0.085 - 3.4 * mix(fract(n * 0.75488 + 0.31), fract((n + 1.0) * 0.75488 + 0.31), smoothstep(0.88, 1.0, e)); }
float rim(float z) { return RIM + 5.0 * sin(z * 0.027 + 2.2) + 3.5 * step(0.35, sin(z * 0.045 + 0.4)) + 1.2 * sin(z * 0.31); }
/** A tower of rock that stands in the canyon by itself: its middle (x, z), how thick it is at its top, how high that lies. How far it is, or 900. */
float tower(vec3 o, vec3 d, vec3 c, float top) { vec2 q = o.xz - c.xy; float A = dot(d.xz, d.xz) + 1e-6, B_ = dot(q, d.xz), t = 900.0, r = c.z + 2.0, y = 0.0; for (int i = 0; i < 4; i++) { float h = B_ * B_ - A * (dot(q, q) - r * r); if (h < 0.0) return 900.0; t = (-B_ - sqrt(h)) / A; vec3 p = o + d * t; y = p.y; r = c.z + clamp(top - y, 0.0, 120.0) * 0.050 + 1.9 * fract(floor(bedAt(y * 0.17 + 5.0)) * 0.75488 + 0.31) + 0.5 * sin(p.x * 0.8 + p.z * 0.5); } return t > 0.0 && y < top + 0.8 * sin(o.x + d.x * 30.0) ? t : 900.0; }
vec3 outside(vec3 o, vec3 d) {
  vec3 sky = uSkyTint * mix(1.10, 0.70, clamp(d.y * 1.3, 0.0, 1.0)) * vec3(1.0, 1.0, 1.03), haze = uSkyTint * mix(vec3(0.62, 0.70, 0.84) * 0.78, vec3(0.20, 0.31, 0.47) * 0.80, smoothstep(0.05, -0.75, d.y)) + uSunTint_ * vec3(0.070, 0.060, 0.048) * (1.0 + 2.5 * pow(max(dot(d, uSunAt), 0.0), 6.0)) * smoothstep(-1.0, -0.1, d.y); float glare = pow(max(dot(d, uSunAt), 0.0), 90.0);
  // (Whoever looks through a doorway of the rock does not look out: there the rooms are, dim from here; only in the cave high up, once its hanging is drawn aside, there is daylight. But for the one window that looks to the table with the aircraft: from across the room it is too bright to see through.)
  if (o.y > 0.0) { float e = d.x > 0.0 ? (${f(CLEFT.east + 0.3)} - o.x) / d.x : 900.0, s = d.z > 0.0 ? (${f(CLEFT.south + 0.3)} - o.z) / d.z : d.z < 0.0 ? (${f(CLEFT.north - 0.3)} - o.z) / d.z : 900.0; vec3 q = o + d * min(e, s); if (d.z > 0.0 && s < e && abs(q.x - ${f(LOOKOUT.x)}) < 0.8 && q.y > ${f(LOOKOUT.sill - 0.4)} && q.y < ${f(LOOKOUT.sill + LOOKOUT.high + 0.4)}) return (uSkyTint * mix(1.25, 0.95, clamp(d.y, 0.0, 1.0)) * (d.y < 0.0 ? vec3(0.95, 0.82, 0.66) : vec3(1.0)) + uSunTint_ * 0.6 * pow(max(dot(d, uSunAt), 0.0), 90.0)) * 1.9 * dusk(); if (d.z < 0.0 && s < e && q.y > ${f(L3)} && abs(q.x - ${f(HATCH.x)}) < 0.9) return (uSkyTint * vec3(0.105, 0.100, 0.088) + uSunTint_ * 0.012 + uLampTint * 0.06) / OUT * dusk(); if (q.y > 0.0 && q.y < 13.0 && (e < s || q.x > -5.3)) return (uSkyTint * vec3(0.0085, 0.0060, 0.0038) + uLampTint * vec3(0.085, 0.048, 0.024)) * (0.6 + 0.4 * smoothstep(0.0, 0.5, abs(d.y))) / OUT; }
  float t = 900.0; vec3 n = vec3(1.0, 0.0, 0.0), p; float kind = 0.0; vec2 mid_ = vec2(0.0); // (0 sky, 1 the wall opposite, 2 the ground, 3 the rock one hangs on, 4 a tower)
  if (d.y < -0.004) { t = (DEEP - o.y) / d.y; kind = 2.0; }
  if (d.x < -0.012) { float q = (-88.0 - o.x) / d.x; for (int i = 0; i < 6; i++) { p = o + d * min(q, 900.0); q = mix(q, (farWall(clamp(p.y, DEEP, RIM + 9.0), p.z) - o.x) / d.x, 0.85); } p = o + d * q; if (q < t && p.y < rim(p.z)) { t = q; kind = 1.0; }
    float a = tower(o, d, vec3(-35.0, -41.0, 4.6), 15.0), b = tower(o, d, vec3(-50.0, 13.0, 2.6), 9.0); if (a < t) { t = a; kind = 4.0; mid_ = vec2(-35.0, -41.0); } if (b < t) { t = b; kind = 4.0; mid_ = vec2(-50.0, 13.0); } }
  if (d.x > 0.004 && d.y < 0.0) { float q = (2.9 - o.x) / d.x; for (int i = 0; i < 4; i++) { p = o + d * q; float k = bedAt(p.y * 0.45 + 2.0); float e = fract(k), m = floor(k); q = mix(q, (2.9 + p.y * 0.055 + 1.1 * mix(fract(m * 0.75488 + 0.31), fract((m + 1.0) * 0.75488 + 0.31), smoothstep(0.6, 1.0, e)) + 0.5 * sin(p.z * 0.6 + k) - o.x) / d.x, 0.7); } if (q > 0.0 && q < t) { t = q; kind = 3.0; } }
  vec3 c = sky + uSunTint_ * 0.8 * glare; if (kind < 0.5) return c * dusk();
  p = o + d * t; float slant = kind > 1.5 && kind < 2.5 ? abs(d.y) : kind > 3.5 ? 0.7 : abs(d.x), lod = clamp(log2(max(t, 1.0) * 0.030 / max(slant, 0.04)), 0.0, 7.0); vec4 g; vec3 dye; float lit = 0.0, open = 1.0; vec3 lamps_ = vec3(0.0);
  if (kind < 1.5 || kind > 3.5) {
    float side = kind > 3.5 ? p.x + p.z : p.z; g = textureLod(uStone, vec3(vec2(side, p.y) * vec2(-1.0 / 46.0, 1.0 / 23.0), 0.0), lod); vec4 g2 = textureLod(uStone, vec3(vec2(p.y, side) * vec2(1.0 / 150.0, 1.0 / 34.0) + 0.3, 0.0), lod + 1.3); float kb = bedAt(p.y * 0.17 + 5.0), soft = smoothstep(0.42, 0.30, fract(floor(kb) * 0.75488 + 0.31)); dye = bedded(kb, 0.05) * mix(0.10 + 0.85 * g.a + 0.80 * g2.a, 1.0, 0.5 * soft); dye = mix(dye, vec3(0.62, 0.47, 0.34) * (0.7 + 0.6 * g.a), 0.55 * soft * (1.0 - fract(kb))); vec3 face = kind > 3.5 ? normalize(vec3(p.x - mid_.x, 0.0, p.z - mid_.y)) : vec3(1.0, 0.0, 0.35 * cos(p.z * 0.061 + 2.0) + 0.4 * cos(p.z * 0.19 + floor(bedAt(p.y * 0.17 + 5.0)))); n = normalize(face + vec3(0.0, 0.12 + 0.8 * soft - (g.g - 0.5) * 1.8, 0.0) + cross(vec3(0.0, 1.0, 0.0), face) * ((g.r - 0.5) + (g2.g - 0.5) * 2.2) * (1.0 - 0.6 * soft));
    // (Morning: the light comes down that wall as the sun climbs over the rock one hangs on. A tower stands free.)
    lit = kind > 3.5 ? smoothstep(-4.0, 3.0, p.y + 30.0 * uSunAt.y / max(length(uSunAt.xz), 0.05) - RIM) : uSunAt.x > 0.01 ? smoothstep(-3.0, 3.0, p.y - (RIM - 2.0 + 6.0 * sin(p.z * 0.07) + p.x * uSunAt.y / uSunAt.x)) : 0.0; open = mix(0.35, 1.0, smoothstep(DEEP, 10.0, p.y)) * mix(0.30, 1.0, smoothstep(0.1, 0.6, min(g.b, g2.b + 0.4 * soft)));
    // (There, too, somebody lives: doors in the rock, and at night a light in some of them.)
    if (kind < 1.5) { vec2 a = vec2(p.z / 5.3, p.y / 6.1), i = floor(a), e = abs(fract(a) - 0.5) * vec2(5.3, 6.1); float dice = fract(sin(dot(i, vec2(12.99, 78.23))) * 43758.5); if (dice < 0.16 && p.y > -34.0 && p.y < 14.0) { float door = smoothstep(0.62, 0.50, e.x) * smoothstep(1.05, 0.90, e.y); dye *= 1.0 - 0.85 * door; if (dice < 0.09) lamps_ = door * vec3(1.0, 0.60, 0.28) * max(uLampTint.r - 0.16, 0.0) * 9.0; } }
  } else if (kind < 2.5) {
    g = textureLod(uStone, vec3(p.xz / 30.0, 3.0), lod); n = vec3(0.0, 1.0, 0.0); float mid = -17.0 + 9.0 * sin(p.z * 0.031) + 4.0 * sin(p.z * 0.083), river = smoothstep(8.0, 6.2, abs(p.x - mid) + 2.5 * (g.a - 0.5)), green = smoothstep(17.0, 9.0, abs(p.x - mid) + 9.0 * (g.a - 0.5)); dye = mix(mix(vec3(0.60, 0.42, 0.27) * (0.6 + 0.8 * g.a), vec3(0.20, 0.235, 0.115), 0.75 * green), vec3(0.10, 0.20, 0.18), river); lit = smoothstep(-3.0, 3.0, p.y + (uSunAt.x > 0.0 ? 2.9 - p.x : p.x + 80.0) * uSunAt.y / max(abs(uSunAt.x), 0.05) - RIM); open = 0.55; if (river > 0.0) dye += river * vec3(0.42, 0.52, 0.55);
  } else { g = textureLod(uStone, vec3(p.zy * vec2(1.0 / 12.0, 1.0 / 6.0), 0.0), clamp(lod + 1.6, 0.0, 8.0)); dye = bedded(bedAt(p.y * 0.45 + 2.0), 0.05) * (0.45 + 1.0 * g.a); n = normalize(vec3(-1.0, 0.2 + (g.g - 0.5) * 2.2, (g.r - 0.5) * 2.2)); lit = uSunAt.x < -0.01 ? smoothstep(-3.0, 3.0, p.y - (RIM - 80.0 * uSunAt.y / -uSunAt.x)) * step(p.y, -1.0) : 0.0; open = 0.7 * mix(0.4, 1.0, smoothstep(0.1, 0.6, g.b)) * smoothstep(1.0, -9.0, p.y) + 0.05; }
  c = dye * (uSkyTint * (0.62 + 0.38 * n.y) * open + uSunTint_ * 0.55 * lit * max(dot(n, uSunAt), 0.0)); c += dye * dye * uSunTint_ * 0.075 * open + lamps_; // (What the walls throw to each other: warm light in every shadow.)
  float far = 1.0 - exp(-max(t - 6.0, 0.0) * (0.0042 + 0.0032 * smoothstep(5.0, -70.0, p.y)));
  return mix(c, haze, far) * dusk();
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
/** What moves and is many: ropes that end at the wheels under the roof (`put`: where the lower end is), and the hanging high up (`put.z` above 50: `put.x` is how far it is drawn up, in folds; it stirs, though there is no window near, and gives way to whoever walks through). */
const MANY = /* glsl */`
uniform vec3 uEyeAt; uniform float uSeconds, uDraught;
void many(inout vec3 at, inout vec3 up, vec3 put) {
  if (put.z < 50.0) { at.xz += put.xz; at.y = min(at.y + put.y, ${f(ROPE_TOP)}); return; }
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
`;
/** What the shared shader does not know: rock in beds, wicker, rope, skeins, what is woven. */
const WITHIES = /* glsl */`
/** Wicker, s wide its strands: every one goes over one stake and under the next. Its slopes, how much light gets into it, how pale each strand is. */
vec4 withies(vec2 lay, float s) { float j = floor(lay.y / s), r = fract(lay.y / s) - 0.5, w = lay.x / (s * 3.4) + mod(j, 2.0); return vec4(0.55 * sin(3.14159265 * w), -r * 2.4, (0.22 + 0.78 * sqrt(max(0.0, 1.0 - 3.6 * r * r))) * (0.72 + 0.27 * cos(3.14159265 * w)), 0.62 + 0.75 * fract(sin(j * 12.99 + floor(lay.x / 0.55 + j * 0.37) * 78.23) * 4375.5)); }
`;
export const STUFF = /* glsl */`
  float px_ = max(length(lx), length(ly)), bk_ = bedAt(vPos.y + heave(vPos.xz)), bw_ = fwidth(bk_);
  if (skin == 10 || skin == 13 && vHow.z > 0.0305 && vHow.z < 0.0315) {
    // (What the stone tool made is one grey rock; here every bed gets its colour, a little uneven, and the rain has drawn dark skins down over some of it.)
    vec3 far = colour / max(vTint, vec3(0.02)); vec2 a = lay * vec2(0.19, 0.045), b = lay * vec2(0.31, 0.62); float skin_ = textureGrad(uStone, vec3(a, 3.0), lx * vec2(0.19, 0.045), ly * vec2(0.19, 0.045)).a, blot = textureGrad(uStone, vec3(b, 3.0), lx * vec2(0.31, 0.62), ly * vec2(0.31, 0.62)).a - 0.5; float k = bk_ + 0.16 * blot;
    float fine = floor(k * 5.0 + 0.4 * blot), tone = 1.0 + 0.16 * (fract(fine * 0.61803) - 0.5) * smoothstep(0.35, 0.05, bw_ * 5.0); colour = bedded(k, bw_ * 1.4) * tone * far * (1.0 + 0.5 * blot); colour *= mix(vec3(1.0), vec3(0.50, 0.43, 0.42), smoothstep(0.60, 0.80, skin_) * 0.75); colour = mix(colour, vec3(0.62, 0.46, 0.33) * (0.6 + 0.7 * g.a), 0.55 * smoothstep(0.35, 0.8, n.y)); shade = mix(1.0, shade, 0.66);
  } else if (skin == 15 && vHow.z > 0.065 && vHow.z < 0.075) {
    float near = smoothstep(0.75, 0.25, px_ / vHow.y); vec4 w = withies(lay, vHow.y); slope = w.xy * near * vHow.w; colour = vTint * mix(1.0, w.w, 0.75 * near + 0.1) * (0.82 + 0.4 * g.a); shade = mix(0.62, w.z, near);
  } else if (skin == 15 && vHow.z > 0.045 && vHow.z < 0.055) {
    float s = 0.020, near = smoothstep(0.9, 0.3, px_ / s), a = lay.x / s + lay.y / 0.028, r = fract(a) - 0.5; slope = vec2(-r * 1.6, -r * 1.2) * near; colour = vTint * (0.8 + 0.4 * g.a) * mix(0.8, 0.5 + 0.6 * sqrt(max(0.0, 1.0 - 3.6 * r * r)), near);
  } else if (skin == 15 && vHow.z > 0.085 && vHow.z < 0.095) {
    // A skein: hundreds of threads side by side, some drawn tighter than others.
    vec2 a = vec2(3.1, 0.23); float s1 = textureGrad(uSkins, vec3(lay * a, 1.0), lx * a, ly * a).a - 0.5, near = smoothstep(0.0040, 0.0012, px_), r = sin(lay.x * 900.0 + s1 * 9.0), strand = sin(lay.x * 176.0 + s1 * 7.0 + 0.8 * sin(lay.y * 5.0)), thick = smoothstep(0.018, 0.005, px_); colour = vTint * (1.0 + 1.0 * s1) * (0.95 + 0.14 * r * near) * (1.0 + 0.24 * strand * thick); slope = vec2(1.1 * s1 + 0.35 * r * near + 0.7 * cos(lay.x * 176.0 + s1 * 7.0 + 0.8 * sin(lay.y * 5.0)) * thick, 0.0);
  } else if (skin == 15 && vHow.z > 0.105 && vHow.z < 0.115) {
    vec2 a = vec2(0.31, 5.3); float s1 = textureGrad(uSkins, vec3(lay * a, 1.0), lx * a, ly * a).a - 0.5, near = smoothstep(0.0036, 0.0012, px_), r = sin(lay.y * 900.0 + lay.x * 40.0 + s1 * 6.0), turns = lay.y * 330.0 + 3.0 * sin(lay.x * 6.0) + s1 * 5.0, thick = smoothstep(0.012, 0.004, px_); colour = vTint * (1.0 + 0.9 * s1) * (0.92 + 0.22 * r * near) * (1.0 + 0.26 * sin(turns) * thick); slope = vec2(0.0, 1.2 * s1 + 0.5 * r * near + 0.8 * cos(turns) * thick);
  } else if (skin == 14 && vHow.z < 0.001) {
    // Woven, not painted: the threads of the warp stand out as ribs, and every shoot of wool has had a bath of its own.
    float rib = 0.0052, near = smoothstep(1.1, 0.35, px_ * WIDE / rib), a = lay.x * WIDE / rib, row = lay.y * HIGH / 0.0026, bath = fract(sin(floor(row * 0.11) * 12.9898) * 43758.5453) - 0.5, spun = textureGrad(uSkins, vec3(lay * vec2(3.0, 40.0), 1.0), lx * vec2(3.0, 40.0), ly * vec2(3.0, 40.0)).a - 0.5;
    slope = slope * 0.35 + vec2(-0.75 * sin(6.2831853 * a), 0.25 * sin(6.2831853 * (row + 0.5 * floor(a)))) * near; colour *= 1.42 * (1.0 + 0.10 * bath + 0.34 * spun) * (1.0 - near * (0.34 * (0.5 - 0.5 * cos(6.2831853 * a)) + 0.12 * (0.5 - 0.5 * cos(6.2831853 * (row + 0.5 * floor(a))))));
  }
#ifdef HURDLE
  if (skin == 12) {
    // Mud on wicker: here thicker, there thinner, brown where rain has run in over a sill; and where a piece has dropped off one sees what holds it.
    vec2 a = vec2(0.23, 0.31), b = vec2(1.3, 1.9), r = vec2(0.52, 0.055), e = vec2(0.115, 0.175); float slow = textureGrad(uStone, vec3(lay * a, 3.0), lx * a, ly * a).a - 0.5, mid = textureGrad(uStone, vec3(lay * b, 3.0), lx * b, ly * b).a - 0.5, run = textureGrad(uStone, vec3(lay * r, 3.0), lx * r, ly * r).a, off_ = textureGrad(uStone, vec3(lay * e + 0.37, 3.0), lx * e, ly * e).a + 0.17 * mid + 0.10 * slow;
    colour *= (1.0 + 0.70 * slow) * (1.0 + 0.45 * mid); colour = mix(colour, colour * vec3(0.66, 0.57, 0.48), 0.75 * smoothstep(0.55, 0.72, run)); float bare = smoothstep(0.690, 0.700, off_) * step(0.93, abs(dot(n.xz, vec2(${f(CS)}, ${f(SN)})))), rim = exp(-abs(off_ - 0.690) * 70.0) * step(0.93, abs(dot(n.xz, vec2(${f(CS)}, ${f(SN)})))), near = smoothstep(0.75, 0.25, px_ / 0.030); vec4 w = withies(lay, 0.030); colour *= 1.0 + 0.16 * rim * (1.0 - bare);
    colour = mix(colour, vec3(0.42, 0.29, 0.17) * mix(1.0, w.w, 0.8 * near), bare); slope = mix(slope, w.xy * near, bare); shade = mix(shade, mix(0.55, w.z, near) * (1.0 - 0.65 * rim), bare);
  }
#endif
`;
/** The gaps between the boards of the lowest floor: one looks through them into the air. (They are as deep as the boards are thick: aslant one sees less through them; and where a joist lies below, nothing.) */
const GAPS = /* glsl */`
  if (skin == 11 && n.y > 0.9 && abs(vPos.y) < 0.02 && vPos.x < 3.1 && vPos.z < ${f(CLEFT.south)}) {
    float a = lay.y / 0.2, j = floor(a + 0.5), off = (a - j) * 0.2, h = fract(sin(j * 12.9898) * 43758.5453), w = 0.0030 + 0.0040 * h + 0.0055 * max(0.0, sin(vPos.z * 0.8 + j * 2.4)) * h; float shift = -dot(v, normalize(B)) / max(v.y, 0.08) * 0.045, lo = max(-w, -w - shift), hi = min(w, w - shift), wide = max(hi - lo, 0.0), px2 = max(gap_, 0.0006);
    float seen_ = clamp((wide * 0.5 + px2 * 0.5 - abs(off - (lo + hi) * 0.5)) / px2, 0.0, 1.0) * min(1.0, wide / px2); seen_ *= smoothstep(0.68, 0.64, abs(fract((vPos.z + 0.35) / 1.45) - 0.5) * 1.45); c = mix(c, outside(vPos, -v) * OUT, seen_);
  }
  // (What lies out there stands in the light of the canyon, not in that of the room.)
  if (skin == 10 && atFront(vPos.xz).y < -0.45) c = colour * shade * (uSkyTint * (0.50 + 0.30 * N.y) + uSunTint_ * (0.055 + 0.50 * max(dot(N, uSunAt), 0.0))) * OUT * mix(1.0, 0.75, smoothstep(0.0, -10.0, vPos.y)) * dusk();
  c += uSunTint_ * uDust * shafts(uEyeAt, -v, dist);
`;
/** Where the water stood: on each line it has left a pale crust and a dark thread under it, and small shells that sat there in their thousands; and all the rock up to the last line is bleached. (Lines of water are level, whatever the rock does.) */
const TIDES = /* glsl */`
  float fw = fwidth(vPos.y) + 0.001;
  if (skin == 10) {
    float h = vPos.y - ${f(L3)}, crust = 0.0, wet = 0.0, near_ = 0.0; vec2 a = lay * vec2(0.9, 1.7); float blot = textureGrad(uStone, vec3(a, 3.0), lx * vec2(0.9, 1.7), ly * vec2(0.9, 1.7)).a; const float LINE[${LINES.length}] = float[${LINES.length}](${LINES.map(f).join(", ")});
    for (int i = 0; i < ${LINES.length}; i++) { float d = LINE[i] - h + 0.010 * sin(lay.x * 2.3 + float(i) * 2.0) * (blot - 0.2), wide = 0.045 + 0.085 * fract(float(i) * 0.618 + 0.3); crust = max(crust, smoothstep(-fw, fw, d) * smoothstep(wide * (0.5 + 1.2 * blot), 0.0, d) * (0.55 + 0.45 * fract(float(i) * 0.377))); wet = max(wet, smoothstep(0.045, 0.0, abs(d - wide * 1.25)) * 0.6); near_ = max(near_, smoothstep(0.16, 0.02, abs(d - 0.05))); }
    float under = smoothstep(${f(LINES[LINES.length - 1] + 0.02)}, ${f(LINES[LINES.length - 1] - 0.03)}, h), grey = dot(colour, vec3(0.4, 0.45, 0.15)); colour = mix(colour, vec3(0.60, 0.555, 0.475) * (0.62 + 0.75 * g.a) * mix(vec3(1.0), vec3(0.86, 0.95, 0.93), smoothstep(1.6, 0.2, h)) + 0.12 * (grey - 0.4), 0.90 * under); shade = mix(shade, 1.0, 0.65 * under); slope *= 1.0 - 0.45 * under; colour *= 1.0 - 0.62 * wet * under; colour = mix(colour, vec3(0.96, 0.925, 0.845) * (0.74 + 0.42 * blot), 0.95 * crust); colour = mix(colour, vec3(0.20, 0.225, 0.15) * (0.6 + 0.8 * blot), 0.55 * smoothstep(0.50, 0.05, h) * step(0.0, h) * (1.0 - crust));
    // (Barnacles: rings with a dark mouth, side by side.)
    vec2 c = lay / 0.030 + 0.55 * vec2(sin(lay.y * 41.0 + 2.0 * blot), sin(lay.x * 37.0)), i2 = floor(c); vec2 e = fract(c) - 0.5; float dice = fract(sin(dot(i2, vec2(12.9898, 78.233))) * 43758.5453), size = 0.16 + 0.24 * dice; e += 0.42 * (vec2(fract(dice * 3.7), fract(dice * 7.3)) - 0.5); float l = length(e) / size, some = step(0.52, dice * near_ * (0.35 + 1.3 * blot)) * smoothstep(0.42, 0.18, px_ / 0.030) * under; float ring_ = smoothstep(1.0, 0.75, l), mouth = smoothstep(0.42, 0.28, l); colour = mix(colour, vec3(0.80, 0.76, 0.67) * (1.0 - 0.75 * mouth), some * ring_); slope = mix(slope, e / max(l * size, 0.01) * (l > 0.35 ? 0.9 : -0.9), some * ring_ * step(0.2, l));
  }
`;
export const CANYON_OUT = BEDS + OUTSIDE, CANYON_AIR = SHAFTS;
/** `WIDE`, `HIGH`: how large the pictures hang there (m). */
export const HALL: Look = {
  sun: SUN, many: MANY, within: "p.x < 7.0 && p.z > -6.1 && p.z < 8.4", dust: 0.0042, ends: "smoothstep(-0.2, 0.1, vW.y)", panes: "false", stones: "canyon", paints: "canyon",
  reach: (x, y, z, _t, room) => { const [, o] = ofFront(x, z); void room; return x > 6.5 || z < -6.4 || z > 6.2 || o < 0 || Math.abs(y - L2) < 0.12 && floorAt(x, z, L2) === L2 || Math.abs(y - L3) < 0.12 && floorAt(x, z, L3) === L3; },
  own: { head: "#define HURDLE\n#define WIDE 6.4\n#define HIGH 3.2\n" + WITHIES + CANYON_OUT + SHAFTS, stuff: STUFF + "  float gap_ = length(vec2(lx.y, ly.y));\n", last: GAPS },
};
/** The rooms behind the doors: the same rock, clay and wool, and a few round holes at most. */
const HEAD = "#define WIDE 6.4\n#define HIGH 3.2\n" + WITHIES + BEDS;
export const CELL: Look = { sun: PLAIN_SUN, panes: "skin == 10", ends: "smoothstep(13.97, 14.03, vW.z)", dust: 0.012, stones: "canyon", paints: "canyon", own: { head: HEAD, stuff: STUFF } };
export const TIDE: Look = { ...CELL, /* (The way in lies behind rock.) */ sun: PLAIN_SUN.replace("float lit = 0.0;", `float lit = 0.0; if (p.z < ${f(CAVE.z - CAVE.r + 0.35)} && abs(p.x) < ${f(CAVE.half + 0.14)} && p.y < ${f(L3 + CAVE.tall + 0.14)}) return 0.0;`), dust: 0.020, ends: "1.0", own: { head: HEAD, stuff: STUFF + TIDES } };
