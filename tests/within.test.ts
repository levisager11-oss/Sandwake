import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { createCrew, type Crew } from "../src/net/crew";
import type { Line } from "../src/net/line";
import { sayAfoot } from "../src/net/stroller";
import { nameAt, sayWithin, takeWithin, type Within } from "../src/net/within";
import { TALK, take, type Word } from "../src/net/word";
import { choices, newGame, play } from "../src/inside/stones";
import { fresh, setOff } from "../src/run/together";
import { newWalker, type Walker } from "../src/walk/walker";
import { windAt } from "../src/world/air";
import { height } from "../src/world/dunes";
import { rand2 } from "../src/world/noise";
import { createLossy } from "./lossy";

const world = { ground: height, wind: windAt }, flat = { ground: () => 0 };
interface Device { crew: Crew; walker: Walker; within: Within | null; afoot: boolean; said: Word[]; gone: boolean; opens: boolean; clock(): number; hears(from: string, what: unknown): void }
/** Some games over a net that is as it is, each with somebody who walks: on the sand, or in a house. */
function devices(many: number, net: Parameters<typeof createLossy>[0] = {}) {
  const post = createLossy<{ from: number; to: number; what: unknown }>(net), all: Device[] = []; let now = 0;
  const run = (seconds: number, each?: (d: Device, i: number) => void): void => { for (let k = 0; k < seconds * 60; k++) { now += 1000 / 60; all.forEach((d, i) => each?.(d, i)); for (const p of post.due(now)) all[p.to].hears("p" + p.from, p.what); for (const d of all) if (!d.gone) d.crew.step(d.clock()); } };
  for (let i = 0; i < many; i++) {
    const d = { walker: newWalker(3000 + 9 * i, -8000, 1, world), within: null, afoot: true, said: [], clock: () => now * (1 + i * 1e-5) + i * 7.7e6, hears() {} } as unknown as Device, f = createFlight(SPECS.heron, { x: 3000 + 40 * i, y: 200, z: -8000, heading: 1, speed: 0 }), hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; Object.assign(f, { onSand: true, rest: 1 });
    const line: Line = { me: "p" + i, say(what) { d.said.push(what as Word); all.forEach((_, k) => { if (k !== i) post.send(now, { from: i, to: k, what }); }); }, hear(fn) { d.hears = fn; }, gone() {}, close() {} };
    d.crew = createCrew(line, { world, clock: d.clock, ways: () => [[1, 2, 0, 0]], seed: 100 + i, hour: 9, name: "Pilot " + i, flight: () => ({ kind: "heron", sail: null, f, hands }), afoot: () => d.afoot ? sayAfoot(d.walker, "none", 0) : null, opens: () => d.opens, within: () => d.within }); all.push(d); run(0.5);
  }
  return { all, run };
}
const seen = (a: Device, b: Device) => a.crew.people.get(b.crew.me)!;

