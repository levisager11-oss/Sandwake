// What lies in the desert for whoever climbs out, as one sees it. The two nearest places are there at once; each is put
// together out of sight, a little in every picture, long before one can make it out.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Frustum, LOD, Matrix4, Mesh, Sphere, Vector3, type IUniform, type Object3D, type PerspectiveCamera, type ShaderMaterial, type Texture } from "three";
import { height } from "../../world/dunes";
import { heading as headingOf, LAYOUTS, out } from "../../world/couriers";
import { isFallen, type FallenPlace } from "../../world/fallen";
import type { GiantPlace } from "../../world/giant";
import { friendsDown, landmark, lookAhead, placesNear, reachOf, stairOpens, type Find, type FindKind, type Heap, type Place, type PlaceKind } from "../../world/places";
import { drifted } from "../../world/rocks";
import { late, rest } from "../../world/steps";
import { createSkins, type Skins } from "../rocks/skins";
import type { CavePlace } from "../../world/caves";
import { daylight, raiseCave } from "./cave";
import { createInside } from "./cave-inside";
import { raiseBoat } from "./boat";
import { raiseDown } from "./fallen";
import { createFinds, type Thing } from "./finds";
import { kept, Mould, POINTS, WITHIN, type Parts } from "./mould";
import { createPast, type Caster } from "./past";
import * as falls from "./falls";
import { createWater } from "./falls-water";
import { fallHere } from "../falls.glsl";
import { BROOK } from "../../world/falls-site";
import type { FallsPlace } from "../../world/falls";
import { closeTo, dayAt, raiseGiant } from "./giant";
import { giantLit } from "./giant-light";
import type { BoatPlace } from "../../world/boat";
import type { ShipPlace } from "../../world/ship";
import * as ship from "./ship";
import type { ObservatoryPlace } from "../../world/observatory";
import * as observatory from "./observatory";
import type { VillagePlace } from "../../world/village";
import * as village from "./village";
import { REACH, type StairPlace } from "../../world/stair";
import * as stair from "./stair";
import { createDown, type Down } from "./stair-down";
import { createShafts } from "./shafts";
import { createNames } from "./plaque";
import { createScraped } from "./scraped";
import { createSignal } from "./signal";
import { flock, raise } from "./raise";
import { createLoadModel, type LoadModel } from "../load";
import type { PerLevel, Quality } from "../stage";
import type { LoadKind } from "../../run/load";
import { puppetOf, readied } from "./puppet";
import { createPaint, SHEETS } from "./sheets";
import { createStuff, lightOf } from "./stuff";
import { at, within } from "./things";

export interface PlacesModel {
  group: Object3D;
  /** The places that are there now, the nearest first, whether they are finished or not. */
  readonly near: readonly Place[];
  /** Their blown sand. (The ground finds it by itself, see blockers.ts; this is for pages that want to look at it.) */
  readonly mounds: readonly (readonly Heap[])[];
  /** Every picture. Shows what is near, builds what is coming. */
  update(x: number, z: number, y: number, origin: { x: number; z: number }, t: number, dt: number): void;
  /** What the clock says: the sea covers some of them twice a day. */
  hour: number;
  /** Friends fly along: from now on wrecks of all five aircraft can lie here. What that needs is made a little in every picture, and by `warm`. */
  friends: boolean;
  /** The stair beside Varrak stands open from now on. What one sees in it is made ready now and not before: it lies in the group, and whoever says so in the middle of the game hands it on to `early`. */
  opens(): Object3D;
  /** Sand runs from its edge, for a while, as if the slab had only just gone aside. */
  trickles(): void;
  /** It is gone from where it lay. */
  take(find: Find): void;
  /** Everything that was taken lies where it lay. */
  renew(): void;
  /** One of them on its own, as large as life, round its middle: for the hands. (In the dark, tell it: see `lightOf`.) */
  createFind(kind: Thing): { group: Object3D };
  /** The great load that friends carry between them (see render/load.ts): it wears what the places wear. */
  createLoad(kind: LoadKind): LoadModel;
  setLevel(level: Quality): void;
  /** Builds and paints what is near behind the loading screen, and gets everything else ready. */
  warm(x: number, z: number): Promise<void>;
  readonly numbers: { triangles: number; calls: number; build: number; worst: number; waiting: boolean };
  dispose(): void;
}
export interface PlacesOptions { level?: Quality; /** The skins of the rocks, if somebody has them already; otherwise they are painted once more. */ skins?: Texture }

