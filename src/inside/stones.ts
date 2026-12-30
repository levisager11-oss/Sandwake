// The game with stones, without any picture: its rules, the one who plays against somebody, and what happens one after the other when a hollow is emptied.
//
// Two rows of six hollows, three stones in each, and a bowl at either end: everybody owns the row before them and the bowl at their right hand. One takes all stones out of one of one's own hollows and lets them
// fall one by one into the next ones, to the right and round the board; one's own bowl is on the way and gets one too, the other's is passed by. Two things put stones into a bowl, and one sees both of them happen:
// one falls in whenever a hand passes; and if the last stone falls into an empty hollow of one's own row, it is taken up together with everything that lies across from it.
// It is over when somebody has no stone left to play with (what still lies in a row belongs to whoever sits before it), or when one of them has more than half of all stones.
//
// It cannot go on for ever: a stone only ever moves forwards, and from one row into the other only past a bowl, by a hand that leaves one there. So either a bowl grows, or no stone leaves its row, and there it soon lies at the end.
// Not taken from its family: playing again when the last stone falls into the bowl. Nobody understands that by watching, and whose turn it is would no longer change with every move.

export const EACH = 3, STONES = 36, MOST = STONES / 2;
/** 0: whoever sits at this screen, the guest. 1: the other one. */
export type Who = 0 | 1;
/** Hollows 0 to 5: the guest's, from their left to their right; 6: the guest's bowl; 7 to 12: the other's, from the other's left; 13: the other's bowl. Stones go round in this order. */
export const PLACES = 14;
export const bowlOf = (who: Who): number => who * 7 + 6;
export const isBowl = (h: number): boolean => h % 7 === 6;
export const ownerOf = (h: number): Who => h < 7 ? 0 : 1;
/** What lies across the board. */
export const across = (h: number): number => 12 - h;
export const next = (h: number, who: Who): number => { const n = (h + 1) % PLACES; return n === bowlOf((1 - who) as Who) ? (n + 1) % PLACES : n; };

export interface Game { /** How many stones lie in each place. */ in: number[]; turn: Who; over: boolean }
export const newGame = (begins: Who = 0): Game => ({ in: Array.from({ length: PLACES }, (_, h) => isBowl(h) ? 0 : EACH), turn: begins, over: false });
/** Which of one's hollows (0 to 5) one may empty. */
export const choices = (g: Game, who: Who = g.turn): number[] => { const all: number[] = []; if (!g.over) for (let k = 0; k < 6; k++) if (g.in[who * 7 + k]) all.push(k); return all; };

/** One move, as it goes on: `from` is emptied, one stone falls into every place of `into`; then perhaps something is caught (`last` and what lies across); and at the end of a game what is left goes into the bowls (`rest`: the places that are emptied). */
export interface Move { who: Who; from: number; into: number[]; caught: { places: [number, number]; many: number } | null; rest: number[]; /** What lies in every place before that. */ left: number[]; after: Game }
export function play(g: Game, k: number): Move {
  const who = g.turn, from = who * 7 + k, lies = g.in.slice(), into: number[] = []; let hand = lies[from]; lies[from] = 0;
  for (let h = from; hand > 0; hand--) { h = next(h, who); lies[h]++; into.push(h); }
  const last = into[into.length - 1], over_ = across(last); let caught: Move["caught"] = null;
  if (!isBowl(last) && ownerOf(last) === who && lies[last] === 1 && lies[over_] > 0) { caught = { places: [last, over_], many: 1 + lies[over_] }; lies[bowlOf(who)] += caught.many; lies[last] = lies[over_] = 0; }
  const after: Game = { in: lies, turn: (1 - who) as Who, over: false }, rest: number[] = [], left = lies.slice();
  if (lies[6] > MOST || lies[13] > MOST || !choices(after).length) {
    for (let h = 0; h < PLACES; h++) if (!isBowl(h) && lies[h]) { rest.push(h); lies[bowlOf(ownerOf(h))] += lies[h]; lies[h] = 0; }
    after.over = true;
  }
  return { who, from, into, caught, rest, left, after };
}
/** How many stones more than the other the guest has caught: above 0 the guest has won. */
export const lead = (g: Game): number => g.in[6] - g.in[13];

/** What a position is worth to `me` once so many more moves have been looked at, everybody playing for themselves. */
export function worth(g: Game, me: Who, moves: number): number {
  const ahead = (me ? -1 : 1) * lead(g); if (g.over || moves <= 0) return ahead;
  let best = g.turn === me ? -99 : 99;
  for (const k of choices(g)) { const v = worth(play(g, k).after, me, moves - 1); if (g.turn === me ? v > best : v < best) best = v; }
  return best;
}

