// The flare of somebody who waits to be fetched: a small hard light that hisses and throws sparks, and a thin trail of smoke, rust
// where it is new and dusty rose where it is old, that the wind bends and thins. It burns in somebody's hand or on the sand, or it is
// shot up, hangs there under its little shroud and sinks. By night the light itself, and what it lights up round about.
//
// The smoke is worked out anew for every picture from nothing but the time: at every moment so and so much of it has left the flame,
// and each puff knows how old it is, how far it has risen and drifted, and how thin it has become. The older the trail, the fewer
// and larger its puffs; so some hundred of them reach two hundred metres up. None of them is seen by itself: each is as long as it is
// to the next, along the way the flame has gone, and thin as a veil. All of it, the light on the ground too, is one kind of card,
// drawn at once over the finished picture (see over.ts), with one shader. No lamp of Three.js: that would build all others anew.
import { AddEquation, BufferAttribute, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, type IUniform, type PerspectiveCamera } from "three";
import { BEFORE_GLSL, OVER_GLSL, overUniforms } from "./over";
import { HAZE_GLSL } from "./sky";

/** How long one burns (s), how long its smoke can be seen, and how many can burn at once (some more may still be smoking). */
export const BURNS = 90;
const STAYS = 64, MOST = 4, SLOTS = 6;
/** Seconds from one puff to the next where it is new; until this age every one of them is there, then half of them, a quarter ... */
const EVERY = 0.045, DENSE = 1.2;
const CARDS = 960, SMOKE = 0, STREAK = 1, GLOW = 2, GROUND = 3;
/** Places where the flame has been are kept so many times a second, for so long. */
const KEPT = 4, PLACES = 288;
/** So much more of the wind there is with every metre of height. */
const SHEAR = 0.0062;
/** Puffs one flare can have had within that time, and how many numbers belong to each for as long as it lives. */
const BORN = Math.ceil(STAYS / EVERY) + 2, OWN = 8;

export interface Burning {
  /** Where the flame is, in the world: somebody holds it up, or it stands in the sand. */
  x: number; y: number; z: number;
  /** Seconds it still burns, 90 to 0; below 0 it does not (what has risen drifts away by itself). */
  burns: number;
  /** It has been shot up: its smoke stays behind it as a trail instead of climbing from it as a column. */ aloft?: boolean;
}
export interface Flares {
  /** For the stage's `over`. */
  mesh: Mesh;
  /** Each keeps its place in the list. `wind`: at the ground (m/s). `dim`: what the storm leaves of sun and sky. */
  show(all: readonly Burning[], origin: { x: number; z: number }, camera: PerspectiveCamera, wind: { x: number; z: number }, dim: { sun: number; sky: number }, t: number, dt: number): void;
  /** Nothing hangs in the air any more. */
  clear(): void;
  dispose(): void;
}

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** The same number every time for the same ones, 0 to 1. */
const chance = (n: number, k: number): number => { const s = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
/** Something that wanders between -1 and 1. */
const wander = (x: number, k: number): number => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), a = chance(i, k); return 2 * (a + (chance(i + 1, k) - a) * u) - 1; };

/** How hard it burns with so many seconds left, 0 to about 1: a burst, an even hiss, and at the end it chokes, comes back, chokes again. */
export function strength(burns: number): number {
  if (!(burns > 0)) return 0;
  const since = BURNS - burns, start = since < 0 ? 0 : 1 - Math.exp(-since * 14) + 0.9 * Math.exp(-since * 2.6) * smooth(0, 0.12, since);
  if (burns >= 10) return start;
  const left = 0.34 + 0.066 * burns, choke = smooth(-0.25, 0.35, wander(burns * 2.7, 5) + 0.075 * burns - 0.25);
  return start * left * (0.12 + 0.88 * choke) * smooth(0, 0.5, burns);
}

