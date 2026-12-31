// The dust round the whale: what is blown up as the dune bursts and as its body falls into the sand again, and hangs in the light for half a minute; the thin veil over its wave; its breath. Each cloud is let go once, with all it has
// to know, and the graphics card does the rest.
import { AddEquation, BufferAttribute, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector2, type IUniform } from "three";
import { WIND, WIND_SPEED } from "../../world/dunes";
import type { Light } from "../api";
import { BEFORE_GLSL, OVER_GLSL, overUniforms } from "../over";
import { CLEAR_GLSL } from "../sky";
import type { PerLevel } from "../stage";

/** Clouds at once, for each level of quality. (They are large: where there are fewer each is a little thicker.) */
export const CLOUDS: PerLevel = [120, 180, 250, 330, 440];
export interface Billows {
  readonly mesh: Mesh;
  /** One cloud: where, how fast it goes (m/s), how large it is and how much larger it gets (m), how thick (0 to 1), for how long (s), how much it is held up by the air (0: it falls like sand, 1: it hangs). */
  puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, grows: number, thick: number, life: number, light: number): void;
  show(t: number, origin: { x: number; z: number }, dim: { sun: number; sky: number }): void;
  /** So many of them it can have on this device, as a share of the most. */ readonly share: number;
  setLevel(level: number): void; clear(): void; dispose(): void;
}
export function createBillows(light: Light, soot: IUniform, level0: number): Billows {
  const most = CLOUDS[4], g = new InstancedBufferGeometry(), a = new Float32Array(most * 4), b = new Float32Array(most * 4), c = new Float32Array(most * 4); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const aFrom = new InstancedBufferAttribute(a, 4).setUsage(DynamicDrawUsage), aGoes = new InstancedBufferAttribute(b, 4).setUsage(DynamicDrawUsage), aLook = new InstancedBufferAttribute(c, 4).setUsage(DynamicDrawUsage); g.setAttribute("aFrom", aFrom); g.setAttribute("aGoes", aGoes); g.setAttribute("aLook", aLook);
  const uniforms = { ...overUniforms, uSoot: soot, uSunDir: { value: light.dir }, uSun: { value: light.sun }, uSky: { value: light.sky }, uBounce: { value: light.bounce }, uDim: { value: new Vector2(1, 1) }, uFine: { value: level0 > 0 ? 1 : 0 }, uNow: { value: 0 }, uMoved: { value: new Vector2() }, uDrift: { value: new Vector2(WIND.x * WIND_SPEED * 0.55, WIND.z * WIND_SPEED * 0.55) } };
  const material = new ShaderMaterial({
    name: "whale's dust", transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms,
    vertexShader: /* glsl */`
      attribute vec4 aFrom, aGoes, aLook; // where, and when; how fast, and for how long; its size, how much it grows, how thick; how it is turned, and in whole numbers how much it hangs, 0 to 15
      uniform float uNow; uniform vec2 uMoved, uDrift; uniform vec3 uSunDir;
      varying vec2 vAt; varying float vA, vFar, vSeed, vOld, vUp, vTone, vStretch, vSoft; varying vec3 vEye, vSun;
      ${BEFORE_GLSL}${CLEAR_GLSL}
      void main() {
        float age = uNow - aFrom.w, k = age / max(aGoes.w, 0.01); vAt = position.xy; vA = 0.0; vFar = 1.0; vSeed = fract(aLook.w); vOld = k; vEye = vec3(0.0, 1.0, 0.0); vSun = vec3(0.0); vUp = 0.0; vTone = 1.0; vStretch = 0.0; vSoft = 7.0;
        if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        // What is thrown up is soon as slow as the air round it, sinks a little, and goes with the wind.
        float hangs = floor(aLook.w) / 15.0, c = mix(0.45, 1.5, hangs), slow = (1.0 - exp(-c * age)) / c; vec3 p = aFrom.xyz + vec3(uMoved.x, 0.0, uMoved.y) + aGoes.xyz * slow;
        p.y -= mix(11.0 * (age - slow) / c, 0.32 * age, smoothstep(0.0, 0.5, hangs)); p.xz += uDrift * max(age - (1.0 - exp(-0.35 * age)) / 0.35, 0.0) * (0.5 + 0.7 * vSeed);
        float size = aLook.x + aLook.y * (1.0 - exp(-age / (0.16 * aGoes.w + 0.4))) + 0.12 * aLook.y * k, turn = vSeed * 40.0 + age * (vSeed - 0.5) * 0.22, co = cos(turn), si = sin(turn);
        // (What is thrown up like a jet is drawn out along its way.)
        float jet = 1.0 - smoothstep(0.24, 0.5, hangs); if (jet > 0.0) { vec2 go = (viewMatrix * vec4(aGoes.xyz * exp(-c * age) - vec3(0.0, 11.0 * (1.0 - exp(-c * age)) / c, 0.0), 0.0)).xy; float l = length(go), much = jet * smoothstep(2.0, 9.0, l); go = l > 0.01 ? go / l : vec2(0.0, 1.0); vec2 w = normalize(mix(vec2(co, si), vec2(go.y, -go.x), much) + 1e-4); co = w.x; si = w.y; vStretch = much; }
        vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += mat2(co, si, -si, co) * (position.xy * mix(vec2(1.22, 0.86), vec2(0.82, 1.45), vStretch)) * size; vTone = mix(0.62, 1.12, smoothstep(-2.0, 22.0, p.y - aFrom.y + 9.0 * fract(vSeed * 7.3))); vFar = -mv.z; vSoft = clamp(0.40 * size, 0.5, 6.0); float far = distance(p, cameraPosition); vEye = (cameraPosition - p) / max(far, 0.1);
        vSun = vec3(mat2(co, -si, si, co) * (viewMatrix * vec4(uSunDir, 0.0)).xy, (viewMatrix * vec4(uSunDir, 0.0)).z); vUp = mat2(co, si, -si, co)[0].y * position.x + mat2(co, si, -si, co)[1].y * position.y;
        // (Nobody sees much of a cloud they are in: it thins out right before the eye.)
        vA = aLook.z * smoothstep(0.0, 0.03, k) * smoothstep(0.0, 0.32, age) * pow(1.0 - k, 1.4) * unveiled(p) * smoothstep(0.15 * size, 1.5 * size + 4.0, far) * pow(clear(cameraPosition.y, p.y, far).g, 0.7);
        gl_Position = vA < 0.012 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir, uSun, uSky, uBounce; uniform vec2 uDim; uniform sampler2D uTorn; uniform float uFine;
      varying vec2 vAt; varying float vA, vFar, vSeed, vOld, vUp, vTone, vStretch, vSoft; varying vec3 vEye, vSun;
      ${OVER_GLSL}
      // Noise out of the single grains of a ready picture: a soft value between four of them. And the puffs of a cloud: round heads with sharp creases between them.
      float grain(vec2 p) { vec2 i = floor(p), q = fract(p); return texture2D(uTorn, (i + q * q * (3.0 - 2.0 * q) + 0.5) / 512.0, -16.0).w; }
      float puffs(vec2 p) { return abs(2.0 * grain(p) - 1.0); }
      void main() {
        float r = length(vAt); if (r > 0.99) discard;
        // Billows upon billows: large ones, and smaller ones on them; sharp while it is young, drawn out and torn when it is old.
        vec2 at = vAt * (1.55 + 0.6 * vSeed) * mix(vec2(1.0), vec2(1.45, 0.80), vStretch) + vSeed * vec2(311.0, 177.0) + vec2(vOld * 1.1, 0.0); float young = smoothstep(0.30, 0.0, vOld), large = puffs(at), mid_ = puffs(at * 2.3 + 17.0), small = uFine > 0.5 ? puffs(at * 5.1 + 41.0) : 0.5, cloud = large * 0.54 + mid_ * 0.29 + small * 0.17;
        // (What has hung in the air for a while has no edges any more, and from afar one sees no heads on the heads.)
        float calm = max(smoothstep(0.06, 0.45, vOld), 0.7 * smoothstep(140.0, 520.0, vFar)); cloud = mix(cloud, 0.47 + 0.42 * (grain(at * 0.8 + 5.0) + 0.6 * grain(at * 1.7 + 23.0) - 0.8), calm * 0.86); large = mix(large, 0.5, calm * 0.7); mid_ = mix(mid_, 0.5, calm * 0.9);
        float inner = 1.0 - r * r, thick = inner * (0.50 + 1.9 * (cloud - 0.40)) - 0.10 * r, a = smoothstep(0.02, mix(0.62, 0.26 + 0.34 * vStretch, young), thick) * vA; if (a < 0.004) discard; /* (A small one may come right up to a surface: else there would be none where it breaks through.) */ a *= free(vFar, vSoft);
        // Which side of a head is lit is asked a little towards the sun: what stands there keeps the light off.
        vec2 to = vSun.xy * 0.34; float before = puffs(at + to) * 0.55 + puffs(at * 2.3 + 17.0 + to * 1.6) * 0.45, relief = clamp(0.5 + 1.15 * (1.0 - 0.8 * calm) * (large * 0.55 + mid_ * 0.45 - before), 0.0, 1.0);
        float side = clamp(0.40 * relief + 0.42 * (0.5 + 0.5 * dot(vec3(vAt, sqrt(inner)), vSun)) + 0.42 * cloud, 0.03, 1.3), ahead = max(dot(-vEye, uSunDir), 0.0), glow = 0.16 / pow(max(1.32 - 1.20 * ahead, 0.05), 1.5);
        // Sand in the air: bright towards the sun, brown on its other side, and lit through at its thin edges when the sun stands behind it.
        vec3 light = vec3(0.800, 0.690, 0.550) * vTone * (uSun * uDim.x * (0.02 + 0.46 * side + glow * (1.0 - 0.8 * a) * 0.85) + (uSky * (0.32 + 0.18 * vUp) + uBounce * (0.16 - 0.12 * vUp)) * uDim.y * (0.40 + 0.95 * cloud));
        gl_FragColor = vec4(film(light) * a, a);
      }`,
  });
  const mesh = new Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = 5.5; mesh.visible = false; let level = level0, began = NaN, until = 0, now = 0, base: { x: number; z: number } | null = null, dirty = false, mid = { x: 0, z: 0 }; g.instanceCount = CLOUDS[level];
  return {
    mesh, get share() { return CLOUDS[level] / most; },
    puff(x, y, z, vx, vy, vz, size, grows, thick, life, hangs) {
      base ??= { x: mid.x, z: mid.z }; /* (In place of the one that would have been gone first.) */ let i = 0, first = Infinity; for (let k = 0; k < CLOUDS[level]; k++) { const ends = a[k * 4 + 3] + b[k * 4 + 3]; if (ends < first) { first = ends; i = k; } } size *= 1 + 0.35 * (1 - CLOUDS[level] / most); grows *= 1 + 0.35 * (1 - CLOUDS[level] / most); a.set([x - base.x, y, z - base.z, now], i * 4); b.set([vx, vy, vz, life], i * 4); c.set([size, grows, Math.min(1, thick * (1 + 0.45 * (1 - CLOUDS[level] / most))), Math.random() * 0.999 + Math.round(hangs * 15)], i * 4); until = Math.max(until, now + life); dirty = true;
    },
    show(t, origin, dim) {
      if (!(began <= t)) began = t; now = t - began; mid = origin; if (now >= until) { mesh.visible = false; base = null; began = t; now = until = 0; a.fill(0); b.fill(0); return; }
      mesh.visible = true; uniforms.uNow.value = now; uniforms.uDim.value.set(dim.sun, dim.sky); if (base) uniforms.uMoved.value.set(base.x - origin.x, base.z - origin.z); if (dirty) { dirty = false; aFrom.needsUpdate = aGoes.needsUpdate = aLook.needsUpdate = true; }
    },
    setLevel(l) { level = l; uniforms.uFine.value = l > 0 ? 1 : 0; g.instanceCount = CLOUDS[level]; }, clear() { a.fill(0); b.fill(0); dirty = true; until = 0; mesh.visible = false; base = null; }, dispose() { g.dispose(); material.dispose(); mesh.removeFromParent(); },
  };
}
