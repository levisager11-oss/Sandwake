// Fair weather clouds, and the shadows they throw on the desert. Both are read from one and the same map, so a
// cloud before the sun and the shade one flies in belong together. The map is painted by the processor, because
// the aircraft has to know too whether it is in the sun.
import { ClampToEdgeWrapping, DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, Vector4, WebGLRenderTarget, type IUniform, type Texture, type Vector3, type WebGLRenderer } from "three";
import { drawInto, fill } from "./passes";
import { HAZE_GLSL } from "./sky";
import type { PerLevel, Quality } from "./stage";
import { TURN_GLSL } from "./sure.glsl";
import { MEAN } from "./storm/cloud.glsl";
import { sharedVolume } from "./storm/volume";

const SIZE = 256;
/** Width of the map on the ground (m), height of the clouds' flat undersides and how thick they grow (m). */
const WIDE = 26000, HIGH = 2600, THICK = 620;
/** Side of the block of billows (see storm/volume.ts) as it is laid into the clouds for their heads, and for their curls (m). A whole number of them fits the map. */
const HEADS = WIDE / 8, CURLS = WIDE / 27;

/** A number from 0 to 1 for a corner of a net that repeats after `n` corners. */
function corner(x: number, y: number, n: number, m: number, s: number): number {
  let h = Math.imul(((x % n) + n) % n + 1, 0x27d4eb2d) ^ Math.imul(((y % m) + m) % m + 1, 0x165667b1) ^ Math.imul(s, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
/** Smooth hills, n by m of them on the map. */
function hills(u: number, v: number, n: number, m: number, s: number): number {
  const x = u * n, y = v * m, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
  const p = corner(i, j, n, m, s), q = corner(i + 1, j, n, m, s), r = corner(i, j + 1, n, m, s), t = corner(i + 1, j + 1, n, m, s);
  return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b;
}
/** Round heads: 1 in the middle of a cell, falling to all sides. */
function heads(u: number, v: number, n: number, m: number, s: number): number {
  const x = u * n, y = v * m, i = Math.floor(x), j = Math.floor(y);
  let d = 9;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
    const dx = i + a + corner(i + a, j + b, n, m, s) - x, dy = j + b + corner(i + a, j + b, n, m, s + 9) - y;
    d = Math.min(d, dx * dx + dy * dy);
  }
  return Math.max(0, 1 - Math.sqrt(d));
}

/** The map: how readily a cloud stands there (r), the same in fine heads (g), and softly blurred for shade (b). */
export function paintClouds(): Uint8Array {
  const n = SIZE, base = new Float32Array(n * n), soft = new Float32Array(n * n), fine = new Float32Array(n * n), help = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i / n, v = j / n;
    // Groups that belong together, streets in them, heads on the streets.
    // (Bent, or the streets would be straight and the groups square.)
    const bu = u + 0.07 * (hills(u, v, 4, 4, 21) - 0.5) + 0.018 * (hills(u, v, 17, 17, 23) - 0.5), bv = v + 0.07 * (hills(u, v, 4, 4, 22) - 0.5) + 0.018 * (hills(u, v, 17, 17, 24) - 0.5);
    const group = hills(bu, bv, 3, 4, 11) * 0.62 + hills(bu, bv, 7, 9, 12) * 0.38, street = hills(bu, bv, 6, 31, 13) * 0.6 + hills(bu, bv, 13, 58, 18) * 0.4, head = heads(bu, bv, 19, 43, 14) * 0.6 + heads(bu, bv, 41, 79, 15) * 0.4;
    const k = j * n + i;
    base[k] = group * 0.66 + street * 0.20 + head * 0.14;
    fine[k] = heads(u, v, 47, 61, 16) * 0.6 + hills(u, v, 90, 110, 17) * 0.4;
  }
  soft.set(base);
  for (let pass = 0; pass < 3; pass++) for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let sum = 0; for (let q = -2; q <= 2; q++) sum += soft[((j + dy * q + n) % n) * n + (i + dx * q + n) % n]; help[j * n + i] = sum / 5; }
    soft.set(help);
  }
  const out = new Uint8Array(n * n * 4), byte = (x: number): number => Math.max(0, Math.min(255, Math.round(x * 255)));
  // (Spread over the whole range, so that "how much of the sky is covered" is an honest number.)
  const order = Float32Array.from(base).sort(), low = order[Math.floor(n * n * 0.01)], high = order[Math.floor(n * n * 0.995)], put = (x: number): number => (x - low) / (high - low);
  for (let k = 0; k < n * n; k++) { out[k * 4] = byte(put(base[k])); out[k * 4 + 1] = byte(fine[k]); out[k * 4 + 2] = byte(put(soft[k])); out[k * 4 + 3] = 255; }
  return out;
}

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** From which value of the map on there is a cloud at an hour: the weather changes slowly through the day. */
export const sparse = (hour: number): number => 0.53 + 0.05 * Math.sin(hour * 1.7 + 0.4) + 0.05 * Math.sin(hour * 0.7854 + 2.0);
/** How much of the direct light a cloud's shade takes. */
const SHADE = 0.72;

