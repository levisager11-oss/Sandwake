// The water of a bay as somebody sees it who is near: a surface of its own that rises and falls with the tide. One sees through it where it is shallow, to the
// sand, the steps and the weed below; farther out it takes the colour of the sea. From some hundred metres on the ground itself lies as high as the water and
// looks like it (strand.glsl.ts, and see sand.ts), and this one has faded out before.
import { BufferAttribute, BufferGeometry, CustomBlending, GLSL3, Mesh, OneFactor, OneMinusSrcAlphaFactor, AddEquation, ShaderMaterial, type IUniform, type Object3D } from "three";
import { CELLS, POINTS, RINGS } from "./clipmap";
import { GROWN_GLSL } from "./grown.glsl";
import { HAZE_GLSL } from "./sky";
import { STREWN_GLSL } from "./slim";
import { STORM_AIR_GLSL } from "./storm/air.glsl";
import { CRESTS, STILL_GLSL } from "./strand.glsl";
import { BAR, BAYS, bayBy, LONG } from "../world/bays";
import { out } from "../world/couriers";
import { NAVE, OUTER, TOWER, villageOf } from "../world/village-form";

/** Pieces of village that stand out of it or stand before one, and are seen upside down in it. */
export const MASSES = 10;
export const lagoonUniforms: Record<string, IUniform> = {
  /** Upright blocks: middle (xz) and half their size along their own x and z; their turn as cosine and sine, how high they are, and how much higher their ridge is, which runs along their own x. */
  uMass: { value: new Float32Array(MASSES * 4) }, uMassHow: { value: new Float32Array(MASSES * 4) }, uMasses: { value: 0 },
};

