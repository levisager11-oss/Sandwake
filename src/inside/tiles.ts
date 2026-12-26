// The six tiles of blue glaze (tools/paint/tiles.py): one lies in the hidden room of every kind of haven. One holds on to it, sees it close by for a moment, and has it from then on.
/** Which piece of the picture lies where: 0 to 2 the upper row from left to right, 3 to 5 the lower one. */
export const PIECES = { dunes: 4, salt: 3, iron: 2, canyon: 1, coast: 5, left: 0 } as const;
/** Its side and how thick it is (m). */
export const TILE = { side: 0.27, thick: 0.024 } as const;

/** "lies": on its pillar; "comes": up to one's eyes; "near": there; "goes": out of sight, into one's bag; "gone": one has it. */
export interface Find { state: "lies" | "comes" | "near" | "goes" | "gone"; /** For how long it has been so (s). */ since: number; /** How far one has got with holding on to it, 0 to 1. */ held: number }
export const newFind = (have: boolean): Find => ({ state: have ? "gone" : "lies", since: 0, held: 0 });
export const HOLD = 0.9, COMES = 1.4, NEAR = 5.5, GOES = 0.9;
/** One step on. `holds`: one stands before it and holds on; `leaves`: one wants to walk on. Tells what has just happened. */
export function stepFind(f: Find, holds: boolean, leaves: boolean, dt: number): "takes" | "has" | null {
  if (f.state === "gone") return null; f.since += dt; const next = (state: Find["state"]): void => { f.state = state; f.since = 0; };
  if (f.state === "lies") { f.held = Math.max(0, Math.min(1, f.held + (holds ? dt / HOLD : -dt / 0.4))); if (f.held < 1) return null; next("comes"); return "takes"; }
  if (f.state === "comes") { if (f.since >= COMES) next("near"); return null; }
  if (f.state === "near") { if (f.since >= NEAR || leaves && f.since > 1.2) next("goes"); return null; }
  if (f.since >= GOES) { next("gone"); return "has"; } return null;
}
const smooth = (t: number): number => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
/** How near it is to one's eyes, 0 (on its pillar) to 1; and how far down out of the picture it has gone, 0 to 1. */
export const nearness = (f: Find): number => f.state === "lies" || f.state === "gone" ? 0 : f.state === "comes" ? smooth(f.since / COMES) : 1;
export const sinks = (f: Find): number => f.state === "goes" ? smooth(f.since / GOES) ** 1.5 : 0;