const map = paintClouds();
const texture = new DataTexture(map, SIZE, SIZE, RGBAFormat, UnsignedByteType);
texture.wrapS = texture.wrapT = RepeatWrapping; texture.magFilter = LinearFilter; texture.minFilter = LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.needsUpdate = true;
/** uCloud: where the scene's zero point lies on the map, from which value on there is a cloud, how much light its shade takes. */
export const cloudUniforms = { uClouds: { value: texture }, uCloud: { value: new Vector4(0, 0, 0.6, 0) } };

/** Reads the map between its points, as the graphics card does. */
function read(u: number, v: number, c: number): number {
  const x = u * SIZE - 0.5, y = v * SIZE - 0.5, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, at = (a: number, b: number): number => map[((((b % SIZE) + SIZE) % SIZE) * SIZE + (((a % SIZE) + SIZE) % SIZE)) * 4 + c] / 255;
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
}
let shiftX = 0, shiftZ = 0;
/** Moves the clouds on: they drift with the hours, once across the map in a day. */
export function moveClouds(hour: number, origin: { x: number; z: number }): void {
  shiftX = -hour / 24; shiftZ = -hour / 24;
  const u = cloudUniforms.uCloud.value, wrap = (x: number): number => x - Math.floor(x);
  u.set(wrap(origin.x / WIDE + shiftX), wrap(origin.z / WIDE + shiftZ), sparse(hour), SHADE);
}
/** Share of the direct light that the clouds leave at a place in the world. */
export function clearAt(x: number, y: number, z: number, lamp: { x: number; y: number; z: number }): number {
  const u = cloudUniforms.uCloud.value, far = (HIGH - y) / Math.max(lamp.y, 0.16);
  return 1 - u.w * smooth(u.z - 0.03, u.z + 0.17, read((x + lamp.x * far) / WIDE + shiftX, (z + lamp.z * far) / WIDE + shiftZ, 2));
}

export const CLOUD_SHADE_GLSL = /* glsl */`
#ifndef CLOUD_SHADE
#define CLOUD_SHADE
uniform sampler2D uClouds; uniform vec4 uCloud;
// Share of the direct light that the clouds leave at a place. Their shade is soft: they are high and the sun is wide.
float cloudSun(vec3 p, vec3 lamp) {
  vec2 q = (p.xz + lamp.xz * ((${HIGH}.0 - p.y) / max(lamp.y, 0.16))) / ${WIDE}.0 + uCloud.xy;
  return 1.0 - uCloud.w * smoothstep(uCloud.z - 0.03, uCloud.z + 0.17, textureLod(uClouds, q, 0.0).b);
}
#endif
`;