/** How the other one thinks: now and then they do not see what the guest could answer, and they are a little unsure of everything. A big catch they never miss. (Measured in tests/stones.test.ts.) */
export const MISSES = 0.16, UNSURE = 0.55, BIG = 4;
export interface Thought { /** Which hollow it will be, 0 to 5. */ k: number; /** How long that takes (s): longer with more to choose from, and when two moves look equally good. */ seconds: number; /** What they look at meanwhile, one after the other. */ over: number[] }
export function think(g: Game, random: () => number): Thought {
  const me = g.turn, seen = choices(g).map((k) => {
    const m = play(g, k), sees = random() >= MISSES, u = Math.sqrt(-2 * Math.log(1 - random() * 0.999)) * Math.cos(random() * Math.PI * 2);
    return { k, v: worth(m.after, me, sees ? 1 : 0) + u * (m.caught && m.caught.many >= BIG ? 0.2 : UNSURE) };
  }).sort((a, b) => b.v - a.v), close = seen.length > 1 ? Math.exp(-(seen[0].v - seen[1].v) * 0.9) : 0;
  const seconds = seen.length === 1 ? 0.5 + 0.3 * random() : 0.8 + 0.16 * seen.length + 1.25 * close + 0.7 * random();
  // (The one they take is looked at last; the others in the order in which they lie, not in that of their worth.)
  const over = seen.slice(1, 1 + Math.min(seen.length - 1, Math.round(seconds / 0.75))).map((s) => s.k).sort((a, b) => a - b); over.push(seen[0].k);
  return { k: seen[0].k, seconds, over };
}

/** One thing that a hand does: when it begins and how long it lasts (s, from the beginning of the course). Between two of them the hand is on its way.
 * "take": takes up so many out of a place; "drop": lets so many fall there; "pour": lets go of all it has; "turn": turns the little boat, whose bow tells whose turn it is, towards `who`; "point": along the guest's own hollows; "push": the board towards the guest. */
export interface Beat { at: number; lasts: number; hand: Who; does: "take" | "drop" | "pour" | "turn" | "point" | "push"; place: number; many: number; who?: Who; /** What is taken up here has been caught. */ caught?: boolean }
export interface Course { beats: Beat[]; seconds: number; /** When each part of the showing begins: three moves, laying everything back, pointing at the guest's hollows (s). */ parts?: number[] }
/** So long a hand needs from a lap to the board, for taking up stones, for turning the boat; and between two stones that fall one after the other out of the same hand (s). */
const REACH = 0.55, TAKE = 0.32, TURN = 0.36; export const APART = 0.055;
/** How far it is from one place to another, in hollows; and how long a hand takes for that (s). */
const column = (h: number): number => h === 13 ? -1 : h < 7 ? h : 12 - h, apart = (a: number, b: number): number => Math.hypot(column(a) - column(b), isBowl(a) || isBowl(b) ? 0.7 : ownerOf(a) !== ownerOf(b) ? 1.7 : 0);
const way = (a: number, b: number): number => 0.17 + 0.055 * apart(a, b);
/** Writes a course down, one thing after the other. */
function writing(hand: Who, from: number) {
  const beats: Beat[] = [], w = {
    t: from, beats, wait(s: number) { w.t += s; return w; },
    add(does: Beat["does"], place: number, lasts: number, more: Partial<Beat> = {}) { beats.push({ at: w.t, lasts, hand, does, place, many: 99, ...more }); w.t += lasts; return w; },
  };
  return w;
}
/** How a move goes on. The other one has to reach for the board first; the guest's own stones are there at once. `hand`: whose hand it is; `slow`: so many times slower than usual. */
export function courseOf(m: Move, hand: Who = m.who, slow = 1): Course {
  const w = writing(hand, hand ? REACH * slow : 0); w.add("take", m.from, TAKE); let before = m.from;
  // (The more there are, the faster they are sown: nobody wants to wait for the twelfth.)
  m.into.forEach((h, k) => { const last = k === m.into.length - 1; w.wait(slow * (Math.min(0.34, Math.max(0.22, 0.38 - 0.014 * m.into.length)) * (isBowl(h) || isBowl(before) ? 1.15 : 1) + (last ? 0.07 : 0))).add("drop", h, 0.05, { many: 1 }); before = h; });
  w.wait(0.32 * slow);
  if (m.caught) { const [a, b] = m.caught.places; w.add("take", a, 0.26, { caught: true }).wait(way(a, b) * slow).add("take", b, TAKE, { caught: true }).wait(way(b, bowlOf(m.who)) * slow).add("pour", bowlOf(m.who), m.caught.many * APART).wait(0.30); }
  if (!m.after.over) { if (hand) w.wait(0.26).add("turn", 0, TURN, { who: m.after.turn }); else w.add("turn", 0, TURN, { who: m.after.turn }).wait(-TURN * 0.6); return { beats: w.beats, seconds: w.t }; }
  // At the end everybody takes in what lies before them, both at once; then the bow turns to whoever has won.
  w.wait(0.45); let end = w.t; const all = [...w.beats];
  for (const who of [0, 1] as const) { const mine = m.rest.filter((h) => ownerOf(h) === who), many = mine.reduce((s, h) => s + m.left[h], 0); if (!mine.length) continue; const g = writing(who, w.t + (who && !hand ? REACH * 0.6 : 0.1)); mine.forEach((h, k) => { if (k) g.wait(way(mine[k - 1], h)); g.add("take", h, 0.18); }); g.wait(way(mine[mine.length - 1], bowlOf(who)) + 0.1).add("pour", bowlOf(who), many * APART).wait(0.25); all.push(...g.beats); end = Math.max(end, g.t); }
  const won = lead(m.after); if (won) { const g = writing(1, end + 0.3); g.add("turn", 0, TURN, { who: won > 0 ? 0 : 1 }); all.push(...g.beats); end = g.t; }
  return { beats: all.sort((a, b) => a.at - b.at), seconds: end + 0.4 };
}
/** One hand goes round, takes what is too much and leaves it where something is missing, until it lies as at the beginning. */
function evenOut(w: ReturnType<typeof writing>, from: readonly number[], slow = 1): void {
  const lies = from.slice(); let has = 0, was = 13;
  for (let round = 0, h = 13; round < 40 && (has || lies.some((n, h) => n !== (isBowl(h) ? 0 : EACH))); round++, h = (h + 1) % PLACES) {
    const over = lies[h] - (isBowl(h) ? 0 : EACH), n = over > 0 ? over : Math.min(has, -over); if (!n) continue;
    w.wait(way(was, h) * slow); was = h; if (over > 0) { w.add("take", h, 0.20 * slow, { many: n }); has += n; lies[h] -= n; } else { w.add("drop", h, n * APART, { many: n }); has -= n; lies[h] += n; }
  }
}
/** In the middle of a game somebody else sits down: the other one's hand lays everything back, however it lies. */
export function layBack(lies: readonly number[]): Course { const w = writing(1, REACH); evenOut(w, lies, 0.72); return { beats: w.beats, seconds: w.t + 0.4 }; }
/** The first time, the other one shows how it goes, with their own hand for both sides: from the beginning, three small moves, in which everything happens that can. One stone falls into the other's bowl; one into the guest's; and the third ends in the hollow that the first has
 * emptied, and catches what lies across. (Whoever just does the same at their own first two turns will catch something.) Then they put everything back as it was, point along the guest's hollows, and push the board towards them. */
