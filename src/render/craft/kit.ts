// What makes one aircraft another: everything that its own folder says about it, for those who build and move all of them.
import type { BufferGeometry } from "three";
import type { CargoKind } from "../../run/journey";
import type { Pose } from "../api";
import type { CellName, Cells } from "./cells";
import type { SorePlan } from "./harm";
import type { Hitch } from "./hitch";
import type { Softness } from "./life";
import type { Painted } from "./paint";
import type { PillionPlan } from "./pillion";
import type { Sits } from "./rest";
import type { SailId } from "./sails";
import type { Plan, SkinPlan } from "./skin";
import type { Solid } from "./solid";
import type { LegPlan } from "./tail";

export type Point = readonly [number, number, number];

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
  /** Without a `sail` the cloth it was built with. */
  paintSoft(plan: Plan, share: number, smooth: number, sail?: SailId | null): Generator<void, Painted>;
  /** Its size with spread wings (m). The shadow it throws is drawn as finely as this is small. */
  reach: { x: number; low: number; high: number; front: number; rear: number };
  /** The smallest thing one can see from where one flies it (m), and how far away that begins: metres times half the height of the view. */
  seen: number; away: number;
  /** How plain the full form, the one from afar and the shadow may be (m), where the usual shares of `seen` cost too much. */
  spare?: readonly [number, number, number];
  /** It is only ever seen from some way off, and there may be several at once: one form is enough, and all of them share it and its paint. */
  common?: boolean;
  /** Where harm can show (the tears of the skin among them, in their order), and where the canopy is hinged. */
  sores?: readonly SorePlan[]; lid?: Point;
  /** How far the floor of the cockpit lies under the hull that covers it while the glass is shut (m). */
  deep?: number;
  /** Seen from its cabin: how high and how far back its hull begins again behind the seat (m). */
  behind?: readonly [number, number];
  /** Rings to tie it down by: nose, tail, right and left flank. */
  hitches?: readonly Hitch[];
  /** The second seat. */
  pillion?: PillionPlan;
  /** Where a basket with an animal stands on its back (render/calf): so far to the rear (m), and there while somebody sits behind the pilot; how large it is beside what arms can hold; and how high the hull is there. */
  saddle?: { z: number; behind: number; k: number; top(z: number): number };
  /** The plain material whose fibres or scratches the hull shows from close by. */
  grain?: CellName;
  /** How it settles on the sand. Without it, it stays on its legs. */
  sits?: Sits;
  /** Gives the pose the aircraft's own way of moving. Written into `out`. */
  manner?(pose: Pose, speed: number, t: number, out: Pose): Pose;
}
