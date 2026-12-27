// The game with stones: its rules, how strong the other one is, that no stone is ever lost or jumps, and that one can play it with a finger and with keys.
import { describe, expect, it } from "vitest";
import { newPlay, type Asks, type Play } from "../src/inside/play";
import { createPebbles, midX, midZ, PEBBLES, TOP, wood } from "../src/inside/pebbles";
import { across, choices, courseOf, EACH, layOut, lead, newGame, play, showing, STONES, think, worth, type Game } from "../src/inside/stones";

const dice = (s: number) => (): number => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sum = (a: readonly number[]): number => a.reduce((x, y) => x + y, 0), lies = (i: number[], turn: 0 | 1 = 0): Game => ({ in: i, turn, over: false });
type Way = (g: Game, r: () => number) => number;
/** Whoever looks so many moves ahead, and makes no mistakes in that; 0: anything. */
const looks = (d: number): Way => (g, r) => { const c = choices(g); if (!d) return c[Math.floor(r() * c.length)]; let best = -1e9, at = c[0]; for (const k of c) { const v = worth(play(g, k).after, g.turn, d - 1) + r() * 0.01; if (v > best) { best = v; at = k; } } return at; };
/** A beginner who thinks a little: takes what there is to take, looks at what the other could answer every other time, and one move in ten is anything. */
const beginner: Way = (g, r) => { const x = r(); return looks(x < 0.1 ? 0 : x < 0.5 ? 2 : 1)(g, r); };

describe("the rules", () => {
  it("one sows to the right, past one's own bowl and not into the other's", () => {
    const m = play(newGame(), 4); expect(m.into).toEqual([5, 6, 7]); expect(m.after.in).toEqual([3, 3, 3, 3, 0, 4, 1, 4, 3, 3, 3, 3, 3, 0]); expect(m.after.turn).toBe(1); expect(m.caught).toBeNull();
    const all = play(lies([0, 0, 0, 0, 0, 9, 0, 4, 4, 4, 4, 4, 4, 3]), 5); expect(all.into).toEqual([6, 7, 8, 9, 10, 11, 12, 0, 1]); expect(all.after.in[13]).toBe(3);
  });
  it("a last stone in an empty hollow of one's own catches what lies across, and only there", () => {
    const g = lies([1, 0, 4, 4, 4, 4, 2, 3, 3, 3, 2, 5, 1, 0]), m = play(g, 0); expect(across(1)).toBe(11); expect(m.caught).toEqual({ places: [1, 11], many: 6 }); expect(m.after.in[6]).toBe(8); expect(m.after.in[1] + m.after.in[11]).toBe(0);
    expect(play(lies([1, 0, 4, 4, 4, 4, 2, 3, 3, 3, 2, 0, 6, 0]), 0).caught).toBeNull(); expect(play(lies([1, 1, 4, 4, 4, 4, 2, 3, 3, 3, 2, 5, 0, 0]), 0).caught).toBeNull(); expect(play(lies([1, 1, 4, 4, 4, 3, 2, 3, 0, 4, 4, 5, 0, 0]), 5).caught).toBeNull();
  });
  it("it ends when somebody has nothing left to play with, or more than half", () => {
    const a = play(lies([0, 0, 0, 0, 0, 1, 14, 2, 0, 3, 0, 0, 1, 15]), 5).after; expect(a.over).toBe(false); const b = play(lies([0, 0, 0, 0, 0, 1, 14, 0, 0, 0, 0, 0, 1, 20], 1), 5); expect(b.after.over).toBe(true); expect(b.rest).toEqual([5]); expect(b.after.in[6]).toBe(15); expect(lead(b.after)).toBe(-6);
    const c = play(lies([1, 0, 4, 4, 4, 2, 14, 0, 0, 0, 0, 4, 1, 2]), 0); expect(c.after.over).toBe(true); expect(sum(c.after.in)).toBe(STONES); expect(c.after.in[6]).toBe(14 + 5 + 14);
  });
  it("no stone is ever lost, and it always ends, whatever anybody does", () => {
    const r = dice(1); let longest = 0; for (let i = 0; i < 4000; i++) { let g = newGame((i & 1) as 0 | 1), n = 0; while (!g.over) { const c = choices(g); expect(c.length).toBeGreaterThan(0); g = play(g, c[Math.floor(r() * c.length)]).after; if (sum(g.in) !== STONES || ++n > 400) throw new Error("lost"); } longest = Math.max(longest, n); }
    expect(longest).toBeLessThan(90);
    // Why that is so: without a stone in a bowl everything only moves on within its row. (Every move, whoever makes it: a bowl grows, or the stones lie farther on.)
    const on = (g: Game): number => g.in.reduce((s, n, h) => s + (h % 7 === 6 ? 0 : n * (h % 7)), 0); for (let i = 0; i < 300; i++) { let g = newGame(); while (!g.over) { const a = g, c = choices(g); g = play(g, c[Math.floor(r() * c.length)]).after; expect(g.in[6] + g.in[13] > a.in[6] + a.in[13] || on(g) > on(a)).toBe(true); } }
  });
});

