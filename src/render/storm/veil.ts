// The storm as a veil before the picture: rays go through the cloud and gather its light, in a
// coarse picture of their own. Each picture looks at slightly other places along the rays, and what
// the last ones found is carried along with the cloud, so that few looks are enough for a smooth one.
import { HalfFloatType, LinearFilter, Matrix3, Matrix4, NearestFilter, RGBAFormat, Vector3, Vector4, WebGLRenderTarget, type IUniform, type PerspectiveCamera, type Texture, type WebGLRenderer } from "three";
import type { Veil } from "../api";
import { drawInto, fill } from "../passes";
import { HAZE_GLSL } from "../sky";
import type { PerLevel, Quality } from "../stage";
import { SHADED } from "./air.glsl";
import { CLOUD_GLSL, MEAN, THICK } from "./cloud.glsl";
import { FAR } from "./front";
import { SIDE, type Volume } from "./volume";

/** What the levels mean: pixels of the picture for one of the veil (along a side), looks along a ray, and how far
 * apart they are (1: as far as can be without missing a billow). */
export const LEVELS: PerLevel<{ coarse: number; steps: number; stride: number }> = [{ coarse: 5, steps: 30, stride: 1 }, { coarse: 4, steps: 38, stride: 1 }, { coarse: 3, steps: 60, stride: 0.8 }, { coarse: 2, steps: 84, stride: 0.62 }, { coarse: 1, steps: 110, stride: 0.5 }];
/** But never more pixels than this, as many as a screen of 2560 by 1440 has: each of them takes 48 bytes and all those looks, and a storm has no finer edges to show. (Only the highest level gets so far.) */
const ROOM = 3.7e6;
/** Things nearer than this (m) are left out: the cloud behind the aircraft stays known while it moves. */
const NEAR = 42;
/** Size of the block of noise as it is laid into the cloud for the great shapes, and for the frayed edges (m). */
export const BIG = 1650, SMALL = 270;
/** The small noise is carried for so long (s) before it starts anew. */
const ROLL = 8;

