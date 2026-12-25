// The sandstone of the caves, from outside and from within: the skins of the great rocks laid on finer, since one stands
// before it with a lamp. Where rain and sun have never been it keeps the colours it was laid down in.
import { WIND } from "../../world/dunes";
import { FACE, FACE_M, GRAIN, RUST, STONE, TIMBER, WALL } from "../rocks/skins";
import { RANGES } from "../rocks/walls";
import { FALL_WALL_GLSL, fallHere } from "../falls.glsl";
import { TABLE } from "./past.glsl";
import { Vector4, type IUniform } from "three";

/** What it is made of, beside the others in mould.ts (10 to 13 are the giant's). */
export const ROCK = 8, CLAY = 9, WOOL = 14;
/** Said of the sand on the floor in place of its height over the sand (m): its `age` tells how open it lies, its wear how rippled it is. */
export const FLOOR = 99;
/** Daylight as it is kept with every point: the dark needs the finer steps. (Its cube is what one sees: a little more than there is
 * where there is little, as it is to an eye that has got used to it.) */
export const kept = (light: number): number => Math.min(1, Math.max(0, light)) ** 0.26;

export const caveUniforms: Record<string, IUniform> = {
  ...fallHere,
  // Where a shaft of sun meets the floor, and what it throws back into the room (the same for all colours: the light has its own).
  uGlow: { value: new Vector4(0, 0, 0, 0) },
  // The painted wall: across it, up it (both 0 to 1), and out of it (m).
  uWallX: { value: new Vector4() }, uWallY: { value: new Vector4() }, uWallZ: { value: new Vector4(0, 0, 0, 99) }, uDrawn: { value: null },
};

