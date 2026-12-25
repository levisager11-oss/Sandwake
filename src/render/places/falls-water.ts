// The water of a fall, all of it in one draw: the brook on the plateau, what comes over the edge and is blown aside on its two hundred
// metres down, the cloud it strikes from the pool, the pool itself, and behind it the drops from the brow and the thread that runs
// into the basin. Every point knows by itself where it is: only the time, the wind and the light come from outside.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, GLSL3, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, Vector4, type IUniform, type Texture } from "three";
import { height, WIND } from "../../world/dunes";
import { isFalls, LIP, type FallsPlace } from "../../world/falls";
import { BROOK, brookAt, FACE, LEDGE, POOL, worldOf } from "../../world/falls-site";
import { FLOOR } from "../../world/lands";
import { rand2 } from "../../world/noise";
import { fallHere } from "../falls.glsl";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { GRAIN, RUST, TIMBER } from "../rocks/skins";
import { TORCH_GLSL } from "../torch";
import { artOf } from "./cave-art";
import { caveUniforms } from "./cave-stone.glsl";
import type { Inside } from "./index";
import { EYES } from "../../walk/walker";

/** What a point belongs to. */
const CURTAIN = 0, BROOKS = 1, POOLS = 2, SPRAY = 3, DROP = 4, THREAD = 5;
/** How fast it falls in the end (m/s). */
const FAST = 24;
/** Seconds until it has fallen so far (m). */
const fallen = (s: number): number => { const e = Math.exp(9.81 * s / (FAST * FAST)); return FAST / 9.81 * Math.log(e + Math.sqrt(Math.max(0, e * e - 1))); };
/** Pieces of the curtain across and down, puffs, drops. */
const ACROSS = 6, DOWN = 46, LAYERS = 3, CLOUDS = 16, PUFFS = 26, DROPS = 64, RINGS = 7, ROUND = 26, ALONG = 56;
/** It is seen from so far (m). */
const SEEN = 5600;

