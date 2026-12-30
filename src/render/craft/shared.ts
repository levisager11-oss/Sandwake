// The six sails that fit every aircraft, cut for the one that asks for them.
import { BONES } from "./bones-sail";
import { cutFor, type Cut } from "./chart";
import type { Sail } from "./dyes";
import type { SharedId } from "./sails";
import { seaSail, type Waterline } from "./sea-sail";

export const forEverybody = (cut: Cut & Waterline): Record<SharedId, Sail> => ({
  sea: seaSail(cut), bones: cutFor(cut, BONES), swallowed: cutFor(cut, BONES), nights: cutFor(cut, BONES), hands: cutFor(cut, BONES), asleep: cutFor(cut, BONES),
});
