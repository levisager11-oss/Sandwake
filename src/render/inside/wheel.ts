// Draws the bucket wheel over the well (inside/dunes/wheel.ts): the wheel, the one with the handles, the chain of buckets, the water that runs down the trough, and what lies in the basin afterwards.
import { BufferAttribute, BufferGeometry, Color, CustomBlending, GLSL3, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, type IUniform } from "three";
import { WHEEL } from "../../inside/dunes/hall";
import { BUCKETS, bucket, greatWheel, handWheel, ROUND, shell, type Wheel } from "../../inside/dunes/wheel";
import type { Shown } from "./part";
import { FLOW_FRAGMENT, FLOW_VERTEX } from "./room.glsl";

/** The way of the water: over the lip of a tipping bucket into the trough, down it, and into the basin. */
const WAY: readonly (readonly [number, number])[] = [[2.72, -1.42], [2.42, -1.66], [1.97, -1.74], [1.90, -1.90], [1.62, -2.95], [1.335, -4.02], [1.22, -4.20], [0.90, -4.32], [0.37, -4.38]];
export interface WheelShown { show(w: Wheel): void }
export function* showWheel(hall: Shown): Generator<boolean, WheelShown> {
  const great = hall.moving(greatWheel()); yield false; const hand = hall.moving(handWheel()); yield false; const chain = hall.moving(bucket(), BUCKETS); yield false; const found = hall.moving(shell()); yield false; const m = new Matrix4(), axle = new Matrix4().makeTranslation(0, WHEEL.y, 0), at: number[] = [], flow: number[] = [], index: number[] = [];
  // A ribbon a little narrower than the trough, a hand's breadth over its floor.
  let long = 0; WAY.forEach(([y, z], i) => { if (i) long += Math.hypot(y - WAY[i - 1][0], z - WAY[i - 1][1]); const wide = i < 3 ? 0.17 : i > 6 ? 0.10 : 0.14; for (const e of [-1, 0, 1]) { at.push(e * wide, y + (i > 2 && i < 7 ? 0.035 : 0), z); flow.push(long, e / 2 + 0.5); } if (i) { const o = i * 3; for (const k of [0, 1]) index.push(o + k, o + k + 1, o + k - 3, o + k + 1, o + k - 2, o + k - 3); } });
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("aFlow", new BufferAttribute(new Float32Array(flow), 2)); g.setIndex(index); const runs: IUniform = { value: 0 }, lit: IUniform = { value: new Color() }, probe = new Float32Array(12);
  const water = new Mesh(g, new RawShaderMaterial({ name: "flow", glslVersion: GLSL3, uniforms: { ...hall.uniforms, uRuns: runs, uLit: lit }, vertexShader: "precision highp float; uniform mat4 viewMatrix, projectionMatrix, uRoom; in vec3 position;\n" + FLOW_VERTEX, fragmentShader: FLOW_FRAGMENT, side: 2, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })); hall.hang(water, 1.5);
  found.put(m.makeRotationY(0.7).setPosition(0.12, 0.30, -4.30), [0.12, 0.6, -4.3]);
  return {
    show(w) {
      m.makeRotationX(-w.turn).premultiply(axle); great.put(m, [0, 1.6, 2.0]); hand.put(m, [WHEEL.hand + 0.9, WHEEL.y, 0]);
      const list = chain.each!, step = ROUND / BUCKETS; for (let k = 0; k < BUCKETS; k++) list.setX(k, k * step + w.turn * WHEEL.r); list.needsUpdate = true; m.identity(); chain.put(m, [0, 1.2, 2.2]);
      runs.value = w.runs; water.visible = w.runs > 0.02; if (water.visible) { hall.probe(0, 1.4, -3, probe); (lit.value as Color).setRGB(probe[0] + probe[6], probe[1] + probe[7], probe[2] + probe[8]).multiplyScalar(1.5); } found.mesh.visible = w.brought > 0;
    },
  };
}
