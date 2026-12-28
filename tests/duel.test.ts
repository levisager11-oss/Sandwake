// Two friends at the board, each with their own game, over a net that loses, delays and swaps words: both see the same, always, and whoever leaves has just left.
import { describe, expect, it } from "vitest";
import { createDuel, type Duel, type Seated, type Side } from "../src/inside/duel";
import { after, newPlay, preparePlay, type Asks, type Play } from "../src/inside/play";
import { choices, EACH, isBowl, newGame, PLACES, STONES } from "../src/inside/stones";
import { sayWithin, takeWithin, type Told } from "../src/net/within";
import { rand2 } from "../src/world/noise";
import { createLossy } from "./lossy";

interface Seat { id: string; duel: Duel; play: Play; side: Side | null; heard: Map<string, Told | null>; slow: number; plays: boolean }
const mirrored = (i: readonly number[]): number[] => i.map((_, h) => i[(h + PLACES / 2) % PLACES]);
/** What the board looks like from where guests sit, whoever looks at it. */
const board = (s: Seat): number[] => s.side === 1 ? mirrored(s.play.game.in) : [...s.play.game.in];
function table(net: Parameters<typeof createLossy>[0] = {}) {
  const post = createLossy<{ from: string; to: string; told: Told | null }>(net), all: Seat[] = []; let now = 0, n = 0;
  const add = (id: string, side: Side | null, more: Partial<Seat> = {}): Seat => { const s: Seat = { id, duel: createDuel(), play: newPlay(7), side: null, heard: new Map(), slow: 1.2, plays: true, ...more }; all.push(s); sit(s, side); return s; };
  // (One looks at the board from where one sits.)
  const sit = (s: Seat, side: Side | null): void => { if ((s.side === 1) !== (side === 1)) expect(s.play.turn()).toBe(true); s.side = side; };
  const run = (seconds: number, each?: () => void): void => { for (let k = 0; k < seconds * 30; k++) {
    now += 1000 / 30; n++;
    for (const p of post.due(now)) all.find((s) => s.id === p.to)?.heard.set(p.from, p.told && takeWithin(JSON.parse(JSON.stringify(sayWithin({ at: "1,1", game: p.told }))))!.game!);
    for (const s of all) {
      const at = (side: Side): Seated | null => { for (const [id, told] of s.heard) if (told?.[0] === side) return { id, told }; return null; }; s.duel.step(s.play, s.side, [at(0), at(1)]);
      const { behind } = s.duel; if (behind) { const g = preparePlay(7, { first: false, told: true, watched: true, begins: behind.begins }, behind.record); for (;;) { const r = g.next(); if (r.done) { s.play = r.value; break; } } s.duel.caught(); }
      const asks: Asks = {}; if (s.plays && s.side !== null && s.play.phase === "mine" && s.duel.mode !== "waits" && rand2(n, s.id.length, 3) < 1 / 30 / s.slow) { const c = choices(s.play.game, 0); asks.over = asks.tap = c[Math.floor(rand2(n, 9, 4) * c.length)]; }
      s.play.step(1 / 30, asks); let stones = 0; for (let h = 0; h < PLACES + 1; h++) stones += h < PLACES ? s.play.pebbles.many(h) : s.play.pebbles.hands[0].holds.length + s.play.pebbles.hands[1].holds.length; if (stones !== STONES) throw new Error("a stone is lost");
      if (n % 3 === 0) for (const o of all) if (o !== s) post.send(now, { from: s.id, to: o.id, told: s.duel.told });
    } each?.();
  } };
  return { all, add, sit, run, gone(s: Seat) { all.splice(all.indexOf(s), 1); for (const o of all) o.heard.delete(s.id); } };
}
const fresh = Array.from({ length: PLACES }, (_, h) => isBowl(h) ? 0 : EACH);

