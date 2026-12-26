// The sails there are: three for each of the first four aircraft beside the cloth it was built with. Each has to be earned.
// How they are painted stands beside each aircraft (sails.ts in its folder); how cloth takes dye, in dyes.ts.
import type { Craft } from "../../flight/spec";

const ALL = {
  heron: ["heron-storm", "heron-moons", "heron-feather"],
  swift: ["swift-flock", "swift-moth", "swift-courier"],
  lammer: ["lammer-tide", "lammer-havens", "lammer-dunes"],
  shrike: ["shrike-thorn", "shrike-ember", "shrike-hawk"],
  // (It has only its own cloth so far.)
  fulmar: [],
} as const satisfies Record<Craft, readonly string[]>;

export type SailId = (typeof ALL)[Craft][number];
export type SailOf<C extends Craft> = (typeof ALL)[C][number];
export const SAILS: Record<Craft, readonly SailId[]> = ALL;

/** Whether an aircraft has a sail of this name: for what was kept long ago, or comes from elsewhere. */
export const hasSail = (craft: Craft, id: string | null | undefined): id is SailId => SAILS[craft].includes(id as SailId);
