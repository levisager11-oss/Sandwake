// The havens as one sees them: what people have cut into the wall behind a landing table. Two at most
// are there at once, the one ahead and the one just left. A haven is built out of sight, a little in
// every picture, long before one can see it.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Frustum, LOD, Matrix4, Mesh, Sphere, Vector3, Vector4, type IUniform, type Object3D, type PerspectiveCamera, type ShaderMaterial, type Texture, type WebGLRenderer } from "three";
import type { Haven } from "../../world/havens";
import { WIND } from "../../world/dunes";
import { ladderAhead } from "../../world/ladders";
import { UNDER } from "../../world/stilts";
import { createSkins, type Skins } from "../rocks/skins";
import { createCast, duneShade } from "./cast";
import { Kit, mix, POINTS, smooth } from "./kit";
import { createDoorway, NEAR, type Doorway } from "./doorway";
import { gate, lampsOf, placed, stoneOf } from "./gate";
import { roomOf } from "../../inside/table";
import { ladder } from "./ladder";
import { outlook } from "./outlook";
import { ALOFT } from "./birds";
import { createPeople } from "./people";
import { plan } from "./plan";
import { BUILT, LID, portalMaterial } from "./portal";
import { regain } from "../over";
import type { PerLevel, Quality } from "../stage";
import { survey, type Site } from "./site";
import { Soft, softMaterial } from "./soft";
import { casterMaterial, solidMaterial } from "./solid";

export interface HavenOptions {
  level?: Quality;
  /** Draws the shadows. Without it there are none. */
  renderer?: WebGLRenderer;
  /** The skins of the rocks, if somebody has them already; otherwise they are painted once more. */
  skins?: Texture;
}
export interface HavensModel {
  group: Object3D;
  /** Once a picture, before it is drawn. x, z: the aircraft in the world, y its height; dt in seconds. */
  update(goal: Haven | null, from: Haven | null, x: number, z: number, origin: { x: number; z: number }, t: number, dt: number, y?: number): void;
  /** At once for light, shadows and what is left out; how finely things are built counts from the next haven on. */
  setLevel(level: Quality): void;
  /** Builds what is asked for behind the loading screen. */
  warm(goal: Haven | null, from: Haven | null, origin: { x: number; z: number }): Promise<void>;
  /** Whether a friend is inside of a haven: then the lamps at its gate burn brighter. Null: one flies alone. */
  inside: ((h: Haven) => boolean) | null;
  /** The compass direction from the table to the houses, once they have been measured. */
  facing(h: Haven): number;
  /** How far the houses are from the middle of the table (m). */
  across(h: Haven): number;
  /** From where one sees one's aircraft on the table when one looks out of a window (outlook.ts), in the world. Null: it has not been built yet. */
  outlook(h: Haven): { x: number; y: number; z: number } | null;
  readonly numbers: { triangles: number; calls: number; build: number; worst: number; waiting: boolean };
  dispose(): void;
}

/** Seen from here on (m), and over what way it appears. */
const SEEN = 6800, APPEARS = 900;
/** Small things are left out farther away than this (m), and light and shade on the ground, for each level of quality. */
export const SMALL: PerLevel = [70, 100, 180, 240, 400], SOFT: PerLevel = [300, 900, 1600, 2400, 2600];
/** A lighthouse is seen from much farther away, and from here on (m) no more of it than one can make out. */
const TALL = 12500, COARSE = 4200;
/** Over this way the ground becomes too coarse for a stack in the sea, and the haven brings its own rock (see `stack` in masonry.ts). */
const ROCKY = [1650, 2150] as const;
/** From afar it is drawn larger than it is, by so much at most: a tower of ninety metres is only a few pixels high at eight kilometres. It still only
 * ever grows as one comes nearer. */
const LARGER = 0.6, larger = (s: Site, far: number): number => s.light ? 1 + LARGER * smooth(2400, 9000, far) : 1;
const seenFrom = (s: Site): number => s.light ? TALL : SEEN;
/** People are there from here on (m), and the shadows a haven throws on itself. */
const CROWDED = 900, SHADED = 2600;
/** Time for building in one picture (ms). */
const BUDGET = 1.2;
/** Points sent to the graphics card in one picture. */
const SENT = 9000;

