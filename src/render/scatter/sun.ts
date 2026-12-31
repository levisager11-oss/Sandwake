// The nearest ruin as the sun sees it: a picture of nothing but distances, from which the sand and the
// stones themselves know what lies in shadow. The sand draws those shadows with its own light, so they
// have the colour and the grain of all others. They are sharp at the foot of a stone and soft at its top.
import { DepthTexture, DoubleSide, GLSL3, Matrix4, Mesh, NearestFilter, Camera, Scene, ShaderMaterial, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderTarget, type BufferGeometry, type IUniform, type WebGLRenderer } from "three";
import { HALL_GLSL } from "../bones/hall.glsl";
import { early } from "../early";
import type { Heap } from "./ruins";

const WIDE = 1024, TALL = 512;
/** Beyond this (m) nobody sees its shadow any more. */
const FAR = 760;

/** What the sand and the ruin share. */
export const sunUniforms = (): Record<string, IUniform> => ({ uRuinMap: { value: null }, uRuinSun: { value: new Matrix4() }, uRuinNear: { value: new Vector4() }, uRuinSize: { value: new Vector3(1, 1, 1) }, uRuinPart: { value: new Vector2(1, 0) }, uHall: { value: new Matrix4() }, uHallEar: { value: new Vector4(9, 9, 9, 1) }, uHallPart: { value: new Vector2() } });

export const RUIN_SUN_GLSL = /* glsl */`
uniform highp sampler2D uRuinMap;
uniform mat4 uRuinSun;  // from the scene into the sun's picture
uniform vec4 uRuinNear; // middle of the ruin in the scene (xz), how far its shadow can reach (m), how strong it is
uniform vec3 uRuinSize; // width, height and depth of the picture (m)
uniform vec2 uRuinPart; // how much of its texture it takes up in height, and from where on
${HALL_GLSL}
float ruinPast(vec3 p, float off, float dice) {
  if (uRuinNear.w <= 0.0 || distance(p.xz, uRuinNear.xy) > uRuinNear.z) return 1.0;
  vec3 q = (uRuinSun * vec4(p, 1.0)).xyz * 0.5 + 0.5;
  if (any(greaterThan(abs(q - 0.5), vec3(0.5, 0.497, 0.5)))) return 1.0;
  q.z -= off / uRuinSize.z; q.y = q.y * uRuinPart.x + uRuinPart.y;
  float gap = 0.0, found = 0.0, sun = 0.0;
  for (int i = 0; i < 5; i++) {
    float a = (float(i) + dice) * 2.399963, r = sqrt((float(i) + 0.4) / 5.0) * 0.55;
    float d = textureLod(uRuinMap, q.xy + vec2(cos(a), sin(a)) * r / uRuinSize.xy, 0.0).r;
    if (d < q.z) { gap += q.z - d; found += 1.0; }
  }
  if (found == 0.0) return 1.0;
  float wide = clamp(gap / found * uRuinSize.z * 0.030, 0.06, 0.55);
  for (int i = 0; i < 9; i++) {
    float a = (float(i) + dice) * 2.399963, r = sqrt((float(i) + 0.5) / 9.0) * wide;
    sun += step(q.z, textureLod(uRuinMap, q.xy + vec2(cos(a), sin(a)) * r / uRuinSize.xy, 0.0).r);
  }
  return mix(1.0, sun / 9.0, uRuinNear.w);
}
// Share of the sun that gets past the ruin. off: how far in front of the surface to look (m), dice: 0 to 1. (In the hall of the oldest skull it has a picture of its own.)
float ruinSun(vec3 p, float off, float dice) {
  float sun = ruinPast(p, off, dice);
  if (uHallPart.x > 0.0) { vec2 hall = hallSun(p); sun = mix(sun, mix(1.0, hall.x, uRuinNear.w), hall.y); }
  return sun;
}
`;

export interface RuinSun {
  /** `from`, `count`: the stones of this ruin among the geometry's indices. Null when there is none. */
  update(ruin: Heap | null, from: number, count: number, eyeX: number, eyeZ: number, origin: { x: number; z: number }): void;
  dispose(): void;
}