describe("the other one", () => {
  // Measured over many games (20,000 each for the first three, 800 for the last), the guest beginning. Of a hundred the guest wins, and so many end even:
  //   plays anything 7 / 3 · takes the most there is to take 52 / 12 · a beginner who thinks a little 53 / 10 · looks at every answer 83 / 5 · looks two moves ahead 87 / 6 · three 94 / 3
  // (If the other one begins: 4, 33, 36, 72, 76, 74. So the guest always does, unless somebody says otherwise.)
  // With a beginner a game has 26 moves, both together (nine of ten between 16 and 37), and takes 147 s if the guest thinks for 3.6 s each time (nine of ten between 97 and 205; the longest of 20,000: 286).
  const r = dice(7), against = (guest: Way, games: number): { won: number; even: number; moves: number[]; seconds: number[] } => {
    let won = 0, even = 0; const moves: number[] = [], seconds: number[] = [];
    for (let i = 0; i < games; i++) { let g = newGame(), n = 0, t = 0; while (!g.over) { let k: number; if (g.turn) { const h = think(g, r); k = h.k; t += h.seconds; } else { k = guest(g, r); t += choices(g).length > 1 ? 3.6 : 1; } const m = play(g, k); t += courseOf(m).seconds; g = m.after; n++; } won += lead(g) > 0 ? 1 : 0; even += lead(g) === 0 ? 1 : 0; moves.push(n); seconds.push(t); }
    moves.sort((a, b) => a - b); seconds.sort((a, b) => a - b); return { won: won / games, even: even / games, moves, seconds };
  };
  it("a beginner who thinks beats it about one time in two, whoever plays anything hardly ever, whoever thinks hard mostly", () => {
    const any = against(looks(0), 1500), b = against(beginner, 2500), most = against(looks(1), 1500), hard = against(looks(3), 250);
    expect(any.won).toBeLessThan(0.12); expect(b.won + b.even / 2).toBeGreaterThan(0.49); expect(b.won + b.even / 2).toBeLessThan(0.63); expect(most.won + most.even / 2).toBeLessThan(0.63); expect(hard.won).toBeGreaterThan(0.75); expect(hard.won).toBeLessThan(0.97);
    const at = (a: number[], p: number): number => a[Math.floor(a.length * p)]; expect(at(b.seconds, 0.5)).toBeGreaterThan(115); expect(at(b.seconds, 0.5)).toBeLessThan(165); expect(at(b.seconds, 0.97)).toBeLessThan(240);
  });
  it("never misses a big catch, and takes longer over a hard choice", () => {
    const g = lies([3, 3, 3, 3, 9, 3, 0, 1, 0, 3, 3, 3, 2, 0], 1); expect(across(8)).toBe(4); for (let i = 0; i < 200; i++) expect(think(g, r).k).toBe(0);
    let one = 0, many = 0; for (let i = 0; i < 300; i++) { one += think(lies([3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0, 0, 2, 16], 1), r).seconds; const h = think(newGame(1), r); many += h.seconds; expect(h.over[h.over.length - 1]).toBe(h.k); expect(h.seconds).toBeLessThan(4); } expect(one / 300).toBeLessThan(0.9); expect(many / 300).toBeGreaterThan(2);
  });
});