describe("what is said from inside of a haven", () => {
  it("comes through as it was, and what is rubbish does not", () => {
    const w: Within = { at: "-2,14", works: [0.434, 0.2, 1], tile: [3, 5], game: [1, 2, "30421"], boat: [9.1, 0.333, 1, -0.26] }, told = JSON.parse(JSON.stringify(sayWithin(w)));
    expect(takeWithin(told)).toEqual({ at: "-2,14", works: [0.43, 0.2, 1], tile: [3, 5], game: [1, 2, "30421"], boat: [2.82, 0.33, 1, -0.3] });
    // What there is nothing to say of is not said at all.
    expect(JSON.stringify(sayWithin({ at: "sea", works: [0.001, 1, 0], tile: [0, 4] }))).toBe('{"at":"sea"}');
    for (const bad of [null, 5, [], {}, { at: 4 }, { at: "" }, { at: "1" }, { at: "1,2,3" }, { at: "99999,1" }, { at: "sea2" }, { at: "<b>" }]) expect(takeWithin(bad)).toBe(null);
    expect(takeWithin({ at: "1,2", works: [7, 0, 0], tile: [1, 9], game: [2, 0, ""], boat: [0, 0, 0, 0, 0] })).toEqual({ at: "1,2" }); expect(takeWithin({ at: "1,2", works: "x", tile: [0, 1], game: [0, 0, "67"], boat: Array(5).fill(NaN) })).toEqual({ at: "1,2" }); expect(takeWithin({ at: "1,2", game: [0, 0, "1".repeat(500)] })).toEqual({ at: "1,2" });
    expect(nameAt({ i: -3, j: 8 })).toBe("-3,8"); expect(nameAt({ under: true, i: 0, j: 0 })).toBe("sea");
  });
  it("has room for the longest game there is", () => {
    let most = 0; for (let n = 0; n < 4000; n++) { let g = newGame(), k = 0; while (!g.over) { const all = choices(g); g = play(g, all[Math.floor(rand2(n, k++, 17) * all.length)]).after; } most = Math.max(most, k); } expect(most).toBeLessThan(100);
  });
  it("is no longer than a word from the sand, and comes no more often", () => {
    const { all: [a, b], run } = devices(2, { loss: 0 }), long = (d: Device): number => d.said.reduce((s, w) => s + JSON.stringify(w).length, 0) / d.said.length, walks = (d: Device): void => { d.walker.x += 0.021; d.walker.z -= 0.013; d.walker.vx = 1.26; d.walker.vz = -0.78; d.walker.gait += 0.03; };
    b.said.length = 0; run(10, walks); const sand = long(b), many = b.said.length; b.within = { at: "-2,14" }; Object.assign(b.walker, newWalker(3, 4, 1, flat)); run(1); b.said.length = 0; run(10, walks); expect(b.said.length).toBeLessThanOrEqual(many + 1); expect(long(b)).toBeLessThan(sand + 12); expect(a.crew.people.size).toBe(2);
    // (In a boat, or with a hand at what works there, it is a tenth longer at most.)
    for (const more of [{ boat: [1.234, 0.55, 0.5, -0.5] }, { works: [0.51, 0.25, 1] }] as Partial<Within>[]) { b.within = { at: "-2,14", ...more }; b.said.length = 0; run(10, walks); expect(long(b)).toBeLessThan(sand * 1.1); }
    // With all there is to tell it is still far from what the server takes (4,096 characters).
    b.within = { at: "-2,14", works: [0.5, 0.25, 1], tile: [6, 5], game: [1, 12, "0123450123450123450123450123450123450123"], boat: [1.234, 0.55, 0.5, -0.5] }; b.said.length = 0; run(2, walks); expect(b.said.at(-1)!.i!.boat).toBeDefined(); expect(Math.max(...b.said.map((w) => JSON.stringify(w).length))).toBeLessThan(1600);
  });
  it("a word of the version before is no word, and rubbish about the inside does not hide who walks where", () => {
    const { all: [a, b], run } = devices(2); b.within = { at: "3,4" }; run(1); const w = JSON.parse(JSON.stringify(b.said.at(-1)!)) as Word; expect(take(w)!.i).toEqual({ at: "3,4" }); expect(take({ ...w, v: TALK - 1 })).toBe(null);
    // Without a place nobody knows what those metres mean: then it is not said where they are at all.
    expect(take({ ...w, i: { at: "?" } })!.w).toBeUndefined(); expect(take({ ...w, w: undefined })!.i).toBeUndefined(); a.hears("old", { ...w, v: TALK - 1 }); expect(a.crew.strange).toBe(true); run(1); expect(a.crew.people.size).toBe(2);
  });
});