export function createRuinSun(renderer: WebGLRenderer | null, geometry: BufferGeometry, shared: Record<string, IUniform>): RuinSun {
  const target = new WebGLRenderTarget(WIDE, TALL, { minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, depthTexture: new DepthTexture(WIDE, TALL, UnsignedIntType) });
  target.depthTexture!.minFilter = target.depthTexture!.magFilter = NearestFilter;
  const material = new ShaderMaterial({
    glslVersion: GLSL3, side: DoubleSide, colorWrite: false, uniforms: { uRuinSun: shared.uRuinSun, uOrigin: { value: new Vector2() } },
    vertexShader: "uniform mat4 uRuinSun; uniform vec2 uOrigin; void main() { gl_Position = uRuinSun * vec4(position.x - uOrigin.x, position.y, position.z - uOrigin.y, 1.0); }",
    fragmentShader: "out vec4 o; void main() { o = vec4(1.0); }",
  });
  const scene = new Scene(), camera = new Camera(), mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  scene.add(mesh); scene.matrixWorldAutoUpdate = false;
  early(geometry, material);
  const X = new Vector3(), Y = new Vector3(), A = new Vector3(), drawn = new Vector3();
  let shown: Heap | null = null, age = 0, seed = NaN;
  return {
    update(ruin, from, count, eyeX, eyeZ, origin) {
      const near = shared.uRuinNear.value as Vector4, lamp = shared.uLamp?.value as Vector3 | undefined;
      const away = ruin ? Math.hypot(ruin.x - eyeX, ruin.z - eyeZ) : Infinity;
      if (!renderer || !ruin || !lamp || lamp.y < 0.03 || away > FAR) { near.w = 0; shown = null; return; }
      // The picture is laid along the ruin and holds just the ruin.
      if (drawn.angleTo(lamp) > 0.0008 || shown !== ruin || seed !== ruin.x) drawn.copy(lamp), age = 0;
      const Z = drawn, high = 3.6;
      A.set(Math.cos(ruin.turn), 0, Math.sin(ruin.turn));
      X.copy(A).addScaledVector(Z, -A.dot(Z)).normalize(); Y.crossVectors(Z, X);
      const reach = (v: Vector3): number => ruin.long * Math.abs(A.dot(v)) + ruin.wide * Math.abs(A.x * v.z - A.z * v.x) + high * Math.abs(v.y) + 0.7;
      const x = ruin.x - origin.x, y = ruin.y + 2.2, z = ruin.z - origin.z, ex = reach(X), ey = reach(Y), long = Math.min(60, 6.5 / Math.max(0.1, Z.y)), ez = reach(Z) + long;
      (shared.uRuinSun.value as Matrix4).set(
        X.x / ex, X.y / ex, X.z / ex, -(X.x * x + X.y * y + X.z * z) / ex,
        Y.x / ey, Y.y / ey, Y.z / ey, -(Y.x * x + Y.y * y + Y.z * z) / ey,
        -Z.x / ez, -Z.y / ez, -Z.z / ez, (Z.x * x + Z.y * y + Z.z * z) / ez, 0, 0, 0, 1);
      (shared.uRuinSize.value as Vector3).set(2 * ex, 2 * ey, 2 * ez);
      const fade = Math.min(1, Math.max(0, (FAR - away) / 160));
      near.set(x, z, Math.hypot(ruin.long, ruin.wide) + long, fade * fade * (3 - 2 * fade));
      // Drawn anew when the light has moved on, and now and then in case the graphics card forgot it.
      if (age++ % 90 === 0) {
        shown = ruin; seed = ruin.x;
        material.uniforms.uOrigin.value.set(origin.x, origin.z);
        const { start, count: many } = geometry.drawRange, clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
        geometry.setDrawRange(from, count);
        renderer.autoClear = true; renderer.shadowMap.autoUpdate = false;
        shared.uRuinMap.value = null;
        renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null);
        renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadows;
        geometry.setDrawRange(start, many);
      }
      shared.uRuinMap.value = target.depthTexture;
    },
    dispose() { target.depthTexture?.dispose(); target.dispose(); material.dispose(); },
  };
}
