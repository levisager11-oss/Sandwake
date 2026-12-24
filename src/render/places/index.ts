// What lies in the desert for whoever climbs out, as one sees it. The two nearest places are there at once; each is put
// together out of sight, a little in every picture, long before one can make it out.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Frustum, LOD, Matrix4, Mesh, Sphere, Vector3, type IUniform, type Object3D, type PerspectiveCamera, type Texture } from "three";
import { height } from "../../world/dunes";
import { heading as headingOf, LAYOUTS, out } from "../../world/couriers";
import { lookAhead, placesNear, reachOf, type Find, type FindKind, type Heap, type Place, type PlaceKind } from "../../world/places";
import { drifted } from "../../world/rocks";
import { createSkins, type Skins } from "../rocks/skins";
import { createFinds } from "./finds";
import { Mould, POINTS, type Parts } from "./mould";
import { createPast, type Caster } from "./past";
import { raise } from "./raise";
import { puppetOf } from "./puppet";
import { createPaint, SHEETS } from "./sheets";
import { createStuff } from "./stuff";
import { at, within } from "./things";

export interface PlacesModel {
  group: Object3D;
  /** The places that are there now, the nearest first, whether they are finished or not. */
  readonly near: readonly Place[];
  /** Their blown sand. (The ground finds it by itself, see blockers.ts; this is for pages that want to look at it.) */
  readonly mounds: readonly (readonly Heap[])[];
  /** Every picture. Shows what is near, builds what is coming. */
  update(x: number, z: number, y: number, origin: { x: number; z: number }, t: number, dt: number): void;
  /** It is gone from where it lay. */
  take(find: Find): void;
  /** One of them on its own, as large as life, round its middle: for the hands. */
  createFind(kind: FindKind): { group: Object3D };
  setLevel(level: number): void;
  /** Builds and paints what is near behind the loading screen, and gets everything else ready. */
  warm(x: number, z: number): Promise<void>;
  readonly numbers: { triangles: number; calls: number; build: number; worst: number; waiting: boolean };
  dispose(): void;
}
export interface PlacesOptions { level?: number; /** The skins of the rocks, if somebody has them already; otherwise they are painted once more. */ skins?: Texture }

/** What only whoever stands before a place or in it sees: one more draw. */
export interface Inside {
  mesh: Mesh;
  /** Every picture. `p`: the nearest place, if it is of this kind; `far`: how far away it is; `zero`: height of its mesh's own zero. `again`: the shadows have to be worked out anew. */
  show(p: Place | null, far: number, zero: number, caster: Caster | null, again: () => void, light: Vector3, origin: { x: number; z: number }, t: number, dt: number): void;
  dispose(): void;
}
/** How each kind of place is put together: one line for each. */
interface Drawn {
  /** In small steps. `zero`: height in the world of the mesh's own zero. */
  raise(m: Mould, p: Place, zero: number): Generator<void, Parts>;
  /** Upright ovals close to which hardly any sky is seen (see `Caster`). */
  close?(p: Place): Caster["close"];
  inside?(shared: Record<string, IUniform>, past: Record<string, IUniform>, eye: Vector3, skins: Texture): Inside;
}
const KINDS: Partial<Record<PlaceKind, Drawn>> = {
  courier: { raise, close: (p) => LAYOUTS[p.layout].solids.map(([sx, sz, way, long, wide]) => { const a = out(p, sx, sz); return { x: a.x - p.x, z: a.z - p.z, way: headingOf(p, way), long, wide }; }) },
};

/** A place is worked out from here on (m), built, shown, and let go of; in full from there on, and what can be taken. */
const KNOWN = 5200, BUILT = 3200, SEEN = 2600, FULLY = [35, 50, 75, 100] as const, SMALL = 160;
/** Time for all of it in one picture (ms), and points sent to the graphics card in one. */
const BUDGET = 1.1, SENT = 7000;

