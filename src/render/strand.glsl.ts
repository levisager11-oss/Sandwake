// The floor of a bay that the tide lets go of (world/bays.ts, world/tide.ts): sand in ripples that shines with what the water has left in it, creeks, a bar of
// shingle with a line of wrack along the highest water. And how still water in a bay looks, for the ground from afar and for the water itself.
import type { IUniform } from "three";
import { DOMED_GLSL } from "./clouds";
import { BAR, SURF } from "../world/bays";
import { CELLS, POINTS } from "./clipmap";
import { swellUniforms } from "./swell";
import { HIGH, LOW } from "../world/tide";
import { FALL } from "../world/lands";

/** x: how high the water stands in the bays now (m); y: how high everything is still soaked; z: from here on the net of the ground itself lies as high as the water (m from the eye), and w: over so many metres it rises to it. */
export const tideUniforms: Record<string, IUniform> = { uTide: { value: [LOW, LOW, 260, 240] }, ...swellUniforms };

/** `told.y` of a place (see COAST_GLSL) at the crest of the bar, and at the surf outside of it. */
export const CRESTS = BAR + FALL - SURF;
/** And where the slope of the bar goes under the open sea. */
export const SHORE = FALL - 4.4;

/** What still water shows: the sky with its clouds and the sun, and the cliffs that stand round it. Needs GROUND_GLSL (or its light and air), uShape, uWrap and uAt. */
export const STILL_GLSL = DOMED_GLSL + /* glsl */`
uniform vec4 uTide;
uniform int uReady; // (whoever flies fast is ahead of the finest rings: they hold nothing then)
// Height of the ground, from the ring that reaches there.
float bedOf(vec2 p, int least) {
  vec2 d = abs(p - uEye.xz);
  int ring = clamp(int(ceil(log2(max(max(d.x, d.y), 1.0) / ${(CELLS / 2 - 8).toFixed(1)}))), max(least, uReady), RINGS - 1);
  vec2 h = textureLod(uShape, vec3((p + uWrap[ring]) / (uAt[ring].z * ${CELLS.toFixed(1)}) + ${(0.5 / POINTS).toFixed(8)}, float(ring)), 0.0).xy; // (a point lies in the middle of its texel)
  return h.x + h.y;
}
// rough: how far the waves spread it. sunny: how much sun there is.
vec3 stillSeen(vec3 from, vec3 R, float rough, float sunny) {
  R.y = max(abs(R.y), 0.004); R = normalize(R);
  vec3 seen = airLight(normalize(R + vec3(0.0, rough * 0.7, 0.0))); vec4 clouds = domed(R);
  seen = seen * clouds.a + clouds.rgb;
  float off = max(dot(R, uLamp), 0.0), sharp = 1.6 / (rough * rough + 0.00012);
  seen += uSunLight * sunny * pow(off, sharp) * min(0.018 * sharp, 26.0);
  // The wall behind the bay stands in it upside down: looked for in a few steps along the way.
  float most = 0.0, t = 34.0; vec2 way = R.xz;
  for (int i = 0; i < 6; i++) { vec2 p = from.xz + way * t; float y = from.y + R.y * t, over = (bedOf(p, 2) - y) / (3.0 + t * (0.035 + rough * 0.6)); most = max(most, over); t *= 1.62; }
  most = clamp(most, 0.0, 1.0);
  if (most > 0.0) {
    float faces = clamp(0.35 - 0.75 * dot(normalize(way + 1e-5), uLamp.xz), 0.0, 1.0);
    vec3 wall = vec3(0.50, 0.445, 0.365) * (uSunLight * faces * sunny * (0.55 + 0.45 * uLamp.y) + max(uSky0 + uSkyY * 0.2, 0.0) * 0.42 + uBounce * 0.10);
    seen = mix(seen, wall * (0.72 + 0.28 * smoothstep(0.0, 0.5, R.y)), most);
  }
  return seen;
}
// The body of the water over so many metres of it: how much light gets through, and what it gives back by itself.
vec3 lets(float deep) { return exp(-vec3(0.95, 0.42, 0.50) * deep); }
vec3 murk(float sunny, float up) { return vec3(0.036, 0.074, 0.066) * (uSunLight * sunny * (0.25 + 0.75 * max(uLamp.y, 0.0)) + max(uSky0 + uSkyY, 0.0) * 0.55) * up; }
`;

