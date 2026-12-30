// The sails there are: three for each of the first four aircraft beside the cloth it was built with, and six that fit every one of them. Each has to be earned.
// How they are painted stands beside each aircraft (sails.ts in its folder), those for everybody in shared.ts; how cloth takes dye, in dyes.ts.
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
/** Those for one thing done each, whichever aircraft one did it with: the graveyard of whales found; swallowed by one, and thrown out alive; a crazy way flown three times on one journey; five stranded people brought home; an animal delivered that slept the whole way. */
export const DONE = ["bones", "swallowed", "nights", "hands", "asleep"] as const;
/** All that fit everybody. */
export const SHARED = [SEA, ...DONE] as const;

export type SharedId = (typeof SHARED)[number];
export type SailId = (typeof OWN)[Craft][number] | SharedId;
export type SailOf<C extends Craft> = (typeof OWN)[C][number] | SharedId;
/** All an aircraft can wear, those that fit everybody at the end. */
export const SAILS = Object.fromEntries((Object.keys(OWN) as Craft[]).map((c) => [c, [...OWN[c], ...SHARED]])) as unknown as Record<Craft, readonly SailId[]>;

const shared = (id: SailId): id is SharedId => (SHARED as readonly SailId[]).includes(id);
/** Those one can choose among on the title: of its own also what has not been earned yet, but of those for everybody only what has been. (Nobody shall read there what waits for them out there, and the row would be too long.) */
export const offered = (craft: Craft, owns: (id: SailId) => boolean): SailId[] => SAILS[craft].filter((id) => !shared(id) || owns(id));

/** Whether an aircraft has a sail of this name: for what was kept long ago, or comes from elsewhere. */
export const hasSail = (craft: Craft, id: string | null | undefined): id is SailId => SAILS[craft].includes(id as SailId);
