// The Fulmar has no sail of its own so far: only those that fit everybody, among them that of the last sea, over which it would like to fly best of all.
import type { Sail } from "../dyes";
import { forEverybody } from "../shared";
import type { SailOf } from "../sails";
import { TAIL } from "./plan";

export const SAILS: Record<string, Sail | undefined> & Record<SailOf<"fulmar">, Sail> = { ...forEverybody({ fan: TAIL, at: [0.50, 0.52], wide: 0.095, thread: 0.9, thin: 1 }) };
