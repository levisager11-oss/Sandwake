// What works in a haven: in the dunes the bucket wheel over the well. How it goes, how it is drawn, and what it does with the house. Every kind of haven has one of its own (works/dunes.ts and so on).
import type { PerspectiveCamera } from "three";
import type { House } from "../../inside/house";
import type { Inside } from "./index";

/** What of it can be heard, from which place in the house, and how hard. */
export type Hears = (what: "tile" | "pour" | "wood" | "stone" | "bell" | "dust", x: number, y: number, z: number, hard: number) => void;
export interface Works {
  /** What is written on the ring while one stands at it (a key of the texts), and how far one has got with it, 0 to 1. */
  readonly says: "turnIt" | "pullIt"; readonly much: number;
  /** How fast it goes, 0 to 1: for whatever is heard of it all the time. */
  readonly runs: number;
  /** One step on; `held`: the guest stands at it and holds on. */
  step(held: boolean, dt: number, hears: Hears): void;
  /** Once a picture. `eye`: whoever looks, already where it is in this picture: for what one has in one's hand. */
  show(t: number, over: number, eye?: PerspectiveCamera): void;
}
/** Makes it, a little with each step. It may use the hall (part 0), which is there by then, and no other part. */
export type Raises = (inside: Inside, house: House) => Generator<boolean, Works>;
