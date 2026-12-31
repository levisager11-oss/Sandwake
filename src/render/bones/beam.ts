// The light that falls into the hall of the oldest skull, as one sees it in the dust that hangs there: a slanting shaft from each slit of the blowhole and from each round window beside the posts, that go with the sun. Whether light really falls through, how much of the opening it fills and how soft its rim has become, all that they
// ask of the same small picture as the pools on the floor (hall.glsl.ts): so each ends in its own pool. Only whoever stands near it sees them.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, GLSL3, Matrix4, Mesh, OneFactor, ShaderMaterial, Vector3, type IUniform } from "three";
import { MIDDLE, type Block } from "../../world/bones-form";
import { SLITS, WINDOWS } from "../../world/bones-shape";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { PLACE_GLSL } from "../scatter/lit.glsl";
import { PAST_GLSL } from "./hall.glsl";

/** Corners round an opening, steps down the shaft; how high over the ground a slit opens, in the skull's own space, and how long a shaft can be (m). A shaft is drawn so much wider than its opening, for its rim grows soft on the way. */
const ROUND = 20, DOWN = 5, TOP = 8.3, LONG = 17, WIDER = 1.18;
/** From here on they are seen (m). */
export const NEAR = 46;

const VERTEX = PLACE_GLSL + PAST_GLSL + /* glsl */`
in vec3 aMid, aRim, aOut; in float aDown; // in the skull's own space: the middle of the opening, a place on its rim from there, and which way is out; how far down
uniform mat4 uSkull; uniform float uFloor;
out vec3 vPos, vMid; out vec4 vOn;
void main() {
  vec3 mid = (uSkull * vec4(aMid, 1.0)).xyz, rim = (uSkull * vec4(aMid + aRim, 1.0)).xyz; float falls = dot(normalize(mat3(uSkull) * aOut), uLamp);
  // (As far as the ground, or the wall on the other side.)
  vec3 q = (uHall * vec4(mid, 1.0)).xyz; float wall = (q.z + sqrt(max(1.0 - dot(q.xy, q.xy), 0.0))) / max(length(mat3(uHall) * uLamp), 1e-4), far = clamp(min((mid.y - uFloor) / max(uLamp.y, 0.05), wall + 0.6), 0.0, ${LONG.toFixed(1)});
  vPos = rim - uLamp * far * aDown; vMid = mid - uLamp * far * aDown; vOn = vec4(aDown, reached(vec3(mid.x, uFloor, mid.z)).x * smoothstep(0.03, 0.22, falls), far, falls);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;
const FRAGMENT = LIT_GLSL + PAST_GLSL + /* glsl */`
uniform float uTime; uniform sampler2D uVeil;
in vec3 vPos, vMid; in vec4 vOn; out vec4 oColour;
void main() {
  // Seen as the sun sees them all places along the light are one. So one look goes through the shaft as a line across the opening; where it comes nearest to its middle, and to both sides of that, one asks how much light there is.
  vec3 to = uEye - vPos; float dist = length(to); vec3 v = to / dist, q = (uHall * vec4(vPos, 1.0)).xyz, m = (uHall * vec4(vMid, 1.0)).xyz, w = mat3(uHall) * v;
  vec2 d = m.xy - q.xy; float l = max(dot(w.xy, w.xy), 1e-6), on = dot(d, w.xy) / l, gets = 0.0; vec3 a = q + w * on * 0.55, b = q + w * on * 1.45; gets = 0.5 * (hallPast(a) + hallPast(b));
  // It is thickest where one looks through its middle, and it thins out where it touches the ground.
  float off = length(d - w.xy * on) / max(length(d), 1e-5), thick = max(1.0 - off * off, 0.0), ends = smoothstep(0.0, 0.16, vOn.x) * smoothstep(1.0, 0.72, vOn.x); thick *= sqrt(thick) * step(0.001, vOn.y);
  float smoke = 0.55 + 0.9 * texture(uVeil, vec2(dot(vPos, vec3(0.11, 0.05, 0.07)) + uTime * 0.004, vPos.y * 0.06 - uTime * 0.006)).y, ahead = max(dot(-v, uLamp), 0.0);
  oColour = vec4(uSunLight * 0.036 * gets * step(0.5, uOwnSun) * step(1e-6, uHallPart.x) * (0.6 + 1.6 * ahead * ahead) * thick * ends * smoke * vOn.y * reaches(vPos) * smoothstep(${NEAR.toFixed(1)}, ${(NEAR * 0.6).toFixed(1)}, dist) * smoothstep(0.4, 2.0, dist), 0.0);
}
`;

export interface Beam { mesh: Mesh<BufferGeometry, ShaderMaterial>; /** `far`: how far whoever looks is from it (m). */ show(far: number, lamp: Vector3, origin: { x: number; z: number }): void; dispose(): void }
export function createBeam(sand: Record<string, IUniform>, b: Block, floor: number): Beam {
  const mids: number[] = [], rims: number[] = [], outs: number[] = [], downs: number[] = [], index: number[] = [];
  /** An opening: its middle, the two half ways across it, and which way is out. */
  const shaft = (mid: number[], p: number[], r: number[], out: number[]): void => { for (let j = 0; j <= DOWN; j++) for (let i = 0; i <= ROUND; i++) { const a = i / ROUND * Math.PI * 2, c = Math.cos(a) * WIDER, s = Math.sin(a) * WIDER, o = downs.length; mids.push(...mid); rims.push(p[0] * c + r[0] * s, p[1] * c + r[1] * s, p[2] * c + r[2] * s); outs.push(...out); downs.push(j / DOWN); if (i && j) index.push(o - ROUND - 2, o - 1, o - ROUND - 1, o - ROUND - 1, o - 1, o); } };
  for (const side of [-1, 1]) { shaft([side * SLITS.x, TOP, SLITS.z], [SLITS.a, 0, 0], [0, 0, SLITS.c], [0, 1, 0]); shaft([side * WINDOWS.x, WINDOWS.y, WINDOWS.z], [0, WINDOWS.r, 0], [0, 0, WINDOWS.r / 0.9], [side, 0, 0]); }
  const geometry = new BufferGeometry(), skull = new Matrix4(), set = (name: string, a: number[], n: number): void => { geometry.setAttribute(name, new BufferAttribute(Float32Array.from(a), n)); }; set("aMid", mids, 3); set("aRim", rims, 3); set("aOut", outs, 3); set("aDown", downs, 1); geometry.setIndex(index);
  const material = new ShaderMaterial({ name: "light in the skull", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, uniforms: { ...sand, uSkull: { value: skull }, uFloor: { value: floor } } });
  const mesh = new Mesh(geometry, material); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 0.6; mesh.visible = false;
  return {
    mesh,
    show(far, lamp, origin) {
      mesh.visible = far < NEAR && lamp.y > 0.10; if (!mesh.visible) return;
      const { x_, y_, z_, size: [i, j, k] } = b; skull.set(x_[0] * i, y_[0] * j, z_[0] * k, b.o[0] + MIDDLE.x - origin.x, x_[1] * i, y_[1] * j, z_[1] * k, b.o[1], x_[2] * i, y_[2] * j, z_[2] * k, b.o[2] + MIDDLE.z - origin.z, 0, 0, 0, 1);
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
