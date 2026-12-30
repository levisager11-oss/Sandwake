// The six sails that fit every aircraft, cut for the one that asks for them.
import { ASLEEP } from "./asleep-sail";
import { BONES } from "./bones-sail";
import { cutFor, type Cut } from "./chart";
import type { Sail } from "./dyes";
import { HANDS } from "./hands-sail";
import { NIGHTS } from "./nights-sail";
import type { SharedId } from "./sails";
import { seaSail, type Waterline } from "./sea-sail";
import { SWALLOWED } from "./swallowed-sail";

export const forEverybody = (cut: Cut & Waterline): Record<SharedId, Sail> => ({
  sea: seaSail(cut), bones: cutFor(cut, BONES), swallowed: cutFor(cut, SWALLOWED), nights: cutFor(cut, NIGHTS), hands: cutFor(cut, HANDS), asleep: cutFor(cut, ASLEEP),
});
