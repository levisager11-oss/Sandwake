// The aircraft one can fly, taken apart for their wrecks: the same hulls, wings and legs, bent into a pose they were
// never meant to have, a few parts at a time. Nothing of an aircraft is changed or copied for it.
import { DataTexture, type BufferGeometry, type Mesh, type SkinnedMesh } from "three";
import type { Pose, WingSide } from "../../core/types";
import type { Craft as Kind } from "../../flight/spec";
import { CELLS } from "../craft/cells";
import { frame, type Frame } from "../craft/frame";
import { FULMAR_KIT } from "../craft/fulmar";
import { KESTREL_KIT } from "../craft/kestrel";
import { HERON_KIT } from "../craft/heron";
import { sideJoints, sideOf } from "../craft/joints";
import { LAMMER_KIT } from "../craft/lammer";
import type { Kit } from "../craft/kit";
import { makeCraft, type Craft, type Joints } from "../craft/model";
import type { Painted } from "../craft/paint";
import { SHRIKE_KIT } from "../craft/shrike";
import { FULL, Solid, type Stop } from "../craft/solid";
import { SWIFT_KIT } from "../craft/swift";
import { buildLeg, buildTail } from "../craft/tail";
import { FORM as FULMAR } from "../craft/fulmar/hull";
import { FORM as KESTREL } from "../craft/kestrel/hull";
import { FORM as LAMMER } from "../craft/lammer/hull";
import { FORM as SHRIKE } from "../craft/shrike/hull";
import { FORM as SWIFT } from "../craft/swift/hull";
import { BODY_FORM as HERON } from "../craft/heron/hull";
import type { Body } from "../craft/body";

export const KITS: Record<Kind, Kit> = { heron: HERON_KIT, swift: SWIFT_KIT, lammer: LAMMER_KIT, shrike: SHRIKE_KIT, fulmar: FULMAR_KIT, kestrel: KESTREL_KIT };
export const BODIES: Record<Kind, Body> = { heron: HERON, swift: SWIFT, lammer: LAMMER, shrike: SHRIKE, fulmar: FULMAR, kestrel: KESTREL };
/** How a wreck holds itself. What is not said is slack. */
export interface Hold { left?: Partial<WingSide>; right?: Partial<WingSide>; tail?: readonly [number, number, number]; legs?: number; head?: readonly [number, number, number]; /** A wing that has snapped at the wrist. */ snapped?: -1 | 1; /** Its canopy stands open. */ open?: boolean }

const unpainted = function* (): Generator<void, Painted> { return { map: new DataTexture(), form: new DataTexture() }; };
export interface Puppet {
  readonly kit: Kit;
  /** First joint of a side (0 right), and how many it has. */
  side(left: number): number; readonly per: number;
  /** Twelve numbers for each joint, sixteen apart: as the graphics card gets them. */
  readonly joints: Float32Array;
  /** The skin of wings and tail, in the space of the aircraft. */
  readonly skin: BufferGeometry;
  readonly panes: BufferGeometry | null;
  /** Bends it; in a few steps. */
  hold(h: Hold): Generator<void>;
  /** The hard parts that `wanted` asks for by their joint, some at a time, each as a small mesh in the space of its joints (null: time for a rest). */
  parts(detail: number, wanted: (joint: number) => boolean): Generator<BufferGeometry | null>;
}

/** Builds only some of what it is told to build: the plans run through whole every time, but what is not wanted costs next to nothing. */
class Some extends Solid {
  private n = 0; private much = 0;
  /** From here on it is for another time; -1: that was all. */
  stopped = -1;
  constructor(detail: number, kit: Kit, private readonly from: number, private readonly wanted: (joint: number) => boolean) { super(detail, kit.seen * (detail === FULL ? 1 : PLAINER), detail === FULL ? kit.spare?.[detail] : 0); }
  /** `points`: about so many it will have. */
  private mine(points: number): boolean {
    if (!this.wanted(this.bone) || this.n++ < this.from || this.stopped >= 0) return false;
    if (this.much > 0 && this.much + points > EACH) { this.stopped = this.n - 1; return false; }
    this.much += points;
    return true;
  }
  override turned(stops: readonly Stop[], sides?: number, caps?: boolean): this { return this.mine(stops.length * (sides ?? 10) * 2) ? super.turned(stops, sides, caps) : this; }
  override plate(outline: readonly (readonly [number, number])[], thick: number, bevel: number, y?: number): this { return this.mine(outline.length * 6) ? super.plate(outline, thick, bevel, y) : this; }
  override sheet(...a: Parameters<Solid["sheet"]>): this { return this.mine(a[0] * a[1]) ? super.sheet(...a) : this; }
}
/** One stands farther off than behind an aircraft one flies: so much larger may be what is left out from afar. */
const PLAINER = 2.1;
/** Points built in one go. */
const EACH = 420;

