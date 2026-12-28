// What works in the ironworks: the great bellows (inside/iron/bellows.ts), driven by a wheel. While somebody turns it the lungs breathe, all fires in the hall burn brighter with every breath, sparks rise from the river, and the slab before the
// hidden room goes up. And the great chain, that hangs under the roof and leads there.
import { Sphere, Vector3, BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, OneFactor, CustomBlending, RawShaderMaterial, type IUniform } from "three";
import { beam, beamAt, BREATHS, crankRod, driveWheel, lung, lungAt, newBellows, slab, turnBellows } from "../../../inside/iron/bellows";
import { BED, FURNACE, LUNGS, RIVER, riverAt, SLAB, THINGS, WHEEL } from "../../../inside/iron/hall";
import { greatLink, LINK } from "../../../inside/iron/chain";
import type { Works } from "../works";
import type { Raises } from "../works";

const SPARK_VERTEX = /* glsl */`precision highp float;
uniform mat4 viewMatrix, projectionMatrix; uniform float uSeconds, uBlow; in vec2 aCorner; in vec4 aFrom, aDice; out vec2 vC; out float vHeat;
void main() {
  // Each lives for a second or two and is born again a little elsewhere; most of them only while the fire is blown.
  float lasts = 1.1 + 1.5 * aDice.x, k = uSeconds / lasts + aDice.y * 7.0, n = floor(k), t = (k - n) * lasts; vec3 d = fract(sin(vec3(n * 12.99 + aDice.y * 78.2, n * 39.35 + aDice.z * 11.1, n * 7.31 + aDice.w * 63.7)) * 4375.85);
  float on = step(aDice.w, aFrom.w + (0.98 - aFrom.w) * uBlow * uBlow); vec3 v = vec3((d.x - 0.5) * 1.5, 1.3 + 2.6 * d.y * d.y + 1.6 * uBlow, (d.z - 0.5) * 1.5), p = aFrom.xyz + vec3(d.z - 0.5, 0.0, d.x - 0.5) * vec3(0.7, 0.0, 0.7);
  // (They fly up, are held back by the air, and drift with the smoke.)
  float s = (1.0 - exp(-1.7 * t)) / 1.7; vec3 at = p + v * s + vec3(0.22 * sin(t * 5.0 + aDice.y * 40.0), -0.55 * t * t * 0.4 + 0.25 * t, 0.22 * cos(t * 4.3 + aDice.z * 40.0)) * min(1.0, t), go = v * exp(-1.7 * t) + vec3(0.0, -0.2 * t, 0.0); vHeat = on * (1.0 - t / lasts) * smoothstep(0.0, 0.05, t); vC = aCorner;
  vec4 q = viewMatrix * vec4(at, 1.0); vec2 w = (viewMatrix * vec4(go, 0.0)).xy; float l = length(w); w = l > 0.05 ? w / l : vec2(0.0, 1.0); float r = (0.006 + 0.006 * aDice.x) * (1.0 + 0.045 * -q.z); q.xy += (w * aCorner.y * (r + 0.016 * l) + vec2(w.y, -w.x) * aCorner.x * r) * step(0.001, vHeat); gl_Position = projectionMatrix * q;
}`;
const SPARK_FRAGMENT = /* glsl */`precision highp float; in vec2 vC; in float vHeat; out vec4 o; void main() { float d = max(0.0, 1.0 - dot(vC, vC)); o = vec4(vec3(1.0, 0.16 + 0.55 * vHeat, 0.02 + 0.25 * vHeat * vHeat) * d * vHeat * 7.0, 0.0); }`;

