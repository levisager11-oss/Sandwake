// The whale as one sees it: made ready a little at a time while one flies, and only where there is one; then bent every picture along the line it swims, leaps and lies in (world/whale-body.ts).
import { Group, GLSL3, Mesh, ShaderMaterial, Vector4, Vector3, type BufferGeometry, type DataTexture, type IUniform } from "three";
import type { Mind } from "../../run/whale";
import { APART, BILLOWS, DROPS, frameAt, KNOTS, LIFTS, newFrame, type Body } from "../../world/whale-body";
import { CORNER, FIN, FLUKE, HINGE, thickAt, wideAt } from "../../world/whale-form";
import type { LandscapeStage } from "../stage";
import { left, swellUniforms } from "../sand";
import { createAct } from "./act";
import { createBillows } from "./billows";
import { build } from "./build";
import { createGaze } from "./gaze";
import { createPours } from "./pours";
import { ballOf } from "./shade.glsl";
import { paintHide, paintPores } from "./skin";
import { FRAGMENT, VERTEX } from "./whale.glsl";

export interface WhaleModel {
  /** In the scene; and what floats before everything (see over.ts). */ readonly group: Group; readonly over: Group;
  /** It can be shown. */ readonly ready: boolean;
  /** Works for about `ms` on making it ready; true once it is. */ prepare(ms: number): boolean;
  setLevel(level: number): void;
  /** One picture. `rests`: how much sand lies on its back; `ground`: how high the sand lies at a place in the world. */
  show(m: Mind, b: Body, o: { t: number; dt: number; rests?: number; ground(x: number, z: number): number }): void;
  /** Dust and falling sand go on by themselves, also when the whale is gone. */ goOn(t: number, dt: number): void;
  /** It blows: a fountain of sand. */ fountain(x: number, y: number, z: number, hard: number, t: number): void;
  /** Sand flies past whoever is that near, and against their glass: `f`, how fast they go; `much`, 0 to 1. */ hail(f: { x: number; y: number; z: number; vx: number; vy: number; vz: number }, much: number, dt: number): void;
  hide(): void; dispose(): void;
  readonly numbers: { triangles: number; points: number; steps: number; longest: number; bytes: number };
}
const { cos, sin, sqrt } = Math;
/** Which of the rods is where in their list: four that lie side by side in each ball (see shade.glsl.ts). The head with its jaw, the breast with the fins, the belly, the tail with its fluke. */
const AT = [0, 1, 2, 4, 5, 8, 9, 10, 11, 12, 13, 14, 3, 6, 7, 15];