const VERTEX = /* glsl */`
in vec3 aAt; in vec4 aOn, aHow;
uniform vec3 uEye; uniform float uTime;
uniform vec4 uFallHere, uFallWay;  // its zero in the scene; how it is turned, and as in a mirror
uniform vec4 uFallForm;            // height of the edge over the zero, height of the pool, the wind across it and out of the wall
out vec3 vPos, vNormal; out vec4 vOn, vHow; flat out int vKind;
vec3 place(vec3 p) { p.x *= uFallWay.z; return uFallHere.xyz + vec3(uFallWay.x * p.x - uFallWay.y * p.z, p.y, uFallWay.y * p.x + uFallWay.x * p.z); }
// Where the water is that has fallen for T seconds, s metres: gusts take hold of it, and it swings like a cloth.
vec3 blown(vec3 p, float s, float T) {
  float share = s / uFallForm.x, t = uTime - T, gust = 0.55 + 0.45 * sin(t * 0.33) * sin(t * 0.13 + 1.0), loose = share * share;
  p.x += uFallForm.z * loose * (0.35 + gust) + (0.9 * sin(t * 0.81) + 0.5 * sin(t * 1.7 + 2.0)) * share;
  // (Never as far back as the ledge.)
  p.z += min(uFallForm.w * loose * (0.35 + gust), 0.4) - 2.9 * (1.0 - exp(-0.55 * T));
  return p;
}
void main() {
  vKind = int(aHow.w + 0.5); vOn = aOn; vHow = aHow; vNormal = vec3(0.0, 1.0, 0.0);
  float pull = 0.35;
  if (vKind == ${CURTAIN}) {
    // A band that always turns its broad side to whoever looks. (aAt: where it leaves the rock; aOn: across, metres fallen, seconds, layer; aHow: half its width up there, and how much wider it is at the foot.)
    vec3 mid = place(blown(vec3(aAt.x, uFallForm.x - aOn.y, aAt.z), aOn.y, aOn.z)); vec2 to = uEye.xz - mid.xz; float far = length(vec3(to, uEye.y - mid.y)); to /= max(length(to), 1e-3);
    float share = aOn.y / uFallForm.x, broad = abs(dot(to, vec2(-uFallWay.y, uFallWay.x))), half_ = aHow.x + aHow.y * share; half_ *= mix(0.72, 1.0, broad);
    vPos = mid + vec3(-to.y, 0.0, to.x) * aOn.x * max(half_, far * 0.0011) + vec3(to.x, 0.0, to.y) * (aOn.w - 1.0) * 0.7;
    vHow.x = half_; vHow.y = share; pull = 0.3 + 0.036 * far;
  } else if (vKind == ${BROOKS}) { vPos = place(aAt); pull = 0.4 + 0.010 * distance(vPos, uEye); }
  else if (vKind == ${POOLS}) { vPos = place(aAt); pull = 0.10 + 0.006 * distance(vPos, uEye); }
  else if (vKind == ${THREAD}) {
    vec3 mid = place(aAt); vec2 to = normalize(uEye.xz - mid.xz + 1e-3); mid.x += 0.012 * sin(uTime * 5.0 - aOn.y * 9.0) * aOn.y; vPos = mid + vec3(-to.y, 0.0, to.x) * aOn.x * (0.022 + 0.012 * aOn.y); pull = 0.05;
  } else if (vKind == ${SPRAY}) {
    // What the pool throws up: it rolls out from where the water strikes, rises, and goes with the wind. (aOn: corner, when, how large; aHow: dice.)
    // (The great ones among them stand over it like a cloud, for a long time, and are carried off along the wall.)
    bool cloud = aOn.w > 8.9;
    float s = fract(uTime * (cloud ? 0.026 + 0.012 * aHow.z : 0.050 + 0.030 * aHow.z) + aOn.z), a = aHow.x * 6.2832, out_ = 1.0 - (1.0 - s) * (1.0 - s);
    vec3 foot = blown(vec3(0.0, 0.0, ${LIP.from.toFixed(1)}), uFallForm.x, 9.0), mid = vec3(foot.x, uFallForm.y, foot.z) + vec3(cos(a), 0.0, sin(a) - 0.25) * (1.5 + (5.0 + 7.0 * aHow.y) * out_);
    mid.y += 0.6 + (3.0 + 15.0 * aHow.z * aHow.z) * out_ + 9.0 * s * s * aHow.y; mid.xz += uFallForm.zw * (0.5 * s + 1.2 * s * s);
    if (cloud) { mid.y += (4.0 + 20.0 * aHow.y) * out_; mid.xz += uFallForm.zw * vec2(2.2, 1.2) * s * s; mid.x += (aHow.z - 0.5) * 14.0 * s; }
    mid.z = min(mid.z, ${(FACE - 2.5).toFixed(1)} + 0.1 * mid.y);
    float wide = aOn.w * mix(0.35, 1.0, sqrt(s)); mid = place(mid);
    vec3 to = uEye - mid; float d = length(to); to /= max(d, 1e-3); vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), to)), top = cross(to, side); float turn = a + s * (aHow.y - 0.5) * 2.0, c = cos(turn), q = sin(turn);
    vPos = mid + (side * (c * aOn.x - q * aOn.y) + top * (q * aOn.x + c * aOn.y)) * wide; vNormal = side * aOn.x + top * aOn.y;
    vHow = vec4(smoothstep(0.0, 0.12, s) * (1.0 - s) * (cloud ? 0.62 * smoothstep(9.0, 34.0, d) : smoothstep(1.5, 7.0, d)), aHow.x, aHow.y, 0.0); pull = 0.4 + 0.012 * d;
  } else {
    // Drops that let go of the brow, one after the other, and once in a while a string of them. (aOn: corner, when.)
    float period = 1.1 + 2.2 * aHow.x, t = fract(uTime / period + aOn.z) * period - 0.25, fall = 4.9 * max(t, 0.0) * max(t, 0.0);
    vec3 mid = place(vec3(aAt.x, aAt.y - fall, aAt.z)), to = uEye - mid; float d = length(to); vec2 flat_ = normalize(to.xz + 1e-3);
    vPos = mid + vec3(-flat_.y, 0.0, flat_.x) * aOn.x * max(0.006, d * 0.0006) + vec3(0.0, aOn.y * (0.010 + 0.040 * max(t, 0.0) * 9.81 * 0.12), 0.0);
    vHow.x = aAt.y - fall < uFallForm.y ? 0.0 : min(1.0, 0.006 / (d * 0.0006)) * smoothstep(40.0, 15.0, d); pull = 0.0;
  }
  vec3 back = uEye - vPos; float far = length(back);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos + back * min(pull / max(far, 1e-3), 0.12), 1.0);
}
`;
const FRAGMENT = LIT_GLSL + TORCH_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSkins; uniform float uTime;
uniform vec4 uFallHere, uFallWay, uFallForm, uFallSun; // uFallSun: from which height on the sun reaches it, there and how that changes across; how soft
in vec3 vPos, vNormal; in vec4 vOn, vHow; flat in int vKind; out vec4 oColour;
float sunlit(vec3 p) { vec2 d = p.xz - uFallHere.xz; float x = dot(d, uFallWay.xy) * uFallWay.z; return smoothstep(-uFallSun.z, uFallSun.z, p.y - uFallSun.x - uFallSun.y * x) * reaches(p); }
// Fine water in the air: white, brightest with the sun behind it; and where that stands behind whoever looks, a little of a rainbow.
float die(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 4375.85); }
// Falling water breaks into plumes: each shoots ahead with a point and is torn out long behind it, like a comet. x: metres across, q: a time that stays with the water,
// wide and long_: how large they are (m, s). Gives how much water there is, and how near to a point.
vec2 plumes(float x, float q, float wide, float long_, float seed, float torn) {
  vec2 most = vec2(0.0); float c = floor(x / wide);
  for (int i = 0; i < 2; i++) {
    float k = c + (i == 0 ? 0.0 : fract(x / wide) > 0.5 ? 1.0 : -1.0), e = q / long_ + die(vec2(k, seed)) * 7.0, n = floor(e), behind = 1.0 - (e - n), size = 0.55 + 0.75 * die(vec2(k + 3.0, n + seed));
    float half_ = wide * size * (0.05 + 0.95 * pow(behind, 0.72)) * (1.0 - 0.30 * behind), far = abs(x / wide - (k + 0.5 + 0.5 * (die(vec2(n, k + seed)) - 0.5))), off = far * wide / half_;
    float there = (1.0 - smoothstep(0.0, 1.15, off + (torn - 0.5) * (1.5 + 2.2 * behind))) * smoothstep(0.0, 0.10, behind + 0.12 * (torn - 0.5)) * pow(1.0 - behind, 1.15) * (0.65 + 0.85 * size) * smoothstep(0.74, 0.42, far); // (gone before the next but one begins)
    if (there > most.x) most = vec2(there, 1.0 - behind);
  }
  return most;
}
vec3 misty(vec3 p, vec3 V, float dense) {
  float ahead = dot(-V, uLamp), glow = 0.30 + 0.17 * ahead * ahead + 0.80 * pow(max(ahead, 0.0), 7.0), s = sunlit(p), bow = clamp((acos(clamp(-ahead, -1.0, 1.0)) - 0.690) / 0.062, -1.0, 2.0);
  vec3 arc = vec3(smoothstep(0.55, 0.95, bow) * smoothstep(1.5, 1.05, bow), smoothstep(0.15, 0.5, bow) * smoothstep(0.95, 0.6, bow), smoothstep(-0.35, 0.05, bow) * smoothstep(0.5, 0.15, bow));
  return uSunLight * s * (glow + arc * 0.15 * (1.0 - dense)) + max(uSky0 + uSkyY * 0.35, 0.0) * 0.86 + uBounce * 0.22 + torch(p, V) * 0.55;
}
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / max(dist, 1e-3), light; float a = 0.0;
  if (vKind == ${CURTAIN}) {
    // It leaves the edge as one smooth tongue; then it breaks into plumes, great ones and small ones, and what they lose hangs round them as a veil of mist.
    // (vOn.z: seconds since the edge. Everything goes as fast as the water does. The layer is rounded: the least difference from pixel to pixel, and the dice below would throw anew in each.)
    float u = vOn.x, q = vOn.z - uTime, layer = floor(vOn.w * 10.0 + 0.5) * 0.1, share = vHow.y, w = u * vHow.x, close = smoothstep(150.0, 25.0, dist), whole = smoothstep(0.16, 0.015, share);
    float torn = texture(uSkins, vec3(w * 0.062 + layer * 0.43, q * 0.33 + 0.07 * w, ${RUST}.0)).a * 0.55 + texture(uSkins, vec3(q * 0.80 + layer * 0.17, w * 0.17 + 0.3, ${RUST}.0)).a * 0.45;
    float thread = texture(uSkins, vec3(q * 0.55 + layer * 0.31, w * 0.13 + layer * 0.37, ${TIMBER}.0)).a, edge = 1.0 - abs(u), dense;
    if (layer > 1.5) {
      // The veil: hardly there at the edge, and at the foot as wide as the pool.
      dense = smoothstep(0.30, 0.78, torn + 0.10 * (thread - 0.5)) * mix(0.10, 0.62, smoothstep(0.05, 0.8, share));
      a = dense * smoothstep(0.0, 0.75, edge) * 0.78;
    } else {
      float great = layer > 0.9 ? 1.75 : 1.0; vec2 one = plumes(w, q, 1.45 * great * (1.0 + 0.9 * share), 0.62 * great, 3.0 + layer * 11.0, torn), two = plumes(w + 7.3, q + 0.31, 0.75 * great * (1.0 + 0.6 * share), 0.34 * great, 29.0 + layer * 7.0, torn);
      float broken = max(one.x, two.x * 0.8) + 0.30 * smoothstep(0.40, 0.72, torn) * (1.0 - 0.4 * share);
      // (Inside each of them it runs in threads.)
      broken *= mix(1.0, 0.35 + 1.30 * smoothstep(0.25, 0.75, thread), 0.45 + 0.40 * close);
      dense = mix(broken, 0.86 + 0.5 * (thread - 0.5), whole);
      a = clamp(dense, 0.0, 1.0) * smoothstep(0.0, mix(0.62, 0.30, whole), edge + 0.25 * (torn - 0.5)) * (layer > 0.9 ? 0.50 : layer > 0.5 ? 0.70 : 0.94);
      dense = clamp(dense * 0.8 + 0.3 * one.y, 0.0, 1.0);
    }
    a *= smoothstep(1.02, 0.93, share) * smoothstep(0.5, 2.5, dist);
    // White where there is much of it, bluer where one sees through; and each plume is shaded a little on the side away from the sun.
    light = misty(vPos, V, 0.8) * mix(vec3(0.74, 0.86, 0.92), vec3(1.0), smoothstep(0.10, 0.70, dense)) * (0.80 + 0.34 * dense) * mix(1.0, 1.25, smoothstep(50.0, 400.0, dist));
  } else if (vKind == ${SPRAY}) {
    float r = dot(vOn.xy, vOn.xy); vec2 u = vOn.xy * 0.21 + vec2(vHow.y * 5.0, vHow.z * 3.0 - uTime * 0.01);
    float murk = texture(uSkins, vec3(u, ${RUST}.0)).a * 0.65 + texture(uSkins, vec3(u * 2.1 + 0.3, ${GRAIN}.0)).a * 0.35;
    a = clamp(vHow.x * smoothstep(1.0, 0.05, r + (0.50 - murk) * 1.5) * 0.36, 0.0, 1.0) * smoothstep(0.0, 1.8, vPos.y - uFallHere.y - mix(uFallForm.y, 0.0, smoothstep(-18.0, -15.5, uFallWay.x * (vPos.z - uFallHere.z) - uFallWay.y * (vPos.x - uFallHere.x))));
    light = misty(vPos, V, 0.0) * (0.92 + 0.16 * dot(vNormal, uLamp));
  } else if (vKind == ${BROOKS} || vKind == ${POOLS}) {
    // vOn: across (or how far out, 0 to 1), metres along it (or round it), how calm it is; the brook runs, the pool goes in rings.
    vec3 N = vec3(0.0, 1.0, 0.0); float white = 0.0, near = smoothstep(120.0, 15.0, dist);
    if (vKind == ${BROOKS}) {
      vec2 q = vec2(vOn.y * 0.16 + uTime * 0.42, vOn.x * 0.35); vec4 one = texture(uSkins, vec3(q, ${GRAIN}.0)), two = texture(uSkins, vec3(q * vec2(0.45, 0.6) + vec2(uTime * 0.13, 0.4), ${RUST}.0));
      N = normalize(vec3((one.x + two.x - 1.0) * 0.5, 1.0, (one.y + two.y - 1.0) * 0.5)); white = smoothstep(0.55, 0.72, one.a * 0.45 + two.a * 0.6 + 0.30 * smoothstep(12.0, -4.0, vOn.y)); a = smoothstep(1.0, 0.72, abs(vOn.x)) * 0.90;
    } else {
      float r = vOn.y, wave = sin(r * 5.2 - uTime * 7.0) * 0.6 + sin(r * 3.1 - uTime * 4.7 + 1.0), calm = vOn.z; vec2 q = (vPos.xz - uFallHere.xz) * 0.31;
      vec4 one = texture(uSkins, vec3(q + uTime * vec2(0.05, 0.03), ${GRAIN}.0)), two = texture(uSkins, vec3(q.yx * 0.47 - uTime * vec2(0.04, 0.05), ${RUST}.0)); float rough_ = mix(0.42, 0.05, calm);
      N = normalize(vec3((one.x + two.x - 1.0) * rough_, 1.0, (one.y + two.y - 1.0) * rough_) + vec3(vNormal.x, 0.0, vNormal.z) * wave * 0.05 * (1.0 - 0.6 * calm) * near);
      white = smoothstep(0.42, 1.15, (1.0 - calm) * 0.95 + (one.a - 0.5) * 1.7 + (two.a - 0.44) * 1.5); a = (0.62 + 0.38 * white) * smoothstep(1.0, 0.86, vOn.x);
    }
    vec3 R = reflect(-V, N); R.y = abs(R.y); float f = 0.05 + 0.95 * pow(1.0 - max(dot(V, N), 0.0), 4.0), s = sunlit(vPos), walls = smoothstep(0.75, 0.30, R.y);
    // What stands round it: red walls, and over them the sky.
    vec3 seen = mix(airLight(R), vec3(0.42, 0.235, 0.155) * (max(uSky0, 0.0) * 0.8 + uSunLight * 0.16), vKind == ${POOLS} ? walls : 0.15);
    light = mix(vec3(0.030, 0.062, 0.050) * (uSunLight * s * max(uLamp.y, 0.0) + max(uSky0 + uSkyY, 0.0) * 0.6 + torch(vPos, N)), seen, f) + uSunLight * s * pow(max(dot(N, normalize(uLamp + V)), 0.0), 420.0) * 7.0;
    light = mix(light, misty(vPos, V, 1.0) * 0.86, white * 0.88);
  } else {
    float edge = 1.0 - vOn.x * vOn.x; a = vKind == ${DROP} ? vHow.x * edge * (1.0 - vOn.y * vOn.y) * 0.8 : edge * 0.55 * smoothstep(0.25, 0.75, texture(uSkins, vec3(vOn.y * 0.3 - uTime * 0.9, vOn.x * 0.1, ${TIMBER}.0)).a + 0.25);
    float ahead = max(dot(-V, uLamp), 0.0); light = uSunLight * sunlit(vPos) * (0.35 + 2.2 * pow(ahead, 6.0)) * (vKind == ${DROP} ? 1.0 : 0.0) + max(uSky0, 0.0) * (vKind == ${DROP} ? 0.8 : 0.10) + torch(vPos, V) * 1.3;
  }
  if (a < 0.003) discard;
  oColour = vec4(through(light, vPos, V, dist) * a, a) * smoothstep(${SEEN.toFixed(1)}, ${(SEEN * 0.86).toFixed(1)}, dist);
}
`;

/** The points of all of it: for every fall the same, but for how the brook lies. */
function build(p: FallsPlace): BufferGeometry {
  const at: number[] = [], on: number[] = [], how: number[] = [], index: number[] = [], { fall } = p, level = FLOOR + LEDGE, high = fall.top - level - 1.7;
  const put = (a: readonly [number, number, number], b: readonly [number, number, number, number], c: readonly [number, number, number, number]): number => { at.push(...a); on.push(...b); how.push(...c); return at.length / 3 - 1; };
  const grid = (nu: number, nv: number, f: (u: number, v: number) => number): void => { const ids: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) ids.push(f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * (nu + 1) + i; index.push(ids[o], ids[o + nu + 1], ids[o + 1], ids[o + 1], ids[o + nu + 1], ids[o + nu + 2]); } };
  // The pool first: the rest is laid over it.
  const pool = -LEDGE + 0.06;
  grid(ROUND, RINGS, (u, v) => { const w = u * Math.PI * 2, r = v ** 1.3 * (POOL.r + 1.2), x = Math.cos(w) * r, z = POOL.z + 1.2 + Math.sin(w) * r * 0.9; return put([x, pool, z], [v, r, Math.min(1, Math.max(0, (r - 2.5) / 6)), 0], [0, 0, 0, POOLS]); });
  { const { basin } = p; grid(14, 2, (u, v) => { const w = u * Math.PI * 2, r = v * 0.43; return put([basin.x + Math.cos(w) * r, 0.70, basin.z + Math.sin(w) * r], [v * 0.85, r * 7, 0.75 + 0.25 * v, 0], [0, 0, 0, POOLS]); }); }
  // The brook, from where it comes out of the ground.
  grid(2, ALONG, (u, v) => {
    const z = BROOK - 4 + (LIP.from - BROOK + 4) * v, wide = 0.6 + 2.0 * Math.min(1, (BROOK - z) / 90), x = brookAt(Math.max(z, -6)) * Math.min(1, Math.max(0, (z + 6) / 20)) + (u * 2 - 1) * wide, bed = worldOf(fall, brookAt(z), z);
    // (Farther out than that the ground is the wall already.)
    const y = z > -1 ? height(...bed) + 0.72 * Math.min(1, (BROOK - z) / 70) - level : high + 0.35;
    return put([x, y, z], [u * 2 - 1, z, 0, 0], [0, 0, 0, BROOKS]);
  });
  for (const [x, wide, more, from] of [[-0.2, 2.6, 14.5, 2], [0.2, 3.0, 6.6, 1], [0, 2.3, 3.6, 0]] as const) grid(ACROSS, DOWN, (u, v) => { const s = (v * v * 0.35 + v * 0.65) * (high + LEDGE); return put([x, 0, LIP.from + 0.3], [u * 2 - 1, s, fallen(s), from], [wide, more, 0, CURTAIN]); });
  // Threads that have found a way of their own.
  for (const [x, wide, more] of [[-4.6, 0.30, 1.5], [5.4, 0.22, 1.3], [7.3, 0.12, 0.8]] as const) grid(2, DOWN >> 1, (u, v) => { const s = (v * v * 0.35 + v * 0.65) * (high + LEDGE); return put([x, 0, LIP.from + 1.5 + Math.abs(x) * 0.25], [u * 2 - 1, s, fallen(s), 0.8], [wide, more, 0, CURTAIN]); });
  const d = (k: number, n: number): number => rand2(k, n, 1021), quad = (f: (x: number, y: number) => number): void => { const a = f(-1, -1), b = f(1, -1), c = f(-1, 1), e = f(1, 1); index.push(a, b, c, b, e, c); };
  for (let k = 0; k < DROPS; k++) { const x = (d(k, 1) - 0.5) * 25, z = -15.7 + 1.1 * d(k, 2) - 0.0045 * x * x; quad((a, b) => put([x, 5.0 - 0.0075 * x * x - 0.5 * d(k, 5), z], [a, b, d(k, 3), 0], [d(k, 4), 0, 0, DROP])); }
  { const { basin } = p, dx = Math.sin(basin.turn), dz = -Math.cos(basin.turn); grid(1, 8, (u, v) => put([basin.x + dx * 0.24, 2.5 - 1.8 * v, basin.z + dz * 0.24], [u * 2 - 1, v * 1.8, 0, 0], [0, 0, 0, THREAD])); }
  // (The clouds come first of the two: a phone leaves out some of what comes last.)
  for (let k = 0; k < CLOUDS; k++) quad((a, b) => put([0, 0, 0], [a, b, (k + 0.6 * d(k, 16)) / CLOUDS, 9 + 11 * d(k, 17)], [d(k, 18), d(k, 19), d(k, 20), SPRAY]));
  for (let k = 0; k < PUFFS; k++) quad((a, b) => put([0, 0, 0], [a, b, (k + 0.6 * d(k, 6)) / PUFFS, 3.4 + 5.2 * d(k, 7)], [d(k, 8), d(k, 9), d(k, 10), SPRAY]));
  const g = new BufferGeometry();
  for (const [name, a, n] of [["aAt", at, 3], ["aOn", on, 4], ["aHow", how, 4]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(a), n));
  g.setIndex(index);
  return g;
}

/** From which height on the light reaches the wall at a place before it: over all that stands in its way. */
function shadeAt(f: FallsPlace["fall"], x: number, L: Vector3): number {
  const [wx, wz] = worldOf(f, x, POOL.z), flat = Math.hypot(L.x, L.z), rise = L.y / Math.max(flat, 1e-3);
  if (rise > 6) return -1e4;
  let top = -1e4;
  for (let d = 9, n = 0; n < 20; n++, d = d * 1.25 + 6) top = Math.max(top, height(wx + L.x / flat * d, wz + L.z / flat * d) - d * Math.max(rise, 0));
  return top;
}

export function createWater(shared: Record<string, IUniform>, _past: Record<string, IUniform>, eye: Vector3, skins: Texture, stone: ShaderMaterial): Inside {
  const time = { value: 0 }, form = new Vector4(200, -LEDGE, 0, 0), first = new BufferGeometry();
  // (Built with the scene, long before the first is seen: a single point will do for that.)
  for (const [name, n] of [["aAt", 3], ["aOn", 4], ["aHow", 4]] as const) first.setAttribute(name, new BufferAttribute(new Float32Array(3 * n), n));
  const material = new ShaderMaterial({ name: "falling water", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: 2, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...shared, ...fallHere, uEye: { value: eye }, uTime: time, uSkins: { value: skins }, uFallForm: { value: form } } });
  const mesh = new Mesh<BufferGeometry, ShaderMaterial>(first, material); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 0.17; // (after everything that stands there)
  /** Where the painted wall is, for the stone (see cave-stone.glsl.ts). */
  function paint(p: FallsPlace): void {
    const { wall } = p.cave.form, tx = wall.nz, tz = -wall.nx, put = (name: string, ax: number, ay: number, az: number, by: number, zeroAt: number): void => {
      const { c, s, side } = p.fall, q = ax * side, wx = (c * q - s * az) / by, wz = (s * q + c * az) / by, x0 = c * wall.x * side - s * wall.z, z0 = s * wall.x * side + c * wall.z;
      (caveUniforms[name].value as Vector4).set(wx, ay / by, wz, zeroAt - wx * x0 - ay / by * wall.y - wz * z0);
    };
    put("uWallX", tx, 0, tz, wall.wide, 0.5); put("uWallY", 0, 1, 0, wall.high, 0.5); put("uWallZ", wall.nx, 0, wall.nz, 1, 0);
    caveUniforms.uDrawn.value = artOf(p.layout);
  }
  let of: FallsPlace | null = null, wait = 0; const shade = [0, 0], here = fallHere.uFallHere.value, way = fallHere.uFallWay.value, sun = fallHere.uFallSun.value;
  return {
    mesh,
    show(place, far, zero, caster, _again, light, origin, t, dt, drawn) {
      const p = place && isFalls(place) ? place : null;
      if (!p || far > SEEN) { mesh.visible = false; here.w = 0; if (!p && of) { of = null; } return; }
      const fresh = p !== of, { fall } = p;
      if (fresh) { of = p; if (mesh.geometry !== first) mesh.geometry.dispose(); mesh.geometry = build(p); wait = 0; form.set(fall.top - FLOOR - LEDGE - 1.4, -LEDGE, (WIND.x * fall.c + WIND.z * fall.s) * fall.side * 9, (WIND.z * fall.c - WIND.x * fall.s) * 4); }
      sun.w = (fall.top - FLOOR - LEDGE) / 207; here.set(p.x - origin.x, FLOOR + LEDGE, p.z - origin.z, 1); way.x = fall.c; way.y = fall.s; way.z = fall.side; time.value = t % 3600;
      // Where the edge of the light runs over the wall: straight, from what it is at both sides.
      if ((wait -= dt) < 0) { wait = 0.4; const a = shadeAt(fall, -42, light), b = shadeAt(fall, 0, light), c = shadeAt(fall, 42, light); shade[0] = (a + b * 2 + c) / 4; shade[1] = Math.max(-3, Math.min(3, (c - a) / 84)); }
      const go = fresh ? 1 : 1 - Math.exp(-1.2 * dt); sun.x += (shade[0] - sun.x) * go; sun.y += (shade[1] - sun.y) * go; sun.z = 2.5 + 0.02 * Math.min(900, far) * 0.2;
      // (The puffs come last: a phone draws half of them, and nobody those of a fall that is far away.)
      const all = mesh.geometry.index!.count; mesh.geometry.setDrawRange(0, all - PUFFS * 6 + (far > 1600 ? 0 : (stone.uniforms.uLevel.value as number) > 1 ? PUFFS : PUFFS >> 1) * 6);
      mesh.visible = true;
      if (!drawn || !caster) return;
      paint(p);
      // Whoever stands there sees the edges of the light from near by: the shadows are worked out finer round them, in steps of some metres.
      const x = eye.x + origin.x, z = eye.z + origin.z, dx = x - p.x, dz = z - p.z, was = caster.look, near = p.shelter!(x, z, eye.y - EYES) > (was ? 0 : 0.05);
      if (!near) caster.look = null; else if (!was || Math.hypot(dx - was.x, dz - was.z) > 5) caster.look = { x: dx, y: eye.y - zero, z: dz, r: 12.5 };
    },
    dispose() { mesh.geometry.dispose(); first.dispose(); material.dispose(); },
  };
}
