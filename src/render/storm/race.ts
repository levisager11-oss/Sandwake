// Sand that races past the eye inside the storm: soft short streaks, drawn over the finished picture
// because they fly right before the lens. They stretch along their way as a camera would see them.
import { CustomBlending, DoubleSide, Float32BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, Scene, Vector3, type IUniform, type PerspectiveCamera, type WebGLRenderer } from "three";
import { early } from "../early";
import { HEAD } from "../passes";
import { FILM_GLSL } from "../post";
import type { PerLevel, Quality } from "../stage";

/** How many for each level, and the side of the box that travels with the eye (m). */
export const STREAKS: PerLevel = [350, 650, 1000, 1300, 2500];
const BOX = 56;

const VERTEX = HEAD + /* glsl */`
in vec3 position; in vec4 aSeed;
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition;
uniform vec3 uGone, uRush, uSky0, uSkyY, uSunLight; uniform vec2 uAhead; uniform float uDense, uNight;
out vec2 vAt; out float vSeed; out vec4 vColour;
void main() {
  vec3 d = mod(aSeed.xyz * ${BOX}.0 - uGone, ${BOX}.0) - ${BOX / 2}.0;
  float far = length(d), fast = length(uRush);
  vec3 way = uRush / max(fast, 1.0), wide = cross(way, normalize(-d));
  float edge = length(wide), r = aSeed.w, big = pow(r, 5.0);
  // As long as its way while the lens is open, and thicker for the few that are whole clouds.
  vec3 p = cameraPosition + d + way * position.x * (fast * mix(0.009, 0.026, fract(r * 13.0)) + big * 5.0) + wide / max(edge, 0.05) * position.y * (0.007 + 0.0016 * far + 0.9 * big);
  vAt = position.xy; vSeed = r;
  float a = uDense * smoothstep(${BOX / 2}.0, 15.0, far) * smoothstep(2.5, 8.0, far) * smoothstep(0.04, 0.25, edge) * mix(0.30, 0.09, sqrt(big));
  vec3 look = normalize(d), light = (uSky0 + uSkyY * 0.5 + uSunLight * 0.35) * (0.14 + 0.07 * dot(look.xz, uAhead)) * (1.0 + 1.5 * uNight);
  vColour = vec4(vec3(0.72, 0.52, 0.36) * light * mix(1.5, 2.9, fract(r * 37.0)), a);
  gl_Position = a > 0.004 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const FRAGMENT = HEAD + FILM_GLSL + /* glsl */`
in vec2 vAt; in float vSeed; in vec4 vColour;
out vec4 oColour;
void main() {
  float x = 1.0 - vAt.x * vAt.x, y = 1.0 - vAt.y * vAt.y, a = vColour.a * x * y * y;
  oColour = vec4(film(vColour.rgb) * a, a);
}
`;

export interface Race {
  /** `x, y, z`: the eye in the world. `dense`: 0 none, 1 deep inside. */
  update(heading: { x: number; z: number }, x: number, y: number, z: number, t: number, dt: number, dense: number): void;
  draw(renderer: WebGLRenderer, camera: PerspectiveCamera): void;
  setLevel(level: Quality): void;
  dispose(): void;
}

export function createRace(uniforms: Record<string, IUniform>, level: Quality): Race {
  const most = STREAKS[4], g = new InstancedBufferGeometry(), seeds = new Float32Array(most * 4);
  let seed = 77;
  for (let i = 0; i < seeds.length; i++) seeds[i] = (seed = (seed * 48271) % 2147483647) / 2147483647;
  g.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4)); g.instanceCount = STREAKS[level];
  const gone = { value: new Vector3() }, rush = { value: new Vector3() }, ahead = { value: [0, -1] }, dense = { value: 0 };
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...uniforms, uGone: gone, uRush: rush, uAhead: ahead, uDense: dense },
    transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  });
  const mesh = new Mesh(g, material), scene = new Scene(), last = new Vector3(NaN), speed = new Vector3(), blown = new Vector3();
  mesh.frustumCulled = false;
  scene.add(mesh);
  early(g, material, true);
  const cut = (v: number): number => ((v % BOX) + BOX) % BOX;
  return {
    update(heading, x, y, z, t, dt, much) {
      dense.value = much;
      if (dt > 0) {
        // How fast the eye itself flies, without its shaking.
        const k = Number.isNaN(last.x) || last.distanceToSquared(blown.set(x, y, z)) > 400 ? 0 : 1 - Math.exp(-dt / 0.15);
        if (k) { speed.x += ((x - last.x) / dt - speed.x) * k; speed.y += ((y - last.y) / dt - speed.y) * k; speed.z += ((z - last.z) / dt - speed.z) * k; }
        last.set(x, y, z);
      }
      // The gale inside is far faster than the storm itself, and it surges.
      const gale = 88, sway = 9 * Math.sin(t * 0.9), lift = 5 * Math.sin(t * 1.3 + 1);
      blown.set(heading.x * gale - heading.z * sway, lift, heading.z * gale + heading.x * sway);
      rush.value.subVectors(blown, speed);
      ahead.value[0] = heading.x; ahead.value[1] = heading.z;
      const s = -9 / 0.9 * Math.cos(t * 0.9);
      gone.value.set(cut(x - heading.x * gale * t + heading.z * s), cut(y + 5 / 1.3 * Math.cos(t * 1.3 + 1)), cut(z - heading.z * gale * t - heading.x * s));
    },
    draw(renderer, camera) {
      if (dense.value < 0.02) return;
      const clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
      renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadows;
    },
    setLevel(l) { g.instanceCount = STREAKS[l]; },
    dispose() { g.dispose(); material.dispose(); },
  };
}