export function createWhaleModel(stage: LandscapeStage, sand: Record<string, IUniform>, level0: number): WhaleModel {
  const group = new Group(), knots = Array.from({ length: KNOTS }, () => new Vector4()), over = Array.from({ length: KNOTS }, () => new Vector4(0, 1, 0, 0)), skull = [new Vector3(), new Vector3(), new Vector3()], blocks = Array.from({ length: 12 }, () => new Vector4());
  const own: Record<string, IUniform> = { uKnot: { value: knots }, uOver: { value: over }, uSkull: { value: skull }, uMouth: { value: new Vector4() }, uFins: { value: [new Vector4(), new Vector4()] }, uFluke: { value: [0, 0] }, uHide: { value: null }, uPores: { value: null }, uFlow: { value: new Vector4(1, 0, 0, 0) }, uGaze: { value: new Vector4() }, uBlock: { value: blocks }, uRoll: { value: 0 }, uFine: { value: 1 } };
  const material = new ShaderMaterial({ name: "whale", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...sand, ...own } });
  const pours = createPours(sand, level0), dust = createBillows(stage.light, stage.uniforms.uSoot as IUniform, level0), act = createAct(dust, pours), floats = new Group(), gaze = createGaze(), watcher = { x: 0, y: 0, z: 0 }; group.add(pours.mesh); floats.add(dust.mesh);
  let level = level0, body: Mesh<BufferGeometry, ShaderMaterial> | null = null, work: Generator<undefined, void> | null = null, ready = false, ran = 0, soil: (x: number, z: number) => number = () => 0; const skins: DataTexture[] = [], f = newFrame(), numbers = { triangles: 0, points: 0, steps: 0, longest: 0, bytes: 0 };
  function* make(): Generator<undefined, void> {
    if (!skins.length) { const sharp = Math.min(8, stage.renderer.capabilities.getMaxAnisotropy()); skins.push(yield* paintPores(sharp)); own.uPores.value = skins[0]; skins.push(yield* paintHide(sharp)); own.uHide.value = skins[1]; }
    const g = yield* build(level); yield; const mesh = body = new Mesh(g, material); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.renderOrder = -1.5; group.add(mesh); numbers.triangles = g.index!.count / 3; numbers.points = g.attributes.position.count; numbers.bytes = 4 * 4 / 3 * (512 * 512 + 1024 * 512) + Object.values(g.attributes).reduce((n, a) => n + a.array.byteLength, 0) + g.index!.array.byteLength;
    void stage.early(group, false, true).then(() => { if (body === mesh) ready = true; });
  }
  /** A rounded lump that keeps the sun off whatever is behind it: where its middle is, along the nose, aside and up; and how far it reaches there. */
  const lump = (k: number, x: number, y: number, z: number, w: readonly number[], u: readonly number[], a: readonly number[], rw: number, ra: number, ru: number): void => { blocks[k * 4].set(x, y, z, 0); blocks[k * 4 + 1].set(w[0] / rw, w[1] / rw, w[2] / rw, 0); blocks[k * 4 + 2].set(a[0] / ra, a[1] / ra, a[2] / ra, 0); blocks[k * 4 + 3].set(u[0] / ru, u[1] / ru, u[2] / ru, 0); };
  const model: WhaleModel = {
    group, over: floats, numbers, get ready() { return ready; },
    prepare(ms) {
      if (ready) return true; if (!work && !body) work = make(); if (!work) return false;
      const until = performance.now() + ms; do { const from = performance.now(), r = work.next(), took = performance.now() - from; numbers.steps++; if (took > numbers.longest) numbers.longest = took; if (r.done) { work = null; break; } } while (performance.now() < until); return false;
    },
    setLevel(next) { if (next === level) return; level = next; pours.setLevel(level); dust.setLevel(level); own.uFine.value = level > 0 ? 1 : 0; work = null; ready = false; if (body) { group.remove(body); body.geometry.dispose(); body = null; } },
    goOn(t) { dust.show(t, stage.origin, stage.dim); }, fountain(x, y, z, hard, t) { act.fountain(x, y, z, hard, t, stage.origin, soil); },
    hail(f, much, dt) { if (ready) act.hail(f, much, dt); },
    show(m, b, { t, dt, rests = m.mood === "sleeps" || m.mood === "wakes" ? 0.9 : 0.5 * b.sheds, ground }) {
      soil = ground; if (ready) { dust.show(t, stage.origin, stage.dim); pours.step(b, t, dt, stage.origin, ground); act.step(m, b, t, dt, stage.origin, ground); }
      if (!body || !ready || !b.there) { model.hide(); return; } const { origin } = stage, k0 = b.skull; ran += dt * 10;
      for (let k = 0; k < KNOTS; k++) { const i = k * 3, x = b.at[i], y = b.at[i + 1], z = b.at[i + 2]; knots[k].set(x - origin.x, y, z - origin.z, k % 4 === 0 ? stage.lit(x, Math.max(y, ground(x, z)) + 5, z) : 0); over[k].set(b.over[i], b.over[i + 1], b.over[i + 2], ground(x, z)); }
      for (let k = 0; k < KNOTS; k++) { const a = Math.floor(k / 4) * 4, c = Math.min(KNOTS - 1, a + 4); if (k !== a) knots[k].w = knots[a].w + (knots[c].w - knots[a].w) * (k - a) / 4; }
      skull[0].set(k0.x - origin.x, k0.y, k0.z - origin.z); skull[1].set(k0.wx, k0.wy, k0.wz); skull[2].set(k0.ux, k0.uy, k0.uz);
      const down = DROPS * b.gape, lift = LIFTS * b.gape; own.uMouth.value.set(down, lift, BILLOWS * b.pouch, 0.5 * sin(t * 1.7) * b.gape); b.fins.forEach((q, k) => own.uFins.value[k].set(q.sweep, q.raise, q.twist, 0.5 * q.raise)); own.uFluke.value[0] = b.fluke; own.uFluke.value[1] = b.lags; const cam = stage.camera.position; watcher.x = cam.x + origin.x; watcher.y = cam.y; watcher.z = cam.z + origin.z; gaze.step(m, b, watcher, dt); own.uGaze.value.set(gaze.lid, gaze.x, gaze.y, rests);
      // What stands before the sun: its upper jaw, its lower jaw, its trunk.
      frameAt(b, 13, f); const w = [f.wx, f.wy, f.wz], u = [f.ux, f.uy, f.uz], a = [f.ax, f.ay, f.az], hx = f.x - f.wx * (HINGE - 13) + f.ux * CORNER, hy = f.y - f.wy * (HINGE - 13) + f.uy * CORNER, hz = f.z - f.wz * (HINGE - 13) + f.uz * CORNER;
      const jaw = (k: number, turn: number, up: number, rw: number, ra: number, ru: number): void => { const c = cos(turn), e = sin(turn), W = w.map((v, i) => v * c + u[i] * e), U = u.map((v, i) => v * c - w[i] * e); lump(k, hx - origin.x + W[0] * 14 + U[0] * up, hy + W[1] * 14 + U[1] * up, hz - origin.z + W[2] * 14 + U[2] * up, W, U, a, rw, ra, ru); };
      jaw(0, lift, 3.0, 14.5, 7.4, 2.1); jaw(1, -down, -4.2, 15, 8.6, 3.2); frameAt(b, 44, f); lump(2, f.x - origin.x, f.y, f.z - origin.z, [f.wx, f.wy, f.wz], [f.ux, f.uy, f.uz], [f.ax, f.ay, f.az], 34, 9.4, 8.2);
      // Down, along its skin: towards its tail where its nose points up, and to both sides from where its highest line is.
      { const steep = Math.max(0, f.wy), round = sqrt(1 - steep * steep), q = round * (0.3 + 0.7 * round), l = Math.hypot(steep, q); own.uFlow.value.set(steep / l, q / l, ran, b.sheds); } own.uRoll.value = -Math.atan2(f.ay, f.uy); body.visible = true;
      // The rods that keep the light off the sand: along its line, the lower jaw, the fins, the fluke.
      const { uRodA: A, uRodB: B, uRodG, uWhaleAt } = swellUniforms, rod = (k: number, ax: number, ay: number, az: number, ra: number, bx: number, by: number, bz: number, rb: number): void => { A.value[k].set(ax, ay, az, ra); B.value[k].set(bx, by, bz, rb); }, thin = 1 - 0.55 * b.gape;
      for (let k = 0; k + 1 < KNOTS; k++) { const p = knots[k], n = knots[k + 1]; rod(AT[k], p.x, p.y, p.z, thickAt(k * APART) * (k < 3 ? thin : 1), n.x, n.y, n.z, thickAt((k + 1) * APART) * (k < 2 ? thin : 1)); }
      { const c = cos(down), e = sin(down), ox = hx - origin.x, oz = hz - origin.z; rod(AT[12], ox, hy, oz, 5.5, ox + (w[0] * c - u[0] * e) * 22, hy + (w[1] * c - u[1] * e) * 22, oz + (w[2] * c - u[2] * e) * 22, 4.2); }
      frameAt(b, FIN.s, f); b.fins.forEach((q, k) => { const side = k ? -1 : 1, back = sin(q.sweep), out = cos(q.sweep), a0 = side * wideAt(FIN.s) * 0.8, l = FIN.long * 0.92, up = q.raise * 1.15, at = (s: number, r: number, h: number): [number, number, number] => [f.x - f.wx * s + f.ax * r + f.ux * h - origin.x, f.y - f.wy * s + f.ay * r + f.uy * h, f.z - f.wz * s + f.az * r + f.uz * h - origin.z]; rod(AT[13 + k], ...at(2, a0, FIN.h), 2.9, ...at(2 + back * cos(up) * l, a0 + side * out * cos(up) * l, FIN.h + sin(up) * l), 1.4); });
      frameAt(b, FLUKE.s + 5, f); rod(AT[15], f.x - f.ax * 14 - origin.x, f.y - f.ay * 14, f.z - f.az * 14 - origin.z, 1.9, f.x + f.ax * 14 - origin.x, f.y + f.ay * 14, f.z + f.az * 14 - origin.z, 1.9);
      const mid = knots[6]; uWhaleAt.value.set(mid.x, mid.y, mid.z, left.rods ? 0 : 72); uRodG.value.forEach((ball, g) => ballOf(A.value, B.value, g, ball));
    },
    hide() { swellUniforms.uWhaleAt.value.w = 0; if (body) body.visible = false; },
    dispose() { body?.geometry.dispose(); material.dispose(); pours.dispose(); dust.dispose(); floats.removeFromParent(); for (const s of skins) s.dispose(); group.removeFromParent(); },
  };
  return model;
}
