// Sand that the wind blows off the crests: thin veils that leave the edge of a dune and fray out
// over its lee side. The graphics card finds the crests by itself in the ground's textures, so
// they are always in the right place and cost the processor nothing.
import { CustomBlending, DoubleSide, Float32BufferAttribute, GLSL3, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform, type PerspectiveCamera } from "three";
import { cellOf, FINE, POINTS } from "./clipmap";
import type { Detail } from "./detail";
import type { Ground } from "./ground";
import { HAZE_GLSL } from "./sky";
import type { PerLevel, Quality } from "./stage";
import { WIND } from "../world/dunes";

/** The ring whose crests smoke, how many sheets lie over each other, and the steps along one. */
const RING = 4, SHEETS = 2, STEPS = 4;
/** How many of the ring's cells along each side are searched, for each level of quality. */
export const GRIDS: PerLevel = [24, 32, 40, 56, 80];

const VERTEX = HAZE_GLSL + /* glsl */`
precision highp sampler2DArray;
const int POINTS = ${POINTS}, FINE = ${FINE}, SHEETS = ${SHEETS};
const float CELL = ${cellOf(RING).toFixed(1)}, POINT = CELL / float(FINE);
uniform sampler2DArray uSlopes, uShape, uLight;
uniform ivec2 uFirst; // the first cell searched, and where it lies in the scene
uniform vec2 uCorner, uWind, uAway;
uniform int uGrid;
uniform float uTime, uBlend, uSunSlope, uSunSoft;
uniform vec3 uEye, uLamp, uSunLight, uSky0;
// Read inside the triangle even at its edge: a sheet seen from its side would shine out as a dot.
centroid out vec3 vRead; // across the wind, along it, and how far out
centroid out vec4 vColour;
flat out float vSheet;

// The crest near a place (in metres, in the ring's own layer), looked for along x: the wind blows
// mostly that way, so every crest that smokes is crossed.
vec2 seek(vec2 at, vec2 n) {
  for (int i = 0; i < 3; i++) {
    float near = textureLod(uShape, vec3((at / POINT + 0.5) / float(POINTS), float(${RING})), 0.0).z * 4.0 * POINT;
    at.x += clamp(-near / n.x, -CELL, CELL);
  }
  return at;
}

void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vRead = vec3(0.0); vColour = vec4(0.0); vSheet = float(gl_InstanceID % SHEETS);
  int id = gl_InstanceID / SHEETS;
  ivec2 i = ivec2(id % uGrid, id / uGrid), cell = uFirst + i;
  ivec2 k = (cell * FINE) & (POINTS - 1);
  vec4 s = texelFetch(uSlopes, ivec3(k, ${RING}), 0);
  float jump = length(s.zw);
  if (jump < 0.05) return;
  vec2 n = -s.zw / jump;
  // A crest belongs to the cell in which it crosses the cell's own middle line.
  vec2 lies = texelFetch(uShape, ivec3(k, ${RING}), 0).zw;
  if (n.x < 0.2 || abs(lies.x) > 0.98 || lies.y < 0.0) return; // (less than 0: another land, whose numbers mean something else)
  vec2 from = vec2(k) * POINT, at = seek(from, n), off = at - from;
  if (off.x < -CELL * 0.5 || off.x >= CELL * 0.5) return;
  // The sheet spans from here to the same crest one cell on, where the next sheet begins.
  bool ends = false;
  if (position.x > 0.5) {
    vec2 one = at + vec2(0.0, CELL);
    at = seek(one, n);
    ends = abs(at.x - one.x) > CELL * 2.5;
    if (ends) at = one;
  }
  // From here on only what is found on the crest itself counts, so that neighbours agree.
  s = textureLod(uSlopes, vec3((at / POINT + 0.5) / float(POINTS), float(${RING})), 0.0);
  jump = length(s.zw);
  n = jump > 0.05 ? -s.zw / jump : uWind;
  if (ends) jump = 0.0;
  // Its height: from a little way upwind, where the sand is smooth, up to the edge.
  vec3 up = vec3(((at - n * POINT * 1.3) / POINT + 0.5) / float(POINTS), float(${RING}));
  vec4 h = textureLod(uShape, up, 0.0), u = textureLod(uSlopes, up, 0.0);
  vec2 where = uCorner + vec2(i) * CELL + at - from;
  vec3 p = vec3(where.x, h.x + h.y + dot(u.xy - u.zw, n) * POINT * 1.3, where.y);

  // Gusts come over the land in broad fronts, so neighbours smoke together.
  vec2 w = vec2(p.z * uWind.x - p.x * uWind.y, dot(p.xz, uWind)) + uAway;
  float a = w.y - uTime * 12.0, b = w.x;
  float gust = 0.5 + 0.28 * sin(a * 0.019 + 1.3 * sin(b * 0.013)) + 0.22 * sin(a * 0.043 + b * 0.031 + 2.0);
  float strong = smoothstep(0.22, 0.85, gust) * smoothstep(0.16, 0.42, jump) * smoothstep(0.3, 0.75, min(n.x, dot(n, uWind)));

  // It leaves the edge level, lifts a little and sinks again.
  float far = position.y, len = 24.0 + 20.0 * gust + 8.0 * vSheet;
  p.xz += uWind * far * len;
  p.y += 0.05 + (1.4 + 4.2 * vSheet) * far - (5.0 + 1.0 * vSheet) * far * far;
  vRead = vec3(w.x, w.y + far * len, far);

  vec3 toEye = uEye - p;
  float dist = length(toEye), sunny = 1.0;
  toEye /= dist;
  vec4 l = textureLod(uLight, vec3(((at - n * POINT * 2.6) / POINT + 0.5) / float(POINTS), float(${RING})), 0.0);
  sunny = smoothstep(-uSunSoft, uSunSoft, uSunSlope - mix(l.x, l.y, uBlend) + 0.01);
  float ahead = max(dot(-toEye, uLamp), 0.0);
  vec3 lit = vec3(0.68, 0.59, 0.47) * (uSunLight * sunny * (0.24 + 0.28 * ahead * ahead + 0.6 * pow(ahead, 12.0)) + uSky0 * 0.9);
  vec3 T = clear(uEye.y, p.y, dist);
  // A sheet seen on edge is a longer way through the sand, but it must not turn into a line.
  float edge = abs(toEye.y);
  float alpha = strong * smoothstep(0.02, 0.12, edge) * mix(1.35, 0.8, edge) * (vSheet > 0.5 ? 0.42 : 0.60);
  off = abs(p.xz - uEye.xz) / (CELL * float(uGrid) * 0.5);
  alpha *= smoothstep(4.0, 18.0, dist) * (1.0 - smoothstep(0.7, 0.92, max(off.x, off.y)));
  vColour = vec4(lit * T + airLight(-toEye) * (1.0 - T), alpha);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAGMENT = /* glsl */`
