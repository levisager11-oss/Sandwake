// Friends who are guests in the same house as oneself, up to three (a place for each seat of the group, one's own stays empty). Their figures are those of the desert (render/pilot): the same body, cut only once, the same way of walking; only the light is that of the room, and their shade lies on its floor.
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DataTexture, DynamicDrawUsage, FloatType, GLSL3, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NearestFilter, OneMinusSrcAlphaFactor, RGBAFormat, ShaderMaterial, ZeroFactor, type IUniform, type Texture, type Vector3 } from "three";
import { TURN_GLSL } from "../sure.glsl";
import { MOST, newOne, step, tell, type One, type PilotPose } from "../pilot";
import type { Body } from "../pilot/body";
import { HELD } from "../pilot/deeds";
import { EACH, HAND, HEAD, NECK, PELVIS, WIDTH } from "../pilot/form";
import { aside } from "./aside";
import { AT_FLOOR, AT_HIPS, AT_SHONE, AT_SOME, ROW, visitorFragment, visitorShadeFragment, visitorShadeVertex, visitorVertex } from "./visitors.glsl";

/** Somebody as they are to be seen: everything in the space of the house. */
export interface Visiting { pose: PilotPose; /** Of the scarf. */ colour: number }
export interface VisitorsOptions {
  /** What the figures on the sand are made of: it is there once, for both. */
  body: Body; sheet: Texture;
  /** Where the sun reaches in this house, and what that asks for (see `FolkOptions`). */
  sunlit: string; uniforms: Record<string, IUniform>;
}
export interface Visitors {
  readonly group: Group;
  /** Once a picture: everybody at the place of their seat, null: not here, or not to be seen. `light`: the probe of a place; `floor`: how high it is there. */
  show(all: readonly (Visiting | null)[], light: (x: number, y: number, z: number, out: Float32Array) => void, floor: (x: number, z: number, y: number) => number, eye: Vector3, t: number, dt: number, way?: Vector3): void;
  /** Where the top of somebody's head is; false: nobody is there. */
  headOf(n: number, out: { x: number; y: number; z: number }): boolean; /** Where something is that they hold before their breast, and which way they face. */ heldOf(n: number, out: { x: number; y: number; z: number; yaw: number }): boolean; /** Their left hand, in which they carry a lamp. */ handOf(n: number, out: { x: number; y: number; z: number }): boolean;
  readonly numbers: { calls: number; work: number }; dispose(): void;
}
/** From here on (m) the plainer form does. */
const PLAIN = 14;

