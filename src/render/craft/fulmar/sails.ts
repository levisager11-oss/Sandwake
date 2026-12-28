// The Fulmar has no sail of its own so far: only that of the last sea, over which it would like to fly best of all.
import type { Sail } from "../dyes";
import { seaSail } from "../sea-sail";
import type { SailOf } from "../sails";

export const SAILS: Record<string, Sail | undefined> & Record<SailOf<"fulmar">, Sail> = { sea: seaSail({ at: [0.50, 0.52], wide: 0.095, thread: 0.9, thin: 1 }) };
