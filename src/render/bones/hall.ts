// Draws the small picture of where the sun gets into the hall of the oldest skull (hall.glsl.ts says what for): first the bones as the sun sees them, black wherever one of them stands before the hall, and from that the softer ones beside each other.
// Only while somebody is near, and only when the light has moved a little.
import { BufferGeometry, Camera, CustomBlending, DoubleSide, GLSL3, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MinEquation, OneFactor, RedFormat, Scene, ShaderMaterial, UnsignedByteType, Vector3, Vector4, WebGLRenderTarget, type WebGLRenderer } from "three";
import { type Block } from "../../world/bones-form";
import { HALL } from "../../world/bones-shape";
import { drawInto, fill } from "../passes";
import { FILLS, SIDE, SOFT0, SOFTER, STEP } from "./hall.glsl";

/** Points of the first picture on a side. */
const RAW = 256;
/** From so near on there is one (m). */
export const NEAR = 60;

/** From the place's own space (metres from its middle, heights of the world) into the hall as a ball of 1 whose third way points to the light. */
export function ballOf(skull: Block, lamp: Vector3, out: Matrix4): Matrix4 {
  const { x_, y_, z_, o, size: [i, j, k] } = skull, own = [x_, y_, z_], reach = [HALL.a * i, HALL.b * j, HALL.c * k], mid = [0, HALL.y * j, HALL.z * k];
  const row = (n: number): Vector3 => new Vector3(own[n][0], own[n][1], own[n][2]).divideScalar(reach[n]), rows = [row(0), row(1), row(2)], at = rows.map((r, n) => -(r.x * o[0] + r.y * o[1] + r.z * o[2]) - mid[n] / reach[n]);
  const Z = new Vector3(rows[0].dot(lamp), rows[1].dot(lamp), rows[2].dot(lamp)).normalize(), X = new Vector3(0, 1, 0).cross(Z).normalize(), Y = new Vector3().crossVectors(Z, X), e = out.elements;
  [X, Y, Z].forEach((v, r) => { e[r] = v.x * rows[0].x + v.y * rows[1].x + v.z * rows[2].x; e[r + 4] = v.x * rows[0].y + v.y * rows[1].y + v.z * rows[2].y; e[r + 8] = v.x * rows[0].z + v.y * rows[1].z + v.z * rows[2].z; e[r + 12] = v.x * at[0] + v.y * at[1] + v.z * at[2]; });
  e[3] = e[7] = e[11] = 0; e[15] = 1; return out;
}

export interface HallSun {
  /** From the place's own space into the ball, as it was last drawn. */
  readonly ball: Matrix4;
  /** What lies in it, in the ball: its middle, and how large it is. */
  readonly ear: Vector4;
  readonly drawn: number;
  /** `into`: where the soft ones are laid down, from its corner on. */
  draw(solid: BufferGeometry, skull: Block, ear: Vector3, lamp: Vector3, into: WebGLRenderTarget): void;
  dispose(): void;
}
export function createHallSun(renderer: WebGLRenderer): HallSun {
  const ball = new Matrix4(), ear = new Vector4(), camera = new Camera(), scene = new Scene();
  const material = new ShaderMaterial({
    name: "sun into the skull", glslVersion: GLSL3, side: DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MinEquation, blendSrc: OneFactor, blendDst: OneFactor, uniforms: { uBall: { value: ball } },
    vertexShader: `uniform mat4 uBall; out vec3 vAt; void main() { vAt = (uBall * vec4(position, 1.0)).xyz; gl_Position = vec4(vAt.xy * ${FILLS.toFixed(5)}, 0.0, 1.0); }`,
    // (Black where it stands between the sun and the hall; what the light meets in there, or behind it, does not count.)
    fragmentShader: "in vec3 vAt; out vec4 oOut; void main() { oOut = vec4(step(vAt.z, sqrt(max(1.0 - dot(vAt.xy, vAt.xy), 0.0))), 0.0, 0.0, 1.0); }",
  });
  const white = fill("out vec4 oOut; void main() { oOut = vec4(1.0); }", {}), raw = new WebGLRenderTarget(RAW, RAW, { type: UnsignedByteType, format: RedFormat, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
  // Each point the weighed mean of twenty-eight that lie round it in a spiral, asked of a smaller copy of the first picture, so that nothing between them is missed.
  const soft = fill(/* glsl */`
uniform sampler2D uRaw; out vec4 oOut;
void main() {
  vec2 at = gl_FragCoord.xy / ${SIDE.toFixed(1)}; float k = floor(at.x), wide = ${SOFT0.toFixed(5)} * pow(${STEP.toFixed(5)}, k) * ${(FILLS / 2).toFixed(5)}, level = max(0.0, log2(wide * ${(0.8 * RAW).toFixed(1)})), sum = 0.0, all = 0.0; at.x -= k;
  for (int i = 0; i < 28; i++) { float a = float(i) * 2.399963, r = sqrt((float(i) + 0.5) / 28.0) * 2.3, w = exp(-0.5 * r * r); sum += w * textureLod(uRaw, at + vec2(cos(a), sin(a)) * r * wide, level).r; all += w; }
  oOut = vec4(sum / all, 0.0, 0.0, 1.0);
}`, { uRaw: { value: raw.texture } });
  const mesh = new Mesh(new BufferGeometry(), material); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.add(mesh); scene.matrixWorldAutoUpdate = false; let drawn = 0;
  return {
    ball, ear, get drawn() { return drawn; },
    draw(solid, skull, at, lamp, into) {
      ballOf(skull, lamp, ball); const q = at.clone().applyMatrix4(ball); ear.set(q.x, q.y, q.z, 0.62 / HALL.b); mesh.geometry = solid;
      const was = renderer.getRenderTarget(), clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
      drawInto(renderer, raw, white); renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(raw); renderer.render(scene, camera);
      // (Only into its own corner: the picture of all other shadows above it stays.)
      into.viewport.set(0, 0, SIDE * SOFTER, SIDE); drawInto(renderer, into, soft); into.viewport.set(0, 0, into.width, into.height);
      renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadows; renderer.setRenderTarget(was); drawn++;
    },
    dispose() { raw.dispose(); material.dispose(); white.dispose(); soft.dispose(); },
  };
}
/** The hall's middle, from the middle of the place. */
export const middleOf = (b: Block): Vector3 => new Vector3(...([0, 1, 2] as const).map((n) => b.o[n] + b.y_[n] * HALL.y * b.size[1] + b.z_[n] * HALL.z * b.size[2]) as [number, number, number]);
