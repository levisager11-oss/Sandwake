// Where somebody is stranded beside a way. (A stand-in: nobody is, until the real one is there.)
import type { Danger } from "./journey";

export type Stranded = { x: number; z: number; by: "cave" | "giant" | "wreck" | "rim" | "sand" };
export function rescueAt(_seed: number, _leg: number, _from: { x: number; z: number }, _to: { x: number; z: number }, _danger: Danger): Stranded | null { return null; }
