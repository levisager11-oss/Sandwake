// The trader's ship as one sees it. It is made once, out of sight and a little with every picture, long before it comes; then only its place, its wings and its light change. Everything in it lies in its own space (world/trader-form.ts).
import { BufferAttribute, BufferGeometry, Group, Matrix3, Matrix4, Mesh, ShaderMaterial, Vector3, Vector4, type DirectionalLight, type Euler, type IUniform, type Object3D, type PerspectiveCamera, type Texture, type WebGLRenderer } from "three";
import type { Pose } from "../../world/ship-way";
import { WIND, WIND_SPEED } from "../../world/dunes";
import { BODY, LOAD, strokeOf, type Stroke } from "../../world/trader-form";
import { CLOTH, Kit, LAMP, mix, ROPE, smooth } from "../havens/kit";
import type { PerLevel, Quality } from "../stage";
import type { DeckLife } from "../../run/deckfolk";
import { createDeckFolk, type DeckFolk } from "./folk";
import { borne, goat } from "./goat";
import { goods } from "./goods";
import { ship } from "./hull";
import { shipShaders, wingShaders } from "./look.glsl";
import { createShipShade, falls, groundShade } from "./shade";
import { soft } from "./soft";
import { wing } from "./wings";

/** From so far off it is seen (m), and over what way it comes out of the air. */
export const SEEN = 7200, APPEARS = 1500;
/** Up to where its small things are drawn (m), for each level of quality. */
export const SMALL_WARES: PerLevel = [90, 140, 220, 320, 520];
/** From afar it is drawn larger than it is, by so much at most, so that one sees what it is; it still only ever grows as one comes nearer. */
const LARGER = 0.9;
export const larger = (far: number): number => 1 + LARGER * smooth(500, 3200, far);
/** Its shadow on the land is seen from so far off (m). */
const SHADED = 3200;
/** Room for the points and corners of the ship, and of what is on it. */
const HULL = [44000, 200000], LOADS = [52000, 260000] as const;
/** What stands on deck is seen from here on (m): farther off it is a few points of the picture. */
export const WARES_SEEN: PerLevel = [700, 1000, 1400, 1800, 2600];

export interface TraderShown {
  /** Where it is, and what its own clock says (s); how much of it is there, 0 to 1. */
  at: Pose; t: number; there: number;
  /** The scene's middle in the world, the eye in the scene, and the time (s). */
  origin: { x: number; z: number }; eye: Vector3; time: number;
  /** How the fin stands (radians). */
  helm: number;
  /** Who is on deck; and which way one looks (in the scene). */
  life: DeckLife | null; looks: Vector3;
}
export interface TraderModel {
  readonly group: Group;
  /** What is drawn over the finished picture: its shadow on the land, smoke, the stars of its lamps. */
  readonly over: Group;
  /** Goes on making it for so long (ms); true once all of it is there. */
  build(ms: number): boolean;
  /** Once a picture; null: there is none. */
  show(s: TraderShown | null): void;
  setLevel(level: Quality): void;
  /** What the figures on its deck need to be in its light: the uniforms of its shadows, and its place. */
  readonly shared: Record<string, IUniform>;
  /** Share of the sun that reaches a place on it at all, for whatever else is lit there. */
  readonly numbers: { triangles: number; calls: number; steps: number; worst: number; built: number; points: number[] };
  dispose(): void;
}

/** How open every point lies to the sky: what stands before it, along the way it faces, a little farther with every look. */
function* openness(k: Kit, to: number): Generator<void> {
  const body = BODY.solid(), load = LOAD.solid(), LOOKS = [0.35, 1.1, 2.8, 6.5], SHARES = [0.30, 0.26, 0.24, 0.20];
  for (let n = 0; n < to; n++) {
    if ((n & 127) === 127) yield; const o = n * 3, q = n * 4, stuff = k.how[q]; if (stuff === ROPE || stuff === LAMP) continue; let nx = k.faces[q] / 127, ny = k.faces[q + 1] / 127, nz = k.faces[q + 2] / 127; const x = k.places[o], y = k.places[o + 1], z = k.places[o + 2]; let left = 1;
    for (let i = 0; i < 4; i++) { const d = LOOKS[i], px = x + nx * d, py = y + ny * d, pz = z + nz * d; let near = d; const a = body(px, py, pz, near); if (a) near = a.d; if (py > -0.2) { const b = load(px, py, pz, near); if (b) near = b.d; } left -= SHARES[i] * (1 - Math.max(0, near) / d) * 0.95; }
    // (Cloth is seen from both sides.)
    if (stuff === CLOTH) left = 0.5 + 0.5 * left; const small = k.faces[q + 3] < 0, was = small ? -1 - k.faces[q + 3] : k.faces[q + 3], now = Math.round(was * Math.max(0.12, left)); k.faces[q + 3] = small ? -1 - now : now;
  }
}