export function createVisitors(o: VisitorsOptions): Visitors {
  const group = new Group(), ones = Array.from({ length: MOST }, (_, n) => newOne(n)), data = new Float32Array(ROW * MOST * 4), one = new Float32Array(WIDTH * 4), told = new DataTexture(data, ROW, MOST, RGBAFormat, FloatType), numbers = { calls: 0, work: 0 }; told.minFilter = told.magFilter = NearestFilter; told.generateMipmaps = false; told.needsUpdate = true;
  const own: Record<string, IUniform> = { ...o.uniforms, uTold: { value: told }, uSheet: { value: o.sheet } }, sunlit = TURN_GLSL + o.sunlit;
  const dressed = new ShaderMaterial({ name: "visitors", glslVersion: GLSL3, uniforms: own, vertexShader: visitorVertex(sunlit), fragmentShader: visitorFragment(sunlit), side: 2 }), laid = new ShaderMaterial({ name: "visitors' shade", glslVersion: GLSL3, uniforms: own, vertexShader: visitorShadeVertex, fragmentShader: visitorShadeFragment(sunlit), side: 2, depthWrite: false, transparent: true, blending: CustomBlending, blendSrc: ZeroFactor, blendDst: OneMinusSrcAlphaFactor });
  const add = (g: BufferGeometry, m: ShaderMaterial, order: number): Mesh => { const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order; group.add(mesh); return mesh; };
  /* (Drawn once unseen with nobody in it: so all of it is ready when somebody comes in.) */ const rows: InstancedBufferAttribute[] = [], forms = [0, 1].map((f) => { const g = new InstancedBufferGeometry(); g.index = o.body.geometry.index; for (const name of Object.keys(o.body.geometry.attributes)) g.setAttribute(name, o.body.geometry.attributes[name]); g.setDrawRange(o.body.forms[f].from, o.body.forms[f].count); const a = new InstancedBufferAttribute(new Float32Array(MOST), 1); a.setUsage(DynamicDrawUsage); g.setAttribute("aRow", a); g.instanceCount = 0; rows.push(a); return add(g, dressed, 0.5); });
  const flat = new BufferGeometry(), corners: number[] = [], whose: number[] = [], order: number[] = []; for (let n = 0, v = 0; n < MOST; n++) for (const seat of [0, 1]) { for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corners.push(x, z); whose.push(n, seat); } order.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; }
  const lies = new BufferAttribute(new Uint16Array(order), 1); lies.setUsage(DynamicDrawUsage); flat.setAttribute("aCorner", new BufferAttribute(new Float32Array(corners), 2)); flat.setAttribute("aWhose", new BufferAttribute(new Float32Array(whose), 2)); flat.setIndex(lies); flat.setDrawRange(0, 0); const shades = add(flat, laid, 0.4);
  const dye = new Color(), low = new Float32Array(12), high = new Float32Array(12), asked = Array.from({ length: MOST }, () => [1e9, 0, 0]), round = Array.from({ length: MOST }, () => new Float32Array(8).fill(3));
  /** How far the floor goes on round somebody: their shade must not hang in the air over an edge, or lie inside of a stair. */
  function around(n: number, x: number, z: number, y: number, floor: (x: number, z: number, y: number) => number): void {
    const a = asked[n]; if (Math.abs(x - a[0]) + Math.abs(z - a[1]) + Math.abs(y - a[2]) < 0.06) return; a[0] = x; a[1] = z; a[2] = y;
    for (let i = 0; i < 8; i++) { const w = i / 4 * Math.PI, c = Math.cos(w), s = Math.sin(w); let far = 0.18; for (const r of [0.3, 0.55, 0.85]) { if (Math.abs(floor(x + c * r, z + s * r, y + 0.3) - y) > 0.05) break; far = r === 0.85 ? 3 : r; } round[n][i] = far; }
  }
  const place = (q: One, joint: number, up: number, out: { x: number; y: number; z: number }): void => { const { m, spots } = q.bones, T = q.turn, h = joint * 12, f = (k: number): number => up ? m[h + 3 + k] * up + m[h + 9 + k] : spots[joint * 3 + k], x = f(0), y = f(1), z = f(2); out.x = q.x + T[0] * x + T[3] * y + T[6] * z; out.y = q.y + T[1] * x + T[4] * y + T[7] * z; out.z = q.z + T[2] * x + T[5] * y + T[8] * z; };
  const at = { x: 0, y: 0, z: 0 }, neck = { x: 0, y: 0, z: 0 };
  return {
    group, numbers,
    show(all, light, floor, eye, t, dt, way) {
      const began = performance.now(), counts = [0, 0]; let f = 0; void t;
      for (let n = 0; n < MOST; n++) {
        const q = ones[n], it = all[n] ?? null; if (!it) { q.there = false; q.gait.fresh = true; q.swing.there = false; continue; }
        const { pose: p } = it, under = (x: number, z: number): number => { const y = floor(x, z, p.y + 0.4); return y > -99 ? y : p.y; }; step(q, p, 0, under, dt, true); tell(q, one, 0, 0, 0, dye.set(it.colour), n); const o4 = n * ROW * 4; data.set(one, o4);
        const base = q.aloft ? -(p.seat ?? 0) : 0; place(q, PELVIS, 0, at); place(q, NECK, 0, neck); around(n, at.x, at.z, p.y + base, floor);
        data.set([base, q.aloft ? 0 : base, 0, 0], o4 + AT_SOME * 4); data.set([0, 0, at.x - p.x, at.z - p.z], o4 + AT_HIPS * 4); data.set(round[n], o4 + AT_FLOOR * 4);
        light(p.x + (at.x - p.x) * 0.6, p.y + base + 0.30, p.z + (at.z - p.z) * 0.6, low); light(at.x, neck.y - 0.10, at.z, high); for (let k = 0; k < 4; k++) for (let c = 0; c < 3; c++) { data[o4 + (AT_SHONE + k) * 4 + c] = low[k * 3 + c]; data[o4 + (AT_SHONE + 4 + k) * 4 + c] = high[k * 3 + c]; }
        // (They live on where one does not look, but nobody has to draw them.)
        if (way && aside(p.x - eye.x, p.z - eye.z, way, 1.6)) continue; const far = Math.hypot(p.x - eye.x, p.y + 1 - eye.y, p.z - eye.z); q.form = far > PLAIN * (q.form ? 0.94 : 1.06) ? 1 : 0; rows[q.form].setX(counts[q.form]++, n); for (let k = 0; k < 12; k++) lies.array[f++] = order[n * 12 + k];
      }
      told.needsUpdate = true; numbers.calls = f ? 1 : 0; forms.forEach((m, k) => { (m.geometry as InstancedBufferGeometry).instanceCount = counts[k]; m.visible = counts[k] > 0; if (counts[k]) { rows[k].needsUpdate = true; numbers.calls++; } }); flat.setDrawRange(0, f); lies.needsUpdate = f > 0; shades.visible = f > 0; numbers.work += (performance.now() - began - numbers.work) * 0.05;
    },
    headOf(n, out) { if (!ones[n]?.there) return false; place(ones[n], HEAD, 1.78, out); return true; }, heldOf(n, out) { const o = ones[n]; if (!o?.there) return false; const T = o.turn; out.x = o.x + T[6] * HELD.z; out.y = o.y + HELD.y; out.z = o.z + T[8] * HELD.z; out.yaw = o.yaw; return true; }, handOf(n, out) { if (!ones[n]?.there) return false; place(ones[n], HAND + EACH, 0, out); return true; },
    /* (Their body is also that of the pilots on the sand: it stays on the graphics card.) */ dispose() { for (const { geometry: g } of forms) { for (const name of Object.keys(o.body.geometry.attributes)) g.deleteAttribute(name); g.index = null; g.dispose(); } flat.dispose(); dressed.dispose(); laid.dispose(); told.dispose(); group.removeFromParent(); },
  };
}
