// Puts an aircraft together from its kit and moves it.
//
// Three draw calls: everything hard is one mesh whose parts hang on joints (in full for close by, or plainer
// for afar), the skin of wings and tail is one soft mesh shaped on the processor, and the canopy glass is the third.
import { Box3, Group, Mesh, Skeleton, SkinnedMesh, Sphere, Vector3, type DataTexture } from "three";
import type { CargoKind } from "../../run/journey";
import type { AircraftModel, Pose } from "../api";
import { clothMaterial } from "./cloth";
import { aim, back, copy, frame, into, lift, outOf, pitch, place, walk, type Frame } from "./frame";
import { glassMaterial } from "./glass";
import { createHarm, type Spot } from "./harm";
import {
  ARM, BEAK, BLADE, BODY, DART, EDGE, EDGE_JOINTS, FLOOR, FORE, GILL, GILLS, HAND, HEAD, LAMP, LID, LOAD, LOADS, LOOK, PILOT, RAM, RIB, RIB_JOINTS, ROPE, SHANK, SPUR, TAIL, TAIL_WIRE, THIGH, TOES, VANE, WIRE, jointsFor, petAt, sideJoints, sideOf,
} from "./joints";
import type { Kit, Point } from "./kit";
import { createLife } from "./life";
import { metalMaterial } from "./metal";
import { createPet, type PetState } from "./pet";
import { AHEAD, EYES, foldPillion, type Berth } from "./pillion";
import { createRest } from "./rest";
import { NODES, createRig, solve } from "./rig";
import { SEA, type SailId } from "./sails";
import { castMaterial, castPlainly, within } from "./shadow";
import { CLOTH_SIZE } from "./sheet";
import { createSkin } from "./skin";
import { SMOOTH, alive, discard, makeStock, type Stock } from "./stock";
import { createLeg, createTail, feetOf, solveLeg, solveTail } from "./tail";

export type { Kit, Ram } from "./kit";
export type { Berth } from "./pillion";
export type { PetState } from "./pet";

export interface Craft extends AircraftModel {
  /** Shows what it carries. */
  cargo(kind: CargoKind | null): void;
  /** Finer cloth from level 2 on, and the full form from any distance on level 3. Costs nothing to change. */
  setLevel(level: number): void;
  /** Seen from its own cabin only the wings, the tail and what drives them are there, in full, each wing `apart` metres farther out. */
  inside(on: boolean, apart?: number): void;
  /** For getting the graphics card ready a piece at a time. */
  readonly textures: readonly DataTexture[];
  /** How many darts are left under the wings. */
  setDarts?(left: 0 | 1 | 2): void;
  /** Its lamp: 0 a dull ember, 1 a glaring flare that lights up what stands before it. */
  setLamp?(much: number): void;
  /** The places where harm can show. `kind` says what is done there. */
  readonly sores: readonly { kind: "cloth" | "rib" | "cable" }[];
  /** How bad it is at each, 0 (whole) to 1. In between one sees it being mended: stitches that appear one after the other, a rib bent
   * straight, a cable drawn tight. What was mended keeps its patch or splint until this is called with -1, which makes it as new. */
  harm(at: number, much: number): void;
  /** Where that place is now, in the scene the aircraft stands in, and which way it faces. */
  sore(at: number, out: Spot): void;
  /** Where a rope is made fast: 0 the nose, 1 the tail, 2 the right shoulder, 3 the left one. In the scene, wherever the pose has put it. */
  hitch(at: 0 | 1 | 2 | 3, out: { x: number; y: number; z: number }): void;
  /** The pilot has climbed out: the seat is empty, the canopy stands open. */
  vacant(on: boolean): void;
  /** The second seat, which looks to the rear: 0 folded away, 1 out, and where it is on the way (a second and a half is a good time for
   * it). `taken`: somebody sits there, with the strap across. Costs nothing to call again with the same. */
  seat?(out: number, taken?: boolean): void;
  /** The animal in its basket behind the pilot, and how it is; null: none is on board. Every picture, after `update`. (`sees` and `held` are given in the scene; `head`: there its head is told.) */
  pet?(q: PetState | null, t: number, dt: number, head?: { x: number; y: number; z: number }): void;
  /** Where somebody on it is, while it is out. */
  berth?(out: Berth): void;
  /** How high the sand lies at a place of the scene the aircraft stands in: with it each foot stands on its own bit of sand, also on a crest. */
  underfoot(sand: ((x: number, z: number) => number) | null): void;
  /** Where a foot stands (0 the right one, 1 the left one), in the scene. */
  foot(left: 0 | 1, out: { x: number; y: number; z: number }): void;
  /** How hard a storm blows over it while it rests on the sand (m/s). Without one there is always a breeze. */
  gale(speed: number): void;
  /**
   * Paints another sail (null: the cloth it was built with) in small steps, out of sight; with the last one it is there. It uses the
   * textures there are. Whoever changes their mind drops this one and starts another. What shares its paint with others keeps it.
   */
  sail(id: SailId | null): Generator<void>;
  /** A wing snaps at the wrist and hangs (1 the right one, -1 the left one); 0 makes it whole again. */
  broken?(side: -1 | 0 | 1): void;
}