/** What only whoever stands before a place or in it sees: one more draw. */
export interface Inside {
  mesh: Mesh;
  /** Every picture. `p`: the nearest place, if it is of this kind; `far`: how far away it is; `zero`: height of its mesh's own zero. `again`: the shadows have to be worked out anew. `drawn`: the place's own mesh, once it is seen. */
  show(p: Place | null, far: number, zero: number, caster: Caster | null, again: () => void, light: Vector3, origin: { x: number; z: number }, t: number, dt: number, drawn: Mesh | null): void;
  dispose(): void;
}
/** How each kind of place is put together: one line for each. */
interface Drawn {
  /** In small steps. `zero`: height in the world of the mesh's own zero. */
  raise(m: Mould, p: Place, zero: number): Generator<void, Parts>;
  /** Upright ovals close to which hardly any sky is seen (see `Caster`). */
  close?(p: Place): Caster["close"];
  /** Height of the ground on which its shadows lie, in the world and round its middle, where that is not simply what was measured of the sand. */
  ground?(p: Place): (x: number, z: number) => number;
  /** How much daylight gets to where a find lies, 0 to 1, if it can lie indoors. Asked once everything else is there. */
  day?(p: Place, find: Find): number;
  /** The same for the light of the fire below, where there is one: as it is kept with a point (see old-work.glsl.ts). */
  fire?(p: Place, find: Find): number;
  /** Whether it stands higher over the horizon than it is, `far` metres off, as things do in the shimmer over the salt: so much wider, so much higher. */
  looms?(far: number): readonly [number, number];
  /** It reaches much farther than what one walks through (m): with its birds all that is seen whenever some of it can be. And told in every picture whether all of it is shown. */
  tall?: number; whole?(yes: boolean): void;
  /** From how far it is seen (m), if that is farther than its size tells. */
  seen?: number;
  /** `light`: the places' own shader, laid over the picture as light. */
  inside?(shared: Record<string, IUniform>, past: Record<string, IUniform>, eye: Vector3, skins: Texture, light: ShaderMaterial): Inside;
}
const ovals = (p: Place, solids: readonly (readonly [number, number, number, number, number])[]): Caster["close"] => solids.map(([sx, sz, way, long, wide]) => { const a = out(p, sx, sz); return { x: a.x - p.x, z: a.z - p.z, way: headingOf(p, way), long, wide }; });
const KINDS: Partial<Record<PlaceKind, Drawn>> = {
  giant: { raise: (m, p, zero) => raiseGiant(m, p as GiantPlace, zero, flock), close: (p) => closeTo(p as GiantPlace), day: (p, f) => dayAt(p as GiantPlace, f), inside: createShafts(giantLit) },
  ship: { raise: (m, p, zero) => ship.raiseShip(m, p as ShipPlace, zero, flock), close: (p) => ship.closeTo(p as ShipPlace), day: (p, f) => ship.dayAt(p as ShipPlace, f), looms: ship.looms, inside: createShafts(ship.shipLit) },
  observatory: { raise: (m, p, zero) => observatory.raiseObservatory(m, p as ObservatoryPlace, zero, flock), close: (p) => observatory.closeTo(p as ObservatoryPlace), day: (p, f) => observatory.dayAt(p as ObservatoryPlace, f), fire: (p, f) => observatory.fireAt(p as ObservatoryPlace, f), looms: observatory.looms, seen: observatory.SEEN, inside: createShafts(observatory.observatoryLit) },
  village: { raise: (m, p, zero) => village.raiseVillage(m, p as VillagePlace, zero), close: (p) => village.closeTo(p as VillagePlace), ground: (p) => village.groundOf(p as VillagePlace), looms: village.looms, day: (p, f) => village.dayAt(p as VillagePlace, f), inside: createShafts(village.villageLit) },
  cave: { raise: (m, p, zero) => raiseCave(m, p as CavePlace, zero, flock), day: (p, f) => daylight(p as CavePlace, f), inside: createInside },
  boat: { raise: (m, p, zero) => raiseBoat(m, p as BoatPlace, zero, flock), close: (p) => ovals(p, [[0, 0, 0, 3.5, 1.1]]) },
  falls: { raise: (m, p, zero) => falls.raiseFalls(m, p as FallsPlace, zero, flock), day: (p, f) => falls.daylight(p as FallsPlace, f), tall: BROOK, whole: (yes) => { fallHere.uFallWay.value.w = yes ? 1 : 0; }, inside: createWater },
  courier: { raise, close: (p) => ovals(p, LAYOUTS[p.layout].solids) },
  // (Old stones in the sand: whoever does not know of them flies past.)
  stair: { raise: (m, p, zero) => stair.raiseStair(m, p as StairPlace, zero), close: (p) => stair.closeTo(p as StairPlace), seen: stair.SEEN, tall: REACH },
  fallen: { raise: (m, p, zero) => raiseDown(m, p as FallenPlace, zero), close: (p) => ovals(p, (p as FallenPlace).way.solids), inside: createScraped },
};