interface Slot { place: Place | null; mould: Mould; parts: Parts | null; geometry: BufferGeometry; mesh: Mesh; work: Generator<void> | null; built: boolean; sent: number; y: number; caster: Caster | null; far: number; ball: Sphere; finds: { find: Find; mesh: Mesh }[] }

/** Looks at the camera just before the picture is drawn: Three.js asks every LOD object to do so. */
class Watcher extends LOD {
  constructor(private readonly look: (camera: PerspectiveCamera) => void) { super(); this.autoUpdate = true; this.matrixAutoUpdate = false; }
  override update(camera: never): void { this.look(camera as PerspectiveCamera); }
}

export function createPlaces(uniforms: Record<string, IUniform>, options: PlacesOptions = {}): PlacesModel {
  let level = options.level ?? 2;
  const skins: Skins | null = options.skins ? null : createSkins(), paint = createPaint(), eye = new Vector3();
  const past = createPast(uniforms, eye), stuff = createStuff(uniforms, options.skins ?? skins!.texture, paint, past.uniforms, eye), models = createFinds(stuff.material);
  const group = new Watcher(look), numbers = { triangles: 0, calls: 0, build: 0, worst: 0, waiting: false };
  const slot = (): Slot => {
    const mould = new Mould(), g = new BufferGeometry(), add = (name: string, a: BufferAttribute): void => { a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); };
    add("aAt", new BufferAttribute(mould.at, 3)); add("aNormal", new BufferAttribute(mould.normal, 4, true)); add("aOn", new BufferAttribute(mould.on, 4)); add("aHow", new BufferAttribute(mould.how, 4, true));
    const index = new BufferAttribute(mould.index, 1); index.setUsage(DynamicDrawUsage); g.setIndex(index); g.setDrawRange(0, 0);
    const mesh = new Mesh(g, stuff.material);
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 0.14; group.add(mesh);
    return { place: null, mould, parts: null, geometry: g, mesh, work: null, built: false, sent: 0, y: 0, caster: null, far: 1e9, ball: new Sphere(), finds: [] };
  };
  // (By place: the finds themselves are made anew when one comes back after a long time.)
  const slots = [slot(), slot()], taken = new Set<string>(), nameOf = (f: Find): string => f.kind + Math.round(f.x) + "," + Math.round(f.z);
  group.add(past.mesh);
  const insides = (Object.keys(KINDS) as PlaceKind[]).flatMap((kind) => { const it = KINDS[kind]!.inside?.(uniforms, past.uniforms, eye, options.skins ?? skins!.texture); if (it) group.add(it.mesh); return it ? [{ kind, it }] : []; });

  let near: Place[] = [], beat = 0;
  function* build(s: Slot, p: Place): Generator<void> {
    yield* paint.need(p.craft); yield* paint.need("heron"); // (small things are cut from the Heron's leather and bronze)
    const ground = (x: number, z: number): number => { const wx = p.x + x, wz = p.z + z; return drifted(wx, wz, height(wx, wz)) + p.mound(wx, wz); };
    s.y = ground(0, 0);
    // The sand round about, measured once: a point every two thirds of a metre, farther apart for what is large.
    const M = 48, cell = Math.max(0.66, reachOf(p) * 2 / M), half = M * cell / 2, net = new Float32Array((M + 1) * (M + 1));
    for (let j = 0; j <= M; j++) { for (let i = 0; i <= M; i++) net[j * (M + 1) + i] = ground(i * cell - half, j * cell - half) - s.y; if (j % 2) yield; }
    const sand = (x: number, z: number): number => {
      const u = (x + half) / cell, v = (z + half) / cell;
      if (u < 0 || v < 0 || u >= M || v >= M) return ground(x, z) - s.y;
      const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = j * (M + 1) + i;
      return (net[o] * (1 - f) + net[o + 1] * f) * (1 - g) + (net[o + M + 1] * (1 - f) + net[o + M + 2] * f) * g;
    };
    const m = s.mould;
    m.clear(p.turn, p.mirror); m.lie(sand, (x, z) => drifted(p.x + x, p.z + z, height(p.x + x, p.z + z)));
    const drawn = KINDS[p.kind]!, parts = s.parts = yield* drawn.raise(m, p, s.y);
    // How large it is in all, for the light and for the picture.
    let r = 0, top = 0;
    for (let k = 0; k < m.body; k++) if (m.at[k * 3 + 1] > sand(m.at[k * 3], m.at[k * 3 + 2]) - 0.2) { r = Math.max(r, Math.hypot(m.at[k * 3], m.at[k * 3 + 2])); top = Math.max(top, m.at[k * 3 + 1]); if (k % 9000 === 8999) yield; }
    const mid = top * 0.42;
    s.caster = { mould: m, from: parts.cast[0], to: parts.cast[1], x: 0, y: mid, z: 0, r: Math.hypot(r, top - mid) + 0.1, ground: sand, at: { x: p.x, y: s.y, z: p.z }, close: drawn.close?.(p) ?? [], more: s.finds.map(({ find }) => ({ shape: models.shape(find.kind), f: within(at(find.x - p.x, find.y - s.y, find.z - p.z, find.turn), at(0, 0, 0, 0, 0, -find.tilt)) })) };
    s.ball.radius = s.caster.r;
  }
  function clear(s: Slot): void { s.place = null; s.work = null; s.built = false; s.sent = 0; s.caster = null; s.mesh.visible = false; for (const f of s.finds) group.remove(f.mesh); s.finds.length = 0; }
  /** The two nearest get a slot each, long before one can make them out. */
  function choose(x: number, z: number): void {
    near = placesNear(x, z, BUILT * 1.15, true);
    const want = near.filter((p) => Math.hypot(p.x - x, p.z - z) < BUILT).slice(0, slots.length);
    for (const s of slots) if (s.place && !want.includes(s.place) && Math.hypot(s.place.x - x, s.place.z - z) > (want.length === slots.length ? Math.hypot(want[1].x - x, want[1].z - z) * 1.1 : BUILT * 1.1)) clear(s);
    for (const p of want) {
      if (slots.some((s) => s.place === p)) continue;
      const s = slots.find((o) => !o.place);
      if (!s) continue;
      s.place = p; s.work = build(s, p);
      for (const find of p.finds) if (!taken.has(nameOf(find))) { const mesh = models.mesh(find.kind); mesh.renderOrder = 0.14; mesh.visible = false; mesh.rotation.order = "YXZ"; mesh.rotation.set(0, -find.turn, find.tilt); group.add(mesh); s.finds.push({ find, mesh }); }
    }
  }
  function work(until: number): boolean {
    if (skins && !skins.paint(until)) return false;
    for (const s of slots) while (s.work) { if (s.work.next().done) { s.work = null; s.built = true; } if (performance.now() >= until) return false; }
    return true;
  }
  function send(s: Slot, most: number): void {
    const n = Math.min(most, s.mould.points - s.sent), g = s.geometry;
    for (const name of ["aAt", "aNormal", "aOn", "aHow"]) { const a = g.getAttribute(name) as BufferAttribute; a.addUpdateRange(s.sent * a.itemSize, n * a.itemSize); a.needsUpdate = true; }
    s.sent += n;
    if (s.sent >= s.mould.points) { g.index!.addUpdateRange(0, s.mould.corners); g.index!.needsUpdate = true; }
  }

  const frustum = new Frustum(), lens = new Matrix4();
  let cull = false;
  function look(camera: PerspectiveCamera): void {
    eye.setFromMatrixPosition(camera.matrixWorld);
    if (!cull) return;
    frustum.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    numbers.triangles = numbers.calls = 0;
    for (const s of slots) {
      const ready = s.built && s.sent >= s.mould.points && s.far < SEEN;
      if (ready) {
        s.ball.center.set(s.mesh.position.x, s.mesh.position.y + s.caster!.y, s.mesh.position.z);
        // (The birds circle high over it: from near by they are seen when it is not.)
        const r = s.ball.radius, whole = eye.distanceTo(s.ball.center) < FULLY[level] + Math.max(0, r - 10), itself = frustum.intersectsSphere(s.ball), [from, to] = s.parts![itself ? whole ? "near" : "far" : "birds"];
        s.ball.radius = 75; s.mesh.visible = frustum.intersectsSphere(s.ball); s.ball.radius = r;
        s.geometry.setDrawRange(from, to - from);
        if (s.mesh.visible) { numbers.calls++; numbers.triangles += s.geometry.drawRange.count / 3; }
      } else s.mesh.visible = false;
      for (const f of s.finds) { f.mesh.visible = ready && s.far < SMALL && frustum.intersectsObject(f.mesh); if (f.mesh.visible) numbers.calls++; }
    }
    if (past.mesh.visible) numbers.calls++;
    for (const { it: { mesh } } of insides) if (mesh.visible) numbers.calls++;
  }

  const model: PlacesModel = {
    group, numbers, get near() { return near; }, get mounds() { return near.map((p) => p.heaps); },
    update(x, z, y, origin, t, dt) {
      const began = performance.now();
      stuff.time.value = t % 3600;
      const known = lookAhead(x, z, KNOWN, 0.25);
      if (beat++ % 12 === 0) choose(x, z);
      numbers.waiting = !work(began + BUDGET) || !known;
      let first: Slot | null = null;
      for (const s of slots) {
        s.far = s.place ? Math.hypot(s.place.x - x, s.place.z - z, y - s.y) : 1e9;
        if (!s.place || !s.built) continue;
        s.mesh.position.set(s.place.x - origin.x, s.y, s.place.z - origin.z);
        for (const f of s.finds) f.mesh.position.set(f.find.x - origin.x, f.find.y, f.find.z - origin.z);
        if (s.sent < s.mould.points) send(s, warming ? POINTS : SENT);
        if (!first || s.far < first.far) first = s;
      }
      const light = uniforms.uLamp.value as Vector3;
      past.update(first?.caster ?? null, first?.far ?? 1e9, light, origin, dt);
      for (const { kind, it } of insides) it.show(first?.place?.kind === kind ? first.place : null, first?.far ?? 1e9, first?.y ?? 0, first?.caster ?? null, past.again, light, origin, t, dt);
      cull = !warming;
      numbers.build = performance.now() - began; numbers.worst = Math.max(numbers.worst * 0.995, numbers.build);
    },
    take(find) {
      const name = nameOf(find);
      taken.add(name);
      for (const s of slots) { const k = s.finds.findIndex((f) => nameOf(f.find) === name); if (k < 0) continue; group.remove(s.finds[k].mesh); s.finds.splice(k, 1); s.caster?.more.splice(k, 1); past.again(); }
    },
    createFind: (kind) => ({ group: models.mesh(kind) }),
    setLevel(l) { level = Math.max(0, Math.min(3, l)); stuff.level.value = level; },
    async warm(x, z) {
      const breathe = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
      // All paint and all models at once: in flight either would hold up pictures.
      for (const kind of SHEETS) { let from = performance.now(); for (const _ of paint.need(kind)) if (performance.now() - from > 12) { await breathe(); from = performance.now(); } puppetOf(kind); await breathe(); }
      while (!lookAhead(x, z, KNOWN, 12)) await breathe();
      choose(x, z);
      while (!work(performance.now() + 12)) await breathe();
    },
    dispose() { for (const s of slots) { clear(s); s.geometry.dispose(); } for (const { it } of insides) it.dispose(); models.dispose(); past.dispose(); stuff.material.dispose(); paint.dispose(); skins?.dispose(); group.removeFromParent(); },
  };
  let warming = false;
  model.setLevel(level);
  return model;
}
