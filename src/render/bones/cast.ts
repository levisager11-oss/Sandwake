// The shadows of the bones: all of them as the sun or the moon sees them, a picture of nothing but distances, drawn anew whenever the light has moved a little. The sand has long known how to look into such a picture (scatter/sun.ts: that of
// the nearest ruin). There are no ruins here; so near the graveyard the sand is given this one instead, and draws the shadows with its own light and its own grain. The bones look into it as well.
import { BufferGeometry, Camera, CustomBlending, DoubleSide, GLSL3, HalfFloatType, LinearFilter, Matrix4, Mesh, MinEquation, OneFactor, RedFormat, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget, type IUniform, type WebGLRenderer } from "three";
import { HERALD, MIDDLE, type Block } from "../../world/bones-form";
import { YARD } from "../../world/bones";
import type { PerLevel } from "../stage";
import { drawInto, fill } from "../passes";
import { createHallSun, middleOf, NEAR, type HallSun } from "./hall";
import { SIDE, SOFTER } from "./hall.glsl";

/** How wide and how high that picture is, for each level of quality. */
export const WIDE: PerLevel = [768, 1024, 1280, 1280, 3072], TALL: PerLevel = [384, 512, 600, 600, 1408];
/** Whoever stands or flies low between them sees only the shadows within so far of them, so much finer (m). Half the height of what is there, and how high its middle lies; and that middle for the one on the crest. */
const CLOSE = 150, HALF = 26, LEVEL = 62, CREST = 130;
/** The sand looks for edges as if the picture were so much narrower than it is, and what throws a shadow so much farther off: so they come out at least as soft as one texel of it is wide. */
const SOFT = 1.45, DEEPER = 5;