/** A place is worked out from here on (m), and what can be taken is seen from there on. What is large is shown from farther away, and built a while before that. */
const KNOWN = 5200, AHEAD = 600, seenFrom = (p: Place): number => KINDS[p.kind]?.seen ?? (KINDS[p.kind]?.looms || KINDS[p.kind]?.tall ? 4600 : Math.min(4600, 2600 + 40 * (reachOf(p) - 16))), MIDDLE = 700, SMALL = 160;
/** Drawn in full from here on (m), for each level of quality. */
export const FULLY: PerLevel = [35, 50, 75, 100, 200];
/** Time for all of it in one picture (ms), and points sent to the graphics card in one. */
const BUDGET = 1.4, SENT = 7000;
/** A friend's wreck is wanted sooner than all else that lies there, by so much (m); and somebody on foot this near to one waits for it (m): then there is more time for it (ms). */
const SOONER = 2000, NEAR = 260, HASTE = 2.4;
const isFriend = (p: Place | null): boolean => !!p && isFallen(p) && p.fell !== undefined;

interface Slot { place: Place | null; mould: Mould; parts: Parts | null; geometry: BufferGeometry; mesh: Mesh; work: Generator<void> | null; built: boolean; sent: number; y: number; caster: Caster | null; far: number; ball: Sphere; finds: { find: Find; mesh: Mesh }[] }

/** Looks at the camera just before the picture is drawn: Three.js asks every LOD object to do so. */
class Watcher extends LOD {
  constructor(private readonly look: (camera: PerspectiveCamera) => void) { super(); this.autoUpdate = true; this.matrixAutoUpdate = false; }
  override update(camera: never): void { this.look(camera as PerspectiveCamera); }
}

