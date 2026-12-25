// What stands about on the ship and is always at the same place: posts in the hold, and what one has to walk round on its
// decks and in its cabin.

export interface Piece { on: "hold" | "deck" | "poop"; s: number; x: number; /** Half its size along the ship and across, and its turn. */ a: number; b: number; turn: number; /** Over the floor; in the hold over the salt outside. */ h: number; round?: boolean }

/** The posts that carry the deck: s, x. */
export const POSTS: readonly (readonly [number, number])[] = [[16.5, -2.35], [16.5, 2.35], [23.4, -2.35], [23.4, 2.35], [34.0, 0.4], [38.6, 0.4]];
/** The table and all that is in the great cabin: its middle, half its size. */
export const TABLE = { s: 56.0, x: 0.35, a: 2.05, b: 0.62, high: 0.80 } as const;
export const BUNK = { s: 53.6, a: 1.15, x: -4.15, b: 0.55, high: 0.55 } as const, CHEST = { s: 52.35, x: 3.9, a: 0.42, b: 0.62, high: 0.62 } as const, SEAT = { a: 0.28, high: 0.48 } as const;
/** The wheel on the high deck and the lamp at its end. */
export const WHEEL = { s: 46.6, x: 0, r: 0.92, hub: 1.12 } as const, LANTERN = { s: 62.6, x: 0 } as const;

export const PLACED: readonly Piece[] = [
  { on: "deck", s: TABLE.s, x: TABLE.x, a: TABLE.a, b: TABLE.b, turn: 0, h: TABLE.high },
  { on: "deck", s: TABLE.s - 0.2, x: TABLE.x + 1.12, a: 1.55, b: 0.17, turn: 0.05, h: 0.47 }, { on: "deck", s: TABLE.s + 0.5, x: TABLE.x - 1.25, a: 1.35, b: 0.17, turn: -0.12, h: 0.47 },
  { on: "deck", s: BUNK.s, x: BUNK.x, a: BUNK.a, b: BUNK.b, turn: 0, h: BUNK.high }, { on: "deck", s: CHEST.s, x: CHEST.x, a: CHEST.a, b: CHEST.b, turn: 0, h: CHEST.high },
  { on: "poop", s: WHEEL.s, x: WHEEL.x, a: 0.42, b: 0.98, turn: 0, h: 2.1 }, { on: "poop", s: LANTERN.s, x: LANTERN.x, a: 0.4, b: 0.4, turn: 0, h: 2.6 },
  { on: "deck", s: 29.2, x: 0, a: 0.30, b: 1.05, turn: 0, h: 1.0 }, // the bitts before the great mast
];