/** How much the line on the sail of the last sea shines by itself: by day nobody sees that, by night it is as bright as what the moon lights. */
const GLEAM = 0.12, shines = (id: SailId | null): number => id === SEA ? GLEAM : 0;

export interface CraftOptions {
  /** false paints at half the size, for small memories: a quarter of the time and of the space. */
  fine?: boolean;
  /** The level of quality, 0 to 4. */
  level?: number;
  /** The sail it wears from the start. */
  sail?: SailId | null;
}

/** Joints written straight into the texture the graphics card reads, without a tree of objects. */
export class Joints extends Skeleton {
  constructor(count: number) {
    super(new Array(count).fill(null), []);
    this.computeBoneTexture();
  }
  override calculateInverses(): void { /* parts are modelled in their joint's own space */ }
  override update(): void { if (this.boneTexture) this.boneTexture.needsUpdate = true; }
}

/** Builds it in small pieces: whoever calls it may let a picture pass between two of them. */
export function* makeCraft(kit: Kit, options: CraftOptions = {}): Generator<void, Craft> {
  let stock = alive.get(kit);
  if (!stock) {
    stock = yield* makeStock(kit, !kit.common && (options.fine ?? true), kit.common ? null : options.sail ?? null);
    // (Somebody else may have been quicker.)
    const other = alive.get(kit);
    if (other) { discard(stock); stock = other; } else if (kit.common) alive.set(kit, stock);
  }
  return assemble(kit, stock, options.level ?? 2);
}

