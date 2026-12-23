// What the storm's foot throws up: rolling clouds that hide where the wall meets the sand, and low
// streamers that run ahead of it over the dunes. One draw call of soft sheets standing on the sand.
import { CustomBlending, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform } from "three";
import { height } from "../../world/dunes";
import { rand2 } from "../../world/noise";
import type { Storm } from "../../world/storm";
import { HAZE_GLSL } from "../sky";
import { STORM_AIR_GLSL } from "./air.glsl";
import { bulge } from "./front";
import { GONE } from "./wall";

/** Two sets: small ones close to the eye, great ones for the whole width of the wall. Metres of wall for each. */
const SETS = [{ width: 24, size: 1 }, { width: 170, size: 4.2 }] as const;

const VERTEX = /* glsl */`
in vec4 aPlace; // the middle of its foot in the scene, and its half width
in vec4 aLook;  // height, density, seed, how far the ground rises over its half width
uniform vec3 uEye; uniform vec4 uStorm; uniform int uNearOnes;
out vec2 vAt, vSize; out float vDense, vSeed; out vec3 vPos;
void main() {
  vec3 to = uEye - aPlace.xyz;
  float flat_ = max(length(to.xz), 1.0);
  vec3 right = vec3(to.z, 0.0, -to.x) / flat_; // to the right as the eye sees it
  // Leans towards an eye above it, so that it does not turn into a line.
  vec3 up = normalize(vec3(0.0, 1.0, 0.0) + vec3(to.x, 0.0, to.z) / flat_ * -clamp(to.y / flat_, 0.0, 0.8));
  vec3 p = aPlace.xyz + right * position.x * aPlace.w + up * position.y * aLook.x;
  p.y += position.x * aLook.w - 0.06 * aLook.x;
  vAt = position.xy; vSize = vec2(aPlace.w, aLook.x); vSeed = aLook.z; vPos = p;
  // Before the eye it thins out: there the murk takes over, and big sheets cost the most. The great
  // ones stay far away, where one does not see how they cut into the dunes.
  vDense = aLook.y * smoothstep(0.7, 2.6, length(to) / aPlace.w) * smoothstep(${GONE}.0, ${GONE + 32}.0, uStorm.z)
    * (gl_InstanceID < uNearOnes ? 1.0 : smoothstep(600.0, 1300.0, length(to)));
  if (vDense <= 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  // Counts as a little nearer than it is, or the thin fringe of the wall would cut into it.
  vec3 ray = uEye - p;
  vec4 nearer = projectionMatrix * viewMatrix * vec4(p + ray * min(42.0 / length(ray), 0.5), 1.0);
  gl_Position.z = nearer.z / nearer.w * gl_Position.w;
}
`;
const FRAGMENT = HAZE_GLSL + STORM_AIR_GLSL + /* glsl */`
precision highp sampler3D;
uniform sampler3D uBillow;
uniform vec3 uEye, uLamp, uSunLight, uBounce, uSky0, uSkyY;
uniform float uTime;
in vec2 vAt, vSize; in float vDense, vSeed; in vec3 vPos;
out vec4 oColour;
void main() {
  vec4 n = texture(uBillow, vec3(vAt * vSize / (vSize.x * 1.5 + 18.0) * vec2(1.0, 0.8) + vec2(vSeed * 7.0, -uTime * 0.03), vSeed * 3.0 + uTime * 0.045));
  float r = length(vec2(vAt.x, max(vAt.y, 0.0) * 1.05));
  float body = n.r * 0.65 + n.a * 0.55;
  float a = smoothstep(0.98, 0.25, r + (0.62 - body) * 0.75) * smoothstep(0.0, 0.30, vAt.y) * smoothstep(1.0, 0.72, r) * vDense;
  if (a < 0.006) discard;
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 V = toEye / dist, N = normalize(vec3((n.gb - 0.5) * -5.0 + vec2(vAt.x * 0.5, 0.45 + vAt.y * 0.4), 0.8));
  // Shaded like a cloud, in the plane of the sheet.
  vec3 right = normalize(vec3(V.z, 0.0, -V.x)), M = right * N.x + vec3(0.0, N.y, 0.0) + vec3(V.x, 0.0, V.z) * N.z;
  float ahead = max(dot(-V, uLamp), 0.0), sunny = smoothstep(-0.35, 0.9, dot(M, uLamp)) + 0.4 * pow(ahead, 6.0);
  float left_ = stormShade(vPos, uEye), rise = smoothstep(0.0, 0.8, vAt.y);
  vec3 light = uSunLight * sunny * 0.62 * max(stormSun(vPos + vec3(0.0, 40.0, 0.0), uEye, uLamp), 0.16) + (uSky0 + uSkyY * 0.6) * 0.56 * left_ + uBounce * 0.12;
  vec3 colour = mix(vec3(0.53, 0.435, 0.335), vec3(0.68, 0.595, 0.485), body * rise) * light * mix(0.72, 1.08, body);
  vec3 q = vPos - uStormGlow.xyz;
  colour += vec3(0.80, 0.78, 0.86) * uStormGlow.w * 0.5 * exp(-dot(q, q) / 130000.0);
  vec3 T = clear(uEye.y, vPos.y, dist);
  colour = mix(stormColour(-V, vPos.y, max(uSky0, 0.0), uSunLight), colour * T + airLight(-V) * (1.0 - T), exp(-stormMurk(-V, dist)));
  oColour = vec4(colour * a, a);
}
`;