/** Needs uSunLight, uSky0, uBounce, uLamp and uVeil (soft clouds in y and z). */
const CLOUD_SKY_GLSL = CLOUD_SHADE_GLSL + /* glsl */`
uniform highp sampler3D uVolume;
// How full of cloud a place is, 0 to 1. q: on the map, h: share of the way up through the clouds, lod: of the map, wide: how far apart two looks are there (m).
// (Its heads and curls come out of a block, not off a picture: laid out flat they would be pressed into lines wherever one looks along them.)
float cloudBody(vec2 q, float h, float lod, float wide) {
  float base = textureLod(uClouds, q, lod).r - uCloud.z - 0.26 * h * h;
  if (base < -0.24) return 0.0; // (nothing that stands out reaches as far)
  vec3 p = vec3(q.x, h * ${(THICK / WIDE).toFixed(6)}, q.y) * ${WIDE}.0;
  vec4 n = textureLod(uVolume, p / ${HEADS.toFixed(1)}, max(0.0, log2(wide * ${(128 / HEADS).toFixed(6)})));
  float out_ = dot(n.rgb - vec3(${MEAN.map((x) => x.toFixed(3)).join(", ")}), vec3(0.40, 0.30, 0.20));
  // (Only near by, and only where there is an edge at all: single wisps and curls.)
  if (wide < 90.0 && base + out_ < 0.24) { vec4 m = textureLod(uVolume, p.zyx / ${CURLS.toFixed(1)} + 0.31, max(0.0, log2(wide * ${(128 / CURLS).toFixed(6)}))); out_ += (dot(m.gb - ${MEAN[1].toFixed(3)}, vec2(0.16, 0.10)) + (m.a - 0.5) * 0.16) * (1.0 - wide / 90.0); }
  // Flat below, and the higher the narrower. Thin at its edges, where the sky shows through.
  float body = clamp((base + out_ * (0.55 + 0.75 * h)) / 0.20, 0.0, 1.0);
  return body * body * (3.0 - 2.0 * body);
}
// Light of the clouds in direction d (rgb) and how much of what lies behind them they leave (a). eye: in the scene.
vec4 cloudSky(vec3 d, vec3 eye, vec3 air, float strewn) {
  if (d.y < 0.012) return vec4(0.0, 0.0, 0.0, 1.0);
  // (The world is round: towards the horizon the clouds do not go on for ever.)
  float slope = 1.0 / (d.y + 0.018), far = (${HIGH}.0 - eye.y) * slope;
  float lod = clamp(log2(far * slope * 0.000022), 0.0, 5.0), left = 1.0, c = dot(d, uLamp);
  float wide = max(far * ${(2 * Math.PI / 2560).toFixed(5)}, ${THICK}.0 / float(STEPS) * slope * 0.33);
  vec3 sum = vec3(0.0);
  vec2 lean = uLamp.xz / max(uLamp.y, 0.22) * ${(THICK / WIDE).toFixed(6)};
  // Towards the sun its edges shine, away from it one sees its white side.
  float shine = 0.42 + 0.38 * c * c + 2.2 * pow(max(c, 0.0), 14.0);
  vec3 open = max(uSky0, 0.0), below = uBounce * 0.30;
  for (int i = 0; i < STEPS; i++) {
    float h = (float(i) + strewn) / float(STEPS);
    vec2 q = (eye.xz + d.xz * (far + h * ${THICK}.0 * slope)) / ${WIDE}.0 + uCloud.xy;
    float body = cloudBody(q, h, lod, wide);
    if (body <= 0.004) continue;
    // What stands between here and the sun.
    float before = cloudBody(q + lean * 0.22, min(h + 0.13, 1.0), lod, wide * 1.5) + 0.8 * cloudBody(q + lean * 0.70, min(h + 0.38, 1.0), lod + 0.7, wide * 3.0);
    float a = 1.0 - exp(-body * 5.2 / float(STEPS));
    vec3 light = uSunLight * shine * (0.86 * exp(-1.9 * before) + 0.14 * exp(-0.45 * before)) + open * mix(0.36, 0.72, h) + below * (1.0 - 0.7 * h);
    sum += left * a * light; left *= 1.0 - a;
    if (left < 0.03) break;
  }
  // Far away they sink into the haze.
  float seen = exp(-far / 30000.0), here = smoothstep(0.02, 0.17, d.y);
  return vec4(mix(air * (1.0 - left), sum, seen) * here, 1.0 - (1.0 - left) * here);
}
`;

