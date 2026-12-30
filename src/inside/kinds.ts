// All insides there are, one for every kind of haven (inside/trail.ts says which kind a haven is).
import type { Haven } from "../world/havens";
import { coastHouse } from "./coast/house";
import { canyonHouse } from "./canyon/house";
import { dunesHouse } from "./dunes/house";
import { leftHouse } from "./left/house";
import { seaHouse } from "./sea/house";
import { saltHouse } from "./salt/house";
import type { House } from "./house";
import { ironHouse } from "./iron/house";
import { kindOf, type Kind } from "./trail";
import { whaleHouse } from "./whale/house";
import type { Whaled } from "./whale/visit";

/** `variant`: two havens of one kind differ in where their rooms lie and who is in them. */
export const HOUSES: Partial<Record<Kind | "sea" | "whale", (variant: number) => House>> = { dunes: dunesHouse, salt: saltHouse, coast: coastHouse, canyon: canyonHouse, iron: ironHouse, left: leftHouse, sea: seaHouse, whale: () => whaleHouse() };
/** The house behind the gate of a haven. */
export function houseOf(h: Haven, variant: number): House { const build = HOUSES[kindOf(h)]; if (!build) throw new Error("nothing lies behind the gate of " + h.name); const house = build(variant); house.cold = h.temper === "cold"; return house; }
/** What a gate leads to: the inside of a haven, or the stair beside Varrak that goes down to the last sea. `i`, `j`: numbers of its own; `wall`: which way it looks. */
export interface Under { readonly under: true; readonly i: number; readonly j: number; readonly wall: number }
export type Behind = Haven | Under;
/** The belly of the whale: nothing leads there and nothing out of it. It begins in the air, when one is swallowed, and ends there (stay.ts). `wall`: which way the whale swims; `visit`: how one gets on in there (whale/visit.ts). */
export interface Swallowed { readonly whale: true; readonly i: number; readonly j: number; readonly wall: number; readonly visit: Whaled }
/** All one can be inside of. */
export type Into = Behind | Swallowed;
export const inWhale = (b: Into | null): b is Swallowed => !!b && "whale" in b;
export const kindBehind = (b: Into): Kind | "sea" | "whale" => inWhale(b) ? "whale" : "under" in b ? "sea" : kindOf(b as Haven);
export const behind = (b: Into, variant: number): House => inWhale(b) ? whaleHouse(b.visit) : "under" in b ? seaHouse() : houseOf(b as Haven, variant);