describe("the board from the other side", () => {
  it("nothing moves when one goes round it, and all of it is there", () => {
    const p = newPlay(3); p.step(1 / 60, { tap: 2, over: 2 }); expect(p.busy).toBe(true); expect(p.turn()).toBe(false); expect(p.record).toBe("2"); for (let i = 0; i < 400; i++) p.step(1 / 60); const lies = [...p.game.in], pose = p.pebbles.pose.slice(), place = p.pebbles.place.slice();
    // (The other one has moved by now, too; or is just thinking.)
    while (p.busy) p.step(1 / 60); lies.splice(0, 14, ...p.game.in); pose.set(p.pebbles.pose); place.set(p.pebbles.place); const { turn, over } = p.game; expect(p.turn()).toBe(true); expect(p.game.in).toEqual(mirrored(lies)); expect(p.game.turn).toBe(1 - turn); expect(p.game.over).toBe(over);
    for (let i = 0; i < STONES; i++) { expect(p.pebbles.place[i]).toBe((place[i] + 7) % 14); expect(p.pebbles.pose[i * 7]).toBeCloseTo(-pose[i * 7], 9); expect(p.pebbles.pose[i * 7 + 1]).toBeCloseTo(pose[i * 7 + 1], 9); expect(p.pebbles.pose[i * 7 + 2]).toBeCloseTo(-pose[i * 7 + 2], 9); }
    p.turn(); expect(p.game.in).toEqual(lies); for (let i = 0; i < STONES * 7; i++) expect(Math.abs(Math.abs(p.pebbles.pose[i]) - Math.abs(pose[i]))).toBeLessThan(1e-9);
  });
  it("in the middle of a game all goes back, whatever a hand holds just then", () => {
    for (const at of [0.2, 0.7, 1.3, 4, 9, 20]) { const p = newPlay(11), r = (k: number): number => rand2(k, 1, 5); for (let i = 0; i < at * 60; i++) p.step(1 / 60, p.phase === "mine" ? { tap: choices(p.game, 0)[Math.floor(r(i) * choices(p.game, 0).length)] } : {}); p.against({ told: true, begins: 1 }); expect(p.record).toBe(""); for (let i = 0; i < 60 * 14 && p.phase !== "thinks"; i++) p.step(1 / 60); expect(p.phase).toBe("thinks"); expect(p.game).toEqual(newGame(1)); expect(fresh.map((_, h) => p.pebbles.many(h))).toEqual(fresh); }
    // Also while it is still being shown how it goes.
    const s = newPlay(4, true); for (let i = 0; i < 300; i++) s.step(1 / 60); expect(s.phase).toBe("shows"); s.against({ told: true, begins: 0 }); for (let i = 0; i < 60 * 14 && s.phase !== "mine"; i++) s.step(1 / 60); expect(s.game).toEqual(newGame(0)); expect(fresh.map((_, h) => s.pebbles.many(h))).toEqual(fresh);
  });
});