/** Needs GROUND_GLSL, GROWN_GLSL and STILL_GLSL. */
export const STRAND_GLSL = /* glsl */`
// Which size of a pattern to look up, so many times in 1024 m: one between a pixel's length and its width (see the sea in coast.glsl.ts; mean_: the logarithm of that).
float sizeFor(float mean_, float times, int wide) { return max(mean_ + log2(times / 1024.0 * float(wide)), 0.0); }
struct Strand { vec3 colour; vec2 lean; float film, rough; };
// y: how high the floor is; level, soak: how high the water stands there, and up to where all is wet; r: see patches.
Strand strand(vec2 px, vec2 py, float foot, float y, float steep, float level, float soak, vec2 r) {
  const mat2 ASKEW = mat2(3.0, -4.0, 4.0, 3.0); // (turned aside, and five times finer)
  Strand o;
  vec4 broad = anew(vGround, 9.0, 1.5, foot, r, 41.0), small = anew(vGround.yx, 61.0, 1.8, foot, r, 43.0);
  float over = y - level, soaked = smoothstep(0.35, -0.25, y - soak - 0.5 * (small.y - 0.5) - 0.4 * (broad.z - 0.5)), damp = smoothstep(${(HIGH + 0.75).toFixed(2)}, ${(HIGH - 0.35).toFixed(2)}, y + 0.9 * (small.y - 0.5));
  // Shingle on the bar, sand in the bay, and where they meet the one lies in tongues on the other.
  float stony = smoothstep(1.7, 3.4, y + 2.2 * (broad.y - 0.5) + 1.3 * (small.z - 0.5)), near = 1.0 - smoothstep(0.012, 0.075, foot), hand = 1.0 - smoothstep(0.006, 0.026, foot);
  float mean_ = 0.5 * log2(max(length(px) * length(py), 1e-9)) - 0.4;
  // The ripples it has left: a hand from one to the next, higher here and lower there, and none where it ran fast.
  vec2 g = vec2(0.0); float trough = 0.5, shells = 0.0, lie = smoothstep(0.36, 0.58, broad.x * 0.5 + small.y * 0.5) * (1.0 - stony);
  if (near > 0.0) {
    vec2 q = ASKEW * vGround + (broad.zw - 0.5) * 5.0; vec4 marks = textureLod(uRipples, q * (25.0 / 1024.0), sizeFor(mean_, 125.0, textureSize(uRipples, 0).x));
    vec2 a = (marks.xy - 0.5) * near * lie * 0.95; g = vec2(3.0 * a.x - 4.0 * a.y, 4.0 * a.x + 3.0 * a.y) / 5.0; trough = mix(0.5, marks.z, near * lie);
    shells = smoothstep(0.30, 0.75, marks.w) * hand * smoothstep(0.50, 0.70, small.z * 0.6 + broad.y * 0.4) * (1.0 - stony);
  }
  vec4 grains = hand > 0.0 ? textureLod(uVeil, vGround * (607.0 / 1024.0), sizeFor(mean_, 607.0, textureSize(uVeil, 0).x)) : vec4(0.5), cobbles = vec4(0.5, 0.5, 0.0, 0.0);
  vec3 sand = mix(vec3(0.655, 0.575, 0.440), vec3(0.520, 0.440, 0.325), clamp(0.5 + (broad.y - 0.5) * 1.1 + (small.y - 0.5) * 0.6, 0.0, 1.0)) * (1.0 + (grains.w - 0.5) * 0.30 * hand);
  sand = mix(sand, vec3(0.800, 0.770, 0.700), shells * 0.8);
  if (stony > 0.0 && foot < 0.30) {
    vec4 big = textureLod(uRipples, vGround * (112.0 / 1024.0), sizeFor(mean_, 112.0, textureSize(uRipples, 0).x)), less = textureLod(uRipples, vGround.yx * (293.0 / 1024.0) + 0.31, sizeFor(mean_, 293.0, textureSize(uRipples, 0).x));
    cobbles = vec4(big.w, less.w, small.x, small.y); g += (grains.xy - 0.5) * 0.5 * stony * hand;
  }
  // (Round stones of many greys, few of them pale, and dark between.)
  vec3 stones = mix(vec3(0.300, 0.268, 0.225), vec3(0.560, 0.520, 0.450), clamp(0.42 + (small.x - 0.5) * 1.2 + (cobbles.x - 0.25) * 0.8 + (cobbles.y - 0.25) * 0.6 + (broad.z - 0.5) * 0.7, 0.0, 1.0));
  o.colour = mix(sand, stones, stony * 0.92);
  // Wrack: a dark line along the highest water, and thinner ones below it where it stood for a while.
  vec4 torn = anew(vGround, 211.0, 2.0, foot, r, 47.0);
  float line = smoothstep(0.62, 0.0, abs(y - ${(HIGH + 0.15).toFixed(2)} - 1.5 * (broad.y - 0.5) - 0.8 * (small.y - 0.5))) + 0.7 * smoothstep(0.34, 0.0, abs(y - 3.0 - 1.9 * (broad.z - 0.5) - 0.7 * (small.z - 0.5)));
  float wrack = line * smoothstep(0.47, 0.62, torn.z * 0.55 + torn.y * 0.30 + small.x * 0.15 + 0.10 * (line - 0.5));
  // And a green film on what hardly ever dries, in the creeks above all.
  float green = smoothstep(-0.35, -1.25, y + 0.8 * (small.z - 0.5));
  // (Where it grows is worked out and not read from a picture, turned from one size to the next: from the air one sees the whole floor of the bay, and it would come back like the leaves on a wallpaper.)
  if (green > 0.0) {
    vec2 b = vGround + uOrigin; const mat2 A = mat2(0.80, 0.60, -0.60, 0.80), B = mat2(0.28, -0.96, 0.96, 0.28);
    float seen = 1.0 - smoothstep(1.2, 4.0, foot), beds = 0.55 * noise(b / 46.0, 497u) + 0.38 * noise(A * b / 17.0, 498u) + 0.26 * seen * noise(B * b / 5.3, 499u);
    green *= smoothstep(0.02, 0.42, beds + 0.5 * (small.y - 0.5) * seen) * 0.50;
  }
  o.colour = mix(o.colour, vec3(0.150, 0.185, 0.070), green);
  o.colour = mix(o.colour, o.colour * mix(vec3(0.72, 0.70, 0.67), vec3(0.47, 0.445, 0.42), soaked), damp);
  o.colour = mix(o.colour, mix(vec3(0.075, 0.058, 0.032), vec3(0.150, 0.110, 0.050), small.x), clamp(wrack, 0.0, 1.0) * 0.86);
  // Water stands in it: a mirror in the troughs and on the levels, broken by the backs of the ripples.
  float stands = soaked * (1.0 - stony) * (1.0 - smoothstep(0.05, 0.16, steep));
  o.film = stands * mix(0.55, 1.0, smoothstep(0.66, 0.38, trough + 0.55 * (small.y - 0.5) + 0.45 * (broad.y - 0.5) + 0.35 * clamp(over, 0.0, 1.2) - 0.10)) + 0.30 * damp * soaked * stony;
  g *= 1.0 - 0.85 * smoothstep(0.55, 0.95, o.film); o.rough = mix(0.16, 0.022, smoothstep(0.5, 0.97, o.film)) + 0.05 * smoothstep(0.1, 2.0, foot);
  o.lean = g;
  return o;
}
`;