const VERTEX = /* glsl */`
uniform vec4 uTide;
out vec3 vPos;
void main() { vec4 at = modelMatrix * vec4(position, 1.0); at.y = uTide.x; vPos = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }
`;
const FRAGMENT = HAZE_GLSL + STORM_AIR_GLSL + STREWN_GLSL + /* glsl */`
precision highp sampler2DArray;
const int RINGS = ${RINGS};
uniform highp sampler2DArray uShape, uLight, uSlopes;
uniform sampler2D uVeil, uShade;
uniform vec3 uEye, uLamp, uSunLight, uSky0, uSkyX, uSkyY, uSkyZ, uBounce, uAt[RINGS];
uniform vec2 uOrigin, uWrap[RINGS];
uniform float uTime, uBlend, uSunSlope, uSunSoft, uShadeOn;
uniform vec4 uShadeX, uShadeY;
uniform vec4 uStirred[8]; uniform float uStirring;
uniform vec4 uMass[${MASSES}], uMassHow[${MASSES}]; uniform int uMasses;
in vec3 vPos;
out vec4 oColour;
uint hash2(int i, int j, uint seed) { uint h = uint(i) * 0x27d4eb2du ^ uint(j) * 0x165667b1u ^ seed * 0x9e3779b1u; h = (h ^ (h >> 15)) * 0x85ebca6bu; h = (h ^ (h >> 13)) * 0xc2b2ae35u; return h ^ (h >> 16); }
${GROWN_GLSL}${STILL_GLSL}
// Walls and towers in the mirror: does the way back up from the water meet one of them? Gives its light and how much of it is there.
vec4 masses(vec3 from, vec3 R, float rough, float sunny) {
  vec4 best = vec4(0.0); float first = 1e9;
  for (int i = 0; i < uMasses; i++) {
    vec4 m = uMass[i], h = uMassHow[i]; vec2 d = from.xz - m.xy, p = vec2(h.x * d.x + h.y * d.y, h.x * d.y - h.y * d.x), w = vec2(h.x * R.x + h.y * R.z, h.x * R.z - h.y * R.x);
    vec2 inv = 1.0 / (abs(w) + 1e-4) * vec2(w.x < 0.0 ? -1.0 : 1.0, w.y < 0.0 ? -1.0 : 1.0), a = (-m.zw - p) * inv, b = (m.zw - p) * inv, near2 = min(a, b), far2 = max(a, b);
    float t0 = max(max(near2.x, near2.y), 0.0), t1 = min(far2.x, far2.y); if (t1 <= t0 || t0 > first) continue;
    float up = from.y + R.y * t0, z = p.y + w.y * t0, top = h.z + h.w * clamp(1.0 - abs(z) / m.w, 0.0, 1.0), there = 1.0 - smoothstep(top - 0.02 - t0 * rough * 0.5, top + 0.02 + t0 * rough * 0.5, up);
    if (there <= 0.0) continue;
    vec2 n = near2.x > near2.y ? vec2(w.x < 0.0 ? 1.0 : -1.0, 0.0) : vec2(0.0, w.y < 0.0 ? 1.0 : -1.0), face = vec2(h.x * n.x - h.y * n.y, h.x * n.y + h.y * n.x);
    float lit = max(dot(face, uLamp.xz), 0.0) * sunny, wet = smoothstep(4.9, 3.6, up);
    vec3 stone = mix(vec3(0.470, 0.415, 0.335), vec3(0.130, 0.120, 0.085), wet);
    first = t0; best = vec4(stone * (uSunLight * lit * 0.9 + max(uSky0 + face.x * uSkyX + face.y * uSkyZ, 0.0) * 0.49 + uBounce * 0.25), there); // (as the walls themselves are lit)
  }
  return best;
}
void main() {
  vec3 toEye = uEye - vPos; float dist = length(toEye); vec3 V = toEye / dist;
  float there = 1.0 - smoothstep(uTide.z + 0.75 * uTide.w, uTide.z + 1.5 * uTide.w, dist);
  vec2 ground = vPos.xz, at = ground + uOrigin; float foot = max(length(dFdx(ground)), length(dFdy(ground)));
  // (Only where there is water over the floor; where the ground stands higher nothing of this is seen, but the net is coarser than the water's edge.)
  float deep = uTide.x - bedOf(ground, 0);
  if (there <= 0.0 || deep < 0.0) discard;
  // What the ground knows of the place: whether it lies within the bar, and how high the sun has to stand there.
  vec2 off = abs(ground - uEye.xz); int ring = clamp(int(ceil(log2(max(max(off.x, off.y), 1.0) / 110.0))), uReady, RINGS - 1);
  vec3 uv = vec3((ground + uWrap[ring]) / (uAt[ring].z * ${CELLS.toFixed(1)}) + ${(0.5 / POINTS).toFixed(8)}, float(ring));
  if (textureLod(uSlopes, uv, 0.0).w > ${CRESTS.toFixed(1)}) discard;
  vec2 r = patches(at);
  // Small waves that the bar has let through, and what the wind makes of them; none in a finger's depth of it.
  float calm = smoothstep(0.0, 0.9, deep);
  vec2 w1 = anew(ground + vec2(0.31, -0.55) * uTime, 9.0, 2.2, foot, r, 3.0).zw - 0.5, w2 = anew(ground.yx * 1.0 + vec2(-0.42, 0.33) * uTime, 47.0, 2.2, foot, r, 7.0).zw - 0.5;
  vec2 w3 = foot < 0.10 ? anew(ground + 3.0 * w2 + vec2(0.16, 0.21) * uTime, 173.0, 2.0, foot, r, 11.0).zw - 0.5 : vec2(0.0);
  vec2 wave = (w1 * 0.10 + w2 * 0.085) * (0.25 + 0.75 * calm) + w3 * 0.05 * (1.0 - smoothstep(0.03, 0.10, foot)) * (0.35 + 0.65 * calm);
  if (uStirring > 0.0) for (int i = 0; i < 8; i++) {
    vec2 d = ground - uStirred[i].xy; float q = max(length(d), 0.05), age = uStirred[i].z, x = q - 2.0 * age - 0.5;
    wave += d / q * cos(x * 3.4) * exp(-x * x * 0.30) * uStirred[i].w * 0.34 / (1.0 + 0.9 * age) * smoothstep(0.35, 0.05, foot);
  }
  vec3 M = normalize(vec3(-wave.x, 1.0, -wave.y)), R = reflect(-V, M);
  float NV = clamp(dot(V, M), 0.0, 1.0), rough = 0.018 + 0.07 * smoothstep(0.04, 1.6, foot);
  vec4 l = textureLod(uLight, uv, 0.0);
  float sunny = smoothstep(-0.12 - uSunSoft, 0.12 + uSunSoft, uSunSlope - mix(l.x, l.y, uBlend)) * smoothstep(-0.02, 0.05, uLamp.y);
  if (uShadeOn > 0.0) { vec2 q = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY)); if (max(abs(q.x), abs(q.y)) < 1.0) sunny *= 1.0 - 0.7 * uShadeOn * texture(uShade, q * 0.5 + 0.5).r; }
  sunny *= stormSun(vPos, uEye, uLamp);
  vec3 seen = stillSeen(vPos, R, rough, sunny);
  R.y = max(abs(R.y), 0.004); vec4 stands = masses(vPos, normalize(R), rough, sunny); seen = mix(seen, stands.rgb, stands.a);
  float F = (0.022 + 0.978 * pow(1.0 - NV, 5.0)) * (1.0 - 1.2 * rough) * smoothstep(0.0, 0.05, deep);
  // Through it: as far as the sand lies away on the line of sight, which it bends downwards.
  float way = deep * (0.75 + 0.55 / max(sqrt(1.0 - (1.0 - NV * NV) * 0.56), 0.1)); vec3 T = lets(way);
  vec3 body = murk(sunny, 1.0) * (1.0 - T);
  // A thin seam of bubbles where it ends.
  float seam = 0.0;
  if (deep < 0.10 && foot < 0.2) { vec4 net = anew(ground + 0.62 * w2 + uTime * vec2(0.037, 0.025), 83.0, 0.0, foot * 0.7, r, 13.0); seam = 0.34 * smoothstep(0.09, 0.02, deep) * smoothstep(0.0, 0.02, deep) * smoothstep(0.52, 0.70, net.z * 0.55 + net.y * 0.45); }
  vec3 foam = vec3(0.70, 0.71, 0.68) * (uSunLight * sunny * (0.25 + 0.55 * max(uLamp.y, 0.0)) + max(uSky0 + uSkyY, 0.0) * 0.45);
  // (One layer over what lies below: light of its own, and one share of what comes through for all colours.)
  float through_ = dot(T, vec3(0.30, 0.42, 0.28)) * (1.0 - F) * (1.0 - seam), tint = max(dot(T, vec3(0.30, 0.42, 0.28)), 1e-3);
  vec3 colour = (body * (1.0 - F) + seen * F) * (1.0 - seam) + foam * seam;
  // (And what red it has taken away it puts as green and blue on it.)
  colour += (T - tint) * murk(sunny, 1.6) * (1.0 - F);
  colour = max(colour, 0.0) * mix(stormShade(vPos, uEye), 1.0, 0.5 * F);
  // (The air before it lies over what is seen through it as well, and there it has been counted already.)
  vec3 clear_ = clear(uEye.y, vPos.y, dist);
  oColour = vec4(strewn(colour * clear_ + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - clear_) * (1.0 - through_)), 1.0 - through_);
  oColour *= there;
}
`;

