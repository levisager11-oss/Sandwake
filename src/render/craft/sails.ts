// The sails there are: three for each of the first four aircraft beside the cloth it was built with, and one that is the same for all six. Each has to be earned.
// How they are painted stands beside each aircraft (sails.ts in its folder); how cloth takes dye, in dyes.ts.
import type { Craft } from "../../flight/spec";

/** Those that belong to one aircraft each. */
export const OWN = {
  heron: ["heron-storm", "heron-moons", "heron-feather"],
  swift: ["swift-flock", "swift-moth", "swift-courier"],
  lammer: ["lammer-tide", "lammer-havens", "lammer-dunes"],
  shrike: ["shrike-thorn", "shrike-ember", "shrike-hawk"],
  // (These two have none of their own so far.)
  fulmar: [], kestrel: [],
} as const satisfies Record<Craft, readonly string[]>;

/** That of the last sea (sea-sail.ts): whoever has been out there may wear it on any of them. */
export const SEA = "sea";

export type SailId = (typeof OWN)[Craft][number] | typeof SEA;
export type SailOf<C extends Craft> = (typeof OWN)[C][number] | typeof SEA;
/** All an aircraft can wear, that of the last sea at the end. */
export const SAILS: Record<Craft, readonly SailId[]> = { heron: [...OWN.heron, SEA], swift: [...OWN.swift, SEA], lammer: [...OWN.lammer, SEA], shrike: [...OWN.shrike, SEA], fulmar: [...OWN.fulmar, SEA], kestrel: [...OWN.kestrel, SEA] };

/** Those one can choose among on the title: what has not been earned yet is there as well, but that of the last sea only for whoever has been there. */
export const offered = (craft: Craft, owns: (id: SailId) => boolean): SailId[] => SAILS[craft].filter((id) => id !== SEA || owns(id));

/** Whether an aircraft has a sail of this name: for what was kept long ago, or comes from elsewhere. */
export const hasSail = (craft: Craft, id: string | null | undefined): id is SailId => SAILS[craft].includes(id as SailId);
