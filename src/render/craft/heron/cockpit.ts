// The Heron's canopy, and the deck behind it.
import { buildCage, buildDeck, buildPilot, hingeOf, panes } from "../canopy";
import type { Cells } from "../cells";
import { BODY } from "../joints";
import type { Solid } from "../solid";
import { BODY_FORM, HOOPS, neckAt } from "./hull";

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

export const LID = hingeOf(HOOPS);
export const glassGeometry = () => panes(HOOPS);