export interface Foot {
  mesh: Mesh;
  update(storm: Storm, x: number, z: number, across: number, origin: { x: number; z: number }, t: number): void;
  dispose(): void;
}

export function createFoot(uniforms: Record<string, IUniform>, near: number, far: number): Foot {
  const count = near + far, g = new InstancedBufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const place = new InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage), look = new InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage);
  g.setAttribute("aPlace", place); g.setAttribute("aLook", look);
  g.instanceCount = count;
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...uniforms, uNearOnes: { value: near } }, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const mesh = new Mesh(g, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 3.5;
  /** Ground under each, and how it rises: looked up in turns, a third of them for each picture. */
  const ground = new Float32Array(count), slope = new Float32Array(count), known = new Float64Array(count).fill(NaN);
  let turn = 0;
  return {
    mesh,
    update(storm, x, z, across, origin, t) {
      const sh = Math.sin(storm.heading), ch = Math.cos(storm.heading);
      turn++;
      for (let i = 0; i < count; i++) {
        // Each belongs to a piece of the wall and lives there again and again, a little different each time.
        const set = i < near ? 0 : 1, n = set ? far : near, w = SETS[set].width, big = SETS[set].size;
        const first = Math.floor(across / w - n / 2), cell = first + (((i - (set ? near : 0) - first) % n) + n) % n;
        const life = 9 + 7 * rand2(cell, 1, 301 + set), age = t / (life * (set ? 2.2 : 1)) + rand2(cell, 2, 302 + set), time = Math.floor(age), u = age - time;
        const p = rand2(cell, time, 303 + set), q = rand2(cell, time, 304 + set), r = rand2(cell, time, 305 + set);
        // Low streamers run far ahead, clouds stay at the foot.
        const low = r < 0.45, a = (cell + p) * w;
        const run = low ? 10 + (60 + 190 * q) * u * (set ? 1.6 : 1) : (-8 + 85 * q * u) * (set ? 1.5 : 1);
        const b = bulge(storm, ch, sh, a, t) + run;
        const px = storm.x + ch * a + sh * b, pz = storm.z + sh * a - ch * b, id = cell * 1024 + time % 1024 + set * 0.5;
        const wide = big * (low ? 30 + 40 * p : 34 + 34 * q) * (0.6 + 0.6 * u), tall = big * (low ? 8 + 9 * q : 30 + 42 * p) * (0.55 + 0.6 * u);
        if (known[i] !== id || (i + turn) % 3 === 0) {
          const dx = x - px, dz = z - pz, d = Math.max(1, Math.hypot(dx, dz)), e = wide * 0.6;
          const g0 = height(px + dz / d * e, pz - dx / d * e), g1 = height(px - dz / d * e, pz + dx / d * e);
          ground[i] = Math.max((g0 + g1) / 2, height(px, pz)); slope[i] = (g0 - g1) / 1.2; known[i] = id;
        }
        const dense = Math.min(1, u * 5) * Math.min(1, (1 - u) * 2.2) * (low ? 0.8 : 0.95);
        const k = i * 4, P = place.array as Float32Array, L = look.array as Float32Array;
        P[k] = px - origin.x; P[k + 1] = ground[i]; P[k + 2] = pz - origin.z; P[k + 3] = wide;
        L[k] = tall; L[k + 1] = dense; L[k + 2] = p * 0.61 + q * 0.39; L[k + 3] = slope[i];
      }
      place.needsUpdate = look.needsUpdate = true;
    },
    dispose() { g.dispose(); material.dispose(); },
  };
}