// --- The dome ------------------------------------------------------------------------------------
// To look through the clouds takes a hundred readings for every point of the sky, far too many to do it anew in each
// picture. But they are far away and change slowly: so the whole sky is worked out into a dome, a narrow strip of it
// in each picture, and what is drawn is only read from there. The eye flies on meanwhile. For each direction it is
// worked out which place of the clouds lies there, and where that was seen from the place the dome was made for.

export const WIDTHS: PerLevel = [1536, 2560, 3072, 3072, 4096]; const TALL = 512, STRIPS = 60, STEPS = 26;
/** As if they were all this high the clouds are moved on while the eye does (m): in the middle of what one sees of them, so that neither feet nor heads stand double while one dome turns into the next. */
const MEANT = HIGH + THICK * 0.3;
/** Pictures from one strip to the next. A strip is hardly any work, but a phone that has slowed down (measured: iPhone 17,
 * 28 ms a picture with one in each, 17 ms without) loses much time by being sent to another target first. */
const REST = 8;
const BEND = 0.018; // see `slope` above

const DOME = HAZE_GLSL + /* glsl */`
#define STEPS ${STEPS}
uniform vec3 uSunLight, uLamp, uSky0, uBounce, uEyeAt;
uniform sampler2D uVeil;
uniform vec2 uSize; uniform float uSeed;
out vec4 oOut;
` + CLOUD_SKY_GLSL + /* glsl */`
void main() {
  vec2 p = gl_FragCoord.xy / uSize;
  // (Finer towards the horizon, where the clouds draw together.)
  float y = p.y * p.y, a = p.x * 6.283185307, flat_ = sqrt(max(1.0 - y * y, 0.0));
  vec3 d = vec3(cos(a) * flat_, y, sin(a) * flat_);
  oOut = cloudSky(d, uEyeAt, airLight(d), fract(52.9829189 * fract(dot(gl_FragCoord.xy + uSeed, vec2(0.06711056, 0.00583715)))));
}
`;
/** `domed(d)`: light of the clouds in a direction (rgb), and how much of what lies behind they leave (a). */
export const DOMED_GLSL = TURN_GLSL + /* glsl */`
uniform sampler2D uDome, uDomeNext;
uniform vec4 uDomeAt, uDomeNextAt; // how far the eye has come since each was made (xz, m), its height then and now
uniform float uDomeMix;
vec4 domeOf(sampler2D dome, vec3 d, vec4 at) {
  vec2 h = d.xz * ((${MEANT.toFixed(1)} - at.w) / (d.y + ${BEND})) + at.xy;
  float t2 = dot(h, h) / ((${MEANT.toFixed(1)} - at.z) * (${MEANT.toFixed(1)} - at.z));
  float y = (sqrt(1.0 + t2 - t2 * ${(BEND * BEND).toFixed(6)}) - t2 * ${BEND}) / (1.0 + t2);
  return textureLod(dome, vec2(turnOf(h) / 6.283185307, sqrt(clamp(y, 0.0, 1.0))), 0.0);
}
vec4 domed(vec3 d) {
  if (d.y < 0.004) return vec4(0.0, 0.0, 0.0, 1.0);
  return mix(domeOf(uDome, d, uDomeAt), domeOf(uDomeNext, d, uDomeNextAt), uDomeMix);
}
`;

export interface Dome {
  uniforms: Record<string, IUniform>;
  /** Works on the next dome; `whole`: all of it at once, because the light or the place has leapt; `rest`: a strip only in
   * every so many pictures (0: never). */
  update(renderer: WebGLRenderer, eye: Vector3, origin: { x: number; z: number }, whole: boolean, rest?: number): void;
  setLevel(level: Quality): void;
  lost(): void;
  dispose(): void;
}