describe("how it goes on", () => {
  it("the showing has everything in it that can happen, and leaves the board as it was", () => {
    const c = showing(), what = c.beats.map((b) => b.does); expect(c.beats.filter((b) => b.caught).map((b) => b.place)).toEqual([10, 2]); expect(c.beats.some((b) => b.does === "drop" && b.place === 6)).toBe(true); expect(c.beats.some((b) => b.does === "drop" && b.place === 13)).toBe(true);
    expect(what.indexOf("point")).toBeGreaterThan(what.lastIndexOf("take")); expect(what[what.length - 1]).toBe("push"); expect(c.seconds).toBeLessThan(32); expect(c.beats.every((b, i) => !i || b.at >= c.beats[i - 1].at + c.beats[i - 1].lasts - 1e-6)).toBe(true);
  });
  it("lays out three in each again, whoever has caught how much", () => {
    for (let a = 0; a <= STONES; a++) { const i = Array(14).fill(0) as number[]; i[6] = a; i[13] = STONES - a; const lie = i.slice(), has = [0, 0]; for (const b of layOut(i).beats) if (b.does === "take") { has[b.hand] += lie[b.place]; lie[b.place] = 0; } else { has[b.hand] -= b.many; lie[b.place] += b.many; } expect(lie).toEqual(newGame().in); expect(has).toEqual([0, 0]); }
  });
});

