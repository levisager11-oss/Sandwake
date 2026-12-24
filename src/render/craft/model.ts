// Puts an aircraft together from its kit and moves it.
//
// Three draw calls: everything hard is one mesh whose parts hang on joints (in full for close by, or plainer
// for afar), the skin of wings and tail is one soft mesh shaped on the processor, and the canopy glass is the third.
import { Box3, Group, Mesh, Skeleton, SkinnedMesh, Sphere, Vector3, type BufferGeometry, type DataTexture } from "three";
import type { AircraftModel, Pose } from "../api";
import type { CargoKind } from "../../run/journey";
import { CELLS, type Cells } from "./cells";
import { clothMaterial } from "./cloth";
import { aim, back, copy, frame, lift, pitch, place, walk, type Frame } from "./frame";
import { glassMaterial } from "./glass";
import {
  ARM, BEAK, BLADE, BODY, DART, EDGE, EDGE_JOINTS, FORE, GILL, GILLS, HAND, HEAD, LAMP, LOAD, LOADS, LOOK, PILOT, RAM, RIB, RIB_JOINTS, ROPE, SHANK, SPUR, TAIL, TAIL_WIRE, THIGH, TOES, VANE, WIRE, jointsFor, sideJoints, sideOf,
} from "./joints";
import { createLife, type Softness } from "./life";
import { metalMaterial } from "./metal";
import type { Painted } from "./paint";
import { NODES, createRig, solve } from "./rig";
import { createSkin, type Plan, type Skin, type SkinPlan } from "./skin";
import { castMaterial, castPlainly, within } from "./shadow";
import { AFAR, CAST, FULL, Solid } from "./solid";
import { buildLeg, buildTail, createLeg, createTail, solveLeg, solveTail, type LegPlan } from "./tail";

type Point = readonly [number, number, number];

/**
 * A ram between the body (aircraft space) and the arm (the arm's own space). `barrel` and `rod` must
 * fit into each other at the shortest distance and still meet at the longest; tests/craft.test.ts
 * goes through the whole beat. Without a rod a bellows fills the gap.
 */
export interface Ram { from: Point; to: Point; r: number; barrel: number; rod: number }

/** Everything that makes one aircraft another. */
export interface Kit {
  skin: SkinPlan; soft: Softness; legs: LegPlan;
  rams: readonly Ram[];
  /** Tendons run from the arm over a pulley above the elbow to the hand: heights, and how far apart. */
  tendons: { arm: readonly [number, number]; elbow: number; hand: readonly [number, number]; apart: number };
  /** Where the neck turns, where the beak does, where the pilot sits and where the pilot's head turns. */
  neck: Point; jaw: Point; seat: Point; nape: Point;
  /** Hinges of the plates over the vents on the right flank: a place and the direction of the axis across the ship, and how far they open. */
  gills: readonly (readonly [number, number, number, number, number])[]; gape: number;
  /** The edge about which the plate on the right shoulder is lifted (x, y), and how far. */
  blade: readonly [number, number]; heave: number;
  /** Where loads hang (or are lashed), and how freely they swing, 0 to 1. */
  loads: readonly { at: Point; free: number }[];
  /** Ropes from the body to a load (in the load's own space, counted from where it hangs). */
  ropes: readonly { from: Point; load: number; to: Point }[];
  /** Everything hard but tail and legs, in several goes. `joint` gives the first joint of a side. */
  build(s: Solid, cells: Cells, joint: (left: number) => number): Generator<void>;
  /** The load for each kind of cargo, and what is there without any. */
  cargo(s: Solid, cells: Cells, kind: CargoKind | "none"): void;
  /** Darts under the wings, right and left (their joints are DART and the next), and the lamp (LAMP), if it has them. */
  darts?: readonly [Point, Point]; lamp?: Point;
  /** The canopy; without one there is a draw call less. */
  glass?(): BufferGeometry;
  paintHard(share: number, smooth: number): Generator<void, Painted>;
  paintSoft(plan: Plan, share: number, smooth: number): Generator<void, Painted>;
  /** Its size with spread wings (m). The shadow it throws is drawn as finely as this is small. */
  reach: { x: number; low: number; high: number; front: number; rear: number };
  /** The smallest thing one can see from where one flies it (m), and how far away that begins: metres times half the height of the view. */
  seen: number; away: number;
  /** How plain the full form, the one from afar and the shadow may be (m), where the usual shares of `seen` cost too much. */
  spare?: readonly [number, number, number];
  /** It is only ever seen from some way off, and there may be several at once: one form is enough, and all of them share it and its paint. */
  common?: boolean;
  /** Gives the pose the aircraft's own way of moving. Written into `out`. */
  manner?(pose: Pose, speed: number, t: number, out: Pose): Pose;
}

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
  /** A wing snaps at the wrist and hangs (1 the right one, -1 the left one); 0 makes it whole again. */
  broken?(side: -1 | 0 | 1): void;
}

