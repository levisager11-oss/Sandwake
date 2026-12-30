// What works in a haven: in the dunes the bucket wheel over the well. How it goes, how it is drawn, and what it does with the house. Every kind of haven has one of its own (works/dunes.ts and so on).
import type { PerspectiveCamera, Vector3 } from "three";
import type { House } from "../../inside/house";
import type { Fleet, Rower } from "../../inside/sea/others";
import type { Rowed } from "../../net/within";
import type { Inside } from "./index";

/** What of it can be heard, from which place in the house, and how hard. */
export type Hears = (what: "tile" | "pour" | "wood" | "stone" | "breath" | "clank" | "oar" | "drop" | "step" | "shove" | "deep" | "bell" | "dust" | "heart" | "creak" | "song" | "blow" | "crunch" | "snap", x: number, y: number, z: number, hard: number) => void;
export interface Works {
  /** What is written on the ring while one stands at it (a key of the texts), and how far one has got with it, 0 to 1. */
  readonly says: "turnIt" | "pullIt" | "undoIt" | "digOut" | "takeIt"; readonly much: number;
  /** How fast it goes, 0 to 1: for whatever is heard of it all the time. */
  readonly runs: number;
  /** One step on; `held`: the guest stands at it and holds on. */
  step(held: boolean, dt: number, hears: Hears): void;
    show(t: number, over: number, eye?: PerspectiveCamera): void;
  /** A boat one can take. */
  readonly rides?: Rides;
}
/** The boat of the last sea, for whoever walks (stay.ts). */
export interface Rides {
  /** One is in it; how far one has got in, 0 to 1; where it is, where its stem points, how fast it glides; one has been out in the middle. */
  readonly on: boolean; readonly in: number; readonly x: number; readonly z: number; readonly yaw: number; readonly speed: number; readonly been: boolean;
  reaches(x: number, y: number, z: number): boolean; board(): void;
  /** Where one would stand if one got out here; null: one cannot. */
  lands(): { x: number; z: number } | null; leave(): void;
  /** One has gone away from there altogether: it is back at its place. */
  home(): void;
  row(push: { x: number; y: number }, dt: number, hears: Hears): void;
  /** How one's own boat goes, for those who see it from outside. */
  readonly told: Rowed;
  /** Before `row`, if one is not alone: at which place on the beach one's own boat lies, and those of friends, by the seats of the group. */
  among(mine: number, fleet: Fleet, here: readonly Rower[], dt: number, hears: Hears): void;
  /** Somebody walks at the edge of the water, or in it. */
  wades(x: number, z: number): void;
  /** Where one's eyes are in it; tells how far it rolls. */
  eyes(out: Vector3): number;
}
/** Makes it, a little with each step. It may use the hall (part 0), which is there by then, and no other part. */
export type Raises = (inside: Inside, house: House) => Generator<boolean, Works>;
