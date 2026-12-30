// The white birds of the coast, some hundred to a colony: they sail to and fro in the wind that rises at the cliffs, or round a stack,
// sit along the edge, most of them at night, and rise when an aircraft comes too close. One draw for the nearest three colonies;
// each bird knows by itself where it is.
import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import { APART, coloniesNear, LINE, ROUND, type Colony } from "../world/colonies";
import type { Light } from "./api";

/** Colonies at once, birds in each, and from how far they are seen (m). */
const MANY = 3, BIRDS = 110, SEEN = 2400;

export interface Birds {
  mesh: Mesh;
  /** How many of them: 1 on fast devices, less on slow ones. */
  amount: number;
  /** `x, y, z`: the aircraft in the world, `speed` in m/s; `t` in seconds, `hour` of the day. */
  update(x: number, y: number, z: number, speed: number, origin: { x: number; z: number }, t: number, hour: number, dim: { sun: number; sky: number }): void;
  dispose(): void;
}
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How many are in the air at an hour. */
export const aloft = (hour: number): number => 0.06 + 0.70 * smooth(5.2, 6.8, hour) * (1 - smooth(18.3, 19.6, hour));

/** Other birds than those of the coast, drawn by the same shader: where they live, how many there are of them, and how much of the light they give back. */
export interface Flock { near(x: number, z: number, reach: number): Colony[]; many: number; pale: number }
export function createBirds(light: Light, flock: Flock = { near: coloniesNear, many: BIRDS, pale: 1 }): Birds {
  const geometry = new InstancedBufferGeometry(), seeds = new Float32Array(MANY * flock.many * 4);
  let dice = 11;
  const roll = (): number => (dice = (dice * 48271) % 2147483647) / 2147483647;
  // (Only by the sea do some of them fish, low over the water: see `way`.)
  for (let i = 0; i < MANY * flock.many; i++) { let a = roll(), b = roll(); while (flock.pale < 1 && (a * 53.7 + b * 17.1) % 1 > 0.8) { a = roll(); b = roll(); } seeds.set([a, b, roll(), i % MANY], i * 4); }
  // Beak, body and tail, and two wings of two pieces each: across, up, along (towards the tail).
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([
    0, 0, -0.62, 0.13, 0, -0.12, -0.13, 0, -0.12, 0, 0, 0.42, 0.15, 0, 0.70, -0.15, 0, 0.70, 0, 0.10, -0.12,
    0.08, 0, -0.26, 0.74, 0, -0.40, 0.08, 0, 0.12, 0.72, 0, -0.08, 1.55, 0, 0.02,
    -0.08, 0, -0.26, -0.74, 0, -0.40, -0.08, 0, 0.12, -0.72, 0, -0.08, -1.55, 0, 0.02,
  ]), 3));
  geometry.setIndex([0, 1, 6, 0, 6, 2, 1, 3, 6, 2, 6, 3, 1, 3, 2, 3, 4, 5, 7, 8, 9, 8, 10, 9, 8, 11, 10, 12, 14, 13, 13, 14, 15, 13, 15, 16]);
  geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4));
  const line = Array.from({ length: MANY * LINE }, () => new Vector4()), out = Array.from({ length: MANY * LINE }, () => new Vector2(1, 0)), sits = Array.from({ length: MANY * LINE }, () => new Vector3()), colony = Array.from({ length: MANY }, () => new Vector4());
  const uniforms = {
    uT: { value: 0 }, uLine: { value: line }, uOut: { value: out }, uSits: { value: sits }, uColony: { value: colony }, uCraft: { value: new Vector4() }, uAloft: { value: 1 },
    uSun: { value: light.sun }, uSky: { value: light.sky }, uBounce: { value: light.bounce }, uDim: { value: new Vector2(1, 1) },
  };
  const material = new ShaderMaterial({
    side: DoubleSide, uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      uniform float uT, uAloft; uniform vec4 uLine[${MANY * LINE}], uColony[${MANY}], uCraft; uniform vec2 uOut[${MANY * LINE}]; uniform vec3 uSits[${MANY * LINE}]; // uColony: how much of it is there, whether it is a ring; uCraft: the aircraft, and how much it frightens
      varying float vFar, vAcross, vTop;
      // A place by the edge: so many points along the line, so many metres out from it, so high over the edge.
      vec3 by(int k, float s, float off, float up) {
        float i = clamp(floor(s), 0.0, ${(LINE - 2).toFixed(1)}), f = clamp(s - i, 0.0, 1.0); int n = k * ${LINE} + int(i);
        vec4 p = mix(uLine[n], uLine[n + 1], f); vec2 o = mix(uOut[n], uOut[n + 1], f);
        return vec3(p.x + o.x * off, p.y + up, p.z + o.y * off);
      }
      vec3 way(int k, bool ring, float a, vec4 d) {
        // Along a cliff in long flat eights, always turning into the wind; round a stack in circles. Some fish low over the water, farther out.
        bool low = d.w > 0.84;
        float wide = low ? 60.0 + 90.0 * d.z : 6.0 + 34.0 * d.z, up = low ? 0.0 : 3.0 + 46.0 * d.y * d.y + 5.0 * sin(a * 1.7 + d.x * 30.0);
        vec3 p = ring ? by(k, fract(a / 6.2832) * ${(LINE - 1).toFixed(1)}, wide + 9.0 * sin(a * 2.0 + d.y * 20.0), up) : by(k, ${((LINE - 1) / 2).toFixed(1)} + (1.2 + 2.6 * d.x) * sin(a), wide * (0.45 + 0.55 * sin(2.0 * a)), up);
        if (low) p.y = 7.0 + 9.0 * d.y + 4.0 * sin(a * 3.0);
        return p;
      }
      void main() {
        int k = int(aSeed.w + 0.5); vec4 c = uColony[k];
        vec4 d = vec4(aSeed.xyz, fract(aSeed.x * 53.7 + aSeed.y * 17.1)); bool ring = c.y > 0.5, sits = fract(aSeed.z * 91.7) > uAloft;
        float pace = (8.5 + 4.0 * d.y) / (ring ? 125.0 : ${APART.toFixed(1)} * (1.2 + 2.6 * d.x) * 0.8), a = d.z * 6.2832 + uT * pace * (ring && d.w > 0.42 ? -1.0 : 1.0);
        vec3 at = way(k, ring, a, d), next = way(k, ring, a + 0.05 * sign(pace) * (ring && d.w > 0.42 ? -1.0 : 1.0), d), ahead = next - at;
        if (sits) { // (Close together, some here and some there.)
          int n = k * ${LINE} + int(d.x * ${(LINE - 0.01).toFixed(2)}); at = uSits[n] + vec3(cos(d.w * 40.0), 0.0, sin(d.w * 40.0)) * ${ROUND.toFixed(1)} * d.y; at.y += 0.3; ahead = vec3(sin(d.z * 40.0), 0.0, cos(d.z * 40.0)); }
        // Too close, and they rise and make room.
        vec3 off = at - uCraft.xyz; float fear = uCraft.w * exp(-dot(off, off) / 13000.0);
        at += (normalize(off + vec3(0.01)) * vec3(1.0, 0.25, 1.0) + vec3(0.0, 0.55, 0.0)) * 55.0 * fear;
        float open = sits ? smoothstep(0.02, 0.12, fear) : 1.0;
        vec3 z = -normalize(vec3(ahead.x, 0.0, ahead.z) + 1e-5), x = vec3(-z.z, 0.0, z.x);
        // Mostly they sail; now and then a few beats.
        float beat = open * max(smoothstep(0.80, 0.97, sin(uT * 0.5 + d.x * 50.0)), smoothstep(0.04, 0.25, fear)) * sin(uT * (10.0 + 3.0 * d.y) + d.z * 9.0);
        vec3 p = position; float w = abs(p.x);
        // (Whoever sits has the wings folded along the body.)
        if (w > 0.2) { p.x *= mix(0.12, 1.0, open); p.z = mix(0.25 + 0.3 * w, p.z, open); p.y += w * w * (0.10 + 0.40 * beat) * open + (1.0 - open) * 0.12; }
        float lean = open * (ring ? (d.w > 0.42 ? -0.35 : 0.35) : 0.45 * cos(2.0 * a)), cl = cos(lean), sl = sin(lean);
        p.xy = mat2(cl, sl, -sl, cl) * p.xy;
        // (A wing is a hand thick: some hundred metres off nothing would be left of it between the pixels. So they grow with the distance and stay the specks one knows.)
        float far = distance(at, cameraPosition), size = 1.1 * (1.0 + min(far, 1500.0) / 330.0) * c.x * smoothstep(${SEEN.toFixed(1)}, ${(SEEN - 500).toFixed(1)}, far);
        vec4 mv = viewMatrix * vec4(at + (x * p.x + vec3(0.0, p.y, 0.0) + z * p.z) * size, 1.0);
        vFar = length(mv.xyz); vAcross = position.x; vTop = 1.0 - 0.35 * step(0.2, w);
        gl_Position = size < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uSky, uBounce; uniform vec2 uDim; varying float vFar, vAcross, vTop;
      void main() {
        // White, the wings grey above, their tips black.
        float w = abs(vAcross); vec3 white = mix(vec3(0.80, 0.80, 0.79), vec3(0.05), smoothstep(1.12, 1.26, w)) * mix(1.0, 0.72, smoothstep(0.15, 0.5, w));
        vec3 light = uSky * uDim.y * (0.55 + 0.25 * vTop) + uBounce * uDim.y * 0.35 + uSun * uDim.x * 0.48;
        gl_FragColor = vec4(mix(uSky * 0.5 + uSun * 0.08, white * light, exp(-vFar / 4200.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geometry, material); mesh.frustumCulled = false; mesh.visible = false;
  const slots: { of: Colony | null; on: number }[] = colony.map(() => ({ of: null, on: 0 }));
  let looked = -Infinity, last = 0, wanted: Colony[] = [], lastX = Infinity, lastZ = 0;
  const birds: Birds = {
    mesh, amount: 1,
    update(x, y, z, speed, origin, t, hour, dim) {
      const dt = Math.min(0.1, Math.max(0, t - last)), leapt = Math.hypot(x - lastX, z - lastZ) > 400; last = t; lastX = x; lastZ = z;
      if (leapt || Math.abs(t - looked) > 0.7) { looked = t; wanted = flock.near(x, z, SEEN).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, MANY); }
      // Each keeps its place while it is shown, and fades before another takes it.
      for (const s of slots) if (s.of && !wanted.includes(s.of)) { s.on = leapt ? 0 : Math.max(0, s.on - dt / 1.5); if (!s.on) s.of = null; }
      for (const w of wanted) if (!slots.some((s) => s.of === w)) { const s = slots.find((q) => !q.of); if (s) { s.of = w; s.on = leapt ? 1 : 0; } }
      let any = false;
      slots.forEach((s, k) => {
        if (s.of && wanted.includes(s.of)) s.on = Math.min(1, s.on + dt / 1.5);
        colony[k].set(s.of ? s.on : 0, s.of?.round ? 1 : 0, 0, 0); any ||= s.on > 0;
        s.of?.line.forEach((p, n) => { line[k * LINE + n].set(p.x - origin.x, p.top, p.z - origin.z, 0); sits[k * LINE + n].set(p.sits.x - origin.x, p.sits.y, p.sits.z - origin.z); out[k * LINE + n].set(p.nx, p.nz); });
      });
      mesh.visible = any; geometry.instanceCount = Math.round(flock.many * birds.amount) * MANY;
      uniforms.uT.value = t % 7200; uniforms.uAloft.value = aloft(hour); uniforms.uDim.value.set(dim.sun * flock.pale, dim.sky * flock.pale);
      uniforms.uCraft.value.set(x - origin.x, y, z - origin.z, Math.min(1, 0.25 + speed / 40));
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
  return birds;
}