export interface CraftOptions {
  /** false paints at half the size, for small memories: a quarter of the time and of the space. */
  fine?: boolean;
  /** The level of quality, 0 to 3. */
  level?: number;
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

/** Sharpness of surfaces seen at a slant. */
const SMOOTH = 8;
const KINDS = ["none", "light", "heavy", "fragile", "urgent"] as const;

type Form = ReturnType<Solid["geometry"]>;
/** What does not move by itself: the forms and the paint. `first` is the skin that was needed for the paint. */
interface Stock { body: Form; small: Form | null; metal: Painted; linen: Painted; first: Skin | null; users: number }
/** Of those that share it, while one of them is there. */
const alive = new Map<Kit, Stock>();

/** Builds it in small pieces: whoever calls it may let a picture pass between two of them. */
export function* makeCraft(kit: Kit, options: CraftOptions = {}): Generator<void, Craft> {
  let stock = alive.get(kit);
  if (!stock) {
    stock = yield* makeStock(kit, !kit.common && (options.fine ?? true));
    // (Somebody else may have been quicker.)
    const other = alive.get(kit);
    if (other) { discard(stock); stock = other; } else if (kit.common) alive.set(kit, stock);
  }
  return assemble(kit, stock, options.level ?? 2);
}

function discard({ body, small, metal, linen }: Stock): void {
  body.dispose(); small?.dispose();
  for (const set of [metal, linen]) { set.map.dispose(); set.form.dispose(); }
}

function* makeStock(kit: Kit, fine: boolean): Generator<void, Stock> {
  const { wing: bones, tail: fanPlan } = kit.skin, side = (left: number): number => sideOf(left, bones.ribs.length), forms: Solid[] = [];
  // In full, as it looks from where one flies, and for the shadow.
  for (const detail of kit.common ? [AFAR, CAST] : [FULL, AFAR, CAST]) {
    const solid = new Solid(detail, kit.seen, kit.spare?.[detail]);
    forms.push(solid);
    yield* kit.build(solid, CELLS, side);
    buildTail(solid, fanPlan, CELLS);
    for (let left = 0; left < 2; left++) buildLeg(solid, kit.legs, side(left), left === 1, CELLS);
    yield;
    for (const kind of KINDS) solid.variant(kind, () => kit.cargo(solid, CELLS, kind));
    yield;
  }
  const cast = forms.pop()!, body = forms[0].castBy(cast).geometry();
  yield;
  const small = forms[1]?.castBy(cast).geometry() ?? null;
  yield;
  const first = createSkin(kit.skin);
  yield;
  const share = fine ? 1 : 0.5, metal = yield* kit.paintHard(share, SMOOTH), linen = yield* kit.paintSoft(first.plan, share, SMOOTH);
  return { body, small, metal, linen, first, users: 0 };
}

/** One aircraft of its own: what moves, and what shines. */
function assemble(kit: Kit, stock: Stock, level: number): Craft {
  const { wing: bones, tail: fanPlan } = kit.skin, RIBS = bones.ribs.length, side = (left: number): number => sideOf(left, RIBS);
  const { body, small, metal, linen } = stock, skin = stock.first ?? createSkin(kit.skin), group = new Group();
  stock.first = null; stock.users++;
  const seen = within(), hard = metalMaterial(metal, seen), { material: cloth, setLevel: weave } = clothMaterial(linen, kit.skin.sheet, level, seen), glass = glassMaterial();

  const joints = new Joints(jointsFor(RIBS));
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
  if (canopy) { canopy.renderOrder = 2; canopy.matrixAutoUpdate = false; canopy.userData.shadow = false; }

  const wings = [createRig(bones), createRig(bones)], fan = createTail(fanPlan), legs = [createLeg(), createLeg()];
  const tips = { left: new Vector3(), right: new Vector3() };
  const spare = frame(), head = frame(), beak = frame(), pilot = frame(), look = frame(), life = createLife(kit.soft);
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

  function update(asked: Pose, speed: number, t: number, dt: number): void {
    if (distant) { machine.visible = !off; distant.visible = off; }
    // The heads of the darts spark, never twice alike.
    if (sparks) hard.emissiveIntensity = 1.6 + 5 * Math.max(0, Math.sin(t * 37) * Math.sin(t * 23.7 + 1) * Math.sin(t * 5.1)) ** 2;
    if (snapped && dt > 0) {
      // A broken hand falls, swings, and is torn about by the air.
      const h = Math.min(dt, 0.05);
      falls += (34 * (1.05 + 0.2 * Math.sin(t * 9.3) * Math.sin(t * 2.9) - hangs) - 3.4 * falls) * h; hangs = Math.max(0, hangs + falls * h);
    }
    const pose = own ? kit.manner!(asked, speed, t, own) : asked;
    const shiver = Math.min(1, Math.max(0, pose.shiver));
    life.update(pose, speed, dt);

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
    put(PILOT, pilot, false); put(LOOK, look, false);
    if (canopy) {
      canopy.matrix.set(head[0], head[3], head[6], head[9], head[1], head[4], head[7], head[10], head[2], head[5], head[8], head[11], 0, 0, 0, 1);
      canopy.matrixWorldNeedsUpdate = true;
    }

    // The gills breathe with every beat and stand open when the wings are strained.
    const open = Math.min(1, 0.06 + 0.62 * pose.strain + 0.5 * pose.power * (0.5 + 0.5 * Math.cos(pose.phase * 2 * Math.PI)));
    for (let left = 0; left < 2; left++) {
      const gone = snapped === (left ? -1 : 1), p = gone ? limp : left ? pose.left : pose.right, rig = wings[left], j = side(left), mirror = left === 1, soft = life.sides[left];
      if (gone) droop(left ? pose.left : pose.right, t);
      solve(bones, rig, p, gone ? 0.6 : shiver, t, left * 1.3, soft, gone ? hangs : 0);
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
    solveTail(fanPlan, fan, tail.spread, tail.tip, tail.roll, tail.lag, shiver, t);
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
    skin.ribbons(wings, head, fan.hub, life, speed, t, dt);
    skin.done();
  }

  function cargo(kind: CargoKind | null): void { body.show(kind ?? "none"); small?.show(kind ?? "none"); }
  cargo(null);

  return {
    group, tips, update, cargo,
    inside(on, apart = 0) { within0 = on; skin.plumes = !on; seen.bare.value = on ? sideJoints(RIBS) : 0; seen.apart.value = on ? apart : 0; if (canopy) canopy.visible = !on; },
    setLevel(l) { weave(l); full = l > 2; if (full) off = false; },
    textures: [metal.map, metal.form, linen.map, linen.form],
    ...(darts ? { setDarts } : {}), ...(lamp ? { setLamp } : {}), broken,
    dispose() {
      sails.geometry.dispose(); canopy?.geometry.dispose();
      if (--stock.users <= 0) { if (alive.get(kit) === stock) alive.delete(kit); discard(stock); }
      hard.dispose(); cloth.dispose(); glass.dispose(); shade.dispose(); veil.dispose(); joints.dispose();
    },
  };
}