const MARCH = HAZE_GLSL + CLOUD_GLSL + /* glsl */`
uniform sampler2D uDepth;
uniform vec2 uSize, uNearFar; uniform vec3 uRayX, uRayY, uRayZ; // the view's directions in the storm's space
uniform vec3 uFrom, uLampAt, uSunLight, uSky0, uSkyY; // the eye there; the light
uniform vec4 uWay; // heading (x, z), and the direction along the wall
uniform float uShaded, uShift, uPixel, uNight, uDirect, uMost;
uniform vec3 uTinyAt, uRaceAt; uniform int uSteps; uniform float uStride; uniform float uFine, uNearly, uRacing;
uniform float uStormThin;
uniform float uStill; // so far before the eye the air is still: indoors (m)
uniform vec4 uFlash; // where lightning glows in the cloud, and how much
layout(location = 0) out vec4 oLight;
layout(location = 1) out vec4 oPlace;

float metres(vec2 p) { float d = textureLod(uDepth, p, 0.0).r; return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }
float lobe(float c, float g) { float a = 1.0 + g * g - 2.0 * g * c; return (1.0 - g * g) / (a * sqrt(a)); }

// Light that leaves the dust at q towards the eye. s: metres before the smooth front, d: the way one looks.
// stand: how far this billow stands out among the others, 0 (a cleft) to 1.
vec3 shine(vec3 q, Wall w, vec3 d, float s, float full, float deep, float c0, float wide, float stand, float glow) {
  // Dust on the way to the sun: three looks, each for a longer piece of the way.
  float e, f, lod = max(0.0, log2(wide / ${(BIG / SIDE).toFixed(3)})) + 0.5, high = (q.y - w.c.b) / w.e.w, into = -uLampAt.z;
  vec4 n; vec3 l;
  // Deep inside it is all the same: nothing of the sun, and the sky through a thick cover.
  float a = 14.5, up = 3.3;
  bool buried = deep > 130.0;
  if (!buried) {
    l = q + uLampAt * 24.0;
    float on = freedom(l.y, w), m = mass(l, w, before(l, w), lod, e, f, n);
    if (uFine > 0.0 && wide < 24.0 && abs(e) < f) m = finer(small(l, wide, n.r), on, e, f);
    a = full * 12.0 + 40.0 * m;
    l = q + uLampAt * 90.0; Wall k = wallAt(l); a += 100.0 * mass(l, k, before(l, k), lod + 0.5, e, f, n);
    l = q + uLampAt * 250.0; k = wallAt(l); a += 280.0 * mass(l, k, before(l, k), lod + 1.5, e, f, n);
    a *= ${THICK.toFixed(5)};
    l = q + vec3(0.0, 62.0, 28.0);
    up = (full * 20.0 + 80.0 * mass(l, w, before(l, w), lod + 0.5, e, f, n)) * ${THICK.toFixed(5)};
  }
  // (Not from one place to the next: from inside that would be a dark curtain with a straight edge.)
  float sunk = smoothstep(75.0, 130.0, deep);
  a = mix(a, 14.5, sunk); up = mix(up, 3.3, sunk);
  // Before the wall lies its shadow, if the sun stands behind it.
  if (into > 0.0) a += 8.0 * (1.0 - smoothstep(0.45, 1.25, (q.y + max(s, 0.0) * uLampAt.y / into) / w.e.w)) * smoothstep(-20.0, 70.0, s);
  // Once scattered it keeps its direction and its paleness; the more often, the redder it gets.
  vec3 sun = vec3(0.88, 0.62, 0.37) * (lobe(c0, 0.45) * 0.38 + lobe(c0, 0.74) * 0.36) * exp(-a)
    + vec3(0.72, 0.40, 0.205) * lobe(c0, 0.25) * 0.36 * exp(-a * 0.36)
    + vec3(0.49, 0.22, 0.10) * 0.26 * exp(-a * 0.13);
  // The open sky from above and from before the wall. Into the clefts little of any light gets.
  float low = mix(0.36, 1.0, smoothstep(0.0, 0.55, high)), in_ = max(deep, 0.0), cleft = mix(0.34, 1.12, stand);
  // The great folds: whole bodies of the wall turn to the light or away from it.
  float fold = smoothstep(-0.25, 0.95, dot(facing(q, w), normalize(uLampAt * uDirect + vec3(0.0, 0.45, 0.30))));
  vec3 open = uSky0 + uSkyY * 0.5;
  vec3 sky = open * (vec3(0.76, 0.54, 0.36) * 0.46 * exp(-up * 0.8) + vec3(0.53, 0.31, 0.18) * 0.40 * exp(-up * 0.18) * exp(-in_ / 160.0));
  // Heavier the closer it is, most of all at its foot and where the sun shines on it. Close by one sees
  // only the lowest of it, and what tells its height is that it grows lighter the higher one looks.
  float near = uClose * (1.0 - uRacing), lit = exp(-a * 0.36) * uDirect, body = mix(0.72, 1.28, fold) * mix(0.55 + 0.10 * near, 1.25 + 0.25 * near, stand), tall = 1.0 + near * 1.3 * smoothstep(-0.15, 0.60, d.y);
  vec3 all = uSunLight * sun * mix(0.72, 1.0, low) * mix(1.0, cleft, 0.8) * mix(1.0, mix(0.50, 0.80, smoothstep(-0.10, 0.60, d.y)), near) + sky * cleft * mix(1.0, mix(0.80, 0.95, smoothstep(0.05, 0.7, high)), uClose) * tall * mix(vec3(1.0), vec3(0.96, 0.82, 0.66), near);
  all *= mix(0.75, 1.0, low) * mix(low, 1.0, 0.35) * mix(0.55, 1.30, fold);
  // A little light gets everywhere, most of it from the way out, which is where the storm is heading.
  all += (open + uSunLight * 0.35) * vec3(0.58, 0.395, 0.27) * (0.128 + 0.058 * d.z) * (0.45 + 0.55 * exp(-in_ / 300.0)) * (1.0 + 1.5 * uNight) * mix(mix(0.45, 1.35 - 0.75 * lit, uClose) * body * tall, 0.85, uRacing);
  // As it moves on the sun comes back into the dust that still hangs there: everything turns to gold.
  all += (uSunLight + open * 0.6) * vec3(0.80, 0.56, 0.33) * 0.34 * (1.0 - uStormThin);
  // Here and there it finds a way through the wall: a rusty glow that wanders slowly.
  all += (open * 0.5 + uSunLight) * vec3(0.50, 0.26, 0.115) * 0.11 * near * smoothstep(0.44, 0.74, glow) * smoothstep(0.0, 0.25, high + 0.4 * d.y) * exp(-in_ / 90.0);
  if (uFlash.w > 0.0) {
    vec3 g = q - uFlash.xyz; float r = dot(g, g);
    all += vec3(1.0, 0.80, 0.62) * uFlash.w * (1.0 / (1.0 + r / 14000.0) + 0.35 * exp(-sqrt(r) / 330.0));
  }
  return all;
}

void main() {
  vec2 p = gl_FragCoord.xy / uSize, round = 0.6 / uSize, at = p * 2.0 - 1.0;
  vec3 ray = uRayZ + at.x * uRayX + at.y * uRayY;
  float slant = length(ray); vec3 d = ray / slant;
  // The farthest thing in this pixel: the cloud behind an edge has to be known up to that edge.
  float limit = max(metres(p), max(max(metres(p + round), metres(p - round)), max(metres(p + vec2(round.x, -round.y)), metres(p + vec2(-round.x, round.y)))));
  if (limit < ${NEAR.toFixed(1)} || limit > 30000.0) limit = 60000.0;
  float end = min(limit * slant, ${(FAR + 500).toFixed(1)});
  if (d.y < 0.0) end = min(end, uFrom.y / -d.y); // no sand lies lower than zero
  if (d.z > 0.0) end = min(end, max(uMost - uFrom.z, 0.0) / d.z); // and no dust farther ahead of the wall than this
  float shift = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uShift);

  float t = 0.0, T = 1.0, first = -1.0, sum = 0.0, fastest = length(d.yz) * 1.15 + abs(d.x) * 0.6, c0 = dot(d, uLampAt);
  bool within = false;
  vec3 L = vec3(0.0), light = L; float owed = 1.0;
  for (int i = 0; i < uSteps; i++) {
    if (t >= end || T < 0.02) break;
    vec3 q = uFrom + d * t;
    Wall c = wallAt(q);
    // Near by in small steps, and in longer ones the fewer are left: along the wall it is far to the end.
    float u = float(i) / float(uSteps), hurry = 0.17 * u * u * u, s = before(q, c), r = reach(q.y, c), pace = max(5.0, t * (0.045 + hurry)) * uStride;
    if (s > r) {
      // Nothing here yet: on to where the first dust could be.
      t += max((s - r) / fastest, pace); within = false;
      if (d.y >= 0.0 && q.y > 2600.0) break;
      continue;
    }
    if (!within) { within = true; t += pace * shift; q = uFrom + d * t; c = wallAt(q); s = before(q, c); }
    // In the dust itself never so long that its small billows are lost, however far away.
    float bite = max(5.0 * uStride, min(pace, (30.0 + t * (0.004 + hurry)) * uStride)) * (1.9 - 0.9 * T), wide = max(t * uPixel, bite * 0.22), lod = max(0.0, log2(wide / ${(BIG / SIDE).toFixed(3)})), k = freedom(q.y, c);
    float deep, soft; vec4 n;
    float full = mass(q, c, s, lod, deep, soft, n);
    // Low dust runs ahead of the wall and hides where it meets the sand.
    float over = max(q.y - c.c.b, 0.0), hug = exp(-over / 24.0) * smoothstep(135.0, 0.0, s - (n.b - 0.5) * 130.0 - (n.g - 0.5) * 60.0) * (0.3 + 0.7 * c.c.a);
    // When the wall is about to wash over the eye, fine dust already hangs before it.
    float fine = uNearly * smoothstep(-170.0, 10.0, deep) * (0.55 + 0.9 * n.a);
    if (deep < -soft * 0.5 - 40.0 && hug < 0.004 && fine < 0.004) {
      // Between two billows: on to the next, as far as nothing can be missed.
      float free = (-deep - soft * 0.5 - 40.0) * 0.7;
      t += max(pace * 1.7, over > 130.0 ? free : min(free, max(s - 150.0, 0.0) + 24.0));
      continue;
    }
    float curl = 1.0, stand = dot(n.rgb - vec3(${MEAN.map((v) => v.toFixed(3)).join(", ")}), vec3(0.50, 0.34, 0.16)), whirl = 0.0;
    // Inside, near by, it all races past in long threads.
    float racing = uRacing * smoothstep(170.0, 70.0, t);
    if (racing < 0.99 && (full < 1.0 || t < 260.0)) {
      vec4 m = small(q, wide, n.r);
      full = finer(m, k, deep, soft);
      stand += (m.r - ${MEAN[0].toFixed(3)}) * 0.20 + (m.g - ${MEAN[1].toFixed(3)}) * 0.14;
      // Close by one sees the dust itself: threads and whirls, denser and darker, thinner and brighter.
      if (t < 900.0) {
        vec4 v = textureLod(uVolume, uSmall * q * 4.3 + uTinyAt, max(0.0, log2(wide * uSmallPoints * 4.3)));
        whirl = (m.a - 0.5) * 1.1 + (m.g - ${MEAN[1].toFixed(3)}) * 0.7 + (v.a - 0.5) * 0.7 + (v.r - ${MEAN[0].toFixed(3)}) * 0.5;
      }
    }
    if (racing > 0.01) {
      vec4 z = textureLod(uVolume, uSmall * vec3(q.x * 3.1, q.y * 3.6, q.z * 0.62) + uRaceAt, max(0.0, log2(wide * uSmallPoints * 3.0)));
      whirl = mix(whirl, (z.a - 0.5) * 1.5 + (z.g - ${MEAN[1].toFixed(3)}) * 1.1 + (z.b - ${MEAN[2].toFixed(3)}) * 1.0, racing);
    }
    if (t < 900.0) {
      curl = exp2(-(1.05 + 1.45 * uRacing) * whirl * smoothstep(900.0, 250.0, t));
      full = clamp(full * (1.0 + (0.9 - 0.4 * uRacing) * whirl), 0.0, 1.0);
    }
    full = full * full * (3.0 - 2.0 * full);
    stand = smoothstep(-0.17, 0.13, stand);
    float thick = max(max(full, fine), hug * 0.5), much = max(min(t + bite, end) - max(t, uStill), 0.0);
    if (thick > 0.004) {
      float gone = exp(-thick * uStormThin * uStormThin * (1.0 + 0.5 * smoothstep(10.0, 90.0, deep)) * ${THICK.toFixed(5)} * much), w = T * (1.0 - gone);
      if (first < 0.0) first = t;
      // Its light is looked up again only where enough dust has come together since.
      owed += w;
      if (owed > 0.045) { light = shine(q, c, d, s, thick, deep, c0, wide, stand, n.a); owed = 0.0; }
      L += light * curl * w;
      sum += w * t; T *= gone;
    }
    t += bite;
  }
  float o = 1.0 - T;
  if (T < 0.02) { L /= o; sum /= o; T = 0.0; o = 1.0; }
  if (o < 0.002) { oLight = vec4(0.0, 0.0, 0.0, 1.0); oPlace = vec4(0.0, 0.0, limit, 0.0); return; }
  // The air between the eye and the cloud, a little clearer than on the land: such a mass stays dark for long.
  float dist = sum / o; vec3 w = vec3(uWay.x * d.z + uWay.z * d.x, d.y, uWay.y * d.z + uWay.w * d.x);
  vec3 air = clear(uFrom.y, uFrom.y + d.y * dist, dist * 0.8) * (1.0 - smoothstep(${(FAR * 0.55).toFixed(1)}, ${FAR.toFixed(1)}, dist));
  // Where the wall keeps the sun away, the air before it is dim too, and no glow of the sun is in it.
  L = L * air + mix(airLight(w), max(uSky0, 0.0) * vec3(${SHADED.join(", ")}), uShaded * smoothstep(6500.0, 1500.0, dist)) * (1.0 - air) * o;
  oLight = vec4(L, T);
  oPlace = vec4(first / slant * o, max(dist - first, 4.0) / slant * o, limit, 0.0);
}
`;