interface Slot {
  haven: Haven | null; site: Site | null; kit: Kit; soft: Soft;
  work: Generator<void> | null; built: boolean; sent: number;
  solid: Mesh<BufferGeometry, ShaderMaterial>; holes: Mesh<BufferGeometry, ShaderMaterial>;
  /** Stars in the caves, and everything soft outside. They share their points. */
  inner: Mesh<BufferGeometry, ShaderMaterial>; outer: Mesh<BufferGeometry, ShaderMaterial>; innerShape: BufferGeometry;
  /** Smoke and stars once more, where the storm stands behind them (see over.ts). */
  again: Mesh<BufferGeometry, ShaderMaterial>;
  /** Its gate from near by, and where that stands in the world. */
  door: Mesh<BufferGeometry, ShaderMaterial>; doorX: number; doorZ: number;
  rocks: BufferGeometry | null; own: Record<string, IUniform>;
  shown: number; far: number; cast: number;
  /** Built behind the loading screen: there at once. */
  now: boolean;
  /** All of it has been drawn once, so that it lies ready on the graphics card. Until then it is drawn wherever one looks. */
  there: boolean;
}

/** Looks at the camera just before the picture is drawn: Three.js asks every LOD object to do so. */
class Watcher extends LOD {
  constructor(private readonly look: (camera: PerspectiveCamera) => void) { super(); this.autoUpdate = true; this.matrixAutoUpdate = false; }
  override update(camera: never): void { this.look(camera as PerspectiveCamera); }
}