const DT = 1 / 60;
/** Where every stone is to be seen. */
const shown = (p: Play): Float64Array => { const all = p.pebbles.pose.slice(); for (let i = 0; i < STONES; i++) all[i * 7 + 1] += p.raised[i]; return all; };
/** Plays on until somebody has won, and looks at every stone in every picture. */
function through(p: Play, ask: (p: Play) => Asks, most = 600): { seconds: number; farthest: number; heard: string[]; differs: number } {
  let t = 0, farthest = 0, differs = 0, before = shown(p), was = p.phase; const heard: string[] = [];
  while (p.phase !== "over" && t < most) {
    p.step(DT, ask(p)); t += DT; const now = shown(p); for (let i = 0; i < STONES; i++) farthest = Math.max(farthest, Math.hypot(now[i * 7] - before[i * 7], now[i * 7 + 1] - before[i * 7 + 1], now[i * 7 + 2] - before[i * 7 + 2])); before = now; for (const h of p.heard) if (h.what !== "drop") heard.push(h.what);
    if (p.phase !== was) { if (p.phase !== "moves" && p.game.in.some((n, h) => n !== p.pebbles.many(h))) differs++; was = p.phase; }
  }
  return { seconds: t, farthest, heard, differs };
}
describe("playing", () => {
  it("the stones lie in their hollows, not in the wood and hardly in each other", () => {
    const p = createPebbles([0, 13, 3, 1, 5, 2, 9, 3, 0, 0, 0, 0, 0, 0]); for (let i = 0; i < STONES; i++) { const h = p.place[i], f = i * 7, x = p.pose[f], y = p.pose[f + 1], z = p.pose[f + 2]; expect(y - wood(h, x, z)).toBeGreaterThan(PEBBLES[i].c * 0.8); expect(Math.hypot(x - midX(h), h % 7 === 6 ? 0 : z - midZ(h))).toBeLessThan(0.034); expect(y).toBeLessThan(TOP + 0.022);
      for (let j = 0; j < i; j++) if (p.place[j] === h) expect(Math.hypot(x - p.pose[j * 7], y - p.pose[j * 7 + 1], z - p.pose[j * 7 + 2])).toBeGreaterThan(0.0115); }
  });
  it("first the other one shows it; then with taps, to the end; no stone jumps, and the board always agrees with the rules", () => {
    const r = dice(3), p = newPlay(5, true); let waits = 0; expect(p.phase).toBe("shows"); expect(p.slid).toBeGreaterThan(0.04); expect(p.bow).toBeCloseTo(Math.PI);
    const g = through(p, (p) => { if (p.phase !== "mine" || (waits += DT) < 0.8) return {}; waits = 0; const c = choices(p.game); return { over: c[0], tap: c[Math.floor(r() * c.length)] }; });
    expect(p.phase).toBe("over"); expect(g.differs).toBe(0); expect(g.farthest).toBeLessThan(0.030); expect(p.slid).toBe(0); expect(g.heard.slice(0, 2)).toEqual(["lift", "turn"]); expect(g.heard).toContain("catch"); expect(g.heard).toContain("point"); expect(g.heard).toContain("push"); expect(g.heard[g.heard.length - 1]).toBe(p.lead > 0 ? "won" : p.lead < 0 ? "lost" : "even"); expect(sum(p.game.in)).toBe(STONES);
    // And once more, with three in each again.
    for (let i = 0; i < 90; i++) p.step(DT); p.again(); for (let i = 0; i < 700 && p.phase === "lays"; i++) p.step(DT); expect(p.phase).toBe("mine"); expect(Array.from({ length: 14 }, (_, h) => p.pebbles.many(h))).toEqual(newGame().in);
  });
  it("a tap while it is shown makes that go faster", () => { const time = (tap: boolean): number => { const p = newPlay(2, true); let t = 0; while (p.phase === "shows" && t < 60) { p.step(DT, tap && t < DT ? { tap: -1 } : {}); t += DT; } expect(Array.from({ length: 14 }, (_, h) => p.pebbles.many(h))).toEqual(newGame().in); return t; }; expect(time(true)).toBeLessThan(time(false) * 0.45); });
  it("with keys: left and right go to the next hollow that is not empty, held they go on, and take empties it", () => {
    const p = newPlay(9); expect(p.phase).toBe("mine"); p.step(DT, { move: 1 }); const from = p.chosen!; expect(from).toBeGreaterThanOrEqual(0); p.step(DT, {}); p.step(DT, { move: 1 }); expect(p.chosen).toBe(from + 1); for (let i = 0; i < 80; i++) p.step(DT, { move: 1 }); expect(p.chosen).toBe(5); p.step(DT, {}); p.step(DT, { move: -1 }); expect(p.chosen).toBe(4);
    for (let i = 0; i < 30; i++) p.step(DT, {}); const up = p.raised.filter((v, i) => p.pebbles.place[i] === 4 && v > 0.006); expect(up.length).toBe(3); expect(Math.max(...p.raised.filter((_, i) => p.pebbles.place[i] !== 4))).toBeLessThan(0.001);
    p.step(DT, { take: true }); expect(p.phase).toBe("moves"); expect(p.pebbles.hands[0].holds.length).toBe(3); let n = 0; while (p.phase !== "mine" && n++ < 1200) p.step(DT, { take: true }); expect(p.phase).toBe("mine"); expect(p.game.in[4]).toBe(0);
    // An empty hollow cannot be chosen, nor tapped.
    p.step(DT, {}); p.step(DT, { over: 4 }); expect(p.chosen).toBeNull(); p.step(DT, { tap: 4 }); expect(p.phase).toBe("mine"); p.step(DT, { over: 5 }); expect(p.chosen).toBe(5); p.step(DT, { over: null }); expect(p.chosen).toBeNull();
  });
  it("one sees whose turn it is: the bow turns, and the other one's hand goes to what it moves", () => {
    const p = newPlay(4); p.put([10, 0.4, -5], Math.PI / 2); expect(p.bow).toBeCloseTo(0); p.step(DT, { tap: 5 }); let near = 9, hand = 0; while (p.phase !== "thinks") p.step(DT); for (let i = 0; i < 60 && p.phase === "thinks"; i++) p.step(DT); expect(Math.abs(p.bow - Math.PI)).toBeLessThan(0.2);
    while ((p.phase as string) !== "mine") { p.step(DT); const { at, does, holds } = p.other; expect(does).toBe("plays"); if (at) { hand++; expect(Math.abs(at[0] - 10)).toBeLessThan(0.5); expect(Math.abs(at[2] + 5)).toBeLessThan(0.5); expect(at[1]).toBeGreaterThan(0.4); if (holds) near = Math.min(near, ...Array.from(p.pebbles.place, (h, i) => h === 14 ? Math.hypot(at[0] - (10 - p.pebbles.pose[i * 7 + 2]), at[2] - (-5 + p.pebbles.pose[i * 7])) : 9)); } } expect(hand).toBeGreaterThan(40); expect(near).toBeLessThan(0.03);
    // (Who looks to the east sees the board's far side in the east.)
    const s = p.seen(844 / 390); expect(s.eye[0]).toBeLessThan(10); expect(Math.abs(s.eye[2] + 5)).toBeLessThan(1e-9); expect(s.eye[1]).toBeGreaterThan(0.7);
  });
  it("a friend far away can be the other one", () => { const p = newPlay(4, { first: false, told: true }); p.step(DT, { tap: 0 }); for (let i = 0; i < 600; i++) p.step(DT); expect(p.phase).toBe("thinks"); p.tell(9); expect(p.phase).toBe("thinks"); p.tell(2); expect(p.phase).toBe("moves"); for (let i = 0; i < 300; i++) p.step(DT); expect(p.phase).toBe("mine"); expect(p.game.in[9]).toBe(0); });
  it("each move that is shown lasts long enough to read a sentence", () => { const { parts, seconds } = showing(); expect(parts).toHaveLength(5); [...parts!, seconds].reduce((a, b, i) => { if (i < 4) expect(b - a, "part " + (i - 1)).toBeGreaterThan(3.8); return b; }); });
});