const GATHER = /* glsl */`
uniform sampler2D uNew, uNewPlace, uOld, uOldPlace; uniform vec2 uSize; uniform vec3 uRayX, uRayY, uRayZ; uniform mat4 uThen; uniform float uKeep;
layout(location = 0) out vec4 oLight;
layout(location = 1) out vec4 oPlace;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy), last = ivec2(uSize) - 1;
  vec4 c = texelFetch(uNew, at, 0), k = texelFetch(uNewPlace, at, 0), mean = vec4(0.0), square = vec4(0.0), place = vec4(0.0);
  float all = 0.0, least = k.z, most = k.z;
  for (int i = 0; i < 9; i++) {
    ivec2 q = clamp(at + ivec2(i % 3, i / 3) - 1, ivec2(0), last);
    vec4 a = texelFetch(uNew, q, 0), b = texelFetch(uNewPlace, q, 0);
    // Neighbours count that look equally far.
    float w = i == 4 ? 1.0 : 0.8 * smoothstep(0.35, 0.1, abs(b.z - k.z) / min(b.z, k.z));
    least = min(least, b.z); most = max(most, b.z);
    mean += a * w; square += a * a * w; place += b * w; all += w;
  }
  mean /= all; square = sqrt(max(square / all - mean * mean, 0.0)); place /= all;
  // Where was this piece of the cloud one picture ago?
  float o = 1.0 - mean.a, z = o > 0.01 ? (place.x + place.y) / o : 20000.0;
  vec2 p = gl_FragCoord.xy / uSize * 2.0 - 1.0;
  vec4 h = uThen * vec4((uRayZ + p.x * uRayX + p.y * uRayY) * z, 1.0);
  vec2 was = h.xy / h.w * 0.5 + 0.5;
  float keep = uKeep;
  if (h.w <= 0.0 || any(lessThan(was, vec2(0.0))) || any(greaterThan(was, vec2(1.0)))) keep = 0.0;
  vec4 old = textureLod(uOld, was, 0.0), oldPlace = textureLod(uOldPlace, was, 0.0);
  // What stood before the cloud then has left nothing to go on with, not even in a part of the pixel.
  float nearer = min(oldPlace.z, k.z), then = 1.0 - old.a;
  if (nearer < z * 1.1 && abs(oldPlace.z - k.z) > 0.2 * nearer) keep = 0.0;
  if (oldPlace.w > 0.05 && abs(oldPlace.z - k.z) > 0.03 * min(oldPlace.z, k.z)) keep = 0.0;
  old = clamp(old, mean - square * 1.5 - 0.004, mean + square * 1.5 + 0.004);
  // With a short past, or none, the neighbours help.
  oLight = mix(mix(c, mean, clamp((0.9 - keep) * 6.0, 0.0, 1.0)), old, keep);
  // Where the cloud begins is held as a share of how thick it is, and has to fit the thickness of now:
  // or it would seem to begin right before the eye where a crest stood a moment ago.
  vec2 now = place.xy / max(o, 0.01), was_ = then > 0.02 ? oldPlace.xy / then : now;
  // Last: whether the view ends at unlike places here (the edge of a crest).
  oPlace = vec4(mix(now, was_, keep) * (1.0 - oLight.a), k.z, 1.0 - least / most);
}
`;

