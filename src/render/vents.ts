// The breath of the vents in the black land, as one sees it from kilometres away: thin steam all the time, a swelling at the foot
// before it bursts, and then a white and grey tower that goes up, leans with the wind and falls apart. And the great volcano, whose
// plume never stops: one steers by it from anywhere in that land, and from far out over the sand. One draw for the nearest few and the volcano.
// The ground is only drawn for some eleven kilometres. Beyond that the mountain itself is drawn here as well, first of all: one flat piece with its outline, as pale as the air makes it.
// (Each puff knows by itself where it is: only where a vent is in its breath comes from outside, from the very rule one flies by.)
import { AddEquation, BufferAttribute, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector2, Vector4, type IUniform } from "three";
import { height, WIND } from "../world/dunes";
import { breathOf, ventsNear, type Vent } from "../world/embers";
import { VOLCANO } from "../world/lands";
import type { Light } from "./api";
import { BEFORE_GLSL, OVER_GLSL, overUniforms } from "./over";
import { CLEAR_GLSL } from "./sky";

/** Vents at once, puffs for each, and from how far they are seen (m). */
const MANY = 6, PUFFS = 88, SEEN = 7500;
/** Puffs of the volcano's plume, how long each lives (s), and from how far it is seen (m). */
const PLUME = 130, LASTS = 300, FAR = 32000;

export interface Vents {
  mesh: Mesh;
  /** The nearest one and how far it is, or null. */
  nearest: { vent: Vent; far: number } | null;
  update(x: number, z: number, origin: { x: number; z: number }, t: number, dim: { sun: number; sky: number }): void;
  dispose(): void;
}

