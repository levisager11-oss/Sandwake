// What one can do out there that is worth remembering: three dozen feats. Twelve of them bring a sail for one aircraft, six a sail for all of them, five an aircraft; three can only be done with friends.
import type { Craft } from "../flight/spec";
import { DONE, OWN, SEA, SHARED } from "../render/craft/sails";
import { KICKS, type Freight } from "./freight";
import type { CargoKind, Danger } from "./journey";
import type { Run } from "./run";

// (New ones go to the end: Toki shows the first thirty for a game.)
const ALL = ["school", "haven", "swift", "lammer", "shrike", "fulmar", "kestrel", "mended", "found", "fallen", "daily", "bold", "photo", "rescue", "four", "load", "tile", "tiles", SEA, ...OWN.heron, ...OWN.swift, ...OWN.lammer, ...OWN.shrike, ...DONE] as const;
export type FeatId = (typeof ALL)[number];
export const FEATS: readonly FeatId[] = ALL;
/** The aircraft a feat brings a sail for, or all of them, or nothing. */
export const sailFor = (id: FeatId): Craft | "all" | null => (SHARED as readonly string[]).includes(id) ? "all" : (Object.keys(OWN) as Craft[]).find((c) => (OWN[c] as readonly string[]).includes(id)) ?? null;

/** Kept for good. */
export interface Kept { done: FeatId[]; /** Havens reached in all. */ havens: number }
/** Without a beat so far, and so deep in one dive (m); a landing softer than this (m/s), so many in a row; havens on one journey, and in all; raiders and crazy ways on one journey; near these on foot (m). */
export const GLIDE = 5000, DIVE = 400, SOFT = 2.5, IN_A_ROW = 3, FLOCK = 5, STAMPS = 10, SHAKEN = 3, CRAZY = 3, GIANT = 45, WRECK = 9, WALL = 5;

/** Night, as the sky has it. */
export const isNight = (hour: number): boolean => hour < 5.6 || hour > 18.7;

/** What there is to see of a flight. */
export interface Flown { vx: number; vy: number; vz: number; onSand: boolean; crashed: boolean }

export interface Feats {
  did(id: FeatId): void;
  has(id: FeatId): boolean;
  /** Every step while the player flies, or stands beside it. */
  watch(run: Run, f: Flown, beat: number, dt: number): void;
  /** A whole new journey; and so many raiders shaken off on it. */
  begin(): void; shook(many: number): void;
  /** Landed at the how many-th haven of the journey, how hard (m/s), at which hour, with what brought. */
  landed(legs: number, hard: number, hour: number, brought: CargoKind | null): void;
  /** A way flown to its end, with a landing of one's own: how dangerous it was, and what a mission had given one to bring. */
  flown(danger: Danger, freight: Freight | null): void;
}

export function createFeats(kept: Kept, on: (id: FeatId) => void): Feats {
  let far = 0, deep = 0, row = 0, shaken = 0, crazy = 0, last: Run | null = null, calm = 0;
  const feats: Feats = {
    has: (id) => kept.done.includes(id),
    did(id) {
      if (!feats.has(id)) { kept.done.push(id); on(id); }
      // (The fifth of those brought home leaves one the Kestrel, and all five have sewn.)
      if (id === "kestrel") feats.did("hands");
    },
    watch(run, f, beat, dt) {
      if (run !== last) { last = run; calm = run.calm; far = deep = 0; }
      if (f.crashed) { far = deep = row = 0; return; }
      far = f.onSand || beat > 0.05 ? 0 : far + Math.hypot(f.vx, f.vz) * dt;
      if (far >= GLIDE) feats.did("lammer-dunes");
      if (f.vy < -6) deep -= f.vy * dt;
      // (It counts once one has pulled out of it.)
      else if (f.vy > -2) { if (deep >= DIVE && !f.onSand) feats.did("shrike-hawk"); deep = 0; }
      // The storm has gone over one and it is still.
      if (run.calm > 0 && calm <= 0) feats.did("heron-storm");
      calm = run.calm;
      if (run.score.times >= 4.95) feats.did("bold");
    },
    begin() { row = shaken = crazy = 0; },
    shook(many) { if ((shaken += many) >= SHAKEN) feats.did("shrike-thorn"); },
    landed(legs, hard, hour, brought) {
      kept.havens++; feats.did("haven");
      row = hard <= SOFT ? row + 1 : 0;
      if (row >= IN_A_ROW) feats.did("heron-feather");
      if (isNight(hour)) feats.did("heron-moons");
      if (legs >= FLOCK) feats.did("swift-flock");
      if (kept.havens >= STAMPS) feats.did("lammer-havens");
      if (brought === "urgent") feats.did("swift-courier");
    },
    flown(danger, freight) {
      if (danger === 2 && ++crazy >= CRAZY) feats.did("nights");
      // (As long as it was never more frightened than this it has not stirred once.)
      if (freight?.task.type === "animal" && freight.worst <= KICKS) feats.did("asleep");
    },
  };
  return feats;
}
