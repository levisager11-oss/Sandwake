// The whale as one sees it: made ready a little at a time while one flies, and only where there is one; then bent every picture along the line it swims, leaps and lies in (world/whale-body.ts).
import { Group, GLSL3, Mesh, ShaderMaterial, Vector4, Vector3, type BufferGeometry, type DataTexture, type IUniform } from "three";
import type { Swell } from "../../world/swell";
import { APART, BILLOWS, DROPS, frameAt, KNOTS, LIFTS, newFrame, type Body } from "../../world/whale-body";
import { CORNER, HINGE, SKULL } from "../../world/whale-form";
import type { LandscapeStage } from "../stage";
import { build } from "./build";
import { paintHide, paintPores } from "./skin";
import { FRAGMENT, VERTEX } from "./whale.glsl";

export interface WhaleModel {
  /** In the scene. */ readonly group: Group;
  /** It can be shown. */ readonly ready: boolean;
  /** Works for about `ms` on making it ready; true once it is. */ prepare(ms: number): boolean;
  setLevel(level: number): void;
  /** One picture. `rests`: how much sand lies on its back; `ground`: how high the sand lies at a place in the world. */
  show(b: Body, s: Swell, o: { t: number; dt: number; rests: number; ground(x: number, z: number): number }): void;
  hide(): void; dispose(): void;
  readonly numbers: { triangles: number; points: number; steps: number; longest: number; bytes: number };
}
const { cos, sin, sqrt } = Math;