export function createHavens(uniforms: Record<string, IUniform>, options: HavenOptions = {}): HavensModel {
  let level = options.level ?? 1;
  const group = new Watcher(look);
  const skins: Skins | null = options.skins ? null : createSkins();
  const eye = { value: new Vector3() }, uTime = { value: 0 }, uLevel = { value: level as number }, uLit = { value: new Vector4(1, 0.55, 0.22, 1) };
  const caster = casterMaterial({ uAt: { value: new Vector4() }, uTurn: { value: new Vector4() }, uTime, uEye: eye });
  const guest = { value: new Vector4() }, greet = { value: new Vector3(0, -1, -1) }, flown = { value: -1 }, here: Record<string, IUniform> = { uAt: { value: new Vector4() }, uTurn: { value: new Vector4(1, 0, 0, 0) }, uLit: { value: new Vector4() }, uCold: { value: 0 }, uAsh: { value: 0 }, uGuest: guest, uGreet: greet, uFlock: flown, uCrowd: { value: 1 } };
  // (The shadow's own numbers are known only after it is made, and it needs to know who throws it.)
  const crowdCast: Record<string, IUniform> = { uCastX: { value: null }, uCastY: { value: null }, uCastZ: { value: null } };
  const people = createPeople({ ...uniforms, uEye: eye, uTime, uSkins: { value: options.skins ?? skins!.texture }, uCast: { value: null }, uCastSize: { value: [1, 0] }, uDune: { value: -1e4 }, uBeyond: { value: -1e4 }, ...crowdCast }, here);
  const cast = createCast(caster, people.caster, eye);
  for (const m of [people.meshes[0].material, people.caster]) Object.assign(m.uniforms, cast.uniforms);
  caster.uniforms.uCastX = cast.uniforms.uCastX; caster.uniforms.uCastY = cast.uniforms.uCastY; caster.uniforms.uCastZ = cast.uniforms.uCastZ;
  const shared: Record<string, IUniform> = { ...uniforms, ...cast.uniforms, uEye: eye, uTime, uLevel, uLit, uSkins: { value: options.skins ?? skins!.texture } };
  const numbers = { triangles: 0, calls: 0, build: 0, worst: 0, waiting: false }, doorway: Doorway = createDoorway();

  const slot = (): Slot => {
    const kit = new Kit(0), own: Record<string, IUniform> = { uAt: { value: new Vector4() }, uTurn: { value: new Vector4(1, 0, 0, 0) }, uCold: { value: 0 }, uLit: { value: new Vector4() }, uSmall: { value: 1 }, uSoft: { value: 1 }, uSalt: { value: new Vector3() }, uAsh: { value: 0 }, uGorge: { value: 0 }, uHearth: { value: new Vector4() }, uCalls: { value: new Vector4(0, -999, 0, 0) }, uDoor: { value: new Vector4() }, uNear: { value: 0 }, uOld: { value: 0 }, uStone: { value: new Vector3(0.5, 0.42, 0.33) } };
    const g = new BufferGeometry(), h = new BufferGeometry(), add = (to: BufferGeometry, name: string, a: BufferAttribute): void => { a.setUsage(DynamicDrawUsage); if (name) to.setAttribute(name, a); else to.setIndex(a); };
    add(g, "aAt", new BufferAttribute(kit.places, 3)); add(g, "aOn", new BufferAttribute(kit.on, 4)); add(g, "aNormal", new BufferAttribute(kit.faces, 4, true)); add(g, "aHow", new BufferAttribute(kit.how, 4, true)); add(g, "", new BufferAttribute(kit.index, 1));
    add(h, "aAt", new BufferAttribute(kit.holes, 3)); add(h, "", new BufferAttribute(kit.holeIndex, 1));
    g.setDrawRange(0, 0); h.setDrawRange(0, 0);
    const solid = new Mesh(g, solidMaterial(shared, own)), holes = new Mesh(h, portalMaterial(shared, own));
    // (Three ways to draw parts of the same points.)
    const soft = new Soft(), innerShape = new BufferGeometry(), looseShape = new BufferGeometry();
    for (const shape of [innerShape, looseShape]) {
      for (const name of ["aAt", "aMore", "aKind"]) shape.setAttribute(name, soft.geometry.getAttribute(name));
      shape.setIndex(soft.geometry.index); shape.setDrawRange(0, 0);
    }
    const again = new Mesh(looseShape, softMaterial(shared, own, false, true));
    again.frustumCulled = false; again.matrixAutoUpdate = false; again.visible = false; again.renderOrder = 1.6; regain(again);
    const inner = new Mesh(innerShape, softMaterial(shared, own, true)), outer = new Mesh(soft.geometry, softMaterial(shared, own, false));
    solid.renderOrder = BUILT; inner.renderOrder = (BUILT + LID) / 2; holes.renderOrder = LID; outer.renderOrder = 1.6;
    const door = doorway.put(shared, own); door.renderOrder = BUILT + 0.05; group.add(door);
    for (const m of [holes, solid, inner, outer]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; group.add(m); }
    return { haven: null, site: null, kit, soft, work: null, built: false, sent: 0, solid, holes, inner, outer, innerShape, again, door, doorX: 1e9, doorZ: 0, rocks: null, own, shown: 0, far: 1e9, cast: 0, now: false, there: false };
  };
  const slots = [slot(), slot()];
  for (const m of people.meshes) { m.renderOrder = BUILT + 0.1; group.add(m); }
  let host: Slot | null = null, since = -1, landed = -1, met = -1, calm = 15;
  const faces = new Map<Haven, { face: number; far: number }>(), sights = new Map<Haven, { x: number; y: number; z: number }>();

  /** Everything that has to be done for a haven, in small steps. */
  function* raise(s: Slot, h: Haven): Generator<void> {
    s.site = null;
    const site = yield* survey(h);
    faces.set(h, { face: site.face, far: site.far });
    s.site = site;
    s.kit.clear((h.i * 7919 + h.j * 104729) | 0, level > 1 ? 1 : 0); s.kit.table = site.far - 36;
    s.kit.use(0, 0, 0.5);
    yield* plan(s.kit, site);
    yield* s.kit.light();
    // (After all else, so that all else stays as it is.)
    { const l = yield* ladderAhead(h), first = s.kit.points; if (l) { yield* s.kit.apart(ladder(s.kit, site, l)); yield* s.kit.light(first); } }
    if (roomOf(h)) {
      const { kit, own } = s, first = kit.points, before = kit.big; yield* kit.apart(gate(kit, site)); yield* kit.light(first); kit.gate = kit.big - before; (own.uCalls.value as Vector4).set(...lampsOf(site), 0);
      const { x, z, turn } = placed(site), old = h.temper === "left"; (own.uDoor.value as Vector4).set(x, site.deck, z, turn); [s.doorX, s.doorZ] = site.world(x, z); own.uOld.value = old ? 1 : 0; (own.uStone.value as Vector3).set(...stoneOf(h)); s.door.geometry = doorway.shapes[old ? 1 : 0];
    } else { (s.own.uCalls.value as Vector4).set(0, -999, 0, 0); s.doorX = 1e9; }
    s.kit.close();
    if (!sights.has(h) && roomOf(h)) { const [x, y, z] = yield* outlook(s.kit, site), [X, Z] = site.world(x, z); sights.set(h, { x: X, y: h.table.top + y - site.deck, z: Z }); }
    yield* s.soft.raise(s.kit, site);
    s.rocks = yield* cast.mountains(site);
    const c = Math.cos(site.face), q = Math.sin(site.face);
    (s.own.uTurn.value as Vector4).set(c, q, c * WIND.x + q * WIND.z, c * WIND.z - q * WIND.x);
    s.own.uCold.value = h.temper === "cold" ? 1 : 0;
    (s.own.uSalt.value as Vector3).set(UNDER, site.stilts?.grown ?? 1, site.stilts ? 1 : 0); s.own.uAsh.value = site.forge ? 1 : 0; s.own.uGorge.value = site.hanging ? 1 : 0; { const f = s.kit.hearths[0]; (s.own.uHearth.value as Vector4).set(f?.x ?? 0, f?.y ?? 0, f?.z ?? 0, f?.power ?? 0); }
  }

  let known: Haven | null = null, left: Haven | null = null;
  /** Gives each haven that is asked for a place of its own. */
  function choose(goal: Haven | null, from: Haven | null): void {
    if (goal === known && from === left) return;
    known = goal; left = from;
    for (const h of [goal, from]) {
      if (!h || slots.some((s) => s.haven === h)) continue;
      const s = slots.find((o) => !o.haven || (o.haven !== goal && o.haven !== from));
      if (!s) continue;
      if (cast.of && cast.of === s.site) cast.follow(null, s.site!);
      if (host === s) host = null;
      s.haven = h; s.built = false; s.sent = 0; s.shown = 0; s.cast = 0; s.now = s.there = false; s.site = null; s.rocks?.dispose(); s.rocks = null; s.work = raise(s, h);
      s.door.visible = s.solid.visible = s.holes.visible = s.inner.visible = s.outer.visible = s.again.visible = false;
    }
  }
  /** Goes on building until a time (ms). True when nothing is left to do. */
  function build(until: number): boolean {
    if (skins && !skins.paint(until)) return false;
    for (const s of slots) while (s.work) {
      if (s.work.next().done) { s.work = null; s.built = true; }
      if (performance.now() >= until) return false;
    }
    return doorway.build(until);
  }
  /** Sends the next points to the graphics card. */
  function send(s: Slot, most: number): void {
    const n = Math.min(most, s.kit.points - s.sent), g = s.solid.geometry;
    for (const name of ["aAt", "aOn", "aNormal", "aHow"]) { const a = g.getAttribute(name) as BufferAttribute; a.addUpdateRange(s.sent * a.itemSize, n * a.itemSize); a.needsUpdate = true; }
    s.sent += n;
    if (s.sent < s.kit.points) return;
    const i = g.index!, h = s.holes.geometry, at = h.getAttribute("aAt") as BufferAttribute;
    i.addUpdateRange(0, s.kit.big + s.kit.small); i.needsUpdate = true;
    at.addUpdateRange(0, s.kit.holePoints * 3); at.needsUpdate = true; h.index!.addUpdateRange(0, s.kit.holeCorners); h.index!.needsUpdate = true;
  }

  // What is not in the picture is not drawn. (While everything is made ready behind the loading screen it is.)
  const frustum = new Frustum(), lens = new Matrix4(), ball = new Sphere();
  let cull = false, origins = { x: 0, z: 0 };
  function look(camera: PerspectiveCamera): void {
    if (!cull) return;
    frustum.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const s of slots) {
      if (!s.solid.visible || !s.site) continue;
      // From the wall to past the table, with the smoke that stands over it.
      const at = s.own.uAt.value as Vector4, turn = s.own.uTurn.value as Vector4, half = s.site.far / 2; ball.center.set(at.x - turn.y * half, at.y + 25, at.z + turn.x * half); ball.radius = half + (s.site.forge ? 560 : s.site.hanging ? 215 : 95); // (the smoke of a great chimney drifts far, and a village in a gorge goes on across it)
      const seen = frustum.intersectsSphere(ball); if (seen) {
        // Whoever comes near its gate sees every stone of it: over a few metres that takes the place of the plain one, point by point of the picture, and lies on it as long as both are there.
        const e = camera.matrixWorld.elements, far = Math.hypot(e[12] + origins.x - s.doorX, e[14] + origins.z - s.doorZ), k = !doorway.ready || !s.built ? 0 : smooth(NEAR.from, NEAR.from - NEAR.over, far) * Math.min(1, s.shown);
        s.own.uNear.value = k; s.door.visible = k > 0;
        if (k > 0) { numbers.triangles += s.door.geometry.index!.count / 3; numbers.calls++; }
        if (k >= 1) { const g = s.solid.geometry, { start, count } = g.drawRange; if (start === s.kit.under) { g.setDrawRange(start + s.kit.gate, count - s.kit.gate); numbers.triangles -= s.kit.gate / 3; } }
      }
      if (seen || !s.there) continue;
      // (The beams of a lighthouse sweep far over whoever has it behind them.)
      const beams = s.site.light?.light.lit && ((uniforms.uNight?.value as number) ?? 0) > 0.02;
      s.solid.visible = s.holes.visible = s.inner.visible = false; if (!beams) s.outer.visible = s.again.visible = false;
      if (s === host) people.show(false);
    }
  }

  const light = new Vector3();
  let clock = 0, dawn = -9;
  // After the picture was lost and came back its shadows are empty: draw them anew at once.
  options.renderer?.domElement.addEventListener("webglcontextrestored", () => cast.follow(null, { x: 0, z: 0 }));
  const model: HavensModel = {
    group, numbers, inside: null,
    update(goal, from, x, z, origin, t, dt, y) {
      const began = performance.now(); origins = origin;
      uTime.value = t % 3600; clock += dt;
      choose(goal, from);
      numbers.waiting = !build(began + BUDGET);
      const L = uniforms.uLamp?.value as Vector3 | undefined, night = (uniforms.uNight?.value as number) ?? 0;
      // The nearer one, and the other one if it is in sight at all.
      let nearest: Slot | null = null;
      for (const s of slots) {
        s.door.visible = s.solid.visible = s.holes.visible = s.inner.visible = s.outer.visible = s.again.visible = false;
        s.far = s.site && s.built ? Math.hypot(s.site.x - x, s.site.z - z) : 1e9;
        if (s.site && s.far < seenFrom(s.site) && (!nearest || s.far < nearest.far)) nearest = s;
      }
      numbers.triangles = numbers.calls = 0;
      for (const s of slots) {
        const { site, kit, soft } = s;
        if (!site || s.far > seenFrom(site)) continue;
        s.solid.visible = true;
        if (s.sent < kit.points) { s.solid.geometry.setDrawRange(0, 0); send(s, s.now ? POINTS : SENT); s.shown = s.now ? 1 : 0; if (s.sent < kit.points) continue; }
        // It comes out of the air slowly, however late it was ready.
        s.shown = Math.min(1, s.shown + dt / 2.5);
        (s.own.uAt.value as Vector4).set(site.x - origin.x, site.y, site.z - origin.z, s.shown * smooth(seenFrom(site), seenFrom(site) - APPEARS, s.far));
        if (site.light) { const by = larger(site, s.far), turn = s.own.uTurn.value as Vector4; turn.x = Math.cos(site.face) * by; turn.y = Math.sin(site.face) * by; }
        const cold = s.haven!.temper === "cold", warm = s.haven!.temper === "warm";
        (s.own.uLit.value as Vector4).set(cold ? mix(1.0, 0.76, night) : 1.0, cold ? 0.92 : 0.47, cold ? mix(0.80, 1.0, night) : 0.165, mix(warm ? 0.8 : 0.5, 2.7, night));
        // (It flares up, and then breathes a little: somebody is in there.)
        { const w = s.own.uCalls.value as Vector4, to = model.inside?.(s.haven!) ? 0.92 + 0.08 * Math.sin(t * 1.7) : 0; w.w += (to - w.w) * (1 - Math.exp(-(to > w.w ? 2.6 : 1.1) * dt)); if (w.w < 0.002) w.w = 0; }
        // From afar neither small things nor light and shade on the ground: both have faded before they are left out.
        s.own.uSmall.value = s.far > ROCKY[0] ? smooth(ROCKY[0], ROCKY[1], s.far) : 1 - smooth(0.55 * SMALL[level], 0.97 * SMALL[level], s.far); s.own.uSoft.value = 1 - smooth(0.7 * SOFT[level], 0.99 * SOFT[level], s.far);
        const coarse = kit.core > 0 && s.far > COARSE, first = s.far > ROCKY[0] ? 0 : kit.under, corners = coarse ? kit.core : kit.big + (s.far < SMALL[level] ? kit.small : 0) - first, from = s.far < SOFT[level] ? soft.inner : soft.loose;
        s.solid.geometry.setDrawRange(first, corners); s.holes.geometry.setDrawRange(0, kit.holeCorners); s.innerShape.setDrawRange(0, soft.inner); soft.geometry.setDrawRange(from, soft.corners - from); s.again.geometry.setDrawRange(soft.loose, soft.corners - soft.loose);
        s.holes.visible = kit.holeCorners > 0; s.inner.visible = soft.inner > 0; s.outer.visible = soft.corners > from; s.again.visible = soft.corners > soft.loose;
        numbers.triangles += (corners + (s.holes.visible ? kit.holeCorners : 0) + (s.inner.visible ? soft.inner : 0) + soft.corners - from) / 3;
        numbers.calls += 1 + (s.holes.visible ? 1 : 0) + (s.inner.visible ? 1 : 0) + (s.outer.visible ? 1 : 0);
      }
      // Its people, once one can make them out.
      people.show(false);
      if (nearest && nearest.far < CROWDED) {
        const s = nearest, site = s.site!, c = Math.cos(site.face), q = Math.sin(site.face), dx = x - site.x, dz = z - site.z, close = s.far < 330;
        if (host !== s) { host = s; people.invite(s.kit, level); since = landed = met = flown.value = -1; }
        since = close ? Math.max(0, since) + dt : -1;
        // It stands on the table when it is over it and low.
        const on = Math.hypot(x - s.haven!.table.x, z - s.haven!.table.z) < 33 && (y === undefined || y < site.y + site.deck + 4.5);
        // The birds go up when it touches down, or comes close by low, and later they come back.
        // (Gulls go up for nothing at all, every minute or so.)
        if (flown.value >= 0) { flown.value += dt; if (flown.value > ALOFT) { flown.value = -1; calm = 0; } }
        else if (site.light && (calm += dt) > 22) flown.value = 0;
        else if ((on && landed < 0) || (s.far < 75 && (y ?? 0) < site.y + 45 && since > 0.5 && landed < 0)) flown.value = 0;
        landed = on ? Math.max(0, landed) + dt : -1;
        // Whoever has run to the table stays there until it is far away again.
        met = !close ? -1 : on || met >= 0 ? Math.max(0, met) + dt : -1;
        here.uAt.value = s.own.uAt.value; here.uTurn.value = s.own.uTurn.value; here.uLit.value = s.own.uLit.value; here.uCold.value = s.own.uCold.value; here.uAsh.value = s.own.uAsh.value;
        guest.value.set(c * dx + q * dz, (y ?? site.y + site.deck + 6) - site.y + 1.5, c * dz - q * dx, close ? 1 : 0);
        greet.value.set(since, landed, met);
        here.uCrowd.value = 1 - smooth(0.68 * CROWDED, 0.98 * CROWDED, s.far);
        people.show(true); numbers.triangles += people.triangles; numbers.calls += people.calls;
      }
      // The shadows of the nearer one, now and then: the sun moves slowly.
      if (nearest && options.renderer && L && L.y > 0.02 && nearest.far < SHADED) {
        const s = nearest, site = s.site!;
        if (cast.of !== site || clock - s.cast > (s.far < 400 ? 1 : 4) || light.distanceToSquared(L) > 1e-3) {
          s.cast = clock; light.copy(L);
          caster.uniforms.uAt.value = s.own.uAt.value; caster.uniforms.uTurn.value = s.own.uTurn.value;
          cast.draw(options.renderer, s.solid.geometry, s.rocks!, people.meshes[0].visible ? people.bodies : [], s.solid.geometry.drawRange, site, L, origin);
          // (There are no dunes by the sea, and its own rock is in the picture of the shadows. In a gorge the walls are as well, but not what lies behind the next bend, and the other side of the gorge is not.)
          cast.uniforms.uDune.value = site.light ? -1e4 : duneShade(site.x, site.z, L, site.hanging && s.far < 0.75 * SHADED ? 430 : 70);
          { const h = site.hanging, [ox, oz] = h ? site.world(h.span.b[0], h.span.b[2]) : [0, 0]; cast.uniforms.uBeyond.value = h ? duneShade(ox, oz, L) : -1e4; }
        } else cast.follow(site, origin);
      } else if (!nearest || nearest.site !== cast.of || (L && L.y <= 0.02)) {
        cast.follow(null, origin);
        // (From far away one still sees whether the sun has reached the bottom of a gorge.)
        if (nearest && L && L.y > 0.02 && clock - dawn > 4) { dawn = clock; cast.uniforms.uDune.value = nearest.site!.hanging ? duneShade(nearest.site!.x, nearest.site!.z, L) : -1e4; }
      }
      else cast.follow(nearest.site, origin); // too far for new ones, but the scene's zero point moves on
      cast.strength(nearest ? 1 - smooth(0.75 * SHADED, 0.98 * SHADED, nearest.far) : 0);
      cull = true;
      numbers.build = performance.now() - began;
      numbers.worst = Math.max(numbers.worst * 0.995, numbers.build);
    },
    setLevel(next) { level = next; uLevel.value = next; cast.setSize(next < 1 ? 512 : next < 2 ? 1024 : next < 4 ? 1536 : 2048); },
    async warm(goal, from, origin) {
      cull = false;
      choose(goal, from);
      while (!build(performance.now() + 12)) await new Promise((r) => setTimeout(r, 0));
      for (const s of slots) if (s.built && s.sent === 0) {
        s.now = true;
        // The shadows once, so that their shaders are ready before they are needed.
        if (options.renderer) { caster.uniforms.uAt.value = s.own.uAt.value; caster.uniforms.uTurn.value = s.own.uTurn.value; cast.draw(options.renderer, s.solid.geometry, s.rocks!, people.bodies, { start: 0, count: 3 }, s.site!, light.set(0.5, 0.6, 0.62), origin); cast.follow(null, origin); light.set(0, 0, 0); }
      }
      // Everything is drawn once behind the loading screen, as good as nothing of it, so that the graphics
      // card has made room for both havens. The next update decides what is really seen.
      for (const s of slots) { s.own.uNear.value = 0; s.door.visible = true; for (const m of [s.solid, s.holes, s.inner, s.outer]) { m.visible = true; m.geometry.setDrawRange(0, 0); } }
      for (const m of people.meshes) m.visible = true;
    },
    facing: (h) => faces.get(h)?.face ?? h.wall, across: (h) => faces.get(h)?.far ?? 110, outlook: (h) => sights.get(h) ?? null,
    dispose() {
      doorway.dispose(); for (const s of slots) { s.door.material.dispose(); s.solid.geometry.dispose(); s.solid.material.dispose(); s.holes.geometry.dispose(); s.holes.material.dispose(); s.soft.geometry.dispose(); s.innerShape.dispose(); s.again.geometry.dispose(); s.again.material.dispose(); s.again.removeFromParent(); s.inner.material.dispose(); s.outer.material.dispose(); s.rocks?.dispose(); }
      cast.dispose(); caster.dispose(); people.dispose(); skins?.dispose(); group.removeFromParent();
    },
  };
  /** Looks at the camera just before the picture is drawn. */
  for (const m of people.meshes) m.onBeforeRender = (_r, _s, camera) => { eye.value.setFromMatrixPosition(camera.matrixWorld); };
  for (const s of slots) s.door.onBeforeRender = s.holes.onBeforeRender = s.inner.onBeforeRender = s.outer.onBeforeRender = s.again.onBeforeRender = s.solid.onBeforeRender = (_r, _s, camera) => { eye.value.setFromMatrixPosition(camera.matrixWorld); if (cull && s.kit.points && s.sent >= s.kit.points) s.there = true; };
  model.setLevel(level);
  return model;
}