describe("two friends at the board", () => {
  for (const [name, net] of [["a good line", { delay: 60, jitter: 20, loss: 0 }], ["a bad one", { delay: 260, jitter: 200, loss: 0.25, twice: 0.1 }]] as const) it("play a whole game over " + name + ", and both have the same board at every move", () => {
    const g = table(net), a = g.add("a", 0); g.run(6); const b = g.add("bb", 1); let checked = 0, over = 0, most = 0;
    g.run(400, () => {
      if (a.duel.mode !== "two" || b.duel.mode !== "two" || a.duel.told![1] !== b.duel.told![1]) return; const [x, y] = [a.duel.told![2], b.duel.told![2]]; expect(x.startsWith(y) || y.startsWith(x)).toBe(true); expect(Math.abs(x.length - y.length)).toBeLessThan(2); most = Math.max(most, x.length);
      if (a.play.record === b.play.record && !a.play.busy && !b.play.busy && a.play.record) { expect(board(a)).toEqual(board(b)); expect(a.play.game.turn).toBe(1 - b.play.game.turn); expect(a.play.lead).toBe(-b.play.lead || 0); checked++; if (a.play.phase === "over" && b.play.phase === "over") over++; }
    });
    expect(checked).toBeGreaterThan(200); expect(most).toBeGreaterThan(8); expect(over).toBeGreaterThan(10); expect(b.play.phase).toBe("over");
    // Another one: the first to ask for it begins it for both, and now the other side has the first move.
    const nth = a.duel.told![1], who = after("", (nth % 2) as Side).turn; b.duel.again(b.play); g.run(12); expect(a.duel.told![1]).toBe(nth + 1); expect(b.duel.told![1]).toBe(nth + 1); expect(a.duel.told![2].length + b.duel.told![2].length).toBeGreaterThan(0); expect(after("", ((nth + 1) % 2) as Side).turn).toBe(1 - who);
  }, 90000);
  it("nobody can move out of turn, take a move back or move for the other", () => {
    const g = table({ delay: 50, jitter: 0, loss: 0, twice: 0 }), a = g.add("a", 0, { plays: false }), b = g.add("bb", 1, { plays: false }); g.run(4); const nth = a.duel.told![1], first = nth % 2 ? b : a, other = first === a ? b : a, side = first.side!; expect(first.play.phase).toBe("mine"); expect(other.play.phase).toBe("thinks");
    // What a game may say that does not keep to the rules: as if the line had said it.
    const says = (moves: string): void => { other.heard.set(first.id, [side, nth, moves]); other.duel.step(other.play, other.side, first.side === 0 ? [{ id: first.id, told: [side, nth, moves] }, null] : [null, { id: first.id, told: [side, nth, moves] }]); };
    says("22"); expect(other.duel.told![2]).toBe("2"); // (its own move stands, the one in the other's name does not)
    says(""); expect(other.duel.told![2]).toBe("2"); says("2"); for (let i = 0; i < 300; i++) other.play.step(1 / 60); expect(other.play.phase).toBe("mine"); expect(other.play.record).toBe("2");
    // Somebody who says something else has been before: that is another game, not a better one.
    says("4"); expect(other.duel.told![1]).toBe(nth + 1); expect(other.duel.told![2]).toBe("");
  });
  it("whoever gets up gives up: the other one plays against whoever lives there again, or waits if there is nobody", () => {
    const g = table(), a = g.add("a", 0), b = g.add("bb", 1); g.run(25); expect(a.duel.mode).toBe("two"); while (b.play.busy) g.run(0.05); g.sit(b, null); g.run(1); expect(a.duel.mode).toBe("alone"); g.run(9); expect(a.play.phase === "mine" || a.play.busy || a.play.phase === "thinks").toBe(true); const { record } = a.play; g.run(30); expect(a.play.record.length > record.length || a.play.phase === "over").toBe(true);
    const h = table(), c = h.add("c", 0), d = h.add("dd", 1); h.run(12); while (c.play.busy) h.run(0.1); h.sit(c, null); h.run(12); expect(d.duel.mode).toBe("waits"); expect(d.duel.told![2]).toBe(""); expect(d.play.phase).toBe("thinks"); expect(d.play.pebbles.many(6)).toBe(0); h.run(5); expect(d.play.record).toBe("");
    // Back again: then it is a new game, for both.
    h.sit(c, 0); h.run(20); expect(c.duel.mode).toBe("two"); expect(d.duel.told![1]).toBe(c.duel.told![1]); expect(c.duel.told![2].length).toBeGreaterThan(0);
  });
  it("somebody whose line is cut is waited for, and goes on where they were", () => {
    const g = table({ delay: 80, jitter: 20, loss: 0 }), a = g.add("a", 0), b = g.add("bb", 1); g.run(14); const before = a.duel.told![2]; expect(before.length).toBeGreaterThan(0); const i = g.all.indexOf(b); g.all.splice(i, 1); g.run(20); expect(a.duel.mode).toBe("two"); expect(a.duel.told![2].length - before.length).toBeLessThan(3); g.all.push(b); g.run(10); expect(a.duel.told![1]).toBe(b.duel.told![1]); expect(Math.abs(a.duel.told![2].length - b.duel.told![2].length)).toBeLessThan(2); expect(a.duel.told![2].length).toBeGreaterThan(before.length);
  });
  it("whoever stands by sees the same game, also if they come late, and may take the place of one who leaves", () => {
    const g = table({ delay: 80, jitter: 40, loss: 0.05 }), a = g.add("a", 0), b = g.add("bb", 1); g.run(30); const c = g.add("ccc", null); let same = 0; g.run(40, () => { if (c.play.record === a.play.record && !c.play.busy && !a.play.busy && c.play.record.length > 4) { expect(board(c)).toEqual(board(a)); same++; } }); expect(c.duel.mode).toBe("watches"); expect(c.duel.told).toBe(null); expect(same).toBeGreaterThan(60);
    // b gets up, c sits down there: that is another game.
    while (b.play.busy || c.play.busy) g.run(0.05); g.sit(b, null); const was = a.duel.told![1]; g.run(0.2); while (c.play.busy) g.run(0.05); g.sit(c, 1); g.run(20); expect(a.duel.mode).toBe("two"); expect(a.duel.told![1]).toBe(c.duel.told![1]); expect(a.duel.told![1]).toBeGreaterThan(was); expect(b.duel.mode).toBe("watches"); expect(a.play.record.length).toBeGreaterThan(0);
  });
});