const VERTEX = HAZE_GLSL + /* glsl */`
attribute vec3 aRun; // smoke: so far it is drawn out along the way the flame has gone, to either side of its middle
attribute vec4 aPlace, aWay, aLook; // place and size; direction (as long as it is) and what it is; strength, seed, light of the flame that arrives, how thin
uniform vec3 uEye, uLamp, uSky0, uSunLight; uniform vec2 uDim;
varying vec2 vAt, vOn; varying vec4 vLook; varying vec3 vSun, vFlame, vThrough, vAir; varying float vFar, vFree, vSoft;
flat varying float vKind, vSide;
${BEFORE_GLSL}
void main() {
  vec3 p = aPlace.xyz, eye = uEye - p;
  float far = max(length(eye), 0.1), size = aPlace.w, a = aLook.y * 6.2831853, c = cos(a), s = sin(a);
  vAt = position.xy; vLook = aLook; vOn = vAt; vKind = aWay.w; vSoft = 0.3; vFree = 1.0;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vSun = vFlame = vThrough = vAir = vec3(0.0);
  vSide = 0.0;
  if (aWay.w < 0.5) {
    vSide = floor(aLook.w) / 16.0; vLook.w = fract(aLook.w); // (two numbers in one: how far it lies on the side of the sun, and how old it is)
    // As long as it is drawn out, and as thick as it is; what is not drawn out lies any way round.
    vec3 run = mat3(viewMatrix) * aRun; float along = length(run.xy); vec2 on = mix(vec2(c, s), along > 1e-4 ? run.xy / along : vec2(c, s), smoothstep(0.0, 0.35 * size, along)), over = vec2(-on.y, on.x); on /= max(length(on), 1e-4);
    vOn = vec2(vAt.x * (size + along) / size, vAt.y); mv.xy += on * position.x * (size + along) + over * position.y * size;
    // Everything that is the same for a whole puff: how the sun and the flame stand to it, and the air before it.
    vSun = mat3(viewMatrix) * uLamp; vSun.xy = vec2(dot(on, vSun.xy), dot(over, vSun.xy)); vFlame = mat3(viewMatrix) * aWay.xyz; vFlame.xy = vec2(dot(on, vFlame.xy), dot(over, vFlame.xy));
    vFree = smoothstep(-0.02, 0.01, uLamp.y) * stormSun(p, uEye, uLamp); vSoft = size * 0.55;
    vThrough = clear(uEye.y, p.y, far * mix(1.0, 0.55, smoothstep(600.0, 3000.0, far))); vAir = stormAir(airLight(-eye / far), p, uEye, uLamp, uSky0) * (1.0 - vThrough);
    // (Whoever stands in it sees through it.)
    vLook.x *= smoothstep(0.35 * size + 0.3, 1.5 * size + 1.0, far);
  } else if (aWay.w < 1.5) {
    vec3 side = cross(eye, aWay.xyz); float least = far * 0.0011;
    p += aWay.xyz * position.x * 0.5 + side / max(length(side), 1e-4) * position.y * max(size, least);
    vLook.x *= min(1.0, size / least);
    mv = viewMatrix * vec4(p, 1.0);
  } else if (aWay.w < 2.5) mv.xy += position.xy * max(size, far * aLook.w);
  else {
    // The light on what stands round about: a card before all of it that looks up for every pixel where that is.
    vFlame = mv.xyz; vSun = mat3(viewMatrix) * vec3(0.0, 1.0, 0.0); vThrough = vec3(1.0 / projectionMatrix[0][0], 1.0 / projectionMatrix[1][1], size);
    float before = max(-mv.z - size, 0.6), wide = size * before / max(-mv.z, 1.0) * 1.15;
    mv = far < size * 1.3 ? vec4(position.xy * vThrough.xy * 0.7, -0.7, 1.0) : vec4(mv.xy * before / -mv.z + position.xy * wide, -before, 1.0);
  }
  vLook.x *= unveiled(aPlace.xyz); vFar = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = /* glsl */`
