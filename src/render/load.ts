// The great load as one sees it: the bell, the mast or the carved figure, the ropes on which it hangs, and its shade on the ground. The loads are built by hand
// in src/render/loads and wear what the places wear, so there is no shader of their own. How it moves comes from src/run/load.ts.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Matrix4, Mesh, Vector3, type DataTexture, type IUniform, type ShaderMaterial } from "three";
import { FORMS, type Load, type LoadKind } from "../run/load";
import { duneShade } from "./havens/cast";
import { raiseBell, PIVOT } from "./loads/bell";
import { raiseFigure } from "./loads/figure";
import { raiseMast } from "./loads/mast";
import { createRopes, type Hook } from "./loads/ropes";
import { createShade, type Shade } from "./loads/shade";
import { Shop } from "./loads/shop";
import { Mould } from "./places/mould";

export type { Hook } from "./loads/ropes";
/** From here on the plain form does (m, through an ordinary lens). */
export const PLAIN = 150;
/** How far each reaches from its middle (m). */
export const REACH: Readonly<Record<LoadKind, number>> = { bell: 3, mast: 8.2, figure: 3.6 };

export interface LoadModel {
  readonly group: Group; readonly kind: LoadKind;
  /** It can be shown. */
  readonly ready: boolean;
  /** Builds it, a little at a time: true once it is there. It is shown as soon as that is so. */
  build(ms: number): boolean;
  /**
   * Every picture. `hooks`: where the ropes hold at each aircraft whose model is there. `dress`: the paint of one of them (`textures` of the model), for the ropes.
   * `eye`: the camera, in the world. `wind`: of the air down there (m/s). `ground`: how high it is; for the load on a table, the table. `light`: to the sun or the moon.
   */
  show(o: { load: Load; hooks: readonly Hook[]; dress: readonly DataTexture[] | null; eye: { x: number; y: number; z: number }; lens?: number; origin: { x: number; z: number }; wind: { x: number; z: number }; ground(x: number, z: number): number; light: Vector3; t: number; dt: number }): void;
  /** Where the ring is at which the ropes meet, in the world. */
  readonly ring: Vector3;
  readonly numbers: { near: number; plain: number; ropes: number; points: number; work: number; steps: number };
  /** Only for looking at it: 0 near, 1 plain. */
  only: number | null;
  /** Another one of its kind: no rope has been anywhere yet. */
  clear(): void;
  dispose(): void;
}

/** Both forms of one, in small steps. */
export function* raise(kind: LoadKind, m: Mould): Generator<void, { near: [number, number]; plain: [number, number]; moves: number }> {
  // (Everything lies far over any sand: none has blown against it.)
  m.clear(0, false); m.ground = () => -9;
  let moves = 0; const ends: [number, number][] = [];
  for (const detail of [1, 2] as const) { const from = m.corners, y = new Shop(m, detail); moves = yield* RAISES[kind](y); ends.push([from, m.corners]); yield; }
  return { plain: ends[0], near: ends[1], moves };
}
const RAISES: Record<LoadKind, (y: Shop) => Generator<void, number>> = { bell: raiseBell, mast: raiseMast, figure: raiseFigure };

