// What works in each kind of haven (inside/kinds.ts knows their houses).
import type { Kind } from "../../inside/trail";
import type { Raises } from "./works";
import { coastWorks } from "./works/coast";
import { dunesWorks } from "./works/dunes";
import { leftWorks } from "./works/left";
import { saltWorks } from "./works/salt";

export const WORKS: Partial<Record<Kind, Raises>> = { dunes: dunesWorks, salt: saltWorks, coast: coastWorks, left: leftWorks };