uniform sampler2D uTorn, uScene; uniform vec3 uSunLight, uSky0, uBounce; uniform vec2 uDim; uniform float uTime;
varying vec2 vAt, vOn; varying vec4 vLook; varying vec3 vSun, vFlame, vThrough, vAir; varying float vFar, vFree, vSoft;
flat varying float vKind, vSide;
${OVER_GLSL}
const vec3 HOT = vec3(1.0, 0.16, 0.075);
vec3 stands(ivec2 at, vec2 size) {
  float d = texelFetch(uDepth, clamp(at, ivec2(0), ivec2(size) - 1), 0).r, z = uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x));
  return vec3(((vec2(at) + 0.5) / size * 2.0 - 1.0) * vThrough.xy, -1.0) * z;
}
void main() {
  if (vKind < 0.5) {
    // A veil without an edge, torn a little by two sizes of cloud: many of them, one over the other, make the trail.
    float r = dot(vAt, vAt), old = vLook.w; if (r > 0.995) discard;
    vec2 seed = vec2(fract(vLook.y * 7.31), fract(vLook.y * 3.17));
    float big = texture2D(uTorn, vOn * 0.16 + seed + vec2(0.0, uTime * 0.008)).y, small = texture2D(uTorn, vOn * 0.47 + seed.yx - vec2(uTime * 0.014, 0.0)).z, cloud = clamp(0.5 + 2.0 * (big * 0.6 + small * 0.4 - 0.5), 0.0, 1.0);
    float body = (1.0 - r) * (1.0 - r), a = body * smoothstep(0.02, 0.85, body * 0.55 + cloud * mix(0.75, 0.62, old)) * vLook.x;
    if (a < 0.003) discard;
    a *= free(vFar, vSoft);
    // The whole trail is round, not every puff of it: it is paler on the side of the sun, and where the sun stands behind it, light comes through where it is thin.
    float side = clamp(0.40 + 0.30 * vSide + 0.16 * dot(vec3(vAt, sqrt(1.0 - r)), vSun) + 0.45 * (cloud - 0.5), 0.05, 1.1), behind = max(-vSun.z, 0.0);
    vec3 own = mix(vec3(0.40, 0.165, 0.120), vec3(0.63, 0.455, 0.400), smoothstep(0.0, 0.8, old + 0.25 * (cloud - 0.5)));
    vec3 c = own * (uSunLight * uDim.x * vFree * (0.10 + 0.42 * side + 0.34 * behind * behind * (0.4 + 0.6 * old) * (1.0 - 0.5 * body)) + max(uSky0, 0.0) * uDim.y * 0.46 + uBounce * uDim.y * 0.09);
    // Near the light it glows from within.
    float near = vLook.z; c += (HOT * (0.35 + 0.65 * cloud) + vec3(0.30, 0.16, 0.12) * smoothstep(1.5, 7.0, near)) * near / (1.0 + 0.35 * near) * 0.62;
    gl_FragColor = vec4(film(c * vThrough + vAir) * a, a);
  } else if (vKind < 1.5) {
    if (vLook.y > 0.5) {
      // A tongue of the flame: broad and white below, red and thin where it ends.
      float u = 0.5 + 0.5 * vAt.x, wide = 1.9 * sqrt(max(u + 0.03, 0.0)) * (1.0 - u) * (1.0 - 0.45 * u) + 0.01, in_ = 1.0 - abs(vAt.y) / wide;
      if (in_ <= 0.0) discard;
      float b = in_ * in_ * vLook.x * free(vFar, 0.2);
      gl_FragColor = vec4(mix(vec3(1.0, 0.14, 0.06), vec3(1.0, 0.80, 0.70), smoothstep(0.25, 0.9, in_) * (1.0 - u)) * b, b * 0.5);
      return;
    }
    // A spark: white where it is, red where it was.
    float along = smoothstep(-1.0, 0.7, vAt.x), a = (1.0 - vAt.y * vAt.y) * smoothstep(1.0, 0.8, vAt.x) * along * vLook.x * free(vFar, 0.2);
    gl_FragColor = vec4(mix(vec3(0.85, 0.10, 0.02), vec3(1.0, 0.78, 0.55), along * vLook.z) * a, a * 0.3);
  } else if (vKind < 2.5) {
    float r = length(vAt), q = max(1.0 - r, 0.0), a = vLook.x * free(vFar, 0.8);
    // (Its heart is small, hard and nearly white.)
    gl_FragColor = vec4((HOT * q * q * q + vec3(1.0, 0.72, 0.62) * vLook.z * (1.6 * smoothstep(0.30, 0.12, r) + 0.45 * q * q * q * q)) * a, 0.0);
  } else {
    vec2 size = vec2(textureSize(uDepth, 0)); ivec2 at = ivec2(gl_FragCoord.xy * uOver * size);
    vec3 p = stands(at, size), to = vFlame - p; float q = dot(to, to), reach = vThrough.z;
    if (q > reach * reach || p.z < -3.0e4) discard;
    // Which way it faces, from its neighbours on the nearer side of each.
    vec3 r = stands(at + ivec2(1, 0), size), l = stands(at - ivec2(1, 0), size), u = stands(at + ivec2(0, 1), size), b = stands(at - ivec2(0, 1), size);
    vec3 x = abs(r.z - p.z) < abs(l.z - p.z) ? r - p : p - l, y = abs(u.z - p.z) < abs(b.z - p.z) ? u - p : p - b, N = cross(x, y);
    float big = length(N); N = big > 1e-9 ? mix(N / big, vSun, smoothstep(60.0, 240.0, -p.z)) : vSun;
    float d = sqrt(q), shine = (max(dot(N, to) / max(d, 0.05), 0.0) * 0.86 + 0.14) / (0.5 + q * 0.035 * vLook.z) * smoothstep(reach, reach * 0.3, d) * vLook.x;
    // What is there shows of what colour it is by the light it has already.
    vec3 there = min(texelFetch(uScene, at, 0).rgb, vec3(50.0)), own = clamp(there / vLook.y, 0.02, 1.4);
    gl_FragColor = vec4(max(film(there + own * vec3(1.0, 0.075, 0.030) * shine) - film(there), 0.0), 0.0);
  }
}`;

interface Slot { of: number; start: number; stop: number; x: number; y: number; z: number; burns: number; aloft: boolean; /** How high the ground is it was lit on. */ low: number; at: Float64Array; first: number; last: number; own: Float32Array; known: Int32Array }

/** Takes the light of the landscape (the stage's `uniforms`). */
export function createFlares(uniforms: Record<string, IUniform>): Flares {
  const geo = new InstancedBufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const make = (name: string, many = 4): InstancedBufferAttribute => { const a = new InstancedBufferAttribute(new Float32Array(CARDS * many), many).setUsage(DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const cards = [make("aPlace"), make("aWay"), make("aLook"), make("aRun", 3)], [P, W, L, U] = cards.map((a) => a.array as Float32Array);
  geo.instanceCount = 0;
  const eye = { value: new Vector3() }, dimmed = { value: [1, 1] }, time = { value: 0 };
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: { ...uniforms, ...overUniforms, uEye: eye, uDim: dimmed, uTime: time }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
  });
  const mesh = new Mesh(geo, material);
  mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.visible = false;

  const slots: Slot[] = Array.from({ length: SLOTS }, () => ({ of: -1, start: 0, stop: -1e9, x: 0, y: 0, z: 0, burns: -1, aloft: false, low: 0, at: new Float64Array(PLACES * 3), first: 0, last: -1, own: new Float32Array(BORN * OWN), known: new Int32Array(BORN).fill(-1) }));
  let n = 0, blowX = NaN, blowZ = 0;
  function card(kind: number, x: number, y: number, z: number, size: number, dx: number, dy: number, dz: number, strong: number, seed: number, c: number, d: number, rx = 0, ry = 0, rz = 0): void {
    if (n >= CARDS || strong < 0.003) return;
    const i = n * 4, k = n++ * 3; U[k] = rx; U[k + 1] = ry; U[k + 2] = rz;
    P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = size;
    W[i] = dx; W[i + 1] = dy; W[i + 2] = dz; W[i + 3] = kind;
    L[i] = strong; L[i + 1] = seed; L[i + 2] = c; L[i + 3] = d;
  }

  /** The slot of the n-th of the list: the one it had, or one that has nothing to do, or the one that has smoked longest. */
  function slotOf(k: number, f: Burning, t: number): Slot {
    let s = slots.find((q) => q.of === k);
    // (Lit anew, or somebody else's now: the old smoke stays by itself.)
    if (s && Math.abs(t - (BURNS - f.burns) - s.start) > 3) { s.of = -1; s = undefined; }
    if (!s) { s = slots.filter((q) => q.of < 0).sort((a, b) => a.stop - b.stop)[0]; s.of = k; s.start = t - (BURNS - f.burns); s.aloft = !!f.aloft; s.low = f.y; s.known.fill(-1); s.first = s.last = Math.floor(t * KEPT); put(s, s.first, f); }
    return s;
  }
  const put = (s: Slot, i: number, f: { x: number; y: number; z: number }): void => { const k = (((i % PLACES) + PLACES) % PLACES) * 3; s.at[k] = f.x; s.at[k + 1] = f.y; s.at[k + 2] = f.z; };

  // The puffs of all of them, to be drawn from the farthest to the nearest: fourteen numbers each.
  const MOST_PUFFS = CARDS - 160, EACH = 14, puffs = new Float64Array(MOST_PUFFS * EACH), order = new Uint16Array(MOST_PUFFS), depth = new Float64Array(MOST_PUFFS);
  let many = 0, sunX = 0, sunZ = 0;

  /** What a puff is born with: its size, where in the column it flies, where the eddies throw it, how much smoke it is. Worked out once. */
  function fate(s: Slot, i: number, k: number): number {
    const e = ((i % BORN) + BORN) % BORN, o = e * OWN;
    if (s.known[e] === i) return o;
    s.known[e] = i;
    const born = i * EVERY, { own } = s;
    own[o] = chance(i, k + 1); own[o + 1] = chance(i, k + 11) * 2 - 1; own[o + 2] = chance(i, k + 21) * 2 - 1;
    own[o + 3] = 0.62 * wander(born / 5.2, k + 31) + 0.38 * wander(born / 1.9, k + 41); own[o + 4] = 0.62 * wander(born / 4.7, k + 51) + 0.38 * wander(born / 1.7, k + 61); own[o + 5] = 0.35 * wander(born / 2.6, k + 71);
    own[o + 6] = strength(s.start + BURNS - born); own[o + 7] = 1 + 0.5 * Math.exp(-(born - s.start) * 1.2);
    return o;
  }

  /** All the smoke of one flare. `lit`: how brightly the flame shines on it, `fall`: how soon that ends. `large`: how many times its true size it is drawn, `wide`: how many times as thick. */
  function smoke(s: Slot, k: number, t: number, lit: number, fall: number, large: number, wide: number, origin: { x: number; z: number }): void {
    const oldest = Math.min(STAYS, t - s.start), youngest = Math.max(0, t - s.stop), fx = s.x - origin.x, fz = s.z - origin.z;
    for (let i = Math.floor((t - youngest) / EVERY); many < MOST_PUFFS;) {
      const born = i * EVERY, age = t - born;
      if (age > oldest) break;
      // How many times this one's number can be halved says how old it gets.
      let whole = 1, lives = DENSE; while (lives < STAYS && i % (whole * 2) === 0) { whole *= 2; lives *= 2; }
      const { own } = s, e = age >= 0 && age < lives ? fate(s, i, k) : -1, strong = e < 0 ? 0 : own[e + 6];
      if (strong > 0.02) {
        // (Each place kept is where it was at the end of its quarter of a second. Between two of them: a flare that is shot up is many metres on by then.)
        const j = clamp(Math.floor(born * KEPT), s.first, s.last), q = (((j % PLACES) + PLACES) % PLACES) * 3, w = (((Math.max(s.first, j - 1) % PLACES) + PLACES) % PLACES) * 3, on = clamp(born * KEPT - j, 0, 1), px = s.at[w] + (s.at[q] - s.at[w]) * on, py = s.at[w + 1] + (s.at[q + 1] - s.at[w + 1]) * on, pz = s.at[w + 2] + (s.at[q + 2] - s.at[w + 2]) * on;
        // It shoots up, is slowed down, and climbs on by its warmth; the wind takes it along, more and more. Where it is thrown about, its neighbours are too. (What one that flies leaves behind has no
        // such push from below: it hangs there, and the wind, which is stronger the higher it is, bends all of it.)
        const early = 1 - Math.exp(-age / 1.1), up = s.aloft ? 1.3 * age + 0.6 * early : 4.3 * age + 4.4 * early - 0.011 * age * age, blown = s.aloft ? 0.34 + SHEAR * clamp(py - s.low, 0, 170) : 0.62 + 0.0030 * up, since = age - 1.5 * (1 - Math.exp(-age / 1.5)), off = since * blown, wild = 0.42 * age ** 0.86;
        // (Each is drawn out along the way from the one before to the one after, which is what the flame has gone meanwhile, less what the air has taken the smoke along; and so much thinner.)
        const size = (0.13 + 0.54 * age ** 0.80) * (0.82 + 0.36 * own[e]) * own[e + 7], gap = 0.95 * EVERY * Math.max(1, 2 * age / DENSE), vy = (s.at[q + 1] - s.at[w + 1]) * KEPT, taken = blown * (1 - Math.exp(-age / 1.5)) - (s.aloft ? since * SHEAR * vy : 0), climbs = s.aloft ? 1.3 + 0.55 * (1 - early) : 4.3 + 4 * (1 - early) - 0.022 * age, rx = ((s.at[q] - s.at[w]) * KEPT - blowX * taken) * gap, ry = (vy - climbs) * gap, rz = ((s.at[q + 2] - s.at[w + 2]) * KEPT - blowZ * taken) * gap, run = Math.hypot(rx, ry, rz), loose = 0.30 * size, mx = wild * own[e + 3] + loose * own[e + 1], mz = wild * own[e + 4] + loose * own[e + 2];
        const x = px - origin.x + (blowX * off + mx) * large, y = py + (up + 0.25 * size + wild * own[e + 5]) * large, z = pz - origin.z + (blowZ * off + mz) * large;
        const dx = fx - x, dy = s.y - y, dz = fz - z, d = Math.max(0.05, Math.hypot(dx, dy, dz)), thin = smooth(2, 34, age);
        const fades = lives < STAYS ? 1 - smooth(0.62 * lives, lives, age) : (1 - smooth(0.4 * STAYS, STAYS, age)) ** 1.3, o = many * EACH;
        puffs[o] = x; puffs[o + 1] = y; puffs[o + 2] = z; puffs[o + 3] = size * wide; puffs[o + 4] = dx / d; puffs[o + 5] = dy / d; puffs[o + 6] = dz / d;
        puffs[o + 7] = Math.min(1, age * 5 + 0.15) * fades * Math.min(1, strong) * (0.62 - 0.36 * thin) * Math.max(0.5, Math.sqrt(size / (size + 0.6 * run))); puffs[o + 8] = lit / (0.35 + fall * d * d); puffs[o + 9] = Math.floor(8 + 7.9 * (own[e + 1] * sunX + own[e + 2] * sunZ) * 0.7071) + 0.99 * thin; puffs[o + 10] = own[e]; puffs[o + 11] = rx; puffs[o + 12] = ry; puffs[o + 13] = rz;
        depth[many] = -Math.hypot(x - eye.value.x, y - eye.value.y, z - eye.value.z); order[many] = many; many++;
      }
      // On to the next that is old enough to have a chance to be there still.
      let stride = 1, till = DENSE; while (till < age && till < STAYS) { stride *= 2; till *= 2; }
      i = (Math.ceil(i / stride) - 1) * stride;
    }
  }

  return {
    mesh,
    clear() { for (const s of slots) { s.of = -1; s.stop = -1e9; } mesh.visible = false; },
    show(all, origin, camera, wind, dim, t, dt) {
      eye.value.copy(camera.position); dimmed.value[0] = dim.sun; dimmed.value[1] = dim.sky; time.value = t % 3000;
      // (A column swings round slowly when the wind turns. In a storm it lies down, but is not torn off.)
      const speed = Math.hypot(wind.x, wind.z), held = speed > 0.01 ? Math.min(speed, 3 + 5.5 * (1 - Math.exp(-Math.max(0, speed - 3) / 8))) / speed : 0, ease = Number.isNaN(blowX) ? 1 : 1 - Math.exp(-dt / 5);
      if (Number.isNaN(blowX)) blowX = blowZ = 0;
      blowX += (wind.x * held - blowX) * ease; blowZ += (wind.z * held - blowZ) * ease;
      for (let k = 0; k < MOST; k++) {
        const f = all[k];
        if (f && f.burns > 0) {
          const s = slotOf(k, f, t), now = Math.floor(t * KEPT);
          s.x = f.x; s.y = f.y; s.z = f.z; s.burns = f.burns; s.stop = t;
          for (let i = Math.max(s.last + 1, now - PLACES + 1); i <= now; i++) put(s, i, f);
          put(s, now, f); s.last = Math.max(s.last, now); s.first = Math.max(s.first, s.last - PLACES + 1);
        } else for (const s of slots) if (s.of === k) { s.of = -1; s.burns = -1; }
      }

      // How much a flame counts beside the light there is.
      const sun = uniforms.uSunLight.value as { r: number; g: number; b: number }, sky = uniforms.uSky0.value as Vector3, there = (0.3 * sun.r + 0.59 * sun.g + 0.11 * sun.b) * Math.max(0.05, (uniforms.uLamp.value as Vector3).y) * dim.sun + (0.3 * sky.x + 0.59 * sky.y + 0.11 * sky.z) * dim.sky, dark = Math.max(uniforms.uNight.value as number, 1 - smooth(0.25, 1.7, there));
      const lamp = uniforms.uLamp.value as Vector3, flat = Math.max(0.05, Math.hypot(lamp.x, lamp.z)); sunX = lamp.x / flat; sunZ = lamp.z / flat;
      n = many = 0;
      for (let q = 0; q < SLOTS; q++) {
        const s = slots[q], burning = s.of >= 0, hard = burning ? strength(s.burns) : 0;
        if (!burning && t - s.stop > STAYS) continue;
        const flicker = 0.80 + 0.13 * wander(t * 17, q) + 0.12 * wander(t * 41, q + 9), power = hard * flicker, x = s.x - origin.x, z = s.z - origin.z, far = Math.hypot(x - eye.value.x, s.y - eye.value.y, z - eye.value.z);
        // (From high up it lies on the dunes far round about, thin and red, but only where it is dark enough for that.)
        if (power > 0.02 && far < 1500 && !(s.aloft && dark < 0.3)) card(GROUND, x, s.y, z, s.aloft ? 330 : 9 + 46 * dark, 0, 0, 0, power * (0.5 + 4.2 * dark) * (s.aloft ? 0.5 * smooth(0.3, 0.8, dark) : 1), Math.max(0.004, there * 0.9), s.aloft ? 0.016 : 1, 0);
        // (From kilometres away it would be a hair: it seems nearer than it is, the farther the more.)
        smoke(s, q * 100, t, power * (0.35 + 2.6 * dark), 0.07 - 0.058 * dark, Math.max(1, (far / 600) ** 0.68), Math.max(1, (far / 240) ** 0.84), origin);
      }
      // The farthest first. (They stand nearly in order already.)
      for (let i = 1; i < many; i++) { const o = order[i], d = depth[o]; let j = i - 1; for (; j >= 0 && depth[order[j]] > d; j--) order[j + 1] = order[j]; order[j + 1] = o; }
      for (let i = 0; i < many; i++) { const o = order[i] * EACH; card(SMOKE, puffs[o], puffs[o + 1], puffs[o + 2], puffs[o + 3], puffs[o + 4], puffs[o + 5], puffs[o + 6], puffs[o + 7], puffs[o + 10], puffs[o + 8], puffs[o + 9], puffs[o + 11], puffs[o + 12], puffs[o + 13]); }

      for (let q = 0; q < SLOTS; q++) {
        const s = slots[q], hard = s.of >= 0 ? strength(s.burns) : 0;
        if (hard <= 0) continue;
        const flicker = 0.80 + 0.13 * wander(t * 17, q) + 0.12 * wander(t * 41, q + 9), power = hard * flicker, x = s.x - origin.x, z = s.z - origin.z, far = Math.hypot(x - eye.value.x, s.y - eye.value.y, z - eye.value.z);
        // The jet of the flame, the light round it, and by night a wide red haze.
        if (far < 160) for (let i = 0; i < 4; i++) { const w = 0.05 * wander(t * 23 + i * 7, q + 3), v = 0.05 * wander(t * 19 + i * 5, q + 4), long = (0.24 + 0.26 * chance(Math.floor(t * 30) + i, q)) * (0.6 + 0.5 * power); card(STREAK, x + w * 0.4, s.y + long * 0.46, z + v * 0.4, 0.045 + 0.02 * i, w - blowX * 0.012, long, v - blowZ * 0.012, power * 0.9, 1, 1, 0); }
        // (To whoever holds it in the hand it is a flame, not a sun.)
        card(GLOW, x, s.y + 0.08, z, Math.min(0.34 * (0.7 + 0.5 * power), 0.11 * far), 0, 0, 0, Math.min(1.3, power * 1.15), 0, 1, 0.0078 + 0.0042 * dark);
        card(GLOW, x, s.y + 0.3, z, 1.3 + 9 * dark, 0, 0, 0, power * (0.22 + 0.36 * dark) * smooth(-2, 16, far) * (1 + 0.9 * dark * smooth(50, 300, far)), 0, 0, 0.007 + 0.058 * dark);
        // Sparks: drops of burning metal that are thrown up, fall and go out.
        if (far < 120) for (let i = 0; i < 26; i++) {
          const long = 0.42 + 0.5 * chance(i, 81), beat = t / long + chance(i, 82), r = Math.floor(beat), a = (beat - r) * long, w = chance(r, i + 83) * 6.2832, out = 0.4 + 2.1 * chance(r, i + 84) ** 2, up = 0.6 + 3.0 * chance(r, i + 85);
          if (chance(r, i + 86) > 0.3 + 0.6 * hard) continue;
          const vx = Math.cos(w) * out + blowX * 0.4, vz = Math.sin(w) * out + blowZ * 0.4, vy = up - 9.8 * a, trail = 0.035 + 0.02 * chance(r, i);
          card(STREAK, x + vx * a, s.y + 0.1 + up * a - 4.9 * a * a, z + vz * a, 0.0065, vx * trail, vy * trail, vz * trail, (1 - a / long) * 1.2, 0, 1 - 0.8 * a / long, 0);
        }
      }
      geo.instanceCount = n; mesh.visible = n > 0;
      if (n) for (const a of cards) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    },
    dispose() { geo.dispose(); material.dispose(); },
  };
}
