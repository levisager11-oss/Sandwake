// The list of moving parts, in the order in which their matrices go to the graphics card. All
// aircraft share it; only the number of ribs differs, so those stand at the end of each side.
import { NODES } from "./rig";

/** Every second point of a rib carries a joint; the metal between them bends evenly. */
export const RIB_JOINTS = (NODES + 1) / 2;
export const EDGE_JOINTS = 5;

export const BODY = 0, HEAD = 1, BEAK = 2, TAIL = 3, TAIL_WIRE = 4;
/** The pilot leans in the seat and looks about. */
export const PILOT = TAIL_WIRE + 4, LOOK = PILOT + 1;
/** What hangs or is lashed below, and the ropes it hangs on. */
export const LOAD = LOOK + 1, LOADS = 3, ROPE = LOAD + LOADS, ROPES = 8;
/** Those with a single load have room for two darts, or for a lamp. */
export const DART = LOAD + 1, LAMP = LOAD + 2;
/** Vanes of the tail fan, at most `MOST_VANES`. */
export const VANE = ROPE + ROPES, MOST_VANES = 12;
/** The cage of the canopy, which opens. */
export const LID = VANE + MOST_VANES;
/** The hull under the glass: it sinks when that opens, and is the floor of the cockpit then. */
export const FLOOR = LID + 1;
/** Cables that have come loose: two at the most, each bends at so many joints. */
export const CABLE = FLOOR + 1, CABLES = 2, LINKS = 7;
/** The second seat: its two pairs of legs, the seat they carry, the rest for the back, and the one for the feet. */
export const SEAT = CABLE + CABLES * LINKS, SEAT_LEG = SEAT, SEAT_PAN = SEAT + 2, SEAT_REST = SEAT + 3, SEAT_STEP = SEAT + 4;
export const SIDES = SEAT + 5;

/** Joints of one side, counted from `sideOf`. */
export const ARM = 0, FORE = 1, HAND = 2, EDGE = 3;
/** Three rams per side, each a cylinder and a rod: press down, raise, trim. */
export const RAM = EDGE + EDGE_JOINTS;
export const WIRE = RAM + 6;
export const THIGH = WIRE + 4, SHANK = THIGH + 1, TOES = SHANK + 1, SPUR = TOES + 1;
/** Plates over the vents of the drive, one behind the other. */
export const GILL = SPUR + 1, GILLS = 5;
/** The long plate over the shoulder, which the arm lifts from below. */
export const BLADE = GILL + GILLS;
export const RIB = BLADE + 1;

/** Joints of one side. */
export const sideJoints = (ribs: number): number => RIB + ribs * RIB_JOINTS;
/** First joint of a side: 0 is right, 1 is left. */
export const sideOf = (side: number, ribs: number): number => SIDES + side * (RIB + ribs * RIB_JOINTS);
export const jointsFor = (ribs: number, ropes = 0): number => SIDES + 2 * (RIB + ribs * RIB_JOINTS) + (ropes ? PETS : 0);
/** The basket on its back, and the calf in it: its belly, its neck, its head, its ears, and its hind legs (pet.ts). They are numbered with one byte, and the Fulmar has two left: so they stand where there are no ropes, and with the Lammer, that has some, at the very end. */
export const PETS = 6, petAt = (ribs: number, ropes: number): number => ropes ? jointsFor(ribs) : ROPE;