/** One aircraft of its own: what moves, and what shines. */
function assemble(kit: Kit, stock: Stock, level: number): Craft {
  const { wing: bones, tail: fanPlan } = kit.skin, RIBS = bones.ribs.length, side = (left: number): number => sideOf(left, RIBS);
  const { body, small, metal, linen } = stock, skin = stock.first ?? createSkin(kit.skin), group = new Group();
  stock.first = null; stock.users++;
  const seen = within(), hard = metalMaterial(metal, seen, kit.grain), { material: cloth, setLevel: weave, gleam } = clothMaterial(linen, kit.skin.sheet, level, seen), glass = glassMaterial(); gleam.value = shines(stock.sail);

  const joints = new Joints(jointsFor(RIBS, kit.pet && kit.ropes.length));
  const machine = new SkinnedMesh(body, hard), distant = small && new SkinnedMesh(small, hard), bodies = distant ? [machine, distant] : [machine], shade = castMaterial(seen), veil = castMaterial(seen);
  for (const m of bodies) { m.bindMode = "detached"; m.skeleton = joints; }
  // Known beforehand: working it out would mean moving every point on the processor.
  const { reach } = kit, room = new Box3(new Vector3(-reach.x, reach.low, reach.front), new Vector3(reach.x, reach.high, reach.rear));
  const ball = new Sphere(new Vector3(0, 0, (reach.front + reach.rear) / 2), Math.hypot(reach.x, (reach.rear - reach.front) / 2));
  for (const m of bodies) { m.boundingBox = room; m.boundingSphere = ball; }
  skin.geometry.boundingBox = room;
  skin.geometry.boundingSphere = ball;
  const sails = new Mesh(skin.geometry, cloth), canopy = kit.glass ? new Mesh(kit.glass(), glass) : null;
  castPlainly(machine, shade, body); if (distant) castPlainly(distant, shade, small!); castPlainly(sails, veil, skin);
  for (const m of [machine, sails, canopy, distant]) if (m) { m.frustumCulled = false; m.castShadow = m !== canopy; m.receiveShadow = true; group.add(m); }
  // The full form is only for close by, and for the highest level. What the other one leaves out is smaller than a
  // pixel and a half at the moment of the change, which waits for a clear step either way.
  let full = level > 2, off = false, within0 = false;
  if (kit.common) {
    // Kilometres away it would be a few grey specks. So it seems a little nearer than it is, the farther the more: it still
    // only ever grows as it comes. And whoever is not in the picture, or in the sun's picture of the player, is not drawn.
    for (const m of [machine, sails]) {
      m.frustumCulled = true;
      m.onBeforeRender = (_r, _s, camera) => {
        const p = camera.matrixWorld.elements, o = group.matrixWorld.elements, far = Math.hypot(p[12] - o[12], p[13] - o[13], p[14] - o[14]) / camera.projectionMatrix.elements[5];
        const size = Math.sqrt(Math.max(1, far / 100)), w = m.matrixWorld.elements;
        for (let i = 0; i < 12; i++) w[i] = o[i] * size;
      };
    }
  }
  if (distant) distant.visible = false;
  if (distant) for (const m of bodies) m.onBeforeRender = (_r, _s, camera) => {
    const p = camera.matrixWorld.elements, o = m.matrixWorld.elements, far = Math.hypot(p[12] - o[12], p[13] - o[13], p[14] - o[14]) / camera.projectionMatrix.elements[5];
    off = !full && !within0 && far > kit.away * (off ? 0.95 : 1.05);
  };
  if (canopy) { canopy.renderOrder = 2; canopy.userData.shadow = false; }
  const rest = createRest(kit.sits, kit.legs), hull = [...bodies, sails];
  for (const m of [...hull, canopy]) if (m) m.matrixAutoUpdate = false;

  const wings = [createRig(bones), createRig(bones)], bent = wings.map((w) => w.ribs), fan = createTail(fanPlan), legs = [createLeg(), createLeg()];
  const tips = { left: new Vector3(), right: new Vector3() };
  const spare = frame(), head = frame(), beak = frame(), pilot = frame(), look = frame(), cover = frame(), life = createLife(kit.soft);
  const loads = kit.loads.map(() => frame());

  /** Writes one joint. `along` shifts the part back along its own x axis. */
  function put(joint: number, f: Frame, mirror: boolean, along = 0): void {
    const m = joints.boneMatrices as Float32Array, a = joint * 16, s = mirror ? -1 : 1;
    m[a] = f[0]; m[a + 1] = f[1] * s; m[a + 2] = f[2] * s;
    m[a + 4] = f[3] * s; m[a + 5] = f[4]; m[a + 6] = f[5];
    m[a + 8] = f[6] * s; m[a + 9] = f[7]; m[a + 10] = f[8];
    m[a + 12] = (f[9] - f[0] * along) * s; m[a + 13] = f[10] - f[1] * along; m[a + 14] = f[11] - f[2] * along;
    m[a + 15] = 1;
  }
  /** Moves a whole mesh. */
  function stand(mesh: Mesh, f: Frame): void { mesh.matrixWorldNeedsUpdate = true; mesh.matrix.set(f[0], f[3], f[6], f[9], f[1], f[4], f[7], f[10], f[2], f[5], f[8], f[11], 0, 0, 0, 1); }
  /** Nothing of a joint is seen: all its points fall together. */
  function hide(joint: number): void { const m = joints.boneMatrices as Float32Array, a = joint * 16; m.fill(0, a, a + 15); m[a + 15] = 1; }
  put(BODY, frame(), false);
  const { darts, lamp } = kit;
  function setDarts(left: 0 | 1 | 2): void {
    // The right one goes first.
    darts!.forEach((at, i) => { if (left > 1 || (left === 1 && i === 1)) put(DART + i, place(spare, at[0], at[1], at[2]), false); else hide(DART + i); });
    sparks = left > 0;
  }
  let sparks = false, snapped: -1 | 0 | 1 = 0, hangs = 0, falls = 0;
  if (darts) { hard.emissive.setRGB(1, 0.55, 0.22); setDarts(2); }
  function setLamp(much: number): void {
    const v = Math.min(1, Math.max(0, much));
    hard.emissive.setRGB(1, 0.2 + 0.2 * v, 0.03 + 0.07 * v);
    hard.emissiveIntensity = 0.75 + 26 * v * v;
  }
  if (lamp) { put(LAMP, place(spare, lamp[0], lamp[1], lamp[2]), false); setLamp(0); }
  function broken(which: -1 | 0 | 1): void { snapped = which; hangs = falls = 0; }

  function wire(joint: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, mirror: boolean, fat = 1): void {
    const d = aim(spare, ax, ay, az, bx, by, bz, 0.1, 1, 0.2);
    spare[0] *= d; spare[1] *= d; spare[2] *= d;
    if (fat !== 1) for (let i = 3; i < 9; i++) spare[i] *= fat;
    put(joint, spare, mirror);
  }

  // --- Harm, and an empty seat ---
  let empty = false, lid = 0, swings = 0, sorry: readonly string[] = [];
  const { pillion } = kit;
  let folded = 0, sat = false, petted = false; const calf = kit.pet && createPet(), first = petAt(RIBS, kit.ropes.length), near = frame(), own0 = frame();
  const dress = (): void => { const names = [...sorry, ...(empty ? ["vacant", "open", "rings"] : []), ...(!pillion ? [] : folded ? ["seat", sat ? "belt" : "loose"] : petted ? [] : ["pack"]), ...(petted ? ["pet"] : [])]; body.wear(names); small?.wear(names); };
  function seat(out: number, taken = false): void {
    const to = Math.min(1, Math.max(0, out));
    if (to === folded && taken === sat) return;
    const other = !to !== !folded || taken !== sat;
    if (to !== folded) foldPillion(pillion!, to, (joint, f) => put(joint, f, false));
    folded = to; sat = taken; skin.tied = petted ? 1 : to;
    if (other) dress();
  }
  function berth(out: Berth): void {
    const { hip, boot, grip } = pillion!, f = rest.trunk;
    const at = (v: Vector3, x: number, y: number, z: number): void => { v.set(px(f, x, y, z), py(f, x, y, z), pz(f, x, y, z)); };
    at(out.hip, hip[0], hip[1], hip[2]); at(out.eye, hip[0], hip[1] + EYES, hip[2] + AHEAD);
    for (let i = 0; i < 2; i++) { const way = i ? 1 : -1; at(out.boots[i], way * boot[0], boot[1], boot[2]); at(out.grips[i], way * grip[0], grip[1], grip[2]); }
    out.lean = Math.atan2(f[5], f[4]);
  }
  if (pillion) { foldPillion(pillion, 0, (joint, f) => put(joint, f, false)); dress(); }
  function pet(q: PetState | null, t: number, dt: number, head0?: { x: number; y: number; z: number }): void {
    if (!!q !== petted) { petted = !!q; skin.tied = petted ? 1 : folded; dress(); } if (!q) return;
    // (Whoever sits down behind the pilot has it moved out of their way.)
    const { z: z0, behind, k, top } = kit.pet!, z = z0 + (behind - z0) * folded, y = top(z), rise = top(z + 0.3) - top(z - 0.3), f = pitch(place(near, 0, y, z), Math.atan2(-rise, 0.6)); for (let i = 0; i < 9; i++) f[i] *= k;
    // From the scene into the space of the body.
    const seen0 = (p: { x: number; y: number; z: number }): { x: number; y: number; z: number } => { const m = machine.matrixWorld.elements; for (let i = 0; i < 12; i++) own0[i] = m[i + Math.floor(i / 3)]; place(spare, p.x, p.y, p.z); into(own0, spare, spare); return { x: spare[9], y: spare[10], z: spare[11] }; };
    const way = Math.atan2(machine.matrixWorld.elements[8], machine.matrixWorld.elements[10]);
    calf!.move({ ...q, sees: q.sees && seen0(q.sees), held: q.held && { ...q.held, ...seen0(q.held), yaw: q.held.yaw + way } }, f, t, dt);
    calf!.frames.forEach((g, i) => { if (within0 || i && q.gone) hide(first + i); else put(first + i, g, false); });
    if (head0) { const g = calf!.frames[3]; head0.x = g[9]; head0.y = g[10]; head0.z = g[11]; inScene(head0); }
  }
  /** Height of the sand under the body at z 0, and how much it rises to the rear. */
  const sand: [number, number] = [-1e3, 0], under = feetOf(kit.legs);
  let ground: ((x: number, z: number) => number) | null = null;
  /** The sand at a place of the aircraft, against the plane of its feet. */
  const under0 = (x: number, z: number): number => { const m = group.matrix.elements; return (ground!(m[0] * x + m[4] * under + m[8] * z + m[12], m[2] * x + m[6] * under + m[10] * z + m[14]) - (m[1] * x + m[5] * under + m[9] * z + m[13])) / Math.max(0.3, m[5]); };
  const hurt = createHarm({
    sores: kit.sores ?? [], skin, bones: bones.ribs, sand, put: (joint, f, along) => put(joint, f, false, along), hide,
    wear(names) { sorry = names; dress(); },
    joint(n, out) { const m = joints.boneMatrices as Float32Array, a = n * 16; for (let i = 0; i < 12; i++) out[i] = m[a + i + Math.floor(i / 3)]; return out; },
  });

  /** Turns a part modelled in the aircraft's space about a hinge on the hull that runs round it. */
  function hinge(joint: number, h: readonly number[], angle: number, mirror: boolean): void {
    const [x, y, z, a, b] = h, c = Math.cos(angle), s = Math.sin(angle), v = 1 - c;
    // Rotation about the axis (a, b, 0).
    spare[0] = c + a * a * v; spare[1] = a * b * v; spare[2] = -b * s;
    spare[3] = a * b * v; spare[4] = c + b * b * v; spare[5] = a * s;
    spare[6] = b * s; spare[7] = -a * s; spare[8] = c;
    spare[9] = x - (spare[0] * x + spare[3] * y + spare[6] * z);
    spare[10] = y - (spare[1] * x + spare[4] * y + spare[7] * z);
    spare[11] = z - (spare[2] * x + spare[5] * y + spare[8] * z);
    put(joint, spare, mirror);
  }

  /** Turns what is modelled in the aircraft's space about a point: to the right, nose up, right side down. */
  function nod(f: Frame, at: Point, yaw: number, up: number, roll: number): void {
    walk(f, at[0], at[1], at[2]);
    back(f, yaw); pitch(f, up); lift(f, -roll);
    walk(f, -at[0], -at[1], -at[2]);
  }

  /** A place given in a joint's own space. */
  const px = (f: Frame, x: number, y: number, z: number): number => f[9] + f[0] * x + f[3] * y + f[6] * z;
  const py = (f: Frame, x: number, y: number, z: number): number => f[10] + f[1] * x + f[4] * y + f[7] * z;
  const pz = (f: Frame, x: number, y: number, z: number): number => f[11] + f[2] * x + f[5] * y + f[8] * z;

  const own: Pose | null = kit.manner ? { left: { flap: 0, sweep: 0, twist: 0, fold: 0, hand: 0, billow: 0 }, right: { flap: 0, sweep: 0, twist: 0, fold: 0, hand: 0, billow: 0 }, tailSpread: 0, tailPitch: 0, tailRoll: 0, legs: 0, phase: 0, power: 0, shiver: 0, strain: 0, headYaw: 0, headPitch: 0, headRoll: 0, stand: 0 } : null;
  const { tendons, rams } = kit;
  /** What is left of a wing with a broken wrist: the arm no longer carries, it is thrown about. */
  const limp: Pose["left"] = { flap: 0, sweep: 0, twist: 0, fold: 0, hand: 0, billow: 0 };
  function droop(p: Pose["left"], t: number): void {
    const k = Math.min(1, hangs);
    limp.flap = p.flap * (1 - 0.6 * k) + k * (0.16 + 0.1 * Math.sin(t * 7.1)); limp.sweep = p.sweep + 0.22 * k; limp.twist = p.twist * (1 - k) + 0.12 * k * Math.sin(t * 11.7);
    limp.fold = p.fold * (1 - 0.7 * k) + 0.12 * k; limp.hand = p.hand * (1 - k); limp.billow = p.billow * (1 - k) + 0.35 * k * Math.sin(t * 13.3);
  }

  // Two sheets of four megabytes in one picture would be too much: the relief, which hardly differs, follows the colour two pictures later.
  let late = 0;
  function* sail(id: SailId | null): Generator<void> {
    if (kit.common) return;
    const { map, form } = yield* kit.paintSoft(skin.plan, linen.map.image.width / CLOTH_SIZE, SMOOTH, id);
    linen.map.image = map.image; linen.form.image = form.image;
    linen.map.needsUpdate = true; late = 3; gleam.value = shines(id);
  }

  function update(asked: Pose, speed: number, t: number, dt: number): void {
    if (late && !--late) linen.form.needsUpdate = true;
    if (distant) { machine.visible = !off; distant.visible = off; }
    // The heads of the darts spark, never twice alike.
    if (sparks) hard.emissiveIntensity = 1.6 + 5 * Math.max(0, Math.sin(t * 37) * Math.sin(t * 23.7 + 1) * Math.sin(t * 5.1)) ** 2;
    if (snapped && dt > 0) {
      // A broken hand falls, swings, and is torn about by the air.
      const h = Math.min(dt, 0.05);
      falls += (34 * (1.05 + 0.2 * Math.sin(t * 9.3) * Math.sin(t * 2.9) - hangs) - 3.4 * falls) * h; hangs = Math.max(0, hangs + falls * h);
    }
    const pose = own ? kit.manner!(asked, speed, t, own) : asked;
    rest.update(pose, t, within0);
    const shiver = Math.min(1, Math.max(0, pose.shiver, 0.013 * rest.gale * rest.share));
    speed += rest.breeze;
    life.update(pose, speed, dt);
    rest.tick(life, t);
    if (ground && rest.share) group.updateMatrix();
    if (rest.share) { const { trunk } = rest; sand[0] = (under - trunk[10]) / trunk[4]; sand[1] = -trunk[7] / trunk[4]; } else sand[0] = -1e3;
    if (empty) { const { neck, beak } = life; neck.yaw = beak.yaw = neck.roll = 0; neck.pitch = -0.05; beak.pitch = -0.02; }
    // The canopy falls open and nods a little; in a gust it rattles.
    if (kit.lid && (empty || lid || swings)) {
      const h = Math.min(dt, 0.05), to = empty ? 0.86 + 0.012 * Math.min(4, rest.breeze / 8) * Math.sin(t * 5.3) : 0;
      swings += (52 * (to - lid) - 6.5 * swings) * h; lid = Math.max(0, lid + swings * h);
      if (!empty && lid < 1e-3) lid = swings = 0;
    }
    for (const m of hull) stand(m, rest.trunk);

    const { neck } = life;
    place(head, 0, neck.rise, 0);
    nod(head, kit.neck, neck.yaw, neck.pitch, neck.roll);
    copy(beak, head);
    nod(beak, kit.jaw, life.beak.yaw, life.beak.pitch, 0);
    put(HEAD, head, false); put(BEAK, beak, false);
    copy(pilot, head);
    nod(pilot, kit.seat, 0, -life.pilot.bow, life.pilot.lean);
    copy(look, pilot);
    nod(look, kit.nape, life.pilot.yaw, life.pilot.nod, 0.3 * life.pilot.lean);
    if (empty) { hide(PILOT); hide(LOOK); } else { put(PILOT, pilot, false); put(LOOK, look, false); }
    copy(cover, head);
    if (lid) nod(cover, kit.lid!, 0, lid, 0);
    put(LID, cover, false);
    copy(spare, head);
    if (lid) walk(spare, 0, -(kit.deep ?? 0) * Math.min(1, lid / 0.5), 0);
    put(FLOOR, spare, false);
    if (canopy) stand(canopy, outOf(rest.trunk, cover, spare));

    // The gills breathe with every beat and stand open when the wings are strained.
    const open = Math.min(1, 0.06 + 0.62 * pose.strain + 0.5 * pose.power * (0.5 + 0.5 * Math.cos(pose.phase * 2 * Math.PI)));
    for (let left = 0; left < 2; left++) {
      const gone = snapped === (left ? -1 : 1), p = gone ? limp : rest.wing(left ? pose.left : pose.right, left), rig = wings[left], j = side(left), mirror = left === 1, soft = life.sides[left];
      if (gone) droop(left ? pose.left : pose.right, t);
      solve(bones, rig, p, gone ? 0.6 : shiver, t, left * 1.3, soft, gone ? hangs : 0, rest.roof);
      hurt.wing(left, rig.ribs, life, t);
      skin.wing(left, rig, soft, life, head, p.fold);
      put(j + ARM, rig.arm, mirror);
      put(j + FORE, rig.fore, mirror);
      put(j + HAND, rig.hand, mirror);
      for (let r = 0; r < RIBS; r++) {
        const step = bones.ribs[r].length / (RIB_JOINTS - 1);
        for (let k = 0; k < RIB_JOINTS; k++) put(j + RIB + r * RIB_JOINTS + k, rig.ribs[r][k * 2], mirror, k * step);
      }
      for (let e = 0; e < EDGE_JOINTS; e++) put(j + EDGE + e, skin.edges[left][e], mirror, e);

      const a = rig.arm;
      for (let i = 0; i < rams.length; i++) {
        const { from, to, barrel, rod } = rams[i];
        const x = px(a, to[0], to[1], to[2]), y = py(a, to[0], to[1], to[2]), z = pz(a, to[0], to[1], to[2]);
        aim(spare, from[0], from[1], from[2], x, y, z, 0, 0, 1);
        put(j + RAM + i * 2, spare, mirror);
        if (rod) {
          aim(spare, x, y, z, from[0], from[1], from[2], 0, 0, 1);
          put(j + RAM + i * 2 + 1, spare, mirror);
        } else {
          const d = Math.hypot(x - from[0], y - from[1], z - from[2]), k = Math.min(1, barrel / d);
          // Squeezed, the bellows bulges; drawn out, it gets thin.
          const fat = Math.min(1.75, Math.max(0.85, 0.94 * (0.5 / Math.max(0.12, d - barrel)) ** 0.45));
          wire(j + RAM + i * 2 + 1, x, y, z, x + (from[0] - x) * (1 - k), y + (from[1] - y) * (1 - k), z + (from[2] - z) * (1 - k), mirror, fat);
        }
      }
      // Tendons: from the shoulder over the elbow's pulley to the hand, one in front, one behind.
      const f = rig.fore, h = rig.hand;
      for (let w = 0; w < 2; w++) {
        const z = w ? tendons.apart : -tendons.apart, [ax, ay] = tendons.arm, [hx, hy] = tendons.hand;
        const ex = px(f, 0, tendons.elbow, z), ey = py(f, 0, tendons.elbow, z), ez = pz(f, 0, tendons.elbow, z);
        wire(j + WIRE + w * 2, px(a, ax, ay, z * 2), py(a, ax, ay, z * 2), pz(a, ax, ay, z * 2), ex, ey, ez, mirror);
        wire(j + WIRE + w * 2 + 1, ex, ey, ez, px(h, hx, hy, z), py(h, hx, hy, z), pz(h, hx, hy, z), mirror);
      }
      solveLeg(kit.legs, legs[left], pose.legs, soft, 1 - pose.stand);
      rest.kneel(legs[left], left, dt, ground && under0);
      put(j + THIGH, legs[left].thigh, mirror); put(j + SHANK, legs[left].shank, mirror);
      put(j + TOES, legs[left].toes, mirror); put(j + SPUR, legs[left].spur, mirror);

      for (let g = 0; g < Math.min(GILLS, kit.gills.length); g++) hinge(j + GILL + g, kit.gills[g], -kit.gape * open * (1 - 0.08 * g), mirror);

      // The plate over the shoulder is lifted by the arm turning under it, and slides with it.
      place(spare, kit.blade[0], kit.blade[1], 0);
      lift(spare, (0.02 + 0.21 * Math.max(0, p.flap + 0.12) * (1 - 0.7 * p.fold)) * kit.heave);
      walk(spare, -kit.blade[0], -kit.blade[1], (0.1 * p.sweep + 0.05 * p.flap) * kit.heave);
      put(j + BLADE, spare, mirror);

      const tip = rig.ribs[bones.tip][NODES - 1];
      (left ? tips.left : tips.right).set(tip[9] * (mirror ? -1 : 1), tip[10], tip[11]);
    }
    const { tail, load } = life;
    solveTail(fanPlan, fan, tail.spread, tail.tip - rest.tail, tail.roll, tail.lag, shiver, t);
    hurt.tail(fan.vanes, life, t);
    skin.tail(fan.vanes, -0.05 + tail.tip * 0.25, shiver, t);
    put(TAIL, fan.hub, false);
    for (let k = 0; k < fanPlan.vanes; k++) put(VANE + k, fan.vanes[k], false);
    for (let i = 0; i < fan.wires.length; i++) put(TAIL_WIRE + i, fan.wires[i], false);

    // What hangs swings about where it hangs, each piece a little otherwise.
    for (let i = 0; i < Math.min(LOADS, loads.length); i++) {
      const { at, free } = kit.loads[i], f = place(loads[i], at[0], at[1] + load.up * free * 0.5, at[2]);
      lift(f, load.side * free * (1 - 0.12 * i)); pitch(f, -load.back * free * (1 + 0.15 * i));
      put(LOAD + i, f, false);
    }
    for (let i = 0; i < kit.ropes.length; i++) {
      const r = kit.ropes[i], f = loads[r.load], [x, y, z] = r.to;
      wire(ROPE + i, r.from[0], r.from[1], r.from[2], px(f, x, y, z), py(f, x, y, z), pz(f, x, y, z), false);
    }
    hurt.cables(rest.trunk, head, life, t);
    skin.ribbons(wings, head, fan.hub, life, speed, t, dt, rest.share ? sand : undefined);
    skin.torn(rest.trunk, life, t, dt);
    skin.done();
  }

  /** From the space of the body into that of the scene. */
  function inScene(p: { x: number; y: number; z: number }): void {
    machine.updateWorldMatrix(true, false);
    const m = machine.matrixWorld.elements, { x, y, z } = p;
    p.x = m[0] * x + m[4] * y + m[8] * z + m[12]; p.y = m[1] * x + m[5] * y + m[9] * z + m[13]; p.z = m[2] * x + m[6] * y + m[10] * z + m[14];
  }
  function cargo(kind: CargoKind | null): void { body.show(kind ?? "none"); small?.show(kind ?? "none"); }
  cargo(null);

  return {
    group, tips, update, cargo, sores: hurt.sores, harm: hurt.set,
    sore(at, out) {
      hurt.spot(at, bent, fan.vanes, head, out);
      inScene(out);
      const m = machine.matrixWorld.elements, { nx, ny, nz } = out;
      out.nx = m[0] * nx + m[4] * ny + m[8] * nz; out.ny = m[1] * nx + m[5] * ny + m[9] * nz; out.nz = m[2] * nx + m[6] * ny + m[10] * nz;
    },
    hitch(at, out) {
      const p = kit.hitches?.[at].end ?? kit.neck, f = head;
      // (The nose turns with the head.)
      if (at) { out.x = p[0]; out.y = p[1]; out.z = p[2]; } else { out.x = px(f, p[0], p[1], p[2]); out.y = py(f, p[0], p[1], p[2]); out.z = pz(f, p[0], p[1], p[2]); }
      inScene(out);
    },
    foot(left, out) { const { toes } = legs[left]; out.x = left ? -toes[9] : toes[9]; out.y = toes[10]; out.z = toes[11]; inScene(out); },
    gale(speed) { rest.gale = speed; },
    underfoot(sand) { ground = sand; },
    vacant(on) { if (on !== empty) { empty = on; seen.close.value = on ? 1 : 0; dress(); } },
    inside(on, apart = 0) { within0 = on; skin.plumes = !on; seen.bare.value = on ? sideJoints(RIBS) : 0; seen.apart.value = on ? apart : 0; seen.wings.value.set(...skin.wings); seen.behind.value.set(...(kit.behind ?? [0, 99])); if (canopy) canopy.visible = !on; },
    setLevel(l) { weave(l); full = l > 2; if (full) off = false; },
    textures: [metal.map, metal.form, linen.map, linen.form],
    ...(pillion ? { seat, berth } : {}), ...(calf ? { pet } : {}), ...(darts ? { setDarts } : {}), ...(lamp ? { setLamp } : {}), broken, sail,
    dispose() {
      sails.geometry.dispose(); canopy?.geometry.dispose();
      if (--stock.users <= 0) { if (alive.get(kit) === stock) alive.delete(kit); discard(stock); }
      hard.dispose(); cloth.dispose(); glass.dispose(); shade.dispose(); veil.dispose(); joints.dispose();
    },
  };
}
