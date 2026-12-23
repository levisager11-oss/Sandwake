// The sand close to a rock is darker: the rock takes away half of its sky. A soft ring round every
// foot, laid on the sand, so that nothing looks as if it had been put down on top.
import { AddEquation, CustomBlending, DynamicDrawUsage, Float32BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform } from "three";
import { LIT_GLSL } from "./lit.glsl";
import { ROUND, STANDS_GLSL, type Stands } from "./stands";

/** Pieces of a ring drawn in one go, and strips from the rock outwards. */
const ARC = 16, STRIPS = 5, MOST = 160;

const VERTEX = STANDS_GLSL + /* glsl */`
uniform vec3 uEye;
in vec4 aArc; // slot, first piece, pieces per step, how dark
out vec3 vPos;
out vec2 vOut;
const float OUT[6] = float[6](-0.12, 0.06, 0.18, 0.42, 0.70, 1.0);
void main() {
  int slot = int(aArc.x), k = int(position.y);
  float round = (aArc.y + position.x * aArc.z) / ${ROUND}.0;
  vec4 s0 = stand(slot, 0), m = stand(slot, 1), foot = footAt(slot, round, 0), sand = footAt(slot, round, 1);
  float kind = stand(slot, 3).w, r = sqrt(abs(m.x * m.w - m.y * m.z)), wide = kind < 0.5 ? min(34.0, r * 0.2) : min(15.0, r * 0.7);
  vec2 way = normalize(foot.xy);
  float y = k == 0 ? foot.z : k == 1 ? mix(foot.z, sand.x, 0.33) : sand[k - 2];
  vPos = vec3(s0.x, y + 0.12, s0.y) + vec3(foot.x + way.x * wide * OUT[k], 0.0, foot.y + way.y * wide * OUT[k]);
  vOut = vec2(max(OUT[k], 0.0), aArc.w);
  // A little towards the eye: the sand is drawn more coarsely far away.
  float d = distance(vPos, uEye);
  vPos += (uEye - vPos) / d * min(d * 0.004, 2.5);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;
const FRAGMENT = LIT_GLSL + /* glsl */`
in vec3 vPos;
in vec2 vOut;
out vec4 oColour;
void main() {
  float q = 1.0 - vOut.x, dark = q * q * (0.45 + 0.55 * q) * vOut.y;
  vec3 to = uEye - vPos; float dist = length(to);
  dark *= exp(-0.6 * stormMurk(-to / dist, dist));
  oColour = vec4(airLight(-to / dist) * (1.0 - left(vPos, dist)) * dark, dark);
}
`;

export interface Contact {
  mesh: Mesh;
  begin(): void;
  /** Darkens the sand round a rock. `strong` from 0 to 1; large rocks take more pieces. */
  add(slot: number, large: boolean, strong: number): void;
  end(): void;
  dispose(): void;
}

export function createContact(stands: Stands, shared: Record<string, IUniform>): Contact {
  const geometry = new InstancedBufferGeometry(), at: number[] = [], index: number[] = [];
  for (let k = 0; k <= STRIPS; k++) for (let i = 0; i <= ARC; i++) at.push(i, k, 0);
  for (let k = 0; k < STRIPS; k++) for (let i = 0; i < ARC; i++) { const a = k * (ARC + 1) + i, b = a + ARC + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  geometry.setAttribute("position", new Float32BufferAttribute(at, 3));
  geometry.setIndex(index);
  const data = new Float32Array(MOST * 4), list = new InstancedBufferAttribute(data, 4);
  list.setUsage(DynamicDrawUsage);
  geometry.setAttribute("aArc", list);
  const material = new ShaderMaterial({
    glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, uStands: { value: stands.table }, uFeet: { value: stands.feet } },
    transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: 2,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 1.5;
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    add(slot, large, strong) {
      const parts = large ? 4 : 1;
      for (let i = 0; i < parts && n < MOST; i++, n++) { data[n * 4] = slot; data[n * 4 + 1] = i * ROUND / parts; data[n * 4 + 2] = ROUND / parts / ARC; data[n * 4 + 3] = strong; }
    },
    end() {
      geometry.instanceCount = n; mesh.visible = n > 0;
      list.clearUpdateRanges(); list.addUpdateRange(0, n * 4); list.needsUpdate = true;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