export function createTraderModel(sky: Record<string, IUniform>, o: { skins: Texture; renderer: WebGLRenderer; level?: Quality; lamp?: DirectionalLight }): TraderModel {
  let level = o.level ?? 2; const group = new Group(), over = new Group(), moves: Record<string, IUniform> = { uGoat: { value: new Vector4() }, uGoatWalks: { value: new Vector4() }, uBorne: { value: new Vector4(0, -1e4, 0, 0) }, uTime: { value: 0 } }, shade = createShipShade(moves), eye = new Vector3(), stroke: Stroke[] = [0, 1].map(() => ({ at: 0, bend: 0, turn: 0 })); group.visible = over.visible = false; group.matrixAutoUpdate = false; group.rotation.order = "YXZ"; group.name = "trader";
  const uStroke = { value: [new Vector4(), new Vector4()] }, place = new Matrix4(), turn = new Matrix3(), size = new Vector3(1, 1, 1), uFalls = { value: new Vector4() };
  const own: Record<string, IUniform> = {
    uShip: { value: place }, uShipTurn: { value: turn }, uShipEye: { value: new Vector3() }, uStroke, uWind: { value: new Vector4(0, 1, 1, 0) }, ...moves, uSmall: { value: 1 }, uThere: { value: 1 }, uSkins: { value: o.skins }, uLevel: { value: level as number }, uLit: { value: new Vector4(1, 0.47, 0.165, 1) },
    uEye: { value: eye }, uKeen: { value: null }, uKeenAt: { value: new Matrix4() }, uKeenOn: { value: [0, 1 / 1024] }, ...shade.uniforms,
  };
  const shared = { ...sky, ...own }, numbers = { triangles: 0, calls: 0, steps: 0, worst: 0, built: 0, points: [] as number[] };
  const kits = [new Kit(4711, HULL[0], HULL[1]), new Kit(815, LOADS[0], LOADS[1])], lamps = kits[1].lamps; let solid: Mesh<BufferGeometry, ShaderMaterial> | null = null, wares: Mesh<BufferGeometry, ShaderMaterial> | null = null, wings: Mesh | null = null, loose: Mesh | null = null, below: Mesh | null = null, folk: DeckFolk | null = null, moving = 0; const big = [0, 0], all = [0, 0];
  function* make(): Generator<void> {
    const fine = level > 1 ? 2 : level > 0 ? 1 : 0, material = new ShaderMaterial({ name: "trader", glslVersion: "300 es" as never, vertexShader: shipShaders.vertex, fragmentShader: shipShaders.fragment, uniforms: shared, side: 2 }), made: Mesh<BufferGeometry, ShaderMaterial>[] = []; kits[0].clear(4711, fine); kits[1].clear(815, fine);
    yield* ship(kits[0]); yield* goods(kits[1]); moving = kits[1].points; goat(kits[1]); borne(kits[1]); lamps.push(...kits[0].lamps); kits[0].lamps.splice(0, Infinity, ...lamps);
    for (const [n, kit] of kits.entries()) {
      yield* openness(kit, n ? moving : kit.points); yield* kit.light(); big[n] = kit.big; all[n] = kit.big + kit.small; const [most, corners] = n ? LOADS : HULL; if (kit.points >= most - 1 || all[n] >= corners - 3) console.warn("the trader's ship is too large", n, kit.points, all[n]); kit.close(); yield;
      const g = new BufferGeometry(); g.setAttribute("aAt", new BufferAttribute(kit.places.slice(0, kit.points * 3), 3)); yield; g.setAttribute("aOn", new BufferAttribute(kit.on.slice(0, kit.points * 4), 4)); yield; g.setAttribute("aNormal", new BufferAttribute(kit.faces.slice(0, kit.points * 4), 4, true)); g.setAttribute("aHow", new BufferAttribute(kit.how.slice(0, kit.points * 4), 4, true)); g.setIndex(new BufferAttribute(kit.index.slice(0, all[n]), 1)); yield; made.push(new Mesh(g, material));
    }
    [solid, wares] = made; numbers.points = kits.map((k) => k.points);
    wings = new Mesh(yield* wing(level), new ShaderMaterial({ name: "trader wings", glslVersion: "300 es" as never, vertexShader: wingShaders.vertex, fragmentShader: wingShaders.fragment, uniforms: shared, side: 2 })); yield;
    loose = soft(lamps, kits[1].smokes, shared); below = groundShade(shade, { ...sky, ...own, uFalls });
    for (const m of [solid, wares, wings]) { m.frustumCulled = false; m.matrixAutoUpdate = false; group.add(m); } over.add(below, loose); yield; folk = createDeckFolk(sky, shared, () => lamps); group.add(folk.folk.group); for (const m of folk.folk.group.children) m.matrixAutoUpdate = false; yield; while (!folk.step(1)) yield;
    // (What it was written into is not needed any more.)
    for (const kit of kits) for (const name of ["places", "on", "faces", "how", "index", "holes", "holeIndex"] as const) (kit as unknown as Record<string, unknown>)[name] = kit[name].slice(0, 0);
  }
  let work: Generator<void> | null = make(), casted = -99, now = 0; const light = new Vector3(), last = new Vector3(), lay = new Vector3(), back = new Matrix3(), lens = new Matrix4(), dips = { x: 0, y: 0, z: 0, drop: -1 }; let looked = 0;
  const own0 = (camera: PerspectiveCamera): void => { eye.setFromMatrixPosition(camera.matrixWorld); (own.uShipEye.value as Vector3).copy(eye).applyMatrix4(lens.copy(place).invert()); };
  const model: TraderModel = {
    group, over, shared, numbers,
    build(ms) {
      if (!work) return true; const from = performance.now(); let at = from;
      do { const r = work.next(), then = performance.now(); numbers.steps++; numbers.worst = Math.max(numbers.worst, then - at); numbers.built += then - at; at = then; if (r.done) { work = null; for (const m of [solid!, wares!, wings!]) m.onBeforeRender = (_r, _s, camera) => { own0(camera as PerspectiveCamera); }; return true; } } while (at - from < ms);
      return false;
    },
    show(s) {
      const there = !!s && !work && s.there > 0.002; group.visible = over.visible = there; numbers.triangles = numbers.calls = 0; if (!there || !s || !solid || !wares || !wings || !loose || !below) return;
      const { at, origin } = s, far = Math.hypot(at.x - origin.x - s.eye.x, at.y - s.eye.y, at.z - origin.z - s.eye.z), by = larger(far), dt = Math.max(0, Math.min(0.2, s.time - now)); now = s.time;
      group.position.set(at.x - origin.x, at.y, at.z - origin.z); (group.rotation as Euler).set(at.nod, -at.way, -at.roll); group.updateMatrix(); group.updateMatrixWorld(true); turn.setFromMatrix4(group.matrixWorld); place.copy(group.matrixWorld); if (by > 1) place.scale(size.setScalar(by));
      eye.copy(s.eye); (own.uShipEye.value as Vector3).copy(eye).applyMatrix4(lens.copy(place).invert()); own.uTime.value = s.time % 3600; own.uThere.value = Math.min(1, s.there) * smooth(SEEN, SEEN - APPEARS, far);
      stroke.forEach((k, i) => { strokeOf(s.t, i > 0, k); const h = 0.02; const a = k.at, b = k.bend, w = k.turn; strokeOf(s.t + h, i > 0, k); uStroke.value[i].set(a, b, w, Math.max(-1, Math.min(1, (k.at - a) / h / 0.30))); });
      // The air it meets: the wind, less its own way through it.
      { const x = WIND.x * WIND_SPEED - at.vx, z = WIND.z * WIND_SPEED - at.vz, sn = Math.sin(at.way), cs = Math.cos(at.way), l = Math.hypot(x, z) || 1; (own.uWind.value as Vector4).set((x * cs + z * sn) / l, (z * cs - x * sn) / l, Math.min(1.5, l / 11), s.helm); }
      const night = (sky.uNight?.value as number) ?? 0; (own.uLit.value as Vector4).set(1, 0.47, 0.165, mix(0.55, 2.7, night));
      const fine = far < SMALL_WARES[level]; own.uSmall.value = 1 - smooth(0.6 * SMALL_WARES[level], 0.97 * SMALL_WARES[level], far); solid.geometry.setDrawRange(0, fine ? all[0] : big[0]); wares.geometry.setDrawRange(0, fine ? all[1] : big[1]); wares.visible = far < WARES_SEEN[level];
      // One's own aircraft throws a sharp shadow on the deck: that is the lamp's own picture of it.
      if (o.lamp) { const { shadow } = o.lamp, near = far < 160 && !!shadow.map?.depthTexture; own.uKeen.value = near ? shadow.map!.depthTexture : null; (own.uKeenOn.value as number[])[0] = near ? 0.96 * smooth(160, 120, far) : 0; (own.uKeenOn.value as number[])[1] = 1 / shadow.mapSize.x; own.uKeenAt.value = shadow.matrix; }
      // Its shadows on itself, now and then: sun and ship turn slowly against each other.
      const L = sky.uLamp?.value as Vector3 | undefined; if (L && L.y > 0.02) { light.copy(L).applyMatrix3(back.copy(turn).transpose()); if (s.time - casted > (far < 60 ? 0.4 : far < 500 ? 1.5 : 8) || s.time < casted || last.distanceToSquared(light) > 2e-4) { casted = s.time; last.copy(light); shade.draw(o.renderer, wares.visible ? [solid.geometry, wares.geometry] : [solid.geometry], light); numbers.calls += 2; } shade.strength(smooth(0.02, 0.06, L.y)); } else shade.strength(0);
      loose.visible = own.uThere.value > 0.004;
      numbers.triangles += ((fine ? all[0] : big[0]) + (wares.visible ? fine ? all[1] : big[1] : 0)) / 3 + 4 * wings.geometry.index!.count / 3 + loose.geometry.index!.count / 3; numbers.calls += wares.visible ? 4 : 3;
      // And on the land.
      if (L && --looked < 0) { looked = 3; falls(at.x, at.y - 8, at.z, L, dips); }
      const clear = L && dips.drop > 0 ? smooth(0.10, 0.22, L.y) * (1 - smooth(0.7 * SHADED, SHADED, Math.hypot(dips.x - origin.x - s.eye.x, dips.z - origin.z - s.eye.z))) * own.uThere.value * smooth(1200, 700, dips.drop) : 0; below.visible = clear > 0.01; if (below.visible && L) {
        uFalls.value.set(dips.x - origin.x, dips.y, dips.z - origin.z, clear); const flat = Math.hypot(L.x, L.z) || 1, reach = 74 + 24 * flat / L.y; below.position.set(dips.x - origin.x, dips.y, dips.z - origin.z); below.scale.set(2 * reach, 90, 2 * reach); below.updateMatrixWorld(); numbers.calls++; numbers.triangles += 12;
      }
      // Whoever is on it.
      const { life } = s; if (life) { const { goat: g, borne: b } = life; (moves.uGoat.value as Vector4).set(g.x, g.z, g.yaw, g.down); (moves.uGoatWalks.value as Vector4).set(g.gait, g.pace, 0, 0); if (b) (moves.uBorne.value as Vector4).set(b.x, b.y, b.z, b.turn); else (moves.uBorne.value as Vector4).set(0, -1e4, 0, 0); }
      if (folk) { lay.copy(s.looks).applyMatrix3(back.copy(turn).transpose()); if (!L || L.y <= 0) light.set(0, -1, 0); folk.show(life?.people ?? [], light, own.uShipEye.value as Vector3, lay, far, s.time, dt); if (folk.folk.group.visible) { numbers.triangles += folk.folk.numbers.triangles; numbers.calls += folk.folk.numbers.calls; } }
    },
    setLevel(next) { level = next; own.uLevel.value = next; shade.setSize(next); casted = -99; },
    dispose() { for (const m of [solid, wares, wings, loose, below] as (Mesh | null)[]) if (m) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } shade.dispose(); folk?.dispose(); group.removeFromParent(); (over as Object3D).removeFromParent(); },
  };
  model.setLevel(level); return model;
}