export function createLoadModel(kind: LoadKind, material: ShaderMaterial, shared: Record<string, IUniform>, past: Record<string, IUniform>, eye: Vector3): LoadModel {
  const group = new Group(), ropes = createRopes(), m = new Mould(16000, 48000), numbers = { near: 0, plain: 0, ropes: ropes.triangles, points: 0, work: 0, steps: 0 }, work = raise(kind, m), at = new Matrix4(), ring = new Vector3(), last = new Float64Array(9);
  let mesh: Mesh<BufferGeometry, ShaderMaterial> | null = null, shade: Shade | null = null, parts: { near: [number, number]; plain: [number, number]; moves: number } | null = null, still: Float32Array | null = null, plain = false, beat = 0, litX = NaN, litZ = NaN; const lit: [number, number] = [-1e4, 1], lay = new Vector3();
  function finish(): void {
    const p = parts!, g = new BufferGeometry(), n = m.points, add = (name: string, a: BufferAttribute): void => { g.setAttribute(name, a); };
    const place = new BufferAttribute(m.at.slice(0, n * 3), 3); if (kind === "bell") place.setUsage(DynamicDrawUsage);
    add("aAt", place); add("aNormal", new BufferAttribute(m.normal.slice(0, n * 4), 4, true)); add("aOn", new BufferAttribute(m.on.slice(0, n * 4), 4)); add("aHow", new BufferAttribute(m.how.slice(0, n * 4), 4, true)); g.setIndex(new BufferAttribute(m.index.slice(0, m.corners), 1));
    still = kind === "bell" ? m.at.slice(p.moves * 3, n * 3) : null;
    mesh = new Mesh(g, material); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 0.14; group.add(mesh);
    // Dunes shade it where it hangs, and not only where there is a place: that is told for this one draw, and taken back.
    const u = material.uniforms, none = [0, 0, 0, 0], told = [0, 1, -1e4, 1], names = ["uPastX", "uPastY", "uPastZ", "uPastHow"] as const, kept: unknown[] = [];
    mesh.onBeforeRender = () => { names.forEach((name, k) => { kept[k] = u[name].value; }); told[2] = lit[0]; told[3] = lit[1]; u.uPastX.value = u.uPastY.value = u.uPastZ.value = none; u.uPastHow.value = told; material.uniformsNeedUpdate = true; };
    mesh.onAfterRender = () => { names.forEach((name, k) => { u[name].value = kept[k]; }); material.uniformsNeedUpdate = true; };
    shade = createShade(shared, eye, place.array as Float32Array, g.index!.array as Uint16Array, ...p.plain); group.add(shade.mesh);
    numbers.near = (p.near[1] - p.near[0]) / 3; numbers.plain = (p.plain[1] - p.plain[0]) / 3; numbers.points = n;
  }
  const model: LoadModel = {
    group, kind, ring, numbers, only: null, get ready() { return !!mesh; },
    build(ms) { const until = performance.now() + ms; while (!mesh) { const from = performance.now(), s = work.next(); if (s.done) { parts = s.value; finish(); } numbers.steps = Math.max(numbers.steps, performance.now() - from); if (performance.now() >= until) break; } return !!mesh; },
    show({ load: l, hooks, dress, eye: from, lens = 1, origin, wind, ground, light, t, dt }) {
      const began = performance.now(); group.visible = !!mesh; if (!mesh || !shade || !parts) return;
      // Its ring points along `u`; round that it is turned as its front tells.
      const up = Math.sqrt(Math.max(0.02, 1 - l.ux * l.ux - l.uz * l.uz)), n = Math.hypot(l.ux, up, l.uz), ux = l.ux / n, uy = up / n, uz = l.uz / n, sx = Math.sin(l.turn), cz = -Math.cos(l.turn), d = sx * ux + cz * uz; let fx = sx - ux * d, fy = -uy * d, fz = cz - uz * d; const q = Math.hypot(fx, fy, fz) || 1; fx /= q; fy /= q; fz /= q;
      const rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux, e = at.elements as unknown as number[], big = l.size;
      e[0] = rx * big; e[1] = ry * big; e[2] = rz * big; e[4] = ux * big; e[5] = uy * big; e[6] = uz * big; e[8] = -fx * big; e[9] = -fy * big; e[10] = -fz * big; e[12] = l.x - origin.x; e[13] = l.y; e[14] = l.z - origin.z;
      mesh.matrix.copy(at); mesh.matrixWorldNeedsUpdate = true;
      const high = FORMS[kind].ring * big; ring.set(l.x + ux * high, l.y + uy * high, l.z + uz * high);
      // (The change waits for a clear step either way.)
      const far = Math.hypot(l.x - from.x, l.y - from.y, l.z - from.z) / lens; plain = model.only !== null ? model.only === 1 : far > PLAIN * (plain ? 0.94 : 1.06); const [a, b] = plain ? parts.plain : parts.near; mesh.geometry.setDrawRange(a, b - a);
      if (still && !plain) {
        // The clapper hangs by itself: what turns it, seen from the bell.
        const x = l.cx + l.ux, z = l.cz + l.uz, ox = x * rx + z * rz, oz = -(x * fx + z * fz), h = Math.sqrt(Math.max(0.1, 1 - ox * ox - oz * oz)), place = mesh.geometry.getAttribute("aAt") as BufferAttribute, to = place.array as Float32Array;
        for (let k = 0, o = parts.moves * 3; k < still.length; k += 3, o += 3) { const px = still[k] - PIVOT[0], py = still[k + 1] - PIVOT[1], pz = still[k + 2] - PIVOT[2]; to[o] = PIVOT[0] + px - ox * py; to[o + 1] = PIVOT[1] + py * h + ox * px + oz * pz; to[o + 2] = PIVOT[2] + pz - oz * py; }
        place.clearUpdateRanges(); place.addUpdateRange(parts.moves * 3, still.length); place.needsUpdate = true;
      }
      if (!(Math.hypot(l.x - litX, l.z - litZ) < 6) || lay.distanceToSquared(light) > 1e-5) { litX = l.x; litZ = l.z; lay.copy(light); lit[0] = duneShade(l.x, l.z, light); lit[1] = 0.35 + Math.min(3, Math.abs(lit[0] - duneShade(l.x + 4, l.z, light)) * 0.5); }
      let turned = false; if (++beat % 3 === 0) for (let k = 0, j = 0; k < 11; k++) { if (k % 4 === 3) continue; if (Math.abs(e[k] - last[j]) > (l.rests ? 0.01 : 0.03)) turned = true; j++; }
      if (turned || beat < 3) for (let k = 0, j = 0; k < 11; k++) if (k % 4 !== 3) last[j++] = e[k];
      if (far < 900) shade.show(e, l.x, l.y, l.z, REACH[kind] * big, light, origin, ground, lit, turned || beat < 3); else shade.mesh.visible = false;
      if (dress) { ropes.show(l, hooks, ring, dress, from, origin, wind, ground, t, dt); if (ropes.mesh && !ropes.mesh.parent) group.add(ropes.mesh); }
      numbers.work = performance.now() - began;
    },
    clear() { ropes.clear(); },
    dispose() { group.removeFromParent(); mesh?.geometry.dispose(); shade?.dispose(); ropes.dispose(); },
  };
  return model;
}
