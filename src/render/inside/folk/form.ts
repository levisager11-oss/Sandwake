// The body of the people inside, in numbers: the pilot's skeleton (render/pilot/form.ts) with a few joints more, and the nets of cloth that swing.
import { EACH, ELBOW, FINGERS, JOINTS as PILOTS, SIDE, TIPS } from "../../pilot/form";

/** Joints of their own; the left one follows the right one. The first finger points by itself; a wide sleeve hangs down from the arm that lifts it; whatever a hand holds; what lies on the lap. */
export const INDEX = PILOTS, INDEX_TIP = PILOTS + 2, SLEEVE = PILOTS + 4, TOOL = PILOTS + 6, LAP = PILOTS + 7, JOINTS = PILOTS + 8;
/** Which joint of the pilot each of them stands at. */
export const AS: readonly number[] = [FINGERS, FINGERS + EACH, TIPS, TIPS + EACH, ELBOW, ELBOW + EACH];
/** The same joint on the other side. */
export const mirrored = (j: number): number => j >= PILOTS ? (j < TOOL ? j ^ 1 : j) : j >= SIDE ? j + EACH : j;

/** Nets that swing (hang.ts): the skirt of the robe, closed round about; a cloak from shoulder to shoulder; the loose end of a cloth. A point of the clothes that hangs on one of them says so with these in place of its joint. */
export const SKIRT = 60, CLOAK = 61, TAIL = 62;
export const SKIRT_COLS = 14, SKIRT_ROWS = 7, CLOAK_COLS = 9, CLOAK_ROWS = 7, TAIL_COLS = 2, TAIL_ROWS = 7;
/** Where the skirt begins (m over the ground, of a body as tall as the pilot's), and so wide a piece of it hangs between two columns at the hips. */
export const WAIST = 1.075, AT_HIPS = 0.079;

/** What shades: from joint to joint, how thick. */
export const LIMBS = 19;
/** The row of numbers that belongs to each figure. */
export const AT_DYES = 2, DYES = 5, AT_WIDE = AT_DYES + DYES, AT_ROUND = AT_WIDE + 2, AT_LIGHT = AT_ROUND + 2, AT_JOINTS = AT_LIGHT + 8, AT_LIMBS = AT_JOINTS + JOINTS * 3;
export const SKIRT_WIDE = SKIRT_COLS + 3, CLOAK_WIDE = CLOAK_COLS + 2, TAIL_WIDE = TAIL_COLS + 2;
export const AT_SKIRT = AT_LIMBS + LIMBS * 2, AT_CLOAK = AT_SKIRT + SKIRT_WIDE * (SKIRT_ROWS + 2), AT_TAIL = AT_CLOAK + CLOAK_WIDE * (CLOAK_ROWS + 2), WIDTH = AT_TAIL + TAIL_WIDE * (TAIL_ROWS + 2);
