// Inside the storm: murk that thickens with distance, drawn as three shells round the eye, and
// sheets of sand that race past. The shells take their thickness from the same rule as the wall, so
// they are simply not there outside and grow as the wall washes over the eye.
import { BufferGeometry, CustomBlending, DoubleSide, Float32BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, Vector4, type IUniform } from "three";
import { height } from "../../world/dunes";
import { HAZE_GLSL } from "../sky";
import { STORM_AIR_GLSL } from "./air.glsl";

/** Radius of the shells (m), the farthest first, as they have to be drawn. */
const SHELLS = [230, 112, 50];
/** From this far inside (m) two shells are enough. */
export const DEEP = -90;
/** Places round each shell where the height of the sand is known. */
const ROUND = 48, RISE = 10;
/** Side of the box of racing sheets that travels with the eye (m). */
const BOX = 170;

const SHELL_VERTEX = /* glsl */`
uniform vec3 uEye; uniform float uSecond; uniform vec4 uSand[${SHELLS.length * ROUND / 4}];
in vec2 aShell; // its number, and the place round it
out vec3 vDir; out float vOver; flat out vec2 vFar; flat out float vNumber, vRadius;
void main() {
  int k = int(aShell.x) * ${ROUND} + int(aShell.y);
  float r = aShell.x < 0.5 ? ${SHELLS[0]}.0 : aShell.x < 1.5 ? ${SHELLS[1]}.0 : ${SHELLS[2]}.0;
  vFar = vec2(aShell.x < 0.5 ? ${SHELLS[1]}.0 : aShell.x < 1.5 ? ${SHELLS[2]}.0 : 12.0, aShell.x > 0.5 && aShell.x < 1.5 ? uSecond : r);
  vNumber = aShell.x; vRadius = r;
  vDir = position;
  vec3 p = uEye + position * r;
  // Over the sand it fades out, or one would see where it cuts through a dune.
  vOver = (p.y - uSand[k / 4][k % 4]) / (r * 0.15 + 4.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const SHELL_FRAGMENT = STORM_AIR_GLSL + /* glsl */`