export function createWhaleModel(stage: LandscapeStage, sand: Record<string, IUniform>, level0: number): WhaleModel {
  const group = new Group(), knots = Array.from({ length: KNOTS }, () => new Vector4()), over = Array.from({ length: KNOTS }, () => new Vector4(0, 1, 0, 0)), skull = [new Vector3(), new Vector3(), new Vector3()], blocks = Array.from({ length: 12 }, () => new Vector4());
  const own: Record<string, IUniform> = { uKnot: { value: knots }, uOver: { value: over }, uSkull: { value: skull }, uMouth: { value: new Vector4() }, uFins: { value: [new Vector4(), new Vector4()] }, uFluke: { value: [0, 0] }, uHide: { value: null }, uPores: { value: null }, uFlow: { value: new Vector4(1, 0, 0, 0) }, uGaze: { value: new Vector4() }, uBlock: { value: blocks }, uRoll: { value: 0 }, uFine: { value: 1 } };
  const material = new ShaderMaterial({ name: "whale", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...sand, ...own } });
  let level = level0, body: Mesh<BufferGeometry, ShaderMaterial> | null = null, work: Generator<undefined, void> | null = null, ready = false, ran = 0; const skins: DataTexture[] = [], f = newFrame(), numbers = { triangles: 0, points: 0, steps: 0, longest: 0, bytes: 0 };
  function* make(): Generator<undefined, void> {
    if (!skins.length) { const sharp = Math.min(8, stage.renderer.capabilities.getMaxAnisotropy()); skins.push(yield* paintPores(sharp)); own.uPores.value = skins[0]; skins.push(yield* paintHide(sharp)); own.uHide.value = skins[1]; }
    const g = yield* build(level); yield; const mesh = body = new Mesh(g, material); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.renderOrder = -1.5; group.add(mesh); numbers.triangles = g.index!.count / 3; numbers.points = g.attributes.position.count; numbers.bytes = 4 * 4 / 3 * (512 * 512 + 1024 * 512) + Object.values(g.attributes).reduce((n, a) => n + a.array.byteLength, 0) + g.index!.array.byteLength;
    void stage.early(group, false, true).then(() => { if (body === mesh) ready = true; });
  }
  /** A rounded lump that keeps the sun off whatever is behind it: where its middle is, along the nose, aside and up; and how far it reaches there. */
  const lump = (k: number, x: number, y: number, z: number, w: readonly number[], u: readonly number[], a: readonly number[], rw: number, ra: number, ru: number): void => { blocks[k * 4].set(x, y, z, 0); blocks[k * 4 + 1].set(w[0] / rw, w[1] / rw, w[2] / rw, 0); blocks[k * 4 + 2].set(a[0] / ra, a[1] / ra, a[2] / ra, 0); blocks[k * 4 + 3].set(u[0] / ru, u[1] / ru, u[2] / ru, 0); };
  const model: WhaleModel = {
    group, numbers, get ready() { return ready; },
    prepare(ms) {
      if (ready) return true; if (!work && !body) work = make(); if (!work) return false;
      const until = performance.now() + ms; do { const from = performance.now(), r = work.next(), took = performance.now() - from; numbers.steps++; if (took > numbers.longest) numbers.longest = took; if (r.done) { work = null; break; } } while (performance.now() < until); return false;
    },
    setLevel(next) { if (next === level) return; level = next; own.uFine.value = level > 0 ? 1 : 0; work = null; ready = false; if (body) { group.remove(body); body.geometry.dispose(); body = null; } },
    show(b, _s, { t, dt, rests, ground }) {
      if (!body || !ready || !b.there) { model.hide(); return; } void t; const { origin } = stage, k0 = b.skull; ran += dt * 10;
      for (let k = 0; k < KNOTS; k++) { const i = k * 3, x = b.at[i], y = b.at[i + 1], z = b.at[i + 2]; knots[k].set(x - origin.x, y, z - origin.z, k % 4 === 0 ? stage.lit(x, Math.max(y, ground(x, z)) + 5, z) : 0); over[k].set(b.over[i], b.over[i + 1], b.over[i + 2], ground(x, z)); }
      for (let k = 0; k < KNOTS; k++) { const a = Math.floor(k / 4) * 4, c = Math.min(KNOTS - 1, a + 4); if (k !== a) knots[k].w = knots[a].w + (knots[c].w - knots[a].w) * (k - a) / 4; }
      skull[0].set(k0.x - origin.x, k0.y, k0.z - origin.z); skull[1].set(k0.wx, k0.wy, k0.wz); skull[2].set(k0.ux, k0.uy, k0.uz);
      const down = DROPS * b.gape, lift = LIFTS * b.gape; own.uMouth.value.set(down, lift, BILLOWS * b.pouch, 0.5 * sin(t * 1.7) * b.gape); b.fins.forEach((q, k) => own.uFins.value[k].set(q.sweep, q.raise, q.twist, 0.5 * q.raise)); own.uFluke.value[0] = b.fluke; own.uFluke.value[1] = b.lags; own.uGaze.value.set(b.eye, b.looks.x, b.looks.y, rests);
      // What stands before the sun: its upper jaw, its lower jaw, its trunk.
      frameAt(b, 13, f); const w = [f.wx, f.wy, f.wz], u = [f.ux, f.uy, f.uz], a = [f.ax, f.ay, f.az], hx = f.x - f.wx * (HINGE - 13) + f.ux * CORNER, hy = f.y - f.wy * (HINGE - 13) + f.uy * CORNER, hz = f.z - f.wz * (HINGE - 13) + f.uz * CORNER;
      const jaw = (k: number, turn: number, up: number, rw: number, ra: number, ru: number): void => { const c = cos(turn), e = sin(turn), W = w.map((v, i) => v * c + u[i] * e), U = u.map((v, i) => v * c - w[i] * e); lump(k, hx - origin.x + W[0] * 14 + U[0] * up, hy + W[1] * 14 + U[1] * up, hz - origin.z + W[2] * 14 + U[2] * up, W, U, a, rw, ra, ru); };
      jaw(0, lift, 3.0, 14.5, 7.4, 2.1); jaw(1, -down, -4.2, 15, 8.6, 3.2); frameAt(b, 44, f); lump(2, f.x - origin.x, f.y, f.z - origin.z, [f.wx, f.wy, f.wz], [f.ux, f.uy, f.uz], [f.ax, f.ay, f.az], 34, 9.4, 8.2);
      // Down, along its skin: towards its tail where its nose points up, and to both sides from where its highest line is.
      own.uFlow.value.set(f.wy, sqrt(Math.max(0, 1 - f.wy * f.wy)), ran, b.sheds); own.uRoll.value = -Math.atan2(f.ay, f.uy); body.visible = true; void SKULL; void APART;
    },
    hide() { if (body) body.visible = false; },
    dispose() { body?.geometry.dispose(); material.dispose(); for (const s of skins) s.dispose(); group.removeFromParent(); },
  };
  return model;
}
