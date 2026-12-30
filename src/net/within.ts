// What a game says of a pilot who is inside of a haven: which one it is, and what the others have to know of them there. How they walk is said as on the sand (`OnFoot` in stroller.ts), only in the space of the house. What there is nothing to say of is left out,
// so that a word from in there is no longer than one from the sand.

/** The game with stones against a friend: on which side of the board one sits (0: where guests sit, 1: across from there), the how many-th game it is, and every move of it from its beginning, whoever made it: the hollow that was emptied, 0 to 5 of their own. Always all of it: so a word may be
 * lost, whoever comes later knows how it stands, and nobody can take a move back. */
export type Told = [side: 0 | 1, game: number, moves: string];
/** The boat somebody sits in: where its stem points, how far the stroke has got, and how hard each oar is worked (see `Ferry`). Where it is and how fast it glides is said already: that is how they "walk". */
export type Rowed = [yaw: number, stroke: number, left: number, right: number];
export interface Within {
  /** Which haven: its two numbers, or "sea" for the last sea. */
  at: string;
  /** What works in there, as this game has it: how far somebody has got with it, how far the way to the hidden room is open (0 to 1), and whether one holds on to it just now (1). */
  works?: [much: number, open: number, held: 0 | 1];
  /** The tile somebody has taken from its pillar last: the how many-th that was, and which piece. */
  tile?: [many: number, piece: number];
  game?: Told; boat?: Rowed;
}

/** So many moves no game has: the stones always go on round the board. (The longest of 200,000 games at random had 82; two who only play for time get to 214.) */
const MOVES = 300;
const PLACE = /^(sea|-?\d{1,4},-?\d{1,4})$/, HOLLOWS = /^[0-5]*$/;
const number = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && v >= lo && v <= hi, whole = (v: unknown, lo: number, hi: number): v is number => number(v, lo, hi) && Number.isInteger(v);
/** What a haven is called on the line. */
export const nameAt = (h: { i: number; j: number } & ({ under: true } | object)): string => "under" in h ? "sea" : h.i + "," + h.j;

const near = (v: number, by: number): number => Math.round(v * by) / by || 0; // (no -0: that is a sign too many)
export function sayWithin(w: Within): Within {
  const out: Within = { at: w.at }; if (w.works && (w.works[2] || near(w.works[0], 100) > 0)) out.works = [near(w.works[0], 100), near(w.works[1], 100), w.works[2]]; if (w.tile && w.tile[0] > 0) out.tile = [w.tile[0], w.tile[1]]; if (w.game) out.game = [w.game[0], w.game[1], w.game[2]];
  if (w.boat) { const [yaw, stroke, left, right] = w.boat; out.boat = [near(yaw - 2 * Math.PI * Math.round(yaw / (2 * Math.PI)), 100), near(stroke, 100), near(left, 10), near(right, 10)]; } return out;
}
/** What was heard, if it makes sense. (Whatever of it does not is not there; without a place all of it is nothing.) */
export function takeWithin(told: unknown): Within | null {
  if (typeof told !== "object" || !told) return null; const { at, works, tile, game, boat } = told as Record<string, unknown>; if (typeof at !== "string" || !PLACE.test(at)) return null; const out: Within = { at };
  if (Array.isArray(works) && works.length === 3 && number(works[0], 0, 1) && number(works[1], 0, 1) && (works[2] === 0 || works[2] === 1)) out.works = [works[0], works[1], works[2]];
  if (Array.isArray(tile) && tile.length === 2 && whole(tile[0], 1, 1e6) && whole(tile[1], 0, 5)) out.tile = [tile[0], tile[1]];
  if (Array.isArray(game) && game.length === 3 && (game[0] === 0 || game[0] === 1) && whole(game[1], 0, 1e6) && typeof game[2] === "string" && game[2].length <= MOVES && HOLLOWS.test(game[2])) out.game = [game[0], game[1], game[2]];
  if (Array.isArray(boat) && boat.length === 4 && number(boat[0], -7, 7) && number(boat[1], 0, 1) && number(boat[2], -1, 1) && number(boat[3], -1, 1)) out.boat = [boat[0], boat[1], boat[2], boat[3]];
  return out;
}