/** What a picture is good for (see covers.ts): something else is drawn for the first time with it, so this has to wait ("busy"); nothing special; one looks, but shaders may be built beside it ("idle"); or nobody
 * would mind if it took a second ("rest"). */
export type Moment = "busy" | "plain" | "idle" | "rest";
export interface Lagoon {
  /** Every picture, with the eye in the scene. */
  update(eye: { x: number; z: number }, origin: { x: number; z: number }, moment?: Moment): void;
  /** What the last picture has drawn for the first time, or nothing (as with the lands, see covers.ts). */
  readonly firsts: string;
  /** Builds it if somebody is as near as this to a bay (m). It is drawn for the first time in the next quiet moment, or when a bay is close. */
  near(x: number, z: number, far?: number): Promise<unknown>;
  dispose(): void;
}
/** From so far it is built, from so far it is drawn for the first time whatever that does to the picture, and so far it is seen (m). */
const EARLY = 24000, SOON = 9000, SEEN = 1100;

export function createLagoon(scene: Object3D, uniforms: Record<string, IUniform>, build: (things: Object3D) => Promise<unknown>): Lagoon {
  // A round sheet, a little wider than the crest of the bar.
  const N = 48, wide = BAR * LONG + 45, at = new Float32Array((N + 1) * 3), index: number[] = [], g = new BufferGeometry();
  for (let k = 0; k < N; k++) { at[k * 3 + 3] = Math.cos(k / N * 2 * Math.PI) * wide; at[k * 3 + 5] = Math.sin(k / N * 2 * Math.PI) * wide; index.push(0, (k + 1) % N + 1, k + 1); }
  g.setAttribute("position", new BufferAttribute(at, 3)); g.setIndex(index);
  // (A hair nearer than it is: where it ends is told by the ground as it is kept, smooth, and not by the net, whose triangles cut a bank that runs aslant into steps.)
  const material = new ShaderMaterial({ name: "lagoon", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...uniforms, ...lagoonUniforms }, transparent: true, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const mesh = new Mesh(g, material); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 0.2;
  let built: Promise<unknown> | null = null, state: "none" | "new" | "ready" = "none", soon = false, firsts = "", looked = 0, wasX = NaN;
  const mass = lagoonUniforms.uMass.value as Float32Array, how = lagoonUniforms.uMassHow.value as Float32Array;
  /** What of the village stands in the mirror: the tower, the nave and its gable, and the houses nearest to the eye. */
  function stands(x: number, z: number, origin: { x: number; z: number }): void {
    const q = bayBy(x), seat = { x: q.x, z: q.z, turn: q.turn, mirror: q.side < 0 }, o = out(seat, 0, 0); let n = 0;
    const put = (a: number, b: number, turn: number, hx: number, hz: number, top: number, ridge: number): void => {
      if (n === MASSES) return; const w = out(seat, a, b), e = out(seat, Math.cos(turn), Math.sin(turn)), k = n++ * 4;
      mass[k] = w.x - origin.x; mass[k + 1] = w.z - origin.z; mass[k + 2] = hx; mass[k + 3] = hz; how[k] = e.x - o.x; how[k + 1] = e.z - o.z; how[k + 2] = top; how[k + 3] = ridge;
    };
    put(TOWER.x, TOWER.z, 0, OUTER, OUTER, TOWER.top, 12); put(NAVE.x, NAVE.z, 0, NAVE.a + 0.9, NAVE.b + 0.9, NAVE.eaves - 0.6, 0); put(NAVE.x + NAVE.a + 0.45, NAVE.z, 0, 0.45, NAVE.b + 0.9, NAVE.eaves, NAVE.ridge - NAVE.eaves);
    for (const h of [...villageOf(BAYS.indexOf(q)).houses].sort((a, b) => { const p = out(seat, a.x, a.z), r = out(seat, b.x, b.z); return Math.hypot(p.x - x, p.z - z) - Math.hypot(r.x - x, r.z - z); })) put(h.x, h.z, h.turn, h.hx + 0.6, h.hz + 0.6, h.eaves - 0.5, h.ridge - h.eaves);
    lagoonUniforms.uMasses.value = n;
  }
  const far = (x: number, z: number): number => { const q = bayBy(x); return Math.hypot(x - q.x, z - q.z); };
  const lagoon: Lagoon = {
    get firsts() { return firsts; },
    near(x, z, most = EARLY) { if (most === Infinity) soon = true; return far(x, z) < most ? built ??= build(mesh).catch(() => { /* it is built with the first picture then */ }).then(() => { scene.add(mesh); state = "new"; }) : Promise.resolve(); },
    update(eye, origin, moment = "plain") {
      const x = eye.x + origin.x, z = eye.z + origin.z, q = bayBy(x), away = far(x, z);
      void lagoon.near(x, z, moment === "idle" || moment === "rest" ? 1e9 : EARLY); soon ||= away < SOON;
      // (A computer finishes a shader when something is drawn with it for the first time: so one triangle is, long before anything of it is to be seen.)
      const first = state === "new" && moment !== "busy" && (soon || moment === "rest"); firsts = first ? "lagoon" : ""; if (first) state = "ready";
      mesh.visible = first || state === "ready" && away < SEEN; g.setDrawRange(0, first && away >= SEEN ? 3 : Infinity);
      if (mesh.visible && (looked++ % 15 === 0 || wasX !== origin.x + origin.z)) { stands(x, z, origin); wasX = origin.x + origin.z; }
      mesh.position.set(q.x - origin.x, 0, q.z - origin.z);
    },
    dispose() { g.dispose(); material.dispose(); mesh.removeFromParent(); },
  };
  return lagoon;
}
