// The bridges of rock, windows and pillars of the canyon as one sees them. Each is cut once, while one is still kilometres away, a little in every picture (model.ts).
// All of them lie in one buffer and are drawn in one go: from near by with the full skin; the farther away, the more its points have glided to where those of the
// coarse one are, and when that takes its place nothing changes in the picture.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Frustum, GLSL3, LOD, Matrix4, Mesh, ShaderMaterial, Sphere, Vector3, Vector4, type IUniform, type Object3D, type PerspectiveCamera } from "three";
import { bridgesNear, lookAhead, type Bridge } from "../../world/bridges";
import { build, PARTS, pointsOf, ROOM, type Model, type Points } from "./model";
import { hung } from "./shade";
import { FRAGMENT, vertex } from "./stone.glsl";
import { along, HALF, MOON, SUN } from "./sun";

/** Full skins that are kept on the graphics card at once, and coarse ones. */
const FULL = 4, COARSE = 26, SLOTS = FULL + COARSE;
/** Between these distances the full skin glides into the coarse one, and from here on one sees them at all (m). */
const GLIDE = [900, 1450] as const, SEEN = 6500;
/** So far ahead they are looked for and built, behind the loading screen only so far (m), and how long that may take in one picture (ms). */
const AHEAD = 5200, FIRST = 2600, BUDGET = 1.4;
/** What was not ready in time glides from the coarse skin into the full one over so many seconds, and out of the ground over so many. */
const LATE = 2.5;

/** One of them: the slots its two skins have (-1: none), and since when. */
interface One { bridge: Bridge; model: Model; ball: Sphere; slot: number; near: number; since: number; there: number }

export interface Bridges {
  readonly group: Object3D;
  /** Numbers for looking inside. Read only. */
  readonly numbers: { triangles: number; built: number; waiting: number; build: number; worst: number };
  update(x: number, z: number, origin: { x: number; z: number }, dt: number): void;
  /** Builds what is near behind the loading screen. */
  warm(x: number, z: number): Promise<void>;
  dispose(): void;
}
/** Looks at the camera just before the picture is drawn: Three.js asks every LOD object to do so. */
class Watcher extends LOD {
  constructor(private readonly look: (camera: PerspectiveCamera) => void) { super(); this.autoUpdate = true; this.matrixAutoUpdate = false; }
  override update(camera: never): void { this.look(camera as PerspectiveCamera); }
}
const smooth = (t: number): number => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

