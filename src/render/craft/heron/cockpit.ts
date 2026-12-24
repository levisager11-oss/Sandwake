// The Heron's canopy, and the deck behind it.
import { buildCage, buildDeck, buildPilot, panes, type Hoops } from "../canopy";
import type { Cells } from "../cells";
import { BODY } from "../joints";
import type { Solid } from "../solid";
import { BODY_FORM, neckAt } from "./hull";

/** Hoops of the canopy: z, half width at the sill, height of the sill, height of the glass. */
const HOOPS: Hoops = [
  [-2.86, 0.15, -0.12, 0.05],
  [-2.42, 0.285, -0.01, 0.36],
  [-1.93, 0.35, 0.03, 0.58],
  [-1.43, 0.36, 0.08, 0.60],
  [-0.98, 0.345, 0.13, 0.48],
];
/** Length of the deck behind the glass. */
const DECK = 0.86;

export function buildCockpit(s: Solid, cells: Cells): void {
  buildCage(s, cells, HOOPS);
  s.bend = neckAt;
  buildDeck(s, BODY_FORM, HOOPS, DECK, 0.27);
  s.bend = null;
  buildPilot(s, cells);
  s.bone = BODY;
}

export const glassGeometry = () => panes(HOOPS);
