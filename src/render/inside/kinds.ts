// What works in each kind of haven (inside/kinds.ts knows their houses).
import type { Kind } from "../../inside/trail";
import type { Raises } from "./works";
import { canyonWorks } from "./works/canyon";
import { dunesWorks } from "./works/dunes";

export const WORKS: Partial<Record<Kind, Raises>> = { dunes: dunesWorks, canyon: canyonWorks };