function wingOf(p: Partial<WingSide> | undefined): WingSide { return { flap: 0, sweep: 0, twist: 0, fold: 0, hand: 0, billow: 0, ...p }; }

function* make(kind: Kind): Generator<void, Puppet> {
  const real = KITS[kind], ribs = real.skin.wing.ribs.length;
  const work = makeCraft({
    ...real, *build() { /* nothing hard */ }, cargo() { /* nothing */ }, common: true, paintHard: unpainted, paintSoft: unpainted, skin: { ...real.skin, tears: undefined },
    glass: undefined, manner: undefined, darts: undefined, lamp: undefined, sores: undefined, hitches: undefined, sits: undefined,
  }, { fine: false, level: 0 });
  let craft: Craft;
  for (;;) { const r = work.next(); if (r.done) { craft = r.value; break; } yield; }
  const machine = craft.group.children.find((o) => (o as SkinnedMesh).isSkinnedMesh) as SkinnedMesh, sails = craft.group.children.find((o) => (o as Mesh).isMesh && o !== machine) as Mesh;
  const side = (left: number): number => sideOf(left, ribs), joints = (machine.skeleton as Joints).boneMatrices as Float32Array;
  return {
    kit: real, side, per: sideJoints(ribs), joints, skin: sails.geometry, panes: real.glass?.() ?? null,
    *hold(h) {
      const [spread, tip, roll] = h.tail ?? [0.2, 0, 0], [yaw, up, lean] = h.head ?? [0, 0, 0];
      const pose: Pose = { left: wingOf(h.left), right: wingOf(h.right), tailSpread: spread, tailPitch: tip, tailRoll: roll, legs: h.legs ?? 0, phase: 0, power: 0, shiver: 0, strain: 0, headYaw: yaw, headPitch: up, headRoll: lean, stand: 0 };
      craft.broken!(h.snapped ?? 0); craft.vacant(h.open ?? false);
      // Long enough for all that swings to come to rest.
      for (let k = 0; k < 28; k++) { craft.update(pose, 0, 0, 0.1); if (k % 2) yield; }
    },
    *parts(detail, wanted) {
      for (let from = 0; from >= 0;) {
        const s = new Some(detail, real, from, wanted);
        for (const _ of real.build(s, CELLS, side)) yield null;
        yield null;
        buildTail(s, real.skin.tail, CELLS);
        for (let left = 0; left < 2; left++) buildLeg(s, real.legs, side(left), left === 1, CELLS);
        from = s.stopped;
        yield s.triangles ? s.geometry() : null;
      }
    },
  };
}
const made = new Map<Kind, Puppet>(), making = new Map<Kind, Generator<void, Puppet>>();
/** Makes one in small steps, if it is not there yet. */
export function* readied(kind: Kind): Generator<void, Puppet> {
  for (;;) {
    const known = made.get(kind); if (known) return known;
    let work = making.get(kind); if (!work) making.set(kind, work = make(kind));
    const r = work.next(); if (r.done) { made.set(kind, r.value); making.delete(kind); return r.value; }
    yield;
  }
}
export function puppetOf(kind: Kind): Puppet { const work = readied(kind); for (;;) { const r = work.next(); if (r.done) return r.value; } }

/** Where a point lies that hangs on two joints: the frame between them, written into `out`. */
export function jointAt(p: Puppet, g: BufferGeometry, k: number, out: Frame): number {
  const bones = g.getAttribute("skinIndex"), shares = g.getAttribute("skinWeight"), a = bones.getX(k), b = shares.getY(k) > 0 ? bones.getY(k) : a, w = shares.getY(k), m = p.joints;
  for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) out[c * 3 + r] = m[a * 16 + c * 4 + r] * (1 - w) + m[b * 16 + c * 4 + r] * w;
  return w > 0.5 ? b : a;
}
export const spare = frame();

