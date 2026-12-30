// The people inside a haven, without any picture: who somebody is, where they are, and what they are doing. Whoever draws them (render/inside/folk) shows just this.
import type { P3 } from "./form";

/** What somebody does. "stands", "sits" (on a seat), "squats" (cross-legged on the floor), "sleeps" (lying), "stirs" (a pot before them), "kneads" (on a table before them), "sews" (cloth on their lap), "tends" (a fire, with a stick),
 *  "carries" (a jar on the shoulder; also while walking), "studies" (something on a wall, close, now and then a hand goes to it), "beckons" (come with me), "points" (at `at`), "plays" (sits before the board; a hand goes to `at`), "turns" (a crank at `at`), "weaves" (at a loom, on what is at `at`), "winds" (wool, into a ball),
 *  "rakes" (with a long iron in something that glows at `at`), "hammers" (what lies on an anvil at `at`), "bears" (a crate in both arms; also while walking). */
export type Does = "stands" | "sits" | "squats" | "sleeps" | "stirs" | "kneads" | "sews" | "tends" | "carries" | "studies" | "beckons" | "points" | "plays" | "turns" | "weaves" | "winds" | "rakes" | "hammers" | "bears";
export type Mask = "leather" | "brass" | "glass" | "veil" | "green";
export interface Somebody {
  /** Always the same for the same person: clothes, height and small habits follow from it. */
  id: number;
  mask: Mask;
  /** Works at a fire: an apron of hide, sleeves turned up, gloves and boots. */
  apron?: boolean;
  /** Where the feet are (or the middle of the seat, or of whoever lies), in the space of the house (m); where the body faces. */
  x: number; y: number; z: number; yaw: number;
  does: Does;
  /** Metres a second: above 0.05 they walk, whatever they do with their hands. */
  pace: number;
  /** Whom or what they look at; null: what their hands do, or nothing in particular. */
  looks: P3 | null;
  /** Where a hand goes: "points", "plays", "turns", "stirs", "kneads", "tends", "studies". */
  at: P3 | null;
  /** How high the seat is over the floor (m). */
  seat: number;
  /** They speak just now, 0 to 1: a head that speaks moves. A nod: 1 at its beginning, then down to 0. */
  speaks: number; nods: number;
}

/** What is needed to draw them. `light` fills in the probe of a place (render/inside/probe.glsl.ts), `sunlit` is a GLSL function `float sunlit(vec3 p)` for the discs of sunlight; its uniforms are in `uniforms` (uSunAt, uSunTint_, uEyeAt and whatever else it asks for). */
export interface FolkOptions { sunlit: string; uniforms: Record<string, { value: unknown }>; most: number }
export interface Folk<Group> {
  readonly group: Group;
  /** Makes the figures, a little with every call (ms); true once they are there. Before that nobody is drawn. */
  step(ms: number): boolean;
  /** Once a picture. The same person stays at the same place of the list; null: nobody. `floor`: how high it is under somebody there. */
  update(all: readonly (Somebody | null)[], light: (x: number, y: number, z: number, out: Float32Array) => void, floor: (x: number, z: number, y: number) => number, eye: P3, t: number, dt: number, /** Which way one looks: whoever has been outside of the picture for a while is not drawn. */ way?: { x: number; y: number; z: number }): void;
  /** Where their mouth is: for their voice. */
  mouthOf(n: number, out: { x: number; y: number; z: number }): void;
  readonly numbers: { triangles: number; calls: number; work: number };
  dispose(): void;
}

/** How a smith strikes, so that it is seen and heard at the same moment: three or four blows, a light one on the bare anvil, and a look at what has come of it. `n`: which stroke, `q`: how far it has got (the hammer lands at `LANDS`). */
export const STROKE = 0.92, LANDS = 0.76;
export function stroke(t: number): { n: number; q: number; much: number } { const k = t / STROKE, n = Math.floor(k), round = ((n % 7) + 7) % 7; return { n, q: k - n, much: round > 4 ? 0 : round === 4 ? 0.42 : 1 }; }
/** How hard it has landed between two moments; 0: it has not. */
export function landed(from: number, to: number): number { const a = Math.floor(from / STROKE - LANDS), b = Math.floor(to / STROKE - LANDS); return b > a ? stroke((b + LANDS) * STROKE).much : 0; }