/** `shared`: what the ground's own shaders know of the light, the air and the textures of the land. */
export function createBridges(shared: Record<string, IUniform>): Bridges {
  const POINTS = FULL * ROOM.points + COARSE * ROOM.few, geometry = new BufferGeometry(), index = new BufferAttribute(new Uint16Array(FULL * ROOM.corners + COARSE * ROOM.less), 1), slots = new BufferAttribute(new Uint8Array(POINTS), 1);
  const buffers = PARTS.map(([name, size], k) => { const a = new BufferAttribute(pointsOf(k, POINTS), size, k > 1); geometry.setAttribute(name, a); return a; }), firstOf = (slot: number): number => slot < FULL ? slot * ROOM.points : FULL * ROOM.points + (slot - FULL) * ROOM.few;
  for (let s = 0; s < SLOTS; s++) (slots.array as Uint8Array).fill(s, firstOf(s), firstOf(s) + (s < FULL ? ROOM.points : ROOM.few));
  index.setUsage(DynamicDrawUsage); geometry.setAttribute("aSlot", slots); geometry.setIndex(index); geometry.setDrawRange(0, 0);
  const at = Array.from({ length: SLOTS }, () => new Vector4()), path = new Vector3(), material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: vertex(SLOTS), fragmentShader: FRAGMENT, uniforms: { ...shared, uAt: { value: at }, uPath: { value: path } } }), mesh = new Mesh(geometry, material);
  material.name = "bridges"; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = -1; // (they hide much of what lies behind them)
  const group = new Watcher(look); group.add(mesh);

  const known = new Map<Bridge, One>(), origin = { x: 0, z: 0 }, free = { full: Array.from({ length: FULL }, (_, i) => i), few: Array.from({ length: COARSE }, (_, i) => FULL + i) }, numbers = { triangles: 0, built: 0, waiting: 0, build: 0, worst: 0 };
  let px = 0, pz = 0, beat = 0, lived = 0, shown = "", warming = false, work: { of: Bridge; run: Generator<undefined, Model> } | null = null;
  const far = (b: Bridge): number => Math.hypot(b.x - px, b.z - pz);
  /** Puts a skin into its slot. */
  const fill = (slot: number, skin: readonly Points[]): void => buffers.forEach((a, k) => { const from = firstOf(slot) * a.itemSize; a.array.set(skin[k], from); a.addUpdateRange(from, skin[k].length); a.needsUpdate = true; });
  /** Who has a slot: the nearest a full one, and all in sight a coarse one. */
  function sort(): void {
    const list = [...known.values()].sort((a, b) => far(a.bridge) - far(b.bridge));
    list.forEach((o, i) => {
      const d = far(o.bridge);
      if (o.near >= 0 && (i >= FULL || d > GLIDE[1] * 1.25)) { free.full.push(o.near); o.near = -1; }
      if (o.slot >= 0 && (i >= COARSE || d > SEEN * 1.1)) { free.few.push(o.slot); o.slot = -1; }
      if (d > SEEN * 1.3) { known.delete(o.bridge); hung.drop(o.bridge); }
    });
    // (A full skin is some hundred kilobytes: no more than one in a picture.)
    let sent = warming ? -9 : 0;
    list.forEach((o, i) => {
      const d = far(o.bridge);
      if (o.slot < 0 && i < COARSE && d < SEEN && free.few.length) fill(o.slot = free.few.pop()!, o.model.coarse);
      if (o.near < 0 && i < FULL && d < GLIDE[1] * 1.15 && free.full.length && sent++ < 1) { fill(o.near = free.full.pop()!, o.model.full); o.since = warming ? -1e3 : lived; }
    });
  }
  /** Goes on with what is missing until a time (ms). True when nothing is. */
  function go(until: number, reach: number): boolean {
    for (;;) {
      if (!work) {
        const wanted = bridgesNear(px, pz, reach, true).filter((b) => !known.has(b)); numbers.waiting = wanted.length;
        if (!wanted.length) return true;
        work = { of: wanted[0], run: build(wanted[0]) };
      }
      const r = work.run.next();
      if (r.done) {
        const b = work.of, { form } = b, u = (form.u0 + form.u1) / 2, v = (form.v0 + form.v1) / 2;
        known.set(b, { bridge: b, model: r.value, ball: new Sphere(new Vector3(b.x - b.az * u + b.ax * v, (form.y0 + form.y1) / 2, b.z + b.ax * u + b.az * v), Math.hypot(form.u1 - form.u0, form.y1 - form.y0, form.v1 - form.v0) / 2), slot: -1, near: -1, since: 0, there: warming ? -1e3 : lived });
        hung.add(b, r.value.beads); work = null; numbers.built++; sort(); if (!warming) return false;
      }
      if (performance.now() >= until) return false;
    }
  }
  const view = new Frustum(), m = new Matrix4(), eye = new Vector3(), ball = new Sphere();
  /** Chooses what is drawn for this picture. */
  function look(camera: PerspectiveCamera): void {
    eye.setFromMatrixPosition(camera.matrixWorld); view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const sun = shared.uSun.value as Vector3, moon = shared.uMoon.value as Vector3, lamp = shared.uLamp.value as Vector3; path.set(along(SUN, sun, HALF.sun), along(MOON, moon, HALF.moon), lamp.dot(sun) > lamp.dot(moon) ? 0 : 1);
    let list = "", n = 0; const draw: [Uint16Array, number][] = [];
    for (const o of known.values()) {
      if (o.slot < 0 && o.near < 0) continue;
      ball.center.set(o.ball.center.x - origin.x, o.ball.center.y, o.ball.center.z - origin.z); ball.radius = o.ball.radius * 1.1; if (!view.intersectsSphere(ball)) continue;
      const x = o.bridge.x - origin.x, z = o.bridge.z - origin.z, d = Math.hypot(x - eye.x, z - eye.z), k = Math.max(smooth((d - GLIDE[0]) / (GLIDE[1] - GLIDE[0])), 1 - smooth((lived - o.since) / LATE));
      const slot = o.near >= 0 && (k < 1 || o.slot < 0) ? o.near : o.slot; if (slot < 0) continue;
      at[slot].set(x, 0, z, k); list += slot + "," + o.bridge.i + "," + o.bridge.j + ";"; draw.push([slot < FULL ? o.model.faces : o.model.sparse, firstOf(slot)]);
    }
    for (const [from] of draw) n += from.length;
    if (list !== shown) {
      shown = list; let c = 0; const to = index.array as Uint16Array; for (const [from, first] of draw) for (let i = 0; i < from.length; i++) to[c++] = from[i] + first;
      index.clearUpdateRanges(); if (n) { index.addUpdateRange(0, n); index.needsUpdate = true; } geometry.setDrawRange(0, n);
    }
    numbers.triangles = n / 3; mesh.visible = n > 0;
  }

  return {
    group, numbers,
    update(x, z, o, dt) {
      const began = performance.now(); px = x; pz = z; origin.x = o.x; origin.z = o.z; lived += dt;
      // (Which of them there are is found by the way, and does not wait for those that are being built.)
      if (!lookAhead(x, z, AHEAD, 0.4) && !work && beat % 3) { /* the next picture */ } else go(began + BUDGET, AHEAD);
      if (beat++ % 15 === 0) sort();
      numbers.build = performance.now() - began; numbers.worst = Math.max(numbers.worst * 0.995, numbers.build);
    },
    async warm(x, z) {
      px = x; pz = z; warming = true;
      while (!lookAhead(x, z, FIRST, 12) || !go(performance.now() + 12, FIRST)) await new Promise((r) => setTimeout(r, 0));
      sort(); warming = false;
    },
    dispose() { geometry.dispose(); material.dispose(); hung.clear(); group.removeFromParent(); },
  };
}
