// All insides there are, one for every kind of haven (inside/trail.ts says which kind a haven is).
import type { Haven } from "../world/havens";
import { coastHouse } from "./coast/house";
import { canyonHouse } from "./canyon/house";
import { dunesHouse } from "./dunes/house";
import { leftHouse } from "./left/house";
import { saltHouse } from "./salt/house";
import type { House } from "./house";
import { ironHouse } from "./iron/house";
import { kindOf, type Kind } from "./trail";

/** `variant`: two havens of one kind differ in where their rooms lie and who is in them. */
export const HOUSES: Partial<Record<Kind, (variant: number) => House>> = { dunes: dunesHouse, salt: saltHouse, coast: coastHouse, canyon: canyonHouse, iron: ironHouse, left: leftHouse };
/** The house behind the gate of a haven. */
export function houseOf(h: Haven, variant: number): House { const build = HOUSES[kindOf(h)]; if (!build) throw new Error("nothing lies behind the gate of " + h.name); const house = build(variant); house.cold = h.temper === "cold"; return house; }
