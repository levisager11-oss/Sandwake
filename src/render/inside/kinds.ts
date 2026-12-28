// What works in each kind of haven (inside/kinds.ts knows their houses).
import type { Kind } from "../../inside/trail";
import type { Raises } from "./works";
import { dunesWorks } from "./works/dunes";
import { ironWorks } from "./works/iron";

export const WORKS: Partial<Record<Kind, Raises>> = { dunes: dunesWorks, iron: ironWorks };
