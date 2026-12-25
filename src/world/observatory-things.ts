// What stands about in the observatory and one has to walk round: instruments, shelves, what was left in the house.
import { deg, FOOT, HIGH, round, TERRACE, TUBE, type Spot } from "./observatory-form";

/** Where it stands: on the ground (and in the room of the tower), on the platform, or in the house (then `x` and `z` are the house's own: across, and along it). */
export interface Piece { on: "ground" | "high" | "house"; x: number; z: number; /** Half its size across and along, its turn, how high it is. */ a: number; b: number; turn: number; h: number; round?: boolean }
const at = (a: number, r: number): { x: number; z: number; turn: number } => { const [x, , z] = round(deg(a), r); return { x, z, turn: deg(a) }; };

/** The round table in the middle, under the orrery. */
export const TABLE = { r: 1.18, high: 0.84 } as const;
/** Along the wall of the room: shelves, a desk, the clock; a globe of the sky, a sphere of rings on its foot, and under the stair what nobody needed. (Their fronts look to the middle.) */
export const SHELF = { ...at(282, 5.10), a: 1.25, b: 0.27, high: 2.45 } as const, DESK = { ...at(243, 4.80), a: 0.95, b: 0.42, high: 0.80 } as const, CLOCK = { ...at(304, 5.16), a: 0.36, b: 0.24, high: 2.35 } as const;
export const GLOBE = { ...at(203, 3.55), r: 0.52, high: 1.45 } as const, SPHERE = { ...at(112, 2.95), r: 0.56, high: 1.62 } as const, CASE = { ...at(131, 4.72), a: 0.52, b: 0.36, high: 0.62 } as const, CHAIR = { ...at(236, 3.85), a: 0.24, b: 0.24, high: 0.46 } as const;
/** Outside, left of the door: the half of the dome's shutter that has come down and leans at the wall. */
export const SHUTTER = { ...at(-41, 8.35), a: 0.52, b: 0.95, high: 1.3 } as const;
/** Up there: the steps for whoever looks through the telescope, a small table with what belongs to it, the wheel that turns the dome. */
export const LADDER = { x: 1.05, z: TUBE.z + 2.75, a: 0.34, b: 0.62, turn: deg(8), high: 0.72 } as const, STAND = { ...at(108, 4.75), a: 0.55, b: 0.36, high: 0.78 } as const, CRANK = { ...at(52, 5.35), a: 0.24, b: 0.30, high: 1.25 } as const;
/** In the house: a bed, a stove, a table that has slid down to the open end, a cupboard, a stool. */
export const BED = { x: -2.45, z: -2.55, a: 0.52, b: 1.02, high: 0.46 } as const, STOVE = { x: 2.55, z: -2.9, r: 0.36, high: 1.0 } as const, BOARD = { x: 0.95, z: 2.35, a: 0.95, b: 0.5, turn: 0.32, high: 0.76 } as const, CUPBOARD = { x: -2.82, z: 0.75, a: 0.24, b: 0.62, high: 1.75 } as const;

export const PLACED: readonly Piece[] = [
  { on: "ground", x: 0, z: 0, a: TABLE.r, b: TABLE.r, turn: 0, h: FOOT + TABLE.high, round: true },
  ...[SHELF, DESK, CLOCK, CASE, CHAIR, SHUTTER].map((q): Piece => ({ on: "ground", x: q.x, z: q.z, a: q.a, b: q.b, turn: q.turn, h: FOOT + q.high })),
  ...[GLOBE, SPHERE].map((q): Piece => ({ on: "ground", x: q.x, z: q.z, a: q.r * 0.8, b: q.r * 0.8, turn: 0, h: FOOT + q.high, round: true })),
  { on: "high", x: LADDER.x, z: LADDER.z, a: LADDER.a, b: LADDER.b, turn: LADDER.turn, h: HIGH + LADDER.high },
  ...[STAND, CRANK].map((q): Piece => ({ on: "high", x: q.x, z: q.z, a: q.a, b: q.b, turn: q.turn, h: HIGH + q.high })),
  { on: "house", x: BED.x, z: BED.z, a: BED.a, b: BED.b, turn: 0, h: BED.high }, { on: "house", x: STOVE.x, z: STOVE.z, a: STOVE.r, b: STOVE.r, turn: 0, h: STOVE.high, round: true },
  { on: "house", x: BOARD.x, z: BOARD.z, a: BOARD.a, b: BOARD.b, turn: BOARD.turn, h: BOARD.high }, { on: "house", x: CUPBOARD.x, z: CUPBOARD.z, a: CUPBOARD.a, b: CUPBOARD.b, turn: 0, h: CUPBOARD.high },
];
/** Blocks of lava that lie along the edge over the crater, and what has fallen from the tower: middle, how large, how far sunk in. */
export const BLOCKS: readonly (readonly [number, number, number])[] = [[-4.6, 13.4, 1.15], [-1.9, 14.6, 0.8], [2.2, 14.1, 1.35], [4.4, 15.2, 0.7], [-8.3, 12.9, 1.2], [-11.3, 11.4, 0.75], [-14.4, 8.6, 1.3], [-16.6, 5.0, 0.85], [2.9, 9.6, 0.62], [-0.8, 8.9, 0.50], [0.7, 10.2, 0.36], [-6.9, 11.4, 0.55]];
/** Where the low wall round the terrace runs, for the shape and for the feet: a spot of it, `r` from its middle line. */
export const wallAt = (a: number, r = 0, y = 0): Spot => { const [x, , z] = round(a, TERRACE.r + r); return [x + TERRACE.x, y, z + TERRACE.z]; };