export const ironWorks: Raises = function* (inside, house) {
  const hall = inside.part(0)!, m = new Matrix4(), turn = new Matrix4(), b = newBellows(house.opened), one = hall.uniforms.uFlare as IUniform;
  const lungs = hall.moving(lung(), 2); yield false; const over = hall.moving(beam()); yield false; const rod = hall.moving(crankRod()); yield false; const wheel = hall.moving(driveWheel()); yield false; const door = hall.moving(slab(), 1); yield false; const chain = hall.moving(greatLink(), LINK.many); yield false;
  const list = chain.each!; for (let k = 0; k < LINK.many; k++) list.setXYZ(k, (k + 0.5) / LINK.many, k % 2, 3); list.needsUpdate = true; chain.put(m.identity(), [0, 9, -3]);
  // Whoever turns their back on them need not have them drawn. (What the shader puts in its place says itself how far it reaches: middle and radius.)
  for (const [q, x, y, z, r] of [[lungs, LUNGS.mid, 3.2, LUNGS.z, 4.6], [over], [rod], [wheel], [door, SLAB.x, 5, -17.7, 6.2], [chain, 0, 10.2, -6.2, 14]] as const) { if (r) q.mesh.geometry.boundingSphere = new Sphere(new Vector3(x, y, z), r); q.mesh.frustumCulled = true; }
  // Where sparks come from: the hole of the furnace, both falls, the river itself, the ladle; and how many of them fly by themselves.
  const N = 260, from = new Float32Array(N * 4), dice = new Float32Array(N * 4); let s = 7; const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < N; k++) { const q = rnd(), z = q < 0.34 ? FURNACE.front + 0.2 : q < 0.62 ? RIVER.fall + 0.25 : q < 0.90 ? RIVER.fall + (BED.z1 - 1 - RIVER.fall) * rnd() : THINGS.mast[1] - 0.15, x = q < 0.90 ? riverAt(Math.max(RIVER.fall, Math.min(RIVER.end, z))) : THINGS.mast[0] + 2.55; from.set([x + (rnd() - 0.5) * 0.4, q < 0.34 ? 1.35 : q < 0.90 ? RIVER.low + 0.05 : 2.35, z, q < 0.34 ? 0.30 : q < 0.62 ? 0.42 : q < 0.90 ? 0.03 : 0.10], k * 4); dice.set([rnd(), rnd(), rnd(), rnd()], k * 4); }
  const g = new InstancedBufferGeometry(); g.setAttribute("aCorner", new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute("aFrom", new InstancedBufferAttribute(from, 4)); g.setAttribute("aDice", new InstancedBufferAttribute(dice, 4)); g.instanceCount = N;
  const blow: IUniform = { value: 0 }, sparks = new Mesh(g, new RawShaderMaterial({ name: "sparks", glslVersion: GLSL3, uniforms: { uSeconds: hall.uniforms.uSeconds, uBlow: blow }, vertexShader: SPARK_VERTEX, fragmentShader: SPARK_FRAGMENT, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor })); hall.hang(sparks, 4); yield false;
  const works: Works = {
    says: "turnIt", get much() { return b.open >= 1 ? 1 : Math.min(1, (b.breaths + (b.turn / Math.PI + 0.5) % 1) / BREATHS); }, get runs() { return b.blow; },
    step(held, dt, hears) { const what = turnBellows(b, held, dt); house.opened = b.open; if (what === "breath") hears("breath", LUNGS.mid, 2.4, LUNGS.z, 1); if (what === "opens") hears("clank", SLAB.x, 1.5, -17.5, 1); },
    show() {
      const { beam: a, pin, rod: lean } = beamAt(b.turn), each = lungs.each!; for (const k of [0, 1] as const) each.setXYZ(k, LUNGS.x[k], lungAt(k, a), 1); each.needsUpdate = true; lungs.put(m.identity(), [LUNGS.mid, 2.2, LUNGS.z + 1.6]);
      over.put(turn.makeRotationZ(a).setPosition(LUNGS.mid, LUNGS.beam, LUNGS.z), [LUNGS.mid, 6.4, LUNGS.z + 1]); rod.put(turn.makeRotationZ(-lean * -1).setPosition(pin[0], pin[1], LUNGS.front), [WHEEL.x, 3.6, WHEEL.z + 0.6]); wheel.put(turn.makeRotationZ(-b.turn).setPosition(WHEEL.x, WHEEL.y, WHEEL.z), [WHEEL.x, 1.6, WHEEL.z + 0.8]);
      door.each!.setXYZ(0, SLAB.x, b.open * (SLAB.high + 0.06), 2); door.each!.needsUpdate = true; door.put(m.identity(), [SLAB.x, 1.9, -16.9]);
      blow.value = b.blow; one.value = 1 + 1.7 * b.blow;
    },
  };
  return works;
};