const cut = (v: number): number => v - Math.floor(v);
/** A turn that lies across all grid lines, so that a cut through the block never shows how it repeats. */
const turned = (a: number, b: number, c: number, size: number): Matrix3 => {
  const m = new Matrix4().makeRotationX(a).multiply(new Matrix4().makeRotationY(b)).multiply(new Matrix4().makeRotationZ(c));
  return new Matrix3().setFromMatrix4(m).multiplyScalar(1 / size);
};

export interface Clouding {
  /** Metres along the wall, height, and metres ahead of the straight line at which the eye is. */
  across: number; y: number; lead: number;
  /** Metres before the wall as it really stands. */
  ahead: number;
  heading: { x: number; z: number };
  /** Metres the storm has come along its heading, counted from anywhere. */
  gone: number;
  /** Where the scene's zero point is in the world. */
  x: number; z: number;
  /** No dust hangs farther ahead of the straight line than this (m), and whether any of it can be in a
   * view that looks away from the wall (see front.ts). */
  most: number; within(lead: number, left: number, right: number): boolean;
  /** The eye in the world: a leap of it, or of the storm, ends what the veil remembers. */
  ex: number; ez: number;
  t: number;
}

export interface CloudVeil extends Veil {
  active: boolean;
  place(now: Clouding): void;
  setLevel(level: Quality): void;
  /** Pixels of the picture for one of the veil, along a side. */
  coarse: number;
  readonly numbers: { width: number; height: number };
  dispose(): void;
}