export function createPlaces(uniforms: Record<string, IUniform>, options: PlacesOptions = {}): PlacesModel {
  let level = options.level ?? 2;
  const skins: Skins | null = options.skins ? null : createSkins(), paint = createPaint(), names = createNames(), eye = new Vector3();
  const past = createPast(uniforms, eye), stuff = createStuff(uniforms, options.skins ?? skins!.texture, paint, past.uniforms, eye, names.texture), models = createFinds(stuff.material);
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
  const slots = [slot(), slot()]; slots.forEach((s, k) => { s.mould.tile = k; });
  const signal = createSignal({ ...uniforms, uEye: { value: eye } }, options.skins ?? skins!.texture); group.add(signal.mesh);
  const taken = new Set<string>(), nameOf = (f: Find): string => f.kind + Math.round(f.x) + "," + Math.round(f.z);
  group.add(past.mesh);
  const insides = (Object.keys(KINDS) as PlaceKind[]).flatMap((kind) => { const it = KINDS[kind]!.inside?.(uniforms, past.uniforms, eye, options.skins ?? skins!.texture, stuff.light); if (it) group.add(it.mesh); return it ? [{ kind, it }] : []; });

  let down: Down | null = null;
  let near: Place[] = [], beat = 0, told: readonly unknown[] = [];
  /** What long steps have taken over their time (ms): the next pictures do without until that is made up for. */
  let owed = 0;
  /** What the wrecks of the fifth and the sixth aircraft need, once friends fly along: null as soon as that is there. */
  let fifth: Generator<void> | null = null, friends = false;
  function* widen(): Generator<void> { for (const k of ["fulmar", "kestrel"] as const) { yield* paint.need(k); yield* readied(k); } }
  function* build(s: Slot, p: Place): Generator<void> {
    yield* paint.need(p.craft); yield* paint.need("heron"); // (small things are cut from the Heron's leather and bronze)
    const ground = (x: number, z: number): number => { const wx = p.x + x, wz = p.z + z; if (p.under) return p.under(wx, wz); return drifted(wx, wz, height(wx, wz)) + p.mound(wx, wz); };
    s.y = ground(0, 0);
    // The sand round about, measured once: a point every two thirds of a metre, farther apart for what is large.
    const M = 48, cell = Math.max(0.66, reachOf(p) * 2 / M), half = M * cell / 2, net = new Float32Array((M + 1) * (M + 1));
    for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { net[j * (M + 1) + i] = ground(i * cell - half, j * cell - half) - s.y; if ((i & 7) === 7 && late()) yield* rest(); }
    const sand = (x: number, z: number): number => {
      const u = (x + half) / cell, v = (z + half) / cell;
      if (u < 0 || v < 0 || u >= M || v >= M) return ground(x, z) - s.y;
      const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = j * (M + 1) + i;
      return (net[o] * (1 - f) + net[o + 1] * f) * (1 - g) + (net[o + M + 1] * (1 - f) + net[o + M + 2] * f) * g;
    };
    const m = s.mould;
    m.clear(p.turn, p.mirror); m.lie(sand, (x, z) => drifted(p.x + x, p.z + z, height(p.x + x, p.z + z)));
    if (isFallen(p)) { names.write(m.tile, p.craft, p.name); yield; }
    const drawn = KINDS[p.kind]!, parts = s.parts = yield* drawn.raise(m, p, s.y);
    if (drawn.day) for (const f of s.finds) {
      const g = f.mesh.geometry = f.mesh.geometry.clone(), how = g.getAttribute("aHow") as BufferAttribute, light = kept(drawn.day(p, f.find)), a = how.array as Uint8Array;
      for (let k = 0; k < a.length; k += 4) { a[k] += 16 * WITHIN; a[k + 1] *= light; }
      if (drawn.fire) { const on = g.getAttribute("aOn").array as Float32Array, much = drawn.fire(p, f.find); for (let k = 3; k < on.length; k += 4) on[k] = much; }
      yield;
    }
    // How large it is in all, for the light and for the picture.
    let r = 0, top = 0;
    for (let k = 0; k < m.body; k++) if (m.at[k * 3 + 1] > sand(m.at[k * 3], m.at[k * 3 + 2]) - 0.2) { r = Math.max(r, Math.hypot(m.at[k * 3], m.at[k * 3 + 2])); top = Math.max(top, m.at[k * 3 + 1]); if ((k & 255) === 255 && late()) yield* rest(); }
    const mid = top * 0.42;
    s.caster = { mould: m, from: parts.cast[0], to: parts.cast[1], x: 0, y: mid, z: 0, r: Math.hypot(r, top - mid) + 0.1, fine: parts.near, ground: drawn.ground ? ((g) => (x: number, z: number): number => g(x, z) - s.y)(drawn.ground(p)) : sand, at: { x: p.x, y: s.y, z: p.z }, close: drawn.close?.(p) ?? [], more: s.finds.map(({ find }) => ({ shape: models.shape(find.kind), f: within(at(find.x - p.x, find.y - s.y, find.z - p.z, find.turn), at(0, 0, 0, 0, 0, -find.tilt)) })) };
    s.ball.radius = s.caster.r;
  }
  function clear(s: Slot): void { s.work = null; s.built = false; s.sent = 0; s.caster = null; s.mould.first = null; s.mesh.visible = false; for (const f of s.finds) drop(f.mesh, s.place); s.finds.length = 0; s.place = null; }
  function drop(mesh: Mesh, p: Place | null): void { group.remove(mesh); if (p && KINDS[p.kind]!.day) mesh.geometry.dispose(); }
  /** The two nearest get a slot each, long before one can make them out. */
  function choose(x: number, z: number): void {
    near = placesNear(x, z, KNOWN * 1.1, true);
    { const it = landmark(x, z); if (it && !near.includes(it)) near.push(it); }
    // (How far beyond the distance at which it has to be there; whoever has a slot keeps it for a while. The graveyard of whales is far too large for one: see render/bones.)
    const beyond = (p: Place): number => Math.hypot(p.x - x, p.z - z) - seenFrom(p) - AHEAD - (isFriend(p) ? SOONER : 0), want = near.filter((p) => KINDS[p.kind] && beyond(p) < 0).sort((a, b) => beyond(a) - beyond(b)).slice(0, slots.length);
    // (And what is no longer in the world at all goes at once.)
    for (const s of slots) if (s.place && !near.includes(s.place) && Math.hypot(s.place.x - x, s.place.z - z) < KNOWN) clear(s); else if (s.place && !want.includes(s.place) && beyond(s.place) > (want.length === slots.length ? beyond(want[1]) : 0) + 250) clear(s);
    // (A friend's wreck does not wait until one of the others is far enough away.)
    if (want.some((p) => isFriend(p) && !slots.some((s) => s.place === p)) && slots.every((s) => s.place)) { const s = slots.find((o) => !want.includes(o.place!)); if (s) clear(s); }
    for (const p of want) {
      if (slots.some((s) => s.place === p)) continue;
      const s = slots.find((o) => !o.place);
      if (!s) continue;
      s.place = p; s.work = build(s, p);
      for (const find of p.finds) if (!taken.has(nameOf(find))) { const mesh = models.mesh(find.kind); mesh.renderOrder = 0.14; mesh.visible = false; mesh.rotation.order = "YXZ"; mesh.rotation.set(0, -find.turn, find.tilt); group.add(mesh); s.finds.push({ find, mesh }); }
    }
  }
  let busy: Slot | null = null;
  function work(until: number): boolean {
    if (skins && !skins.paint(until)) return false;
    // (What has been begun is finished first: two wrecks of the same aircraft are bent from the same one.)
    for (const s of busy?.work ? [busy, ...slots] : slots) while (s.work) { busy = s; if (s.work.next().done) { s.work = null; s.built = true; } if (performance.now() >= until) return false; }
    while (fifth) { if (fifth.next().done) fifth = null; if (performance.now() >= until) return false; }
    return true;
  }
  /** So much of a slot can be shown: the plainest form, or all of it. */
  const whole = (s: Slot): { points: number; corners: number } | null => s.built ? s.mould : s.mould.first;
  function send(s: Slot, most: number): void {
    const { points, corners } = whole(s)!, n = Math.min(most, points - s.sent), g = s.geometry;
    for (const name of ["aAt", "aNormal", "aOn", "aHow"]) { const a = g.getAttribute(name) as BufferAttribute; a.addUpdateRange(s.sent * a.itemSize, n * a.itemSize); a.needsUpdate = true; }
    s.sent += n;
    if (s.sent >= points) { g.index!.addUpdateRange(0, corners); g.index!.needsUpdate = true; }
  }

  const frustum = new Frustum(), lens = new Matrix4(), tells = Object.values(KINDS).filter((it) => it.whole);
  let cull = false;
  function look(camera: PerspectiveCamera): void {
    eye.setFromMatrixPosition(camera.matrixWorld);
    if (!cull) return;
    frustum.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    numbers.triangles = numbers.calls = 0;
    for (const it of tells) it.whole!(false);
    for (const s of slots) {
      const there = s.place && whole(s), ready = s.built && s.sent >= s.mould.points && s.far < seenFrom(s.place!);
      if (!ready && there && s.sent >= there.points && s.far < seenFrom(s.place!)) {
        s.ball.center.copy(s.mesh.position); s.ball.radius = reachOf(s.place!) * s.mesh.scale.x; s.mesh.visible = frustum.intersectsSphere(s.ball);
        const { corners } = s.mould.first!; s.geometry.setDrawRange(0, corners);
        if (s.mesh.visible) { numbers.calls++; numbers.triangles += corners / 3; }
      } else if (ready) {
        s.ball.center.set(s.mesh.position.x, s.mesh.position.y + s.caster!.y, s.mesh.position.z); s.ball.radius = s.caster!.r * s.mesh.scale.x;
        // (The birds circle high over it: from near by they are seen when it is not.)
        const r = s.ball.radius, whole = eye.distanceTo(s.ball.center) < FULLY[level] + Math.max(0, r - 10), itself = frustum.intersectsSphere(s.ball), parts = s.parts!, [from, to] = !itself ? parts.birds : whole ? parts.near : eye.distanceTo(s.ball.center) < MIDDLE && parts.middle || parts.far;
        s.ball.radius = KINDS[s.place!.kind]!.tall ?? 75; s.mesh.visible = frustum.intersectsSphere(s.ball); s.ball.radius = r;
        if (itself && whole) KINDS[s.place!.kind]!.whole?.(true);
        s.geometry.setDrawRange(from, to - from);
        if (s.mesh.visible) { numbers.calls++; numbers.triangles += s.geometry.drawRange.count / 3; }
      } else s.mesh.visible = false;
      for (const f of s.finds) { f.mesh.visible = ready && s.far < SMALL && frustum.intersectsObject(f.mesh); if (f.mesh.visible) numbers.calls++; }
    }
    if (past.mesh.visible) numbers.calls++;
    if (signal.mesh.visible) numbers.calls++;
    for (const { it: { mesh } } of insides) if (mesh.visible) numbers.calls++;
  }

  const model: PlacesModel = {
    group, numbers, hour: 12, get friends() { return friends; }, set friends(on) { if (on && !friends) fifth = widen(); friends = on; }, get near() { return near; }, get mounds() { return near.map((p) => p.heaps); },
    update(x, z, y, origin, t, dt) {
      const began = performance.now();
      stuff.time.value = t % 3600;
      const known = lookAhead(x, z, KNOWN, friendsDown().some((w) => !w.lies && Math.hypot(w.x - x, w.z - z) < NEAR) ? HASTE / 2 : 0.25);
      if (friendsDown() !== told) { told = friendsDown(); beat = 0; }
      if (beat++ % 12 === 0) choose(x, z);
      const budget = slots.some((s) => s.work && isFriend(s.place) && Math.hypot(s.place!.x - x, s.place!.z - z) < NEAR) ? HASTE : BUDGET, left = budget - owed;
      numbers.waiting = left <= 0 || !work(began + left) || !known;
      owed = Math.min(BUDGET * 8, Math.max(0, owed + performance.now() - began - budget));
      let first: Slot | null = null, burning: Slot | null = null, falling: Slot | null = null;
      for (const s of slots) {
        s.far = s.place ? Math.hypot(s.place.x - x, s.place.z - z, y - s.y) : 1e9;
        if (s.place?.kind === "falls" && (!falling || s.far < falling.far)) falling = s;
        if (!s.place || !whole(s)) continue;
        s.mesh.position.set(s.place.x - origin.x, s.y, s.place.z - origin.z);
        const looms = KINDS[s.place.kind]?.looms?.(s.far); if (looms) s.mesh.scale.set(looms[0], looms[1], looms[0]); else s.mesh.scale.setScalar(1);
        // (How high they lie is only known with the rest of it: whoever asked before would have to wait for all of that.)
        if (s.built) for (const f of s.finds) f.mesh.position.set(f.find.x - origin.x, f.find.y, f.find.z - origin.z);
        if (s.sent < whole(s)!.points) send(s, warming ? POINTS : SENT);
        if (s.built && (!first || s.far < first.far)) first = s;
        if (s.built && s.place.kind === "fallen" && (!burning || s.far < burning.far)) burning = s;
      }
      { const at = slots.find((s) => s.place?.kind === "observatory" && whole(s)); observatory.burn(at ? at.place as ObservatoryPlace : null, origin, t, uniforms.uNight?.value ?? 0); }
      { const at = slots.find((s) => s.place?.kind === "village" && whole(s)); village.wash(at ? at.place as VillagePlace : null, model.hour); }
      stair.tone(slots.some((s) => s.place?.kind === "stair" && !!whole(s)));
      const light = uniforms.uLamp.value as Vector3;
      past.update(first?.caster ?? null, first?.far ?? 1e9, light, origin, dt);
      for (const { kind, it } of insides) {
        // (Smoke is seen from afar, also when something else is nearer; and so is falling water, long before all else is there.)
        const s = kind === "fallen" ? burning : kind === "falls" ? falling : first?.place?.kind === kind ? first : null;
        it.show(s?.place ?? null, s?.far ?? 1e9, s?.y ?? 0, s?.caster ?? null, past.again, light, origin, t, dt, s?.mesh.visible ? s.mesh : null);
      }
      signal.update(x, z, origin, t);
      cull = !warming;
      numbers.build = performance.now() - began; numbers.worst = Math.max(numbers.worst * 0.995, numbers.build);
    },
    opens() { stairOpens(true); beat = 0; if (!down) { down = createDown(uniforms, past.uniforms, eye, options.skins ?? skins!.texture); group.add(down.mesh); insides.push({ kind: "stair", it: down }); } return down.mesh; },
    trickles() { if (down) down.trickles = 1; },
    take(find) {
      const name = nameOf(find);
      taken.add(name);
      for (const s of slots) { const k = s.finds.findIndex((f) => nameOf(f.find) === name); if (k < 0) continue; drop(s.finds[k].mesh, s.place); s.finds.splice(k, 1); s.caster?.more.splice(k, 1); past.again(); }
    },
    renew() { if (!taken.size) return; taken.clear(); for (const s of slots) if (s.place) clear(s); beat = 0; },
    createFind: (kind) => ({ group: lightOf(models.mesh(kind)) }),
    createLoad: (kind) => createLoadModel(kind, stuff.material, uniforms, past.uniforms, eye),
    setLevel(l) { level = l; stuff.level.value = level; },
    async warm(x, z) {
      const breathe = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
      // All paint and all models at once: in flight either would hold up pictures.
      for (const kind of SHEETS) { let from = performance.now(); for (const _ of paint.need(kind)) if (performance.now() - from > 12) { await breathe(); from = performance.now(); } puppetOf(kind); await breathe(); }
      while (!lookAhead(x, z, KNOWN, 12)) await breathe();
      choose(x, z);
      while (!work(performance.now() + 12)) await breathe();
    },
    dispose() { for (const s of slots) { clear(s); s.geometry.dispose(); } for (const { it } of insides) it.dispose(); signal.dispose(); models.dispose(); past.dispose(); stuff.material.dispose(); stuff.light.dispose(); paint.dispose(); names.dispose(); skins?.dispose(); group.removeFromParent(); },
  };
  let warming = false;
  model.setLevel(level);
  return model;
}
