// The light that falls through the two slits of the blowhole into the hall of the oldest skull, as one sees it in the dust that hangs there: two slanting shafts, that go with the sun. Only whoever stands near it sees them.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, GLSL3, Matrix4, Mesh, OneFactor, ShaderMaterial, Vector3, type IUniform } from "three";
import { MIDDLE, type Block } from "../../world/bones-form";
import { SLITS } from "../../world/bones-shape";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { PLACE_GLSL } from "../scatter/lit.glsl";

/** Corners round a slit, steps down the shaft; how high over the ground a slit opens, in the skull's own space, and how long a shaft can be (m). */
const ROUND = 20, DOWN = 5, TOP = 8.3, LONG = 17;
/** From here on they are seen (m). */
export const NEAR = 46;

const VERTEX = PLACE_GLSL + /* glsl */`
in vec4 aAt; // on the rim: aside and along, 1 is its edge; which slit; how far down
uniform mat4 uSkull; uniform float uFloor;
out vec3 vPos, vOut; out vec3 vOn;
void main() {
  vec3 rim = (uSkull * vec4(aAt.z * ${SLITS.x.toFixed(2)} + aAt.x * ${(SLITS.a * 0.92).toFixed(3)}, ${TOP.toFixed(2)}, ${SLITS.z.toFixed(2)} + aAt.y * ${(SLITS.c * 0.90).toFixed(3)}, 1.0)).xyz, mid = (uSkull * vec4(aAt.z * ${SLITS.x.toFixed(2)}, ${TOP.toFixed(2)}, ${SLITS.z.toFixed(2)}, 1.0)).xyz;
  float far = min((rim.y - uFloor) / max(uLamp.y, 0.05), ${LONG.toFixed(1)}); vec3 p = rim - uLamp * far * aAt.w;
  // (Which way is out of the shaft there: across its edge, and across the light.)
  vOut = cross(vec3(uSkull * vec4(-aAt.y * ${SLITS.a.toFixed(2)}, 0.0, aAt.x * ${SLITS.c.toFixed(2)}, 0.0)), uLamp); vPos = p; vOn = vec3(aAt.w, reached(vec3(mid.x, uFloor, mid.z)).x, far);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const FRAGMENT = LIT_GLSL + /* glsl */`
uniform float uTime, uOwnSun; uniform sampler2D uVeil; uniform highp sampler2D uRuinMap; uniform mat4 uRuinSun; uniform vec3 uRuinReal;
in vec3 vPos, vOut, vOn; out vec4 oColour;
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 v = to / dist, n = normalize(vOut);
  // Seen across it is thickest in the middle; and it thins out where it touches the ground.
  vec3 side = normalize(v - uLamp * dot(v, uLamp)); float across = abs(dot(n, side)), thick = across * across * (3.0 - 2.0 * across), ends = smoothstep(0.0, 0.16, vOn.x) * smoothstep(1.0, 0.72, vOn.x);
  float smoke = 0.55 + 0.9 * texture(uVeil, vec2(dot(vPos, vec3(0.11, 0.05, 0.07)) + uTime * 0.004, vPos.y * 0.06 - uTime * 0.006)).y, ahead = max(dot(-v, uLamp), 0.0);
  // (And only where the sun really gets past the bone. The picture of the shadows knows it.)
  vec3 q = (uRuinSun * vec4(vPos, 1.0)).xyz * 0.5 + 0.5; float past = 0.0; for (int i = 0; i < 6; i++) { float a = float(i) * 2.399963, r = sqrt((float(i) + 0.3) / 6.0) * 0.45; past += step(q.z - 0.3 / uRuinReal.z, textureLod(uRuinMap, q.xy + vec2(cos(a), sin(a)) * r / uRuinReal.xy, 0.0).r) / 6.0; }
  oColour = vec4(uSunLight * 0.034 * past * step(0.5, uOwnSun) * (0.6 + 1.6 * ahead * ahead) * thick * ends * smoke * vOn.y * reaches(vPos) * smoothstep(${NEAR.toFixed(1)}, ${(NEAR * 0.6).toFixed(1)}, dist) * smoothstep(0.4, 2.0, dist), 0.0);
}
`;

export interface Beam { mesh: Mesh<BufferGeometry, ShaderMaterial>; /** `far`: how far whoever looks is from it (m). */ show(far: number, lamp: Vector3, origin: { x: number; z: number }): void; dispose(): void }
export function createBeam(sand: Record<string, IUniform>, b: Block, floor: number): Beam {
  const at: number[] = [], index: number[] = [];
  for (const slit of [-1, 1]) for (let j = 0; j <= DOWN; j++) for (let i = 0; i <= ROUND; i++) { const a = i / ROUND * Math.PI * 2, o = at.length / 4; at.push(Math.cos(a), Math.sin(a), slit, j / DOWN); if (i && j) index.push(o - ROUND - 2, o - 1, o - ROUND - 1, o - ROUND - 1, o - 1, o); }
  const geometry = new BufferGeometry(), skull = new Matrix4(); geometry.setAttribute("aAt", new BufferAttribute(Float32Array.from(at), 4)); geometry.setIndex(index);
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