const F = RANGES.face, vec = (r: typeof F): string => `vec3(${r.low.toFixed(2)}, ${(r.high - r.low).toFixed(2)}, ${r.steep.toFixed(3)})`;
/** For what stands in the light of a shaft: `glow`, and the sand on the floor. */
export const CAVE_GLOW_GLSL = /* glsl */`
uniform vec4 uGlow;
// What the shaft of sun lights from its place on the floor.
vec3 glow(vec3 p, vec3 n) {
  if (uGlow.w <= 0.0) return vec3(0.0);
  vec3 to = uGlow.xyz + vec3(0.0, 0.25, 0.0) - p; float q = dot(to, to), l = inversesqrt(q + 0.01);
  return uSunLight * vec3(1.0, 0.80, 0.58) * uGlow.w * (max(dot(n, to) * l, 0.0) / (1.2 + q) + 0.013);
}
// What the lamp has lit comes back from all the walls, warmer than it was: at night, or with the storm outside, that is what shows
// how large a room is.
vec3 room(vec3 p) { vec3 to = uTorch.xyz - p; return vec3(1.0, 0.50, 0.20) * uTorch.w * 0.020 * smoothstep(280.0, 30.0, dot(to, to)); }
// As sunPast, but from nine places of the table, not four: whoever stands beside a patch of sun on the floor sees its edge.
float sunIn(vec3 p, vec3 n, float loose) {
  float dune = smoothstep(-1.0, 1.0, (p.y - uPastHow.z) / uPastHow.w);
  if (uPastHow.x <= 0.0) return dune;
  float texel = 1.0 / (${TABLE}.0 * max(uPastHow.y, 1e-5)); vec4 q = vec4(p + n * (0.010 + 1.2 * texel), 1.0);
  vec2 at = vec2(dot(q, uPastX), dot(q, uPastY)) * ${TABLE}.0, f = fract(at); ivec2 i = ivec2(floor(at));
  if (min(at.x, at.y) < 3.0 || max(at.x, at.y) > ${TABLE - 3}.0) return dune;
  float d = max(dot(q, uPastZ) + (0.015 + 1.5 * texel + loose) * uPastHow.y, 0.0001);
  vec3 u = vec3(0.5 * (1.0 - f.x) * (1.0 - f.x), 0.5 + f.x - f.x * f.x, 0.5 * f.x * f.x), v = vec3(0.5 * (1.0 - f.y) * (1.0 - f.y), 0.5 + f.y - f.y * f.y, 0.5 * f.y * f.y);
  float dark = 0.0;
  for (int y = 0; y < 3; y++) dark += v[y] * dot(u, step(vec3(d), vec3(nearerThere(i + ivec2(-1, y - 1)), nearerThere(i + ivec2(0, y - 1)), nearerThere(i + ivec2(1, y - 1)))));
  return dune * (1.0 - dark * uPastHow.x);
}
// What is left of the sun where nobody has worked out how it gets in (see past.ts): what sees no sky has none. day: how much it sees.
float untold(vec3 p, float day) {
  vec2 at = abs(vec2(dot(vec4(p, 1.0), uPastX), dot(vec4(p, 1.0), uPastY)) - 0.5);
  return uPastHow.x < 1.0 || max(at.x, at.y) > 0.49 ? smoothstep(0.20, 0.55, day) : 1.0;
}
// The colour of the sand in a cave, and the way it faces: ripples (0 to 1) only as far in as the wind gets.
vec3 caveSand(highp sampler2DArray skins, vec2 at, float ripples, float dist, inout vec3 n) {
  vec4 wide = texture(skins, vec3(at / 2.9, ${RUST}.0)), grit = texture(skins, vec3(at / 0.47, ${GRAIN}.0));
  float near = 1.0 - smoothstep(5.0, 16.0, dist), across = dot(at, vec2(${(-WIND.z).toFixed(3)}, ${WIND.x.toFixed(3)})), wave = dot(at, vec2(${WIND.x.toFixed(3)}, ${WIND.z.toFixed(3)})) * 41.0 + (wide.a - 0.44) * 9.0 + 2.0 * sin(across * 5.0);
  float r = ripples * (1.0 - smoothstep(6.0, 22.0, dist));
  n = normalize(n + vec3(${WIND.x.toFixed(3)}, 0.0, ${WIND.z.toFixed(3)}) * cos(wave) * r * 0.13 - vec3(wide.x - 0.5, 0.0, wide.y - 0.5) * 0.10 - vec3(grit.x - 0.498, 0.0, grit.y - 0.498) * 0.55 * near);
  return mix(vec3(0.70, 0.602, 0.478), vec3(0.455, 0.355, 0.255), clamp(0.40 + (wide.a - 0.44) * 0.7 + (grit.a - 0.5) * 0.8 * near - 0.12 * sin(wave) * r, 0.0, 1.0));
}
`;
/** The red rock at a waterfall, and the light that has come through the water. */
const FALLS_GLSL = FALL_WALL_GLSL + /* glsl */`
vec3 intoFall(vec3 d) { return vec3(dot(d.xz, uFallWay.xy) * uFallWay.z, d.y, uFallWay.x * d.z - uFallWay.y * d.x); }
// How much of the light that comes along w to a place q (both in the space of the fall) gets through the falling water: threads and gaps, that run down over whatever they fall on. soft: how blurred.
float watered(vec3 q, vec3 w, float soft) {
  float a = q.z + 19.0;
  if (a <= 0.0 || w.z > -0.08) return 1.0;
  vec2 at = q.xy - w.xy * (a / w.z); float t = uTime * 0.62;
  float one = textureLod(uSkins, vec3(at.y * 0.030 + t, at.x * 0.110, ${TIMBER}.0), 1.0 + soft).a, two = textureLod(uSkins, vec3(at.x * 0.045, at.y * 0.024 + t * 0.8, ${RUST}.0), 0.5 + soft).a;
  return mix(1.0, clamp(0.95 + (one - 0.5) * 1.5 + (two - 0.44) * 2.2, 0.38, 1.7), smoothstep(8.5, 4.5, abs(at.x)));
}
// The net of light that a pool throws up on the rock over it.
float netted(vec3 p) {
  vec2 q = (p.xz + p.y * vec2(0.37, 0.61)) * 0.16; float a = textureLod(uSkins, vec3(q + uTime * vec2(0.021, 0.013), ${RUST}.0), 4.2).a - 0.44, b = textureLod(uSkins, vec3(q.yx * 1.31 - uTime * vec2(0.017, 0.024), ${RUST}.0), 4.2).a - 0.44;
  float line = 1.0 - smoothstep(0.0, 0.075, abs(a - b)); return line * line;
}
// The rock itself: what the caves are made of, in the colours of the canyon; paler where no weather comes. And outside wet and dark, with moss on what looks up.
vec3 reddened(vec3 stone, float bed, float deep) {
  float layer = 0.5 + 0.5 * sin(bed * 0.72 + 1.4 * sin(bed * 0.23 + 1.0));
  return dot(stone, vec3(0.34, 0.42, 0.24)) * mix(mix(vec3(2.00, 0.98, 0.64), vec3(2.10, 1.42, 1.02), smoothstep(0.45, 0.85, layer)), vec3(1.48, 1.18, 0.95), deep * 0.80);
}
void overgrown(vec3 p, vec3 G, inout vec3 N, inout vec3 colour, inout float shine, inout float gloss) {
  vec3 q = byFall(p);
  // (Never as fine as it is painted: or every edge of the moss would fall into dots.)
  vec4 tuft = texture(uSkins, vec3((q.xz + q.y * vec2(0.4, 0.7)) * 0.21, ${RUST}.0), 2.5), leaf = texture(uSkins, vec3((q.xy + q.zz) * 0.83, ${GRAIN}.0));
  float wet = smoothstep(1.0, -7.0, q.z + (tuft.a - 0.44) * 5.0) * smoothstep(34.0, 12.0, length(q + vec3(0.0, 0.0, 16.0))), run = smoothstep(0.52, 0.62, texture(uSkins, vec3(q.x * 0.21, q.y * 0.034, ${STONE}.0)).a);
  colour *= mix(1.0, 0.50 - 0.12 * run, wet);
  // (It needs light: far in there is none, and none under the brow but a film.)
  float moss = smoothstep(0.02, 0.42, wet * (0.30 + 0.60 * smoothstep(-0.25, 0.75, G.y)) * (1.0 - smoothstep(-11.0, -6.0, q.z)) + (tuft.a - 0.44) * 1.3 + (leaf.a - 0.5) * 0.10 - 0.30);
  // (Where one walks it is worn off.)
  moss *= 1.0 - 0.85 * smoothstep(1.35, 0.55, abs(q.z + 12.7 + 0.0165 * q.x * q.x + (tuft.x - 0.5) * 1.6)) * smoothstep(0.6, 0.9, G.y) * smoothstep(2.0, 0.6, q.y);
  colour = mix(colour, mix(vec3(0.036, 0.042, 0.017), vec3(0.128, 0.130, 0.056), clamp(leaf.a * 1.7 - 0.35 + (tuft.a - 0.44) * 0.8, 0.0, 1.0)), moss * 0.90); N = normalize(N + vec3(leaf.x - 0.5, 0.0, leaf.y - 0.5) * moss * 1.2);
  shine = 0.11 * wet * (1.0 - 0.8 * moss) * (0.6 + 0.6 * run); gloss = 0.56;
}
`;
export const CAVE_GLSL = CAVE_GLOW_GLSL + FALLS_GLSL + /* glsl */`
uniform vec4 uWallX, uWallY, uWallZ;
uniform sampler2D uDrawn;
// One skin from one side: 0 along x, 1 from above, 2 along z.
vec4 skin(vec3 q, vec3 dx, vec3 dy, int side, float size, float layer, vec2 shift) {
  vec2 u = side == 0 ? q.zy : side == 1 ? q.xz : q.xy, ux = side == 0 ? dx.zy : side == 1 ? dx.xz : dx.xy, uy = side == 0 ? dy.zy : side == 1 ? dy.xz : dy.xy;
  return textureGrad(uSkins, vec3(u / size + shift, layer), ux / size, uy / size);
}
vec3 pushed(vec4 t, int side) { vec2 l = t.xy - 0.498; return side == 0 ? vec3(0.0, l.y, l.x) : side == 1 ? vec3(l.x, 0.0, l.y) : vec3(l, 0.0); }

// Burnt clay: metres round it, and how far up (0 foot, 1 rim). Bands and a zigzag that somebody has painted, dust, and salt that has come out of it.
vec3 clay(vec2 on, float mottle, float grit, float age) {
  float up = on.y + mottle * 0.02, zig = abs(fract(on.x * 7.0) - 0.5) * 0.10, band = smoothstep(0.012, 0.004, abs(abs(up - 0.70) - 0.045)) + smoothstep(0.014, 0.005, abs(up - 0.655 - zig)) * step(abs(up - 0.70), 0.04) + smoothstep(0.012, 0.004, abs(up - 0.42));
  vec3 c = mix(vec3(0.335, 0.170, 0.095), vec3(0.455, 0.300, 0.190), clamp(0.45 + mottle * 1.6 + grit * 0.5, 0.0, 1.0));
  c = mix(c, vec3(0.060, 0.044, 0.036), min(band, 1.0) * smoothstep(-0.28, 0.10, mottle + grit * 0.6) * 0.85);
  return mix(c, vec3(0.56, 0.50, 0.42), smoothstep(0.10, 0.34, mottle + 0.25 * smoothstep(0.35, 0.0, on.y)) * 0.6 * age);
}
// A woven carpet: metres across it from its middle, and along it.
vec3 wool(vec2 on, float weave, float mottle) {
  vec2 q = floor(vec2(abs(on.x), on.y) / 0.018) * 0.018;
  float diamond = abs(fract(q.y / 0.36) - 0.5) * 0.36 + q.x * 0.62;
  vec3 c = vec3(0.225, 0.048, 0.034);
  c = mix(c, vec3(0.060, 0.045, 0.050), step(diamond, 0.15)); c = mix(c, vec3(0.46, 0.36, 0.23), step(diamond, 0.105)); c = mix(c, vec3(0.30, 0.115, 0.040), step(diamond, 0.060));
  c = mix(c, vec3(0.42, 0.33, 0.21), step(0.30, q.x) * step(q.x, 0.335)); c = mix(c, vec3(0.055, 0.042, 0.048), step(0.37, q.x) * step(0.5, fract(q.y / 0.09)));
  return mix(c, vec3(0.42, 0.34, 0.25) * (0.5 + dot(c, vec3(0.8))), 0.34 + mottle * 0.5) * (0.72 + 0.55 * weave);
}

/** at: in the place's own directions. bed: metres up through its beds. deep: 0 outside, 1 where no weather comes. */
void rock(vec3 at, vec3 V, float dist, float bed, float deep, float above, bool red, inout vec3 N, inout vec3 colour, inout float open) {
  vec3 G = N, dx = dFdx(at), dy = dFdy(at), flat_ = cross(dy, dx); flat_ *= sign(dot(flat_, V)) / max(length(flat_), 1e-9);
  // (Half as its points tell, half as it really lies: on a ledge the two differ, and the skins would be drawn out long.)
  float agree = dot(flat_, G); vec3 a = abs(G + flat_ * (agree < 0.0 ? 0.0 : 1.4 * max(1.0 - deep, smoothstep(0.84, 0.62, agree)))), w = a * a / dot(a, a); w *= w; w -= min(w.x, min(w.y, w.z)); w /= w.x + w.y + w.z;
  // Laid on from the two sides it faces most.
  int one = w.x > max(w.y, w.z) ? 0 : w.y > w.z ? 1 : 2, two = w.x > 0.0 && one != 0 ? 0 : w.y > 0.0 && one != 1 ? 1 : 2;
  float k = one == 0 ? w.x : one == 1 ? w.y : w.z; k = max(smoothstep(0.30, 0.70, k), smoothstep(uLevel > 1 ? 40.0 : 14.0, uLevel > 1 ? 60.0 : 24.0, dist));
  float near = 1.0 - smoothstep(18.0, 60.0, dist), hand = uLevel > 0 ? 1.0 - smoothstep(4.0, 13.0, dist) : 0.0;
  const vec3 FACES = ${vec(F)};
  // (The stains run with the beds, which lean here one way and there another.)
  vec3 laid = vec3(at.x, bed, at.z); vec4 big = skin(laid, dx, dy, one == 1 ? 0 : one, 64.0, ${WALL}.0, vec2(0.37, 0.12));
  if (k < 0.99 && one != 1 && two != 1) big = mix(skin(laid, dx, dy, two, 64.0, ${WALL}.0, vec2(0.37, 0.12)), big, k); 
  // (Where two slabs meet the beds of one become those of the other within a hand's breadth: there none are drawn.)
  float whole = smoothstep(2.4, 1.4, (abs(dFdx(bed)) + abs(dFdy(bed))) / max(length(dx) + length(dy), 1e-6));
  big.a = 0.535 + clamp(big.a - 0.535, -0.17, 0.2) * whole;
  vec4 f1 = skin(at, dx, dy, one, ${(FACE_M * 0.55).toFixed(1)}, ${FACE}.0, vec2(0.0)), f2 = k < 0.99 ? skin(at, dx, dy, two, ${(FACE_M * 0.55).toFixed(1)}, ${FACE}.0, vec2(0.0)) : f1;
  vec4 g1 = vec4(0.498, 0.498, 0.74, 0.492), g2 = g1, h1 = g1, h2 = g1;
  if (near > 0.0) { g1 = skin(at, dx, dy, one, 4.3, ${GRAIN}.0, vec2(0.21, 0.4)); g2 = k < 0.99 ? skin(at, dx, dy, two, 4.3, ${GRAIN}.0, vec2(0.21, 0.4)) : g1; }
  if (hand > 0.0) { h1 = skin(at, dx, dy, one, 0.93, ${GRAIN}.0, vec2(0.7, 0.1)); h2 = k < 0.99 ? skin(at, dx, dy, two, 0.93, ${GRAIN}.0, vec2(0.7, 0.1)) : h1; }
  vec4 face = mix(f2, f1, k), grain = mix(vec4(0.498, 0.498, 0.74, 0.492), mix(g2, g1, k), near), fine = mix(vec4(0.498, 0.498, 0.74, 0.492), mix(h2, h1, k), hand);
  float high = FACES.x + FACES.y * face.z, loose = (face.a - 0.485) * 1.1 + (grain.a - 0.5) * 0.7;

  // Sand on what lies flat, on every ledge, and blown up against its foot.
  float lies = smoothstep(0.80, 0.99, G.y + loose * 0.55 - 0.05 * deep); lies = max(lies, 1.0 - smoothstep(-0.03, 0.14 + 0.55 * max(G.y, 0.0), above + loose * 1.2));
  float bite = 1.0 - lies * 0.8;
  vec3 rough_ = mix(pushed(f2, two), pushed(f1, one), k) / FACES.z * mix(0.9, 0.7, deep) + (mix(pushed(g2, two), pushed(g1, one), k) * near * 1.4 + mix(pushed(h2, two), pushed(h1, one), k) * hand * 1.15);
  N = normalize(G - rough_ * bite);

  // Pale stone in beds of rose, ochre and cream; dark varnish hangs down where the weather is; deep inside rust has drawn rings through it.
  float tone = 0.56 + (big.a - 0.535) * mix(1.1, 0.35, deep) + (face.a - 0.485) * 0.95 + (grain.a - 0.492) * 0.55 + (fine.a - 0.492) * 0.45, thin = bed + (big.a - 0.5) * 0.9 + (face.a - 0.485) * 0.5;
  tone = 0.56 + (tone - 0.56) * 1.2;
  vec2 band = 0.5 + 0.5 * whole * vec2(sin(thin * 1.9 + 0.7), sin(thin * 0.83 + 2.1 * sin(thin * 0.31)));
  vec3 body = mix(mix(vec3(0.300, 0.234, 0.196), vec3(0.318, 0.246, 0.184), band.x), vec3(0.330, 0.278, 0.228), band.y * 0.55);
  float ring = sin(thin * 13.0 + 5.0 * sin(thin * 1.3)) * whole, rust = smoothstep(0.35, 0.95, ring) * smoothstep(0.25, 0.8, band.x);
  body = mix(body, mix(vec3(0.355, 0.268, 0.200), vec3(0.268, 0.150, 0.098), rust * 0.75) + vec3(0.075, 0.062, 0.045) * smoothstep(-0.55, -0.95, ring), deep * 0.8 + 0.12);
  vec3 stone = tone < 0.55 ? mix(vec3(0.060, 0.050, 0.045) + deep * vec3(0.05, 0.032, 0.02), body, smoothstep(0.06, 0.57, tone)) : mix(body, vec3(0.470, 0.402, 0.328), smoothstep(0.54, 1.0, tone));
  float crack = clamp(grain.z * 1.35, 0.0, 1.0) * clamp(0.25 + fine.z * 1.02, 0.0, 1.0) * clamp(1.0 + min(high + 0.05, 0.0) * mix(2.0, 3.0, deep), 0.42, 1.0);
  stone *= mix(0.62, 1.0, crack);

  if (red) stone = reddened(stone, bed, deep);
  // What somebody has drawn there: it holds on what stands out and has gone from what has crumbled.
  float off = dot(vec4(at, 1.0), uWallZ);
  if (deep > 0.3 && abs(off) < 1.3 && dot(G, uWallZ.xyz) > 0.25) {
    vec2 u = vec2(dot(vec4(at, 1.0), uWallX), dot(vec4(at, 1.0), uWallY));
    if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0) {
      vec3 drawn = texture(uDrawn, u).rgb; float worn = (grain.a - 0.492) * 0.9 + (fine.a - 0.492) * 0.8 + (face.a - 0.485) * 1.3 + (crack - 0.85) * 0.5;
      vec3 there = smoothstep(vec3(0.24), vec3(0.50), drawn * (red ? 1.35 : 1.0) + worn * 0.42) * (0.62 + 0.3 * clamp(worn * 1.4 + 0.5, 0.0, 1.0));
      stone = mix(stone, vec3(0.315, 0.090, 0.040), there.r); stone = mix(stone, vec3(0.030, 0.025, 0.022), there.g); stone = mix(stone, vec3(0.66, 0.60, 0.50), there.b);
    }
  }
  // (Warmer than it is by itself: it is mostly in the shade that one sees it here, and shade takes on the colour of the sand all round.)
  vec3 sand = SAND * (red ? mix(vec3(1.00, 0.76, 0.60), vec3(1.02, 0.95, 0.84), deep) : vec3(1.02, 0.95, 0.84)) * (0.95 + (grain.a - 0.5) * 0.3 + (fine.a - 0.5) * 0.35);
  float ledge = G.y - rough_.y * bite, dusty = max((1.0 - smoothstep(0.0, 5.0, above + loose * 5.0)) * mix(0.10, 0.45, smoothstep(-0.05, 0.45, ledge + loose * 0.5)) * (1.0 - 0.6 * deep), smoothstep(0.42, 0.86, ledge + loose * 0.6) * 0.6);
  colour = mix(mix(stone, sand * 0.86, dusty), sand, lies);
  open = mix(1.0, crack, 0.85 * (1.0 - lies));
}
`;