/** `soot`: the ash in the air, as everything far away is seen through it. */
export function createVents(light: Light, soot: IUniform): Vents {
  const geometry = new InstancedBufferGeometry(), seeds = new Float32Array((MANY * PUFFS + PLUME + 1) * 4);
  let dice = 7;
  const roll = (): number => (dice = (dice * 48271) % 2147483647) / 2147483647;
  seeds.set([0, 0, 0, MANY + 1]);
  for (let i = 0; i < MANY * PUFFS + PLUME; i++) seeds.set([roll(), roll(), roll(), Math.min(MANY, Math.floor(i / PUFFS))], i * 4 + 4);
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4));
  const at = Array.from({ length: MANY + 1 }, () => new Vector4(0, 0, 0, 1)), breath = Array.from({ length: MANY + 1 }, () => new Vector4());
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: { ...overUniforms, uSoot: soot, uSunDir: { value: light.dir }, uSun: { value: light.sun }, uSky: { value: light.sky }, uBounce: { value: light.bounce }, uDim: { value: new Vector2(1, 1) }, uVentAt: { value: at }, uBreath: { value: breath }, uDrift: { value: new Vector2(WIND.x, WIND.z) } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed;
      uniform vec4 uVentAt[${MANY + 1}]; // its hole in the scene, and how wide its breath is
      uniform vec4 uBreath[${MANY + 1}]; // where it is in its breath (0 to 1), how long one takes (s), how fast it rises (m/s), how much of it is shown
      uniform vec2 uDrift; uniform vec3 uSunDir;
      varying vec2 vAt; varying float vA, vFar, vSeed, vUp, vHot; varying vec3 vEye, vSun;
      ${BEFORE_GLSL}${CLEAR_GLSL}
      void main() {
        int i = int(aSeed.w + 0.5);
        if (i > ${MANY}) {
          // The mountain, upright through its middle and across the line of sight. (vAt: how far aside and how high; vUp: how far away its middle is.)
          vec3 mid_ = uVentAt[${MANY}].xyz; vec2 to = mid_.xz - cameraPosition.xz; float far = length(to), wide = min(far * 3.0, ${VOLCANO.reach.toFixed(1)} / sqrt(max(1.0 - pow(${VOLCANO.reach.toFixed(1)} / far, 2.0), 0.01)));
          vec2 side = vec2(-to.y, to.x) / max(far, 1.0); vAt = vec2(position.x * wide, position.y > 0.0 ? 900.0 : 20.0); vUp = far; vSeed = -1.0; vHot = 0.0;
          vec3 p = vec3(mid_.x + side.x * vAt.x, vAt.y, mid_.z + side.y * vAt.x); vec4 mv = viewMatrix * vec4(p, 1.0);
          vFar = -mv.z; vEye = cameraPosition - p; vSun = vec3(dot(uSunDir.xz, side), uSunDir.y, -dot(uSunDir.xz, to) / max(far, 1.0)); vA = uBreath[${MANY}].w * unveiled(mid_);
          gl_Position = vA < 0.008 || far < 5500.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
          return;
        }
        vec4 at = uVentAt[i], b = uBreath[i];
        if (i == ${MANY}) {
          // The volcano: it rises slowly out of the whole crater, bends away with the wind and spreads for kilometres.
          // (Most of its clouds are young: there it is a thick, billowing column, and far out only shreds are left of it.)
          float k = fract(b.x + aSeed.y); k = k * (0.45 + 0.55 * k); float age = k * ${LASTS.toFixed(1)}, a = 6.2832 * fract(aSeed.x * 91.7), wide = at.w * (0.30 * aSeed.z + 0.5 * k);
          float y = 760.0 * (1.0 - exp(-age / 48.0)) + 0.9 * age, sway = sin(age * 0.045 + aSeed.x * 2.0);
          vec3 p = at.xyz + vec3(cos(a) * wide, y * (0.86 + 0.28 * aSeed.x), sin(a) * wide); p.xz += uDrift * (15.0 * age * smoothstep(0.0, 55.0, age)) + vec2(-uDrift.y, uDrift.x) * sway * 0.22 * y;
          float size = mix(48.0, 470.0, pow(k, 0.62)) * (0.55 + 0.9 * aSeed.z), turn = aSeed.y * 6.2832 + age * (aSeed.z - 0.5) * 0.05, c = cos(turn), s = sin(turn);
          vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += mat2(c, s, -s, c) * position.xy * size;
          vAt = position.xy; vSeed = aSeed.x; vFar = -mv.z; vEye = normalize(cameraPosition - p); vUp = 14.0 + 0.10 * y; vHot = 0.8 * exp(-y / 130.0);
          vSun = vec3(mat2(c, -s, s, c) * (viewMatrix * vec4(uSunDir, 0.0)).xy, (viewMatrix * vec4(uSunDir, 0.0)).z);
          // (Thin where one is in it, and far off it fades into the air like the mountain under it.)
          vA = mix(0.62, 0.20, smoothstep(0.0, 0.5, k)) * smoothstep(0.0, 0.02, k) * (1.0 - smoothstep(0.30, 0.98, k)) * b.w * unveiled(p) * smoothstep(250.0, 1500.0, vFar) * pow(clear(cameraPosition.y, p.y, distance(p, cameraPosition)).g, 0.8);
          gl_Position = vA < 0.008 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
          return;
        }
        // A few come all the time and only drift away; the others go up with the burst, one after the other.
        bool idle = aSeed.x < 0.16;
        float launch = idle ? aSeed.y : 0.155 + 0.40 * pow(aSeed.y, 1.3), age = b.x - launch;
        if (age < 0.0) age += 1.0;
        age *= b.y;
        float life = idle ? 6.0 : 6.5 + 5.0 * aSeed.z, k = age / life, rise = b.z * (idle ? 0.13 : 0.72 + 0.6 * aSeed.x);
        float y = rise * (1.0 - exp(-0.17 * age)) / 0.17 + 2.0;
        float round_ = 6.2832 * fract(aSeed.x * 91.7) + 0.35 * age, wide = at.w * (idle ? 0.10 : 0.08 + 0.26 * aSeed.z) * (0.22 + y / 170.0);
        vec3 p = at.xyz + vec3(cos(round_) * wide, y, sin(round_) * wide);
        p.xz += uDrift * (5.0 * age * smoothstep(0.0, 4.0, age) + 0.05 * y);
        float size = mix(idle ? 4.0 : 9.0, idle ? 20.0 : 82.0, sqrt(min(1.0, k * 1.15))) * (0.7 + 0.6 * aSeed.z);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float turn = aSeed.y * 6.2832 + age * (aSeed.z - 0.5) * 0.35, c = cos(turn), s = sin(turn);
        mv.xy += mat2(c, s, -s, c) * position.xy * size;
        vAt = position.xy; vSeed = aSeed.x; vFar = -mv.z; vEye = normalize(cameraPosition - p);
        vSun = vec3(mat2(c, -s, s, c) * (viewMatrix * vec4(uSunDir, 0.0)).xy, (viewMatrix * vec4(uSunDir, 0.0)).z);
        vUp = y; vHot = idle ? 0.3 : exp(-y / 34.0);
        vA = k >= 1.0 ? 0.0 : (idle ? 0.15 : 0.46) * smoothstep(0.0, 0.05, k) * (1.0 - smoothstep(0.30, 1.0, k)) * b.w * unveiled(p) * smoothstep(3.0, 40.0, vFar);
        gl_Position = vA < 0.008 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir, uSun, uSky, uBounce; uniform vec2 uDim;
      varying vec2 vAt; varying float vA, vFar, vSeed, vUp, vHot; varying vec3 vEye, vSun;
      ${OVER_GLSL}${CLEAR_GLSL}
      uniform sampler2D uTorn; uniform float uFar;
      void main() {
        if (vSeed < 0.0) {
          // (One sees it against the sky where the line of sight comes closest to its middle, not where it meets this flat piece.)
          float dist = length(vEye), near = vUp * vUp / (vUp * vUp + vAt.x * vAt.x), r = vAt.x * sqrt(near), y = cameraPosition.y + (vAt.y - cameraPosition.y) * near;
          vec4 torn = texture2D(uTorn, vec2(r / 5200.0, 0.37));
          float up = 1.0 - max(abs(r), ${(VOLCANO.rim * 1.04).toFixed(1)}) / ${VOLCANO.reach.toFixed(1)}, top = 66.0 + ${VOLCANO.high.toFixed(1)} * up * up * (0.35 + 0.65 * up) * (1.0 + 0.07 * (torn.y - 0.5)) + 16.0 * (torn.z - 0.5);
          // It comes in as the ground goes, a little before it: or the hills in front of it, that have faded already, would stand there white. And far down its sides it thins out into the air.
          float on = free(uFar * 0.76 * vFar / dist, uFar * 0.15 * vFar / dist), a = smoothstep(86.0, 260.0, top) * smoothstep(-0.0012, 0.0012, (top - y) / dist) * on * on * (3.0 - 2.0 * on) * vA * pow(clear(cameraPosition.y, y, dist * near).g, 1.25);
          if (up <= 0.0 || a < 0.004) discard;
          // Which way its side is turned there: a gentle slope, so the light on it changes only a little.
          float from = ${VOLCANO.reach.toFixed(1)} * (1.0 - pow(clamp((y - 66.0) / ${VOLCANO.high.toFixed(1)}, 0.0, 1.0), 0.42)), aside = clamp(r / max(from, 1.0), -1.0, 1.0);
          float lit = max(dot(normalize(vec3(0.34 * aside, 1.0, 0.34 * sqrt(1.0 - aside * aside))), vSun), 0.0) * (0.85 + 0.6 * (texture2D(uTorn, vec2(aside * 0.8, 0.11 + y / 9000.0)).z - 0.5));
          gl_FragColor = vec4(film(vec3(0.072, 0.066, 0.063) * (uSun * uDim.x * lit + uSky * uDim.y * 0.55)) * a, a);
          return;
        }
        // (Many of them lie over each other, each as large as the picture may be: so one look at a ready pattern each, and none where there is nothing of them.)
        float r = length(vAt);
        if (r > 0.99) discard;
        vec4 torn = texture2D(uTorn, vAt * 0.21 + vSeed * vec2(9.1, 5.3));
        float cloud = clamp(0.5 + 2.4 * (torn.y * 0.55 + torn.z * 0.45 - 0.5), 0.0, 1.0);
        float a = smoothstep(1.0, 0.25, r + (cloud - 0.5) * 1.25) * smoothstep(1.0, 0.75, r) * vA;
        if (a < 0.004) discard;
        a *= free(vFar, 9.0);
        // White where the sun meets it, grey on the other side, dark with ash at the foot; and lit from below by what glows there.
        vec3 round_ = vec3(vAt, sqrt(max(0.0, 1.0 - min(1.0, r * r))));
        float side = clamp(0.5 + 0.55 * dot(normalize(round_ + 0.001), vSun) + 0.5 * (cloud - 0.5), 0.05, 1.3), ahead = max(dot(-vEye, uSunDir), 0.0);
        vec3 tint = mix(vec3(0.42, 0.39, 0.37), vec3(0.93, 0.93, 0.92), smoothstep(6.0, 90.0, vUp + 60.0 * (cloud - 0.5)));
        vec3 light = tint * (uSun * uDim.x * (0.10 + 0.34 * side + 0.45 * pow(ahead, 6.0)) + uSky * uDim.y * (0.36 + 0.14 * vAt.y)) + vec3(1.7, 0.42, 0.05) * vHot * (0.35 + 0.65 * cloud);
        gl_FragColor = vec4(film(light) * a, a);
      }`,
  });
  const mesh = new Mesh(geometry, material), slots: { of: Vent | null; y: number; on: number }[] = Array.from({ length: MANY }, () => ({ of: null, y: 0, on: 0 }));
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false; geometry.instanceCount = MANY * PUFFS + PLUME + 1;
  let looked = Infinity, last = 0, wanted: Vent[] = [];
  const vents: Vents = {
    mesh, nearest: null,
    update(x, z, origin, t, dim) {
      const dt = Math.min(0.1, Math.max(0, t - last)); last = t;
      if (Math.abs(t - looked) > 0.5) {
        looked = t;
        wanted = ventsNear(x, z, SEEN).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, MANY);
        // Each keeps its place while it is shown.
        for (const s of slots) if (s.of && !wanted.includes(s.of) && !wanted.some((w) => w.x === s.of!.x && w.z === s.of!.z)) { if (s.on <= 0.02) s.of = null; }
        for (const w of wanted) if (!slots.some((s) => s.of && s.of.x === w.x && s.of.z === w.z)) { const s = slots.find((q) => !q.of); if (s) { s.of = w; s.y = height(w.x, w.z) + 14; s.on = 0; } }
      }
      const first = wanted[0];
      vents.nearest = first ? { vent: first, far: Math.hypot(first.x - x, first.z - z) } : null;
      let any = false;
      slots.forEach((s, i) => {
        if (!s.of) { breath[i].w = 0; return; }
        const there = wanted.some((w) => w.x === s.of!.x && w.z === s.of!.z), far = Math.hypot(s.of.x - x, s.of.z - z);
        s.on = Math.min(1, Math.max(0, s.on + (there ? dt : -dt) / 1.5));
        at[i].set(s.of.x - origin.x, s.y, s.of.z - origin.z, s.of.r);
        breath[i].set(breathOf(s.of, t), s.of.period, s.of.up, s.on * Math.min(1, Math.max(0, (SEEN - far) / 1500)));
        any ||= breath[i].w > 0.004;
      });
      const away = Math.hypot(VOLCANO.x - x, VOLCANO.z - z);
      at[MANY].set(VOLCANO.x - origin.x, 610, VOLCANO.z - origin.z, VOLCANO.rim * 0.42);
      breath[MANY].set(t / LASTS % 1, 0, 0, Math.min(1, Math.max(0, (FAR - away) / 6000)));
      mesh.visible = any || breath[MANY].w > 0.004;
      (material.uniforms.uDim.value as Vector2).set(dim.sun, dim.sky);
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
  return vents;
}
