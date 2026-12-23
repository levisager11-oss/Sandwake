// The list of moving parts, in the order in which their matrices go to the graphics card.
import { NODES, RIBS } from "./rig";

/** Overlapping vanes of the tail fan. */
export const VANES = 9;
/** Every second point of a rib carries a joint; the metal between them bends evenly. */
export const RIB_JOINTS = (NODES + 1) / 2;
export const EDGE_JOINTS = 5;

export const BODY = 0, HEAD = 1, BEAK = 2, TAIL = 3, VANE = 4, TAIL_WIRE = VANE + VANES;
const SIDES = TAIL_WIRE + 4;

/** Joints of one side, counted from `sideOf`. */
export const ARM = 0, FORE = 1, HAND = 2, RIB = 3;
export const EDGE = RIB + RIBS * RIB_JOINTS;
/** Three rams per side, each a cylinder and a rod: press down, raise, trim. */
export const RAM = EDGE + EDGE_JOINTS;
export const WIRE = RAM + 6;
export const THIGH = WIRE + 4, SHANK = THIGH + 1, TOES = SHANK + 1, SPUR = TOES + 1;
/** Plates over the vents of the drive, one behind the other. */
export const GILL = SPUR + 1, GILLS = 5;
/** The long plate over the shoulder, which the arm lifts from below. */
export const BLADE = GILL + GILLS;
const PER_SIDE = BLADE + 1;

/** First joint of a side: 0 is right, 1 is left. */
export const sideOf = (side: number): number => SIDES + side * PER_SIDE;
export const JOINTS = SIDES + 2 * PER_SIDE;
