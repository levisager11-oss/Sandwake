// What works in each kind of haven (inside/kinds.ts knows their houses).
import type { Kind } from "../../inside/trail";
import { PROOF } from "../../inside/whale/proof";
import type { Raises } from "./works";
import { coastWorks } from "./works/coast";
import { canyonWorks } from "./works/canyon";
import { dunesWorks } from "./works/dunes";
import { ironWorks } from "./works/iron";
import { leftWorks } from "./works/left";
import { seaWorks } from "./works/sea";
import { saltWorks } from "./works/salt";
import { whaleWorks } from "./works/whale";

export const WORKS: Partial<Record<Kind | "sea" | "whale", Raises>> = { dunes: dunesWorks, salt: saltWorks, coast: coastWorks, canyon: canyonWorks, iron: ironWorks, left: leftWorks, sea: seaWorks, ...(PROOF && { whale: whaleWorks }) };
