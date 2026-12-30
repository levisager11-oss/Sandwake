// What a game says of a pilot who is inside of a haven: which one it is, and what the others have to know of them there. How they walk is said as on the sand (`OnFoot` in stroller.ts), only in the space of the house. What there is nothing to say of is left out,
// so that a word from in there is no longer than one from the sand.

/** The game with stones against a friend: on which side of the board one sits (0: where guests sit, 1: across from there), the how many-th game it is, and every move of it from its beginning, whoever made it: the hollow that was emptied, 0 to 5 of their own. Always all of it: so a word may be
 * lost, whoever comes later knows how it stands, and nobody can take a move back. */
export type Told = [side: 0 | 1, game: number, moves: string];
/** The boat somebody sits in: where its stem points, how far the stroke has got, and how hard each oar is worked (see `Ferry`). Where it is and how fast it glides is said already: that is how they "walk". */
export type Rowed = [yaw: number, stroke: number, left: number, right: number];
/** Somebody in the belly of the whale: when it has swallowed them, and when it breathed last as they have it (both by the clock of the group, s; 0: it has not yet); how far they have got with each of the three things that hold their aircraft, 0 to 1; what they hold on to just now (three times the seat of whose aircraft it is and which of the three, -1: nothing); and whether they sit in theirs. */
export type Swam = [came: number, breathed: number, spar: number, salt: number, rope: number, grip: number, seated: 0 | 1];
export interface Within {
  /** Which haven: its two numbers, "sea" for the last sea, or "whale" for the belly of the whale. */
  at: string;
  /** What works in there, as this game has it: how far somebody has got with it, how far the way to the hidden room is open (0 to 1), and whether one holds on to it just now (1). */
  works?: [much: number, open: number, held: 0 | 1];
  /** The tile somebody has taken from its pillar last: the how many-th that was, and which piece. */
  tile?: [many: number, piece: number];
  game?: Told; boat?: Rowed;
  /** Whoever is in the belly of the whale, see `Swam`. */
  whale?: Swam;
}

/** So many moves no game has: the stones always go on round the board. (The longest of 200,000 games at random had 82; two who only play for time get to 214.) */
const MOVES = 300;
const PLACE = /^(sea|whale|-?\d{1,4},-?\d{1,4})$/, HOLLOWS = /^[0-5]*$/;
const number = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && v >= lo && v <= hi, whole = (v: unknown, lo: number, hi: number): v is number => number(v, lo, hi) && Number.isInteger(v);
/** What a haven is called on the line. */
export const nameAt = (h: { i: number; j: number } & ({ under: true } | { whale: true } | object)): string => "whale" in h ? "whale" : "under" in h ? "sea" : h.i + "," + h.j;

const near = (v: number, by: number): number => Math.round(v * by) / by || 0; // (no -0: that is a sign too many)
export function sayWithin(w: Within): Within {
  const out: Within = { at: w.at }; if (w.works && (w.works[2] || near(w.works[0], 100) > 0)) out.works = [near(w.works[0], 100), near(w.works[1], 100), w.works[2]]; if (w.tile && w.tile[0] > 0) out.tile = [w.tile[0], w.tile[1]]; if (w.game) out.game = [w.game[0], w.game[1], w.game[2]];
  if (w.whale) { const [came, breathed, a, b, c, grip, seated] = w.whale; out.whale = [near(came, 10), near(breathed, 10), near(a, 100), near(b, 100), near(c, 100), grip, seated]; }
  if (w.boat) { const [yaw, stroke, left, right] = w.boat; out.boat = [near(yaw - 2 * Math.PI * Math.round(yaw / (2 * Math.PI)), 100), near(stroke, 100), near(left, 10), near(right, 10)]; } return out;
}
/** What was heard, if it makes sense. (Whatever of it does not is not there; without a place all of it is nothing.) */
export function takeWithin(told: unknown): Within | null {
  if (typeof told !== "object" || !told) return null; const { at, works, tile, game, boat, whale } = told as Record<string, unknown>; if (typeof at !== "string" || !PLACE.test(at)) return null; const out: Within = { at };
  if (Array.isArray(works) && works.length === 3 && number(works[0], 0, 1) && number(works[1], 0, 1) && (works[2] === 0 || works[2] === 1)) out.works = [works[0], works[1], works[2]];
  if (Array.isArray(tile) && tile.length === 2 && whole(tile[0], 1, 1e6) && whole(tile[1], 0, 5)) out.tile = [tile[0], tile[1]];
  if (Array.isArray(game) && game.length === 3 && (game[0] === 0 || game[0] === 1) && whole(game[1], 0, 1e6) && typeof game[2] === "string" && game[2].length <= MOVES && HOLLOWS.test(game[2])) out.game = [game[0], game[1], game[2]];
  if (Array.isArray(boat) && boat.length === 4 && number(boat[0], -7, 7) && number(boat[1], 0, 1) && number(boat[2], -1, 1) && number(boat[3], -1, 1)) out.boat = [boat[0], boat[1], boat[2], boat[3]];
  if (at === "whale" && Array.isArray(whale) && whale.length === 7 && number(whale[0], 0, 1e8) && number(whale[1], 0, 1e8) && whale.slice(2, 5).every((v) => number(v, 0, 1)) && whole(whale[5], -1, 11) && (whale[6] === 0 || whale[6] === 1)) out.whale = [...whale] as Swam;
  return out;
}