export function showing(): Course {
  const beats: Beat[] = [], parts: number[] = []; let g = newGame(1), t = 0; const join = (c: Course): void => { for (const b of c.beats) beats.push({ ...b, at: b.at + t }); t += c.seconds; };
  [3, 3, 0].forEach((k, i) => { const m = play(g, k); const c = courseOf(m, 1, 1.75); c.seconds += 0.9; parts.push(t); if (i) for (const b of c.beats) b.at -= 0.3; if (i) c.seconds -= 0.3; join(c); g = m.after; });
  t += 0.5; parts.push(t); const w = writing(1, t); evenOut(w, g.in);
  w.wait(0.25).add("turn", 0, TURN, { who: 0 }).wait(0.4); parts.push(w.t); w.add("point", 0, 2.2).wait(0.7).add("push", 0, 1.0).wait(0.3); return { beats: [...beats, ...w.beats], seconds: w.t, parts };
}
/** For another game: everybody lays out three stones in each of their hollows, out of their bowl; whoever has caught more does what is missing in the other row. */
export function layOut(lies: readonly number[]): Course {
  const beats: Beat[] = [], wants = Array(PLACES).fill(EACH) as number[], row = (who: Who): number[] => Array.from({ length: 6 }, (_, k) => who * 7 + 5 - k), poor: Who = lies[6] < lies[13] ? 0 : 1; let end = 0;
  for (const who of [poor, (1 - poor) as Who]) {
    let has = lies[bowlOf(who)], was = bowlOf(who); if (!has) continue; const w = writing(who, who ? REACH : 0.15); w.add("take", bowlOf(who), TAKE);
    for (const h of who === poor ? row(who) : [...row(who), ...row(poor).reverse()]) { const n = Math.min(wants[h], has); if (n) { w.wait(way(was, h)).add("drop", h, n * APART, { many: n }); was = h; has -= n; wants[h] -= n; } }
    beats.push(...w.beats); end = Math.max(end, w.t);
  }
  return { beats: beats.sort((a, b) => a.at - b.at), seconds: end + 0.5 };
}