export function createDome(shared: Record<string, IUniform>, veil: Texture): Dome {
  const make = (): WebGLRenderTarget => new WebGLRenderTarget(4, 4, { type: HalfFloatType, format: RGBAFormat, wrapS: RepeatWrapping, wrapT: ClampToEdgeWrapping, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
  /** A dome, and the place on the map (m, never wrapped) and the height it was made for. */
  const domes = [0, 1, 2].map(() => ({ target: make(), x: 0, z: 0, y: 0 }));
  const volume = sharedVolume();
  const eyeAt = { value: { x: 0, y: 0, z: 0 } }, size = { value: [4, 4] }, seed = { value: 0 };
  const material = fill(DOME, { ...shared, uVeil: { value: veil }, uEyeAt: eyeAt, uSize: size, uSeed: seed, uVolume: { value: volume.texture } });
  const uniforms = { uDome: { value: domes[0].target.texture as Texture }, uDomeNext: { value: domes[1].target.texture as Texture }, uDomeAt: { value: new Vector4() }, uDomeNextAt: { value: new Vector4() }, uDomeMix: { value: 0 } };
  let wide = 0, strip = 0, waited = 0, made = 0, old = 0, next = 1, work = 2;
  /** Where the eye is over the map of clouds, which drifts. */
  const over = (eye: Vector3, origin: { x: number; z: number }): { x: number; z: number } => ({ x: eye.x + origin.x + shiftX * WIDE, z: eye.z + origin.z + shiftZ * WIDE });
  /** The shorter way round: at midnight the drift begins anew, one whole map farther back. */
  const since = (a: number, b: number): number => { const d = a - b; return d - WIDE * Math.round(d / WIDE); };
  function paint(renderer: WebGLRenderer, eye: Vector3, origin: { x: number; z: number }, from: number, to: number): void {
    const d = domes[work], t = d.target;
    volume.prepare(renderer);
    if (from === 0) { const o = over(eye, origin); d.x = o.x; d.z = o.z; d.y = eye.y; seed.value = (made % 16) * 5.588; }
    // (All strips of one dome are seen from the place where its first was.)
    const o = over(eye, origin);
    eyeAt.value.x = eye.x - since(o.x, d.x); eyeAt.value.z = eye.z - since(o.z, d.z); eyeAt.value.y = d.y;
    t.scissorTest = true; t.scissor.set(from, 0, to - from, TALL);
    drawInto(renderer, t, material);
  }
  function turn(): void { const done = work; work = old; old = next; next = done; strip = 0; made++; }
  return {
    uniforms,
    update(renderer, eye, origin, whole, rest = REST) {
      if (whole || made < 2) { for (let i = 0; i < 2; i++) { paint(renderer, eye, origin, 0, wide); turn(); } }
      else if (rest && ++waited >= rest) { waited = 0; paint(renderer, eye, origin, Math.floor(strip * wide / STRIPS), Math.floor((strip + 1) * wide / STRIPS)); if (++strip === STRIPS) turn(); }
      const o = over(eye, origin);
      for (const [u, tex, k] of [[uniforms.uDomeAt, uniforms.uDome, old], [uniforms.uDomeNextAt, uniforms.uDomeNext, next]] as const) {
        const d = domes[k];
        u.value.set(since(o.x, d.x), since(o.z, d.z), d.y, eye.y); tex.value = d.target.texture;
      }
      uniforms.uDomeMix.value = (strip + (rest ? waited / rest : 0)) / STRIPS;
    },
    setLevel(level) {
      if (WIDTHS[level] === wide) return;
      wide = WIDTHS[level]; made = strip = 0;
      size.value = [wide, TALL];
      for (const d of domes) d.target.setSize(wide, TALL);
    },
    lost() { made = strip = 0; },
    dispose() { domes.forEach((d) => d.target.dispose()); material.dispose(); },
  };
}