precision highp sampler3D;
uniform sampler3D uBillow;
uniform vec3 uEye, uSky0, uSunLight, uRace[${SHELLS.length}];
in vec3 vDir; in float vOver; flat in vec2 vFar; flat in float vNumber, vRadius;
out vec4 oColour;
void main() {
  vec3 d = normalize(vDir);
  float murk = stormMurk(d, vFar.y) - stormMurk(d, vFar.x);
  if (murk < 0.004 || vOver < 0.0) discard;
  // Masses of sand going by, thicker and darker here, thinner there.
  int k = int(vNumber + 0.5);
  vec4 n = texture(uBillow, (d * vRadius).xzy * vec3(1.0, 1.0, 1.4) / 310.0 + uRace[k]);
  float mass = n.r * 0.55 + n.a * 0.45;
  murk *= 0.55 + 1.15 * mass;
  float a = (1.0 - exp(-murk)) * smoothstep(0.0, 1.0, vOver);
  vec3 colour = stormColour(d, uEye.y + d.y * vRadius, max(uSky0, 0.0), uSunLight) * mix(1.75, 0.45, smoothstep(0.25, 0.80, mass));
  // Lightning somewhere near: no bolt, the sand itself lights up from that side.
  vec3 q = uStormGlow.xyz - uEye - d * vRadius;
  colour += vec3(0.80, 0.78, 0.86) * uStormGlow.w * 0.55 * exp(-dot(q, q) / 160000.0) * mix(1.1, 0.6, mass);
  oColour = vec4(colour * a, a);
}
`;

const SHEET_VERTEX = /* glsl */`
in vec4 aSeed;
uniform vec3 uEye, uRush; // the eye's place in the wind, cut at the box
uniform vec4 uWay, uStorm;
out vec2 vAt; out float vDense, vSeed; out vec3 vDir;
void main() {
  vec3 d = mod(aSeed.xyz * ${BOX}.0 - uRush, ${BOX}.0) - ${BOX / 2}.0;
  d.y *= 0.45;
  float far = length(d);
  vec3 F = vec3(uWay.x, 0.0, uWay.y);
  vec3 way = normalize(F + vec3(aSeed.w - 0.5, 0.35 * (aSeed.x - 0.5), aSeed.y - 0.5) * 0.30), wide = cross(way, normalize(-d));
  float edge = length(wide);
  vec3 p = uEye + d + way * position.x * (26.0 + 34.0 * aSeed.w) + wide / max(edge, 0.2) * position.y * (0.9 + 3.6 * aSeed.z * aSeed.z);
  vAt = position.xy; vSeed = aSeed.w; vDir = normalize(d);
  // Seen end on it would be a wall before the eye; too near it would be a smear over the aircraft.
  vDense = smoothstep(${BOX / 2}.0, 50.0, far) * smoothstep(14.0, 34.0, far) * smoothstep(0.15, 0.5, edge) * smoothstep(-8.0, -55.0, uStorm.z) * smoothstep(60.0, -40.0, uStorm.z + dot(d, F));
  gl_Position = vDense > 0.005 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const SHEET_FRAGMENT = STORM_AIR_GLSL + /* glsl */`
precision highp sampler3D;
uniform sampler3D uBillow;
uniform vec3 uEye, uSky0, uSunLight;
in vec2 vAt; in float vDense, vSeed; in vec3 vDir;
out vec4 oColour;
void main() {
  float n = texture(uBillow, vec3(vAt.x * 0.55 + vSeed * 5.0, vAt.y * 0.07, vSeed * 9.0)).a;
  float a = vDense * (1.0 - vAt.x * vAt.x) * (1.0 - vAt.y * vAt.y) * smoothstep(0.25, 0.80, n) * 0.8;
  if (a < 0.005) discard;
  oColour = vec4(stormColour(vDir, uEye.y, max(uSky0, 0.0), uSunLight) * (vSeed > 0.4 ? 1.9 : 0.35) * a, a);
}
`;

export interface Inside {
  shells: Mesh; sheets: Mesh;
  /** `close`: the wall is near enough for its murk to show. `near`: metres the eye is before it. */
  update(way: { x: number; z: number }, close: boolean, near: number, x: number, y: number, z: number, t: number): void;
  dispose(): void;
}

export function createInside(uniforms: Record<string, IUniform>, sheets: number): Inside {
  const at: number[] = [], which: number[] = [], index: number[] = [], cos: number[] = [], sin: number[] = [];
  for (let i = 0; i < ROUND; i++) { cos.push(Math.cos(i / ROUND * 2 * Math.PI)); sin.push(Math.sin(i / ROUND * 2 * Math.PI)); }
  SHELLS.forEach((_, s) => {
    const base = at.length / 3;
    for (let j = 0; j <= RISE; j++) {
      // From steeply down to straight up, closer together at the horizon.
      const u = j / RISE * 2 - 0.9, e = Math.min(1, Math.sign(u) * Math.abs(u) ** 1.5) * Math.PI / 2;
      for (let i = 0; i < ROUND; i++) { at.push(cos[i] * Math.cos(e), Math.sin(e), sin[i] * Math.cos(e)); which.push(s, i); }
    }
    for (let j = 0; j < RISE; j++) for (let i = 0; i < ROUND; i++) {
      const a = base + j * ROUND + i, b = base + j * ROUND + (i + 1) % ROUND;
      index.push(a, b, a + ROUND, a + ROUND, b, b + ROUND);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3)); g.setAttribute("aShell", new Float32BufferAttribute(which, 2)); g.setIndex(index);
  const sand = Array.from({ length: SHELLS.length * ROUND / 4 }, () => new Vector4()), race = SHELLS.map(() => new Vector3()), second = { value: SHELLS[1] };
  const blend = { transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
  const murk = new ShaderMaterial({ ...blend, glslVersion: GLSL3, vertexShader: SHELL_VERTEX, fragmentShader: SHELL_FRAGMENT, uniforms: { ...uniforms, uSand: { value: sand }, uRace: { value: race }, uSecond: second } });
  const shells = new Mesh(g, murk);
  // Behind the dust of the wings, before everything that is part of the land.
  shells.frustumCulled = false; shells.matrixAutoUpdate = false; shells.renderOrder = 4;

  const quads = new InstancedBufferGeometry(), seeds = new Float32Array(sheets * 4), rush = { value: [0, 0, 0] };
  let seed = 77;
  for (let i = 0; i < seeds.length; i++) seeds[i] = (seed = (seed * 48271) % 2147483647) / 2147483647;
  quads.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quads.setIndex([0, 1, 2, 0, 2, 3]);
  quads.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4)); quads.instanceCount = sheets;
  const sheet = new ShaderMaterial({ ...blend, glslVersion: GLSL3, vertexShader: SHEET_VERTEX, fragmentShader: SHEET_FRAGMENT, uniforms: { ...uniforms, uRush: rush } });
  const racing = new Mesh(quads, sheet);
  racing.frustumCulled = false; racing.matrixAutoUpdate = false; racing.renderOrder = 7.5;

  let turn = 0, fresh = false;
  const ground = new Float32Array(SHELLS.length * ROUND);
  const cut = (v: number, size: number): number => ((v % size) + size) % size;
  return {
    shells, sheets: racing,
    update(way, close, near, x, y, z, t) {
      shells.visible = close; racing.visible = near < -8;
      if (!shells.visible) { fresh = false; return; }
      for (let k = 0; k < SHELLS.length * ROUND; k++) {
        if (fresh && (k + turn) % 3) continue;
        const r = SHELLS[Math.floor(k / ROUND)], i = k % ROUND;
        ground[k] = height(x + cos[i] * r, z + sin[i] * r);
      }
      // The highest of three neighbours: rather end a little above a crest than be cut by it.
      for (let k = 0; k < SHELLS.length * ROUND; k++) {
        const s = Math.floor(k / ROUND) * ROUND, i = k - s;
        sand[k >> 2].setComponent(k & 3, Math.max(ground[k], ground[s + (i + 1) % ROUND], ground[s + (i + ROUND - 1) % ROUND]));
      }
      turn++; fresh = true;
      // Deep inside hardly anything gets past the second shell: it takes over the rest, and a whole
      // screen of soft pixels is saved.
      const deep = near < DEEP, part = index.length / SHELLS.length;
      second.value = deep ? SHELLS[0] : SHELLS[1];
      g.setDrawRange(deep ? part : 0, deep ? index.length - part : index.length);
      // Seen from the eye the sand comes with the wind and against the flight. Far masses are great and slow.
      for (let s = 0; s < SHELLS.length; s++) {
        const v = 62;
        race[s].set(cut((x - way.x * v * t) / 310 + s * 0.37, 1), cut((z - way.z * v * t) / 310 + s * 0.71, 1), cut(y * 1.4 / 310 + t * 0.03 + s * 0.23, 1));
      }
      rush.value[0] = cut(x - way.x * 85 * t, BOX); rush.value[1] = cut(y / 0.45, BOX); rush.value[2] = cut(z - way.z * 85 * t, BOX);
    },
    dispose() { g.dispose(); murk.dispose(); quads.dispose(); sheet.dispose(); },
  };
}