uniform sampler2D uVeil;
uniform float uTime;
centroid in vec3 vRead;
centroid in vec4 vColour;
flat in float vSheet;
out vec4 oColour;
void main() {
  // Threads along the wind, torn by clouds that run a little faster.
  float run = uTime * (13.0 + 4.0 * vSheet);
  float thread = texture(uVeil, vec2(vRead.x / 31.0 + vSheet * 0.37, (vRead.y - run) / 130.0)).x;
  float cloud = texture(uVeil, vec2(vRead.x / 260.0 + vSheet * 0.61, (vRead.y - run * 1.15) / 420.0)).z;
  float far = clamp(vRead.z, 0.0, 1.0), out_ = 1.0 - far;
  float body = thread * 0.42 + cloud * 0.95 - 0.19;
  float a = vColour.a * smoothstep(0.0, 0.03, far) * out_ * out_ * smoothstep(0.12 + 0.35 * far, 0.62 + 0.30 * far, body);
  // Most of a sheet is as good as nothing, and mixing that in would take time and round the sand below once more.
  if (a < 0.003) discard;
  oColour = vec4(vColour.rgb * a, a);
}
`;

export interface Smoke {
  mesh: Mesh;
  /** How far and how thick: 0 a third of it, 3 everything, 4 farther still. */
  setLevel(level: Quality): void;
  update(camera: PerspectiveCamera, origin: { x: number; z: number }, ready: boolean): void;
  dispose(): void;
}

/** Takes the sand's own uniforms, so the time, the light and the ground are the same for both. */
export function createSmoke(ground: Ground, detail: Detail, sand: Record<string, IUniform>): Smoke {
  const first = { value: [0, 0] as number[] }, corner = { value: [0, 0] as number[] }, away = { value: [0, 0] as number[] }, size = { value: GRIDS[2] };
  const material = new ShaderMaterial({
    glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: { ...sand, uSlopes: { value: ground.slopes }, uVeil: { value: detail.veil }, uFirst: first, uCorner: corner, uAway: away, uGrid: size },
    transparent: true, side: DoubleSide, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  });
  const g = new InstancedBufferGeometry();
  // Along the crest (x) and away from it (y), closer together near the crest.
  const at: number[] = [], index: number[] = [];
  for (let i = 0; i <= STEPS; i++) for (const x of [0, 1]) at.push(x, (i / STEPS) ** 1.3, 0);
  for (let i = 0; i < STEPS * 2; i += 2) index.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.instanceCount = size.value * size.value * SHEETS;
  const mesh = new Mesh(g, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 2;
  return {
    mesh,
    setLevel(level) { size.value = GRIDS[level]; g.instanceCount = size.value * size.value * SHEETS; },
    update(camera, origin, ready) {
      mesh.visible = ready;
      const c = cellOf(RING), x = Math.round((camera.position.x + origin.x) / c) - size.value / 2, z = Math.round((camera.position.z + origin.z) / c) - size.value / 2;
      first.value = [x, z];
      // World place in the wind's directions, cut at a length that all its waves can live with.
      const cut = (a: number): number => a - Math.round(a / 5460) * 5460;
      away.value = [cut(origin.z * WIND.x - origin.x * WIND.z), cut(origin.x * WIND.x + origin.z * WIND.z)];
      corner.value = [x * c - origin.x, z * c - origin.z];
    },
    dispose() { g.dispose(); material.dispose(); },
  };
}