export interface Cast {
  /** Before the picture is drawn: whoever looks from `eye` (in the scene). `strength`: how much of the shadows is seen, 0 to 1; at 0 the sand has its ruins back. */
  update(solid: BufferGeometry | null, lamp: Vector3, eye: { x: number; y: number; z: number }, origin: { x: number; z: number }, ground: number, strength: number, /** The oldest skull, and what lies in its hall. */ skull?: Block, ear?: Vector3): void;
  /** Just before anything is drawn with it: hands it to the sand. */
  hand(): void;
  setSize(wide: number, tall: number): void;
  /** How often it has been drawn. */
  readonly drawn: number;
  own: Record<string, IUniform>;
  dispose(): void;
}
/** `sand`: the sand's own uniforms. */
export function createCast(renderer: WebGLRenderer | null, sand: Record<string, IUniform>): Cast {
  const view = new Matrix4(), size = new Vector3(1, 1, 1), near = new Vector4(), part = new Vector2(1, 0), ball = new Matrix4(), tile = new Vector2(), lies = new Vector4(9, 9, 9, 1);
  const own: Record<string, IUniform> = { uRuinMap: { value: null }, uRuinSun: { value: view }, uRuinReal: { value: size }, uRuinPart: { value: part }, uOwnSun: { value: 0 }, uHall: { value: ball }, uHallEar: { value: lies }, uHallPart: { value: tile } };
  const material = new ShaderMaterial({
    name: "bones' shadow", glslVersion: GLSL3, side: DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MinEquation, blendSrc: OneFactor, blendDst: OneFactor, uniforms: { uView: { value: new Matrix4() } },
    vertexShader: "uniform mat4 uView; out float vFar; void main() { vec4 q = uView * vec4(position, 1.0); vFar = q.z * 0.5 + 0.5; gl_Position = vec4(q.xy, 0.0, 1.0); }", fragmentShader: "in float vFar; out vec4 oOut; void main() { oOut = vec4(vFar, 0.0, 0.0, 1.0); }",
  });
  const empty = fill("out vec4 oOut; void main() { oOut = vec4(1.0); }", {}), scene = new Scene(), camera = new Camera(), mesh = new Mesh(new BufferGeometry(), material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.add(mesh); scene.matrixWorldAutoUpdate = false;
  let wide = WIDE[2], tall = TALL[2], target: WebGLRenderTarget | null = null, drawn = 0, key = "", away = 0, hall: HallSun | null = null, fresh = true;
  const X = new Vector3(), Y = new Vector3(), Z = new Vector3(), UP = new Vector3(0, 1, 0), at = new Vector3(), last = new Vector3(), lit = new Vector3(), inYard = material.uniforms.uView.value as Matrix4, moved = new Matrix4(), heart = new Vector3();
  /** The sand has nothing of it any more. */
  const back = (): void => { if (!sand.uHallPart) return; (sand.uRuinPart.value as Vector2).set(1, 0); (sand.uHallPart.value as Vector2).set(0, 0); };
  return {
    own, get drawn() { return drawn; },
    update(solid, lamp, eye, origin, ground, strength, skull, ear) {
      if (!renderer || !solid || strength <= 0 || lamp.y < 0.02) { own.uOwnSun.value = 0; near.w = 0; tile.set(0, 0); back(); return; }
      const mx = MIDDLE.x - origin.x, mz = MIDDLE.z - origin.z, ex = eye.x - mx, ez = eye.z - mz, off = away = Math.hypot(ex, ez), high = eye.y - ground, crest = Math.hypot(ex - HERALD.x, ez - HERALD.z);
      // As narrow as it can be. (In whole steps, so that it does not crawl with every metre one goes.)
      // (Up on the crest only that one's.)
      const up = crest < 260, in_ = Math.min(1, Math.max(0, (YARD + 60 - off) / 90)) * Math.min(1, Math.max(0, (55 - high) / 40)), step = Math.round((1 - in_) * 6), r = up ? CLOSE : CLOSE + (YARD - CLOSE) * step / 6, room = Math.max(0, YARD - r * 0.8), k = Math.min(1, room / Math.max(1, off)), q = r / 5, cx = up ? HERALD.x * 0.86 : Math.round(ex * k / q) * q, cz = up ? HERALD.z * 0.86 : Math.round(ez * k / q) * q, middle = up ? CREST : LEVEL, half = up ? 80 : HALF;
      const now = r + "," + cx + "," + cz + "," + wide;
      if (now !== key || last.angleTo(lamp) > 0.0007 || drawn === 0) {
        key = now; last.copy(lamp); Z.copy(lamp); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X);
        const flat = Math.hypot(Z.x, Z.z), hx = r, hy = r * Z.y + half * flat + 2, hz = r * flat + half * Z.y + 90; at.set(cx, middle, cz); size.set(2 * hx, 2 * hy, 2 * hz);
        inYard.set(X.x / hx, X.y / hx, X.z / hx, -X.dot(at) / hx, Y.x / hy, Y.y / hy, Y.z / hy, -Y.dot(at) / hy, -Z.x / hz, -Z.y / hz, -Z.z / hz, Z.dot(at) / hz, 0, 0, 0, 1);
        target ??= new WebGLRenderTarget(wide, tall + SIDE, { type: HalfFloatType, format: RedFormat, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
        mesh.geometry = solid;
        const was = renderer.getRenderTarget(), clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
        target.viewport.set(0, SIDE, wide, tall); target.scissor.copy(target.viewport); drawInto(renderer, target, empty); renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(target); renderer.render(scene, camera);
        renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadows; renderer.setRenderTarget(was); own.uRuinMap.value = target.texture; drawn++; target.viewport.set(0, 0, wide, tall + SIDE); target.scissor.copy(target.viewport); part.set(tall / (tall + SIDE), SIDE / (tall + SIDE));
      }
      // The hall of the oldest skull has a picture of its own, below that one, as long as somebody is near it.
      if (skull && ear) {
        heart.copy(middleOf(skull)); const by = Math.hypot(heart.x - ex, heart.y - eye.y, heart.z - ez) < NEAR;
        if (by && (tile.x === 0 || fresh || lit.angleTo(lamp) > 0.0007)) { hall ??= createHallSun(renderer); hall.draw(solid, skull, ear, lamp, target!); lit.copy(lamp); lies.copy(hall.ear); fresh = false; }
        if (by) { tile.set(SIDE / wide, SIDE / (tall + SIDE)); ball.multiplyMatrices(hall!.ball, moved.makeTranslation(-mx, 0, -mz)); } else tile.set(0, 0);
      }
      view.multiplyMatrices(inYard, moved.makeTranslation(-mx, 0, -mz)); own.uOwnSun.value = strength;
      near.set(at.x + mx, at.z + mz, r + 60 / Math.max(0.12, lamp.y) * 0.5, strength);
    },
    hand() {
      // (Farther off a ruin that somebody stands before has it back. Whether there is one the stones have just said, before the picture.)
      back(); if (near.w <= 0 || away > 1100 && (sand.uRuinNear.value as Vector4).w > 0) return;
      sand.uRuinMap.value = own.uRuinMap.value; (sand.uRuinSun.value as Matrix4).copy(view); (sand.uRuinNear.value as Vector4).copy(near); (sand.uRuinSize.value as Vector3).set(size.x / SOFT, size.y / SOFT / part.x, size.z * DEEPER);
      (sand.uRuinPart.value as Vector2).copy(part); (sand.uHall.value as Matrix4).copy(ball); (sand.uHallEar.value as Vector4).copy(lies); (sand.uHallPart.value as Vector2).copy(tile);
    },
    setSize(w, h) { if (w === wide && h === tall) return; wide = w; tall = h; target?.dispose(); target = null; key = ""; fresh = true; },
    dispose() { target?.dispose(); hall?.dispose(); material.dispose(); empty.dispose(); back(); },
  };
}