describe("friends on foot and inside, as the others know them", () => {
  it("on the sand they are seen to walk", () => {
    const { all: [a, b], run } = devices(2), track: number[] = []; run(1);
    run(5, (d, i) => { if (i === 1) { d.walker.x += 2 / 60; d.walker.vx = 2; d.walker.y = height(d.walker.x, d.walker.z); track.push(seen(a, b).walks!.x); } });
    expect(Math.abs(seen(a, b).walks!.x - b.walker.x)).toBeLessThan(1.4); const steps = track.slice(61).map((x, k) => x - track[60 + k]); expect(Math.min(...steps)).toBeGreaterThan(0.01); expect(Math.max(...steps)).toBeLessThan(0.07); expect(Math.abs(seen(a, b).walks!.y - height(seen(a, b).walks!.x, b.walker.z))).toBeLessThan(0.05);
  });
  it("whoever has been swallowed by the whale is known by all to be in there, how far they have got, and what they hold on to", () => {
    const { all: [a, b], run } = devices(2), came = a.crew.time(a.clock()); b.within = { at: "whale", whale: [came, 0, 0.354, 1, 0, 4, 0] }; Object.assign(b.walker, newWalker(-3.5, 4, 0, flat)); run(1); const s = seen(a, b);
    expect(s.facts.eaten).toBe(true); expect(s.facts.inside).toBe(true); expect(s.within!.told.whale).toEqual([expect.closeTo(came, 0), 0, 0.35, 1, 0, 4, 0]); expect(s.within!.walks.x).toBeCloseTo(-3.5, 1); expect(b.crew.people.get(b.crew.me)?.facts.eaten ?? true).toBe(true);
    b.within = { at: "-2,14" }; run(1); expect(seen(a, b).facts.eaten).toBe(false); b.within = null; run(1); expect(seen(a, b).facts.eaten).toBe(false); expect(seen(a, b).within).toBe(null);
  });
  it("whoever is swallowed is gone for all in that moment, though it is dark for some seconds before they wake up in there and stand anywhere", () => {
    const { all: [a, b], run } = devices(2); run(1); b.afoot = false; run(1); expect(seen(a, b).facts.eaten).toBe(false); b.within = { at: "whale" }; run(0.4); expect(seen(a, b).facts.eaten).toBe(true); expect(seen(a, b).facts.inside).toBe(true); expect(seen(a, b).within).toBe(null);
    b.afoot = true; b.within = { at: "whale", whale: [a.crew.time(a.clock()), 0, 0, 0, 0, -1, 0] }; Object.assign(b.walker, newWalker(-3.5, 4, 0, flat)); run(1); expect(seen(a, b).facts.eaten).toBe(true); expect(seen(a, b).within!.walks.x).toBeCloseTo(-3.5, 1); b.afoot = false; b.within = null; run(0.4); expect(seen(a, b).facts.eaten).toBe(false); expect(seen(a, b).facts.inside).toBe(false);
    // (In a haven whoever does not say where they stand is nowhere, as ever.)
    b.within = { at: "3,4" }; run(0.4); expect(seen(a, b).facts.inside).toBe(false);
  });
  it("inside one knows in which haven they are and where, up the stairs too, and on the sand they are nowhere meanwhile", () => {
    const { all: [a, b], run } = devices(2, { delay: 120, jitter: 60, loss: 0.05 }); run(1); expect(seen(a, b).walks).not.toBe(null); expect(seen(a, b).facts.inside).toBe(false);
    b.within = { at: "-2,14" }; Object.assign(b.walker, newWalker(0, 11, 0, flat)); run(1); expect(seen(a, b).walks).toBe(null); expect(seen(a, b).facts.inside).toBe(true); expect(seen(a, b).within!.told.at).toBe("-2,14"); expect(seen(a, b).within!.walks.z).toBeCloseTo(11, 1);
    run(4, (d, i) => { if (i === 1) { d.walker.z -= 1.6 / 60; d.walker.vz = -1.6; d.walker.y += 0.9 / 60; } }); const w = seen(a, b).within!.walks; expect(Math.abs(w.z - b.walker.z)).toBeLessThan(1.1); expect(Math.abs(w.y - b.walker.y)).toBeLessThan(0.7); expect(w.y).toBeGreaterThan(2.6);
    // Out again, and into another house: there they simply are, they do not come gliding through the walls.
    b.within = { at: "5,5" }; Object.assign(b.walker, newWalker(2, 9, 0, flat)); for (let k = 0; k < 40; k++) { run(1 / 60); const s = seen(a, b).within!; if (s.told.at === "5,5") { expect(s.walks.z).toBeCloseTo(9, 1); expect(s.walks.y).toBe(0); } }
    b.within = null; Object.assign(b.walker, newWalker(3000, -8000, 1, world)); run(1); expect(seen(a, b).within).toBe(null); expect(seen(a, b).facts.inside).toBe(false); expect(seen(a, b).walks!.x).toBeCloseTo(3000, 0);
  });
  it("whoever falls silent in there stands, and after a minute they are gone", () => {
    const { all: [a, b], run } = devices(2); b.within = { at: "sea" }; run(1); const hears = a.hears; run(2, (d, i) => { if (i === 1) { d.walker.x += 1.6 / 60; d.walker.vx = 1.6; } }); a.hears = () => {}; run(2); const { x } = seen(a, b).within!.walks; run(30); expect(seen(a, b).within!.walks.x).toBeCloseTo(x, 3); expect(seen(a, b).within!.walks.pace).toBe(0); run(30); expect(seen(a, b)).toBeUndefined();
    // And whoever is back is there again, where they are now.
    a.hears = hears; run(1); expect(seen(a, b).within!.told.at).toBe("sea");
  });
  it("whoever stands before the open stair opens it for the others, as long as they are there", () => {
    const { all, run } = devices(3), opened = (d: Device): boolean => [...d.crew.people.values()].some((p) => !p.me && p.opens); run(4); expect(all.map(opened)).toEqual([false, false, false]); all[1].opens = true; run(1); expect(all.map(opened)).toEqual([true, false, true]);
    expect(all[1].said.at(-1)!.o).toBe(1); expect(take({ ...all[1].said.at(-1)!, o: "yes" })!.o).toBeUndefined(); all[1].opens = false; run(1); expect(all.map(opened)).toEqual([false, false, false]);
  });
  it("the thirty seconds wait for them on every device, whoever keeps the group", () => {
    const { all, run } = devices(3), [a, b, c] = all; run(2); a.crew.change((s, t, who) => setOff(s, who, { x: 0, z: 0, heading: 0 }, [0, -9500], t)); run(1);
    c.within = { at: "3,4" }; run(0.5); for (const d of all) d.crew.set({ ...fresh(), leg: 1, doing: "arrived" }); run(1); for (const d of all) { expect(d.crew.shared.stage).toBe("haven"); expect(d.crew.shared.until).toBe(0); }
    // (The keeper leaves; the next one knows it as well.)
    a.crew.close(); a.gone = true; run(5); expect(b.crew.keeper).toBe(b.crew.me); expect(b.crew.shared.stage).toBe("haven"); expect(b.crew.shared.until).toBe(0);
    c.within = null; run(0.5); for (const d of [b, c]) expect(d.crew.shared.until - d.crew.time(d.clock())).toBeGreaterThan(29);
  });
});