export function createVeil(uniforms: Record<string, IUniform>, own: Record<string, IUniform>, volume: Volume, level: Quality): CloudVeil {
  const make = (): WebGLRenderTarget => new WebGLRenderTarget(4, 4, { count: 2, type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
  const fresh = make(), kept = [make(), make()];
  fresh.textures.forEach((t) => { t.minFilter = t.magFilter = NearestFilter; });
  const v3 = (): IUniform<Vector3> => ({ value: new Vector3() });
  const size = { value: [4, 4] }, rayX = v3(), rayY = v3(), rayZ = v3(), from = v3(), lampAt = v3(), bigAt = v3(), smallAt = v3(), tinyAt = v3(), raceAt = v3(), roll = { value: new Vector4() };
  const nearFar = { value: [0.4, 40000] }, way = { value: new Vector4() }, shift = { value: 0 }, pixel = { value: 0.01 }, depth = { value: null as Texture | null };
  const most = { value: 0 }, then = { value: new Matrix4() }, keep = { value: 0 }, old = { value: null as Texture | null }, oldPlace = { value: null as Texture | null };
  const big = turned(0.52, 0.83, 0.37, BIG), small = turned(-0.71, 0.44, 1.13, SMALL);
  const steps = { value: 0 }, stride = { value: 1 }, fine = { value: 0 };
  let newest = 0, lastFrame = -9;
  const all = { ...uniforms, ...own, uVolume: { value: volume.texture }, uDepth: depth, uSize: size, uNearFar: nearFar, uRayX: rayX, uRayY: rayY, uRayZ: rayZ, uFrom: from, uLampAt: lampAt, uWay: way, uShift: shift, uPixel: pixel, uBig: { value: big }, uSmall: { value: small }, uBigAt: bigAt, uSmallAt: smallAt, uTinyAt: tinyAt, uRaceAt: raceAt, uRoll: roll, uSmallPoints: { value: SIDE / SMALL }, uStride: stride, uSteps: steps, uFine: fine, uMost: most };
  const march = fill(MARCH, all);
  const gather = fill(GATHER, { uNew: { value: fresh.textures[0] }, uNewPlace: { value: fresh.textures[1] }, uOld: old, uOldPlace: oldPlace, uSize: size, uRayX: rayX, uRayY: rayY, uRayZ: rayZ, uThen: then, uKeep: keep });
  const now: Clouding = { across: 0, y: 0, lead: 0, ahead: 0, heading: { x: 0, z: -1 }, gone: 0, x: 0, z: 0, ex: 0, ez: 0, t: 0, most: 0, within: () => true };
  const before = { gone: 0, x: 0, z: 0, ex: 0, ez: 0, view: new Matrix4(), hx: 0, hz: 0 };
  const X = new Vector3(), Y = new Vector3(), Z = new Vector3(), corner = new Vector3(), view = new Matrix4(), frameOf = new Matrix4();
  const into = (v: Vector3, o: Vector3): Vector3 => { const h = now.heading; return o.set(-v.x * h.z + v.z * h.x, v.y, v.x * h.x + v.z * h.z); };

  const veil: CloudVeil = {
    active: false, coarse: 4,
    numbers: { width: 4, height: 4 },
    get texture() { return kept[newest].textures[0]; },
    get depth() { return kept[newest].textures[1]; },
    place(n) { Object.assign(now, n); },
    setLevel(l) { veil.coarse = LEVELS[l].coarse; steps.value = LEVELS[l].steps; stride.value = LEVELS[l].stride; fine.value = l > 0 ? 1 : 0; },
    render(renderer: WebGLRenderer, scene, camera: PerspectiveCamera, frame) {
      volume.prepare(renderer);
      const tall = Math.tan(camera.fov * Math.PI / 360) / camera.zoom;
      camera.matrixWorld.extractBasis(X, Y, Z);
      into(X, rayX.value).multiplyScalar(tall * camera.aspect); into(Y, rayY.value).multiplyScalar(tall); into(Z.negate(), rayZ.value);
      // Does any corner of the view look towards the storm? If not, there is nothing to draw.
      // One that looks away from it may still see it at its sides, where the wall runs to the horizon.
      let back = -1, left = 0, right = 0;
      for (let i = 0; i < 4; i++) {
        corner.copy(rayZ.value).addScaledVector(rayX.value, i & 1 ? 1 : -1).addScaledVector(rayY.value, i & 2 ? 1 : -1).normalize();
        back = Math.max(back, -corner.z);
        if (corner.z > 0) { right = Math.max(right, corner.x / corner.z); left = Math.max(left, -corner.x / corner.z); }
      }
      if ((now.ahead > 400 && back < -0.45) || (back < 0 && !now.within(now.lead, left, right))) { veil.active = false; return; }
      most.value = now.most;
      const coarse = Math.max(veil.coarse, Math.sqrt(scene.width * scene.height / ROOM)), w = Math.max(8, Math.round(scene.width / coarse)), h = Math.max(8, Math.round(scene.height / coarse));
      let follows = frame === lastFrame + 1 && before.hx === now.heading.x && before.hz === now.heading.z && Math.abs(now.gone - before.gone) < 30 && Math.hypot(now.ex - before.ex, now.ez - before.ez) < 60;
      if (w !== fresh.width || h !== fresh.height) { fresh.setSize(w, h); kept[0].setSize(w, h); kept[1].setSize(w, h); follows = false; }
      veil.numbers.width = w; veil.numbers.height = h;
      lastFrame = frame;
      size.value[0] = w; size.value[1] = h;
      depth.value = scene.depth; nearFar.value[0] = camera.near; nearFar.value[1] = camera.far;
      pixel.value = 2 * tall / h;
      from.value.set(0, now.y, now.lead);
      into(uniforms.uLamp.value as Vector3, lampAt.value);
      way.value.set(now.heading.x, now.heading.z, -now.heading.z, now.heading.x);
      shift.value = (frame * 0.618034) % 1;

      // The dust goes up and over: seen from the front the great billows climb slowly and fall behind
      // it, the small ones faster.
      const t = now.t, u = t / ROLL % 1, one = 1 - Math.abs(2 * u - 1);
      roll.value.set((u - 0.5) * ROLL, ((u + 0.5) % 1 - 0.5) * ROLL, one, 1 / Math.sqrt(one * one + (1 - one) * (1 - one)));
      const e = big.elements, f = small.elements, a = now.across;
      const by = -17 * t, bl = 13 * t, sy = -21 * t, sl = 15 * t, ty = -28 * t, tl = 9 * t, g = 4.3;
      bigAt.value.set(cut(e[0] * a + e[3] * by + e[6] * bl), cut(e[1] * a + e[4] * by + e[7] * bl), cut(e[2] * a + e[5] * by + e[8] * bl));
      smallAt.value.set(cut(f[0] * a + f[3] * sy + f[6] * sl), cut(f[1] * a + f[4] * sy + f[7] * sl), cut(f[2] * a + f[5] * sy + f[8] * sl));
      tinyAt.value.set(cut(g * (f[0] * a + f[3] * ty + f[6] * tl)), cut(g * (f[1] * a + f[4] * ty + f[7] * tl)), cut(g * (f[2] * a + f[5] * ty + f[8] * tl)));
      // The gale inside is some fifty metres a second faster than the storm.
      const rz = -0.62 * 54 * t, ra = 3.1 * a;
      raceAt.value.set(cut(f[0] * ra + f[6] * rz), cut(f[1] * ra + f[7] * rz), cut(f[2] * ra + f[8] * rz));

      drawInto(renderer, fresh, march);

      // From the storm's space at the eye to the last picture: the cloud has come a little way since.
      const c = camera.matrixWorld.elements, on = now.gone - before.gone;
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frameOf.set(
        -now.heading.z, 0, now.heading.x, c[12] + (now.x - before.x) - now.heading.x * on,
        0, 1, 0, c[13],
        now.heading.x, 0, now.heading.z, c[14] + (now.z - before.z) - now.heading.z * on,
        0, 0, 0, 1);
      // 'before.view' looks from the scene as it lay then; its origin may have moved.
      then.value.multiplyMatrices(before.view, frameOf);
      keep.value = follows ? 0.9 - 0.2 * (own.uRacing.value as number) : 0; // what races by would smear
      const past = kept[newest]; newest = 1 - newest;
      old.value = past.textures[0]; oldPlace.value = past.textures[1];
      drawInto(renderer, kept[newest], gather);
      before.view.copy(view); before.gone = now.gone; before.x = now.x; before.z = now.z; before.ex = now.ex; before.ez = now.ez; before.hx = now.heading.x; before.hz = now.heading.z;
    },
    dispose() { fresh.dispose(); kept[0].dispose(); kept[1].dispose(); march.dispose(); gather.dispose(); },
  };
  veil.setLevel(level);
  return veil;
}
