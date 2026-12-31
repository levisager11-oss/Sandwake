// Whoever is stranded, as several games see them at once: they climb up behind one pilot and no other, every game shows the same, and all who land there have brought them home.
import { beforeAll, describe, expect, it } from "vitest";
import { Group, PerspectiveCamera, Scene, Vector3 } from "three";
import { createCourse, type Course, type Given } from "../src/course";
import { createFlight, type Flight } from "../src/flight/flight";
import { HERON, SPECS, type Craft } from "../src/flight/spec";
import type { LandscapeStage } from "../src/render/stage";
import { landingBy, rescueAt, type Camp } from "../src/run/rescue";
import { PATIENCE } from "../src/run/stranded";
import { createStrangers, type Other, type Strangers } from "../src/stranger";
import type { HavenUi } from "../src/ui/haven";
import type { LegUi } from "../src/ui/leg";
import { fresh } from "../src/ui/settings";
import { T } from "../src/ui/texts";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";

const havenUi: HavenUi = { open: false, gains() {}, ways() {}, steer() {}, hide() {} }, legUi: LegUi = { frame() {}, result() {}, hide() {} };
const stage = { scene: new Scene(), over: new Scene(), camera: new PerspectiveCamera(), origin: { x: 0, z: 0 }, dim: { sun: 1, sky: 1 }, uniforms: { uSoot: { value: null } }, early: () => Promise.resolve(), light: { dir: new Vector3(0.5, 0.6, 0.6), sun: { r: 1, g: 1, b: 1 }, sky: { r: 1, g: 1, b: 1 }, bounce: { r: 1, g: 1, b: 1 } } } as unknown as LandscapeStage;
interface Game { id: string; seat: number; kind: Craft; f: Flight; course: Course; strangers: Strangers; settings: ReturnType<typeof fresh>; told: Other[][]; /** What they were told to do. */ lines: string[]; /** They have no aircraft to fly: it is lost, or they sit behind a friend. */ out?: boolean; /** The whale has them. */ eaten?: boolean }
/** Games that hear of each other `late` pictures later. */
function games(kinds: readonly Craft[], late = 9): { all: Game[]; run(seconds: number, each?: (g: Game) => void): void; leg: Given } {
  const [to, from] = havensNear(304, 188, 20000), leg: Given = { n: 2, seed: 5, to, from, gap: 1400, haste: 1, x: from.x, z: from.z, many: kinds.length }, all: Game[] = [];
  kinds.forEach((kind, seat) => {
    const g = { id: "p" + seat, seat, kind, settings: fresh(), told: [], lines: [] } as unknown as Game; g.f = createFlight(SPECS[kind], { x: from.x + 60 * seat, z: from.z, y: from.table.top + 60, heading: 0, speed: 40 });
    g.course = createCourse({ flight: () => g.f, craft: () => SPECS[kind], onEarned() {}, settings: g.settings, legUi, havenUi, onLanded() {}, onAgain() {}, onOut() {}, onRetry() {}, onOver: () => ({ best: 0, name: "" }) });
    g.strangers = createStrangers({ stage, sand: {}, course: g.course, tracks: { step() {} } as never, flight: () => g.f, seen: () => g.f, body: () => ({ group: new Group() }) as never, kind: () => kind, on: () => true, foot: () => null, sun: () => new Vector3(0.6, 0.5, 0.6), hour: () => 10, soil: height, solids: [], wind: () => ({ x: 3, z: 1 }), drops() {}, camp: () => ({ group: new Group() }), calls() {}, tell: (text) => { g.lines.push(text); }, first: () => !g.settings.deeds.saved, others: () => all.filter((q) => q !== g).map((q) => q.told[0]?.[0]).filter((q): q is Other => !!q), seat: () => kinds.length > 1 ? seat : 9, flies: () => !g.out });
    if (kinds.length > 1) g.course.join(leg, true); else { g.course.begin(); } all.push(g);
  });
  return { all, leg, run(seconds, each) {
    for (let k = 0; k < seconds * 60; k++) {
      for (const g of all) { g.told.push(g.out ? [] : [{ id: g.id, seat: g.seat, f: { ...g.f, events: [] }, kind: g.kind, body: null, taken: false, guest: g.course.guest, arrived: g.course.run.end === "landed", eaten: !!g.eaten }]); if (g.told.length > late) g.told.shift(); }
      for (const g of all) { each?.(g); if (g.eaten) continue; g.strangers.frame(1 / 60); g.strangers.step(1 / 60); }
    }
  } };
}
const stands = (g: Game, x: number, z: number, heading = 0): void => { Object.assign(g.f, { x, z, y: height(x, z) + g.f.spec.stand, vx: 0, vy: 0, vz: 0, heading, above: 0, onSand: true, rest: 5 }); };
const flies = (g: Game, x: number, z: number): void => { Object.assign(g.f, { x, z, y: height(x, z) + 90, vx: 40, above: 88, onSand: false, rest: 0 }); };
/** On the table of the haven, landed as the course has it. */
function arrives(g: Game): void { const { goal } = g.course.run, a = 2 * g.seat; Object.assign(g.f, { x: goal.x + Math.sin(a) * 15, z: goal.z + Math.cos(a) * 15, y: goal.top + g.f.spec.stand, vx: 0, vy: 0, vz: 0, above: 0, onSand: true, rest: 1 }); for (let k = 0; k < 60 && !g.course.run.end; k++) g.course.step({ x: 0, y: 0, beat: 0, fold: 0 }, 1 / 120); }

describe("somebody who is stranded, seen by all who fly there", () => {
  let camp: Camp; beforeAll(() => { const { leg } = games(["heron", "swift"]); camp = rescueAt(5, 2, leg.from!, leg.to, 1)!; });
  it("runs to the one who has landed, sits behind them in every game, and is brought home for all", () => {
    const { all, run } = games(["heron", "lammer", "swift"]), [a, b, c] = all, g = landingBy(camp)!; run(0.1); for (const q of all) q.strangers.wait(camp);
    flies(a, camp.x + 900, camp.z); flies(b, camp.x + 1100, camp.z + 200); flies(c, camp.x - 9000, camp.z); run(3); expect(all.map((q) => q.strangers.now.stranded!.mood)).toEqual(["stands", "stands", "stands"]);
    stands(b, g.x, g.z); run(1); expect(all.map((q) => q.strangers.now.stranded!.mood)).toEqual(["runs", "runs", "runs"]); expect(b.strangers.fetches).toBe(true); expect(a.strangers.fetches).toBe(false); expect(b.course.run.eases).toBeLessThan(0.3); expect(a.course.run.eases).toBeUndefined();
    run(25); expect(all.map((q) => q.course.guest)).toEqual([false, true, false]); expect(all.map((q) => [q.strangers.now.stranded!.mood, q.strangers.now.carrier])).toEqual([["rides", "p1"], ["rides", ""], ["rides", "p1"]]);
    flies(b, camp.x + 3000, camp.z); arrives(a); run(2); expect(a.settings.deeds.saved).toBe(0); arrives(b); arrives(c); run(3);
    for (const q of all) { expect(q.strangers.now.home, q.id).not.toBeNull(); expect(q.settings.deeds.saved, q.id).toBe(1); } run(70); for (const q of all) { expect(q.strangers.now.home).toBeNull(); expect(q.settings.deeds.saved).toBe(1); }
    // (Their seat is free again: whoever flies out once more can fetch a friend.)
    expect(b.course.guest).toBe(false); b.course.resume(); expect(b.course.run.end).toBe(null); expect(b.strangers.aboard).toBe(false);
  });
  it("sits behind one pilot and no other when two have landed at the same moment", () => {
    for (const late of [2, 9, 25]) {
      const { all, run } = games(["heron", "shrike"], late), [a, b] = all; run(0.1); for (const q of all) q.strangers.wait(camp); flies(a, camp.x + 500, camp.z); flies(b, camp.x - 500, camp.z); run(2);
      stands(a, camp.x + 26, camp.z, 1); stands(b, camp.x - 27, camp.z, 2); run(40); const has = all.map((q) => q.course.guest); expect(has.filter((q) => q).length, "late " + late).toBe(1); const who = has.indexOf(true);
      expect(all[1 - who].strangers.now.carrier).toBe("p" + who); expect(all.map((q) => q.strangers.now.stranded!.mood)).toEqual(["rides", "rides"]);
    }
  });
  it("one is helped down beside a lost load as beside somebody who waits, until one has stood there once", () => {
    const { all: [a], run } = games(["heron"]), g = landingBy(camp)!; run(0.1); a.strangers.call({ kind: "load", ...camp }); flies(a, camp.x + 900, camp.z); run(1); expect(a.course.run.waits ?? null).toBeNull();
    flies(a, camp.x + 250, camp.z); run(0.1); expect(a.course.run.waits).toMatchObject({ x: g.x, z: g.z }); stands(a, g.x + 8, g.z); run(1); expect(a.course.run.waits).toBeNull(); flies(a, camp.x + 250, camp.z); run(0.5); expect(a.course.run.waits).toBeNull();
  });
  it("a flare goes up over a lost load, or over a trap, also when whoever one has set out for has lit theirs before", () => {
    const { all: [a], run } = games(["heron"]), calls: number[] = [], drops: number[] = []; const by = { x: camp.x + 60, z: camp.z + 40, by: "wreck" as const };
    a.told = []; a.strangers = createStrangers({ stage, sand: {}, course: a.course, tracks: { step() {} } as never, flight: () => a.f, seen: () => a.f, body: () => ({ group: new Group() }) as never, kind: () => "heron", on: () => true, foot: () => null, sun: () => new Vector3(0.6, 0.5, 0.6), hour: () => 10, soil: height, solids: [], wind: () => ({ x: 3, z: 1 }), drops: (q) => { drops.push(q.x); }, camp: () => ({ group: new Group() }), calls: (x) => { calls.push(x); } });
    run(0.1); a.strangers.wait(camp); flies(a, camp.x + 900, camp.z); run(1); expect(calls.length).toBe(1); a.strangers.call({ kind: "load", ...by }); run(1); expect(calls.length).toBe(2); expect(calls[1]).toBe(by.x); expect(drops).toEqual([by.x]);
  });
  it("nobody climbs up to somebody whose aircraft is lost, though it lies right beside them", () => {
    const { all, run } = games(["heron", "swift"]), [a, b] = all, g = landingBy(camp)!; run(0.1); for (const q of all) q.strangers.wait(camp); flies(a, camp.x + 500, camp.z); flies(b, camp.x + 1000, camp.z); run(2);
    stands(a, g.x, g.z); a.course.stay(); a.out = true; run(25); expect(all.map((q) => [q.course.guest, q.strangers.now.stranded!.mood])).toEqual([[false, "stands"], [false, "stands"]]);
    stands(b, g.x + 25, g.z); run(30); expect(all.map((q) => [q.course.guest, q.strangers.now.stranded!.mood, q.strangers.now.carrier])).toEqual([[false, "rides", "p1"], [true, "rides", ""]]);
  });
  it("whoever has them crashes: they are back by their fire in every game, and somebody else can fetch them; that counts for whoever lands at that haven, however much later, but not for whoever only comes along there", () => {
    const { all, run } = games(["heron", "swift", "fulmar", "lammer"]), [a, b, c, d] = all, g = landingBy(camp)!; run(0.1); for (const q of all) q.strangers.wait(camp); for (const q of all) flies(q, camp.x + 700 + 100 * q.seat, camp.z); run(2);
    stands(a, g.x, g.z); run(30); expect(a.course.guest).toBe(true); flies(a, camp.x + 4000, camp.z); run(2); a.f.crashed = true; a.course.step({ x: 0, y: 0, beat: 0, fold: 0 }, 1 / 120); expect(a.course.run.end).toBe("crashed"); a.out = true; run(1); a.course.stay(); a.f.crashed = false; stands(a, camp.x + 4000, camp.z); run(6);
    expect(all.map((q) => q.course.guest)).toEqual([false, false, false, false]); for (const q of all) { expect(q.strangers.now.stranded, q.id).not.toBeNull(); expect(q.strangers.now.stranded!.mood, q.id).not.toBe("rides"); }
    stands(b, g.x, g.z); run(35); expect(all.map((q) => [q.strangers.now.stranded!.mood, q.strangers.now.carrier])).toEqual([["rides", "p1"], ["rides", ""], ["rides", "p1"], ["rides", "p1"]]);
    flies(b, camp.x + 2000, camp.z); run(1); arrives(b); run(80); a.course.arrive(); arrives(c); run(2); expect(all.map((q) => q.settings.deeds.saved)).toEqual([0, 1, 1, 0]); arrives(d); run(2); expect(all.map((q) => q.settings.deeds.saved)).toEqual([0, 1, 1, 1]);
  });
  it("whoever has them is swallowed by the whale: they are in there with their pilot, not by their fire, until both come out again or stay for good", () => {
    const { all, run } = games(["heron", "swift"]), [a, b] = all, g = landingBy(camp)!; run(0.1); for (const q of all) { q.strangers.wait(camp); flies(q, camp.x + 700, camp.z); } run(2); stands(a, g.x, g.z); run(30); expect(a.course.guest).toBe(true); flies(a, camp.x + 1500, camp.z); run(1);
    a.eaten = true; stands(b, g.x, g.z); run(12); expect(b.strangers.now.stranded!.mood).toBe("rides"); expect(b.strangers.now.carrier).toBe("p0"); expect(b.course.guest).toBe(false); a.eaten = false; run(1); expect(b.strangers.now.stranded!.mood).toBe("rides");
    a.eaten = false; a.out = true; a.course.giveUp(); run(45); expect(a.course.guest).toBe(false); expect(b.course.guest).toBe(true); expect(a.strangers.now.stranded!.mood).toBe("rides"); expect(a.strangers.now.carrier).toBe("p1");
  });
  it("a trap shuts over a friend also when the one whose game moves the raiders has long landed", () => {
    const { all, run } = games(["heron", "swift"]), [a, b] = all; run(0.1); for (const q of all) { flies(q, camp.x + 6000, camp.z); q.strangers.call({ kind: "trap", by: "wreck", x: camp.x, z: camp.z }); } arrives(a); run(1); expect(a.course.run.end).toBe("landed");
    // (Whose raiders they are, and who is with one, pack.ts says.)
    const raid = a.course.raid!; expect(raid.raiders.length).toBe(2); raid.pack = { others: [b.f], patience: 100 }; flies(b, camp.x + 60, camp.z); b.f.above = 20; run(1); expect(a.strangers.now.trap!.shut).toBeGreaterThan(0); expect(raid.raiders.some((r) => !r.done)).toBe(true);
    // Alone nothing stirs any more once one stands in the haven.
    const { all: [c], run: on } = games(["heron"]); on(0.1); c.strangers.call({ kind: "trap", by: "wreck", x: camp.x, z: camp.z }); const { trap } = c.strangers.now; c.course.run.end = "landed"; flies(c, camp.x + 60, camp.z); c.f.above = 20; on(1); expect(trap!.shut).toBe(-1);
  });
  it("alone: the storm waits while they come, and one is helped down to them", () => {
    const { all: [a], run } = games(["heron"]); run(0.1); a.strangers.wait(camp); flies(a, camp.x + 300, camp.z); run(2); expect(a.course.run.waits).toMatchObject({ r: 16 }); expect(a.course.run.eases).toBeUndefined(); const g = landingBy(camp)!; stands(a, g.x, g.z); run(2); expect(a.course.run.eases).toBeLessThan(0.3);
    run(22); expect(a.course.guest).toBe(true); expect(a.course.run.waits).toBeNull(); run(13); expect(a.course.run.eases).toBeUndefined();
  });
  it("alone: nobody parks the storm there, whether they fly round them for ever, set down and fly off again and again, or leave without them; and only once is anybody told how to get to them", () => {
    const round = (q: Game, t: number): void => { flies(q, camp.x + 160 * Math.cos(t / 4), camp.z + 160 * Math.sin(t / 4)); Object.assign(q.f, { vx: -40 * Math.sin(t / 4), vz: 40 * Math.cos(t / 4) }); }, hops = (q: Game, t: number): void => { const side = Math.floor(t / 6) % 2 ? 1 : -1; if (t % 6 < 3) stands(q, camp.x + 90 * side, camp.z); else { flies(q, camp.x + 90 * side, camp.z); q.f.vx = 30; } };
    for (const does of [round, hops]) { const { all: [a], run } = games(["heron"]); run(0.1); a.strangers.wait(camp); let t = 0, held = 0; run(200, (q) => { does(q, t += 1 / 60); if (q.course.run.eases !== undefined) held += 1 / 60; }); expect(a.course.guest).toBe(false); expect(held).toBeGreaterThan(20); expect(held).toBeLessThan(PATIENCE + 0.1); expect(a.course.run.eases).toBeUndefined(); }
    const { all: [a], run } = games(["heron"]); run(0.1); a.strangers.wait(camp); flies(a, camp.x + 300, camp.z); a.f.vx = -45; run(1); expect(a.course.run.eases).toBeLessThan(0.3); a.f.vx = 45; run(1); expect(a.course.run.eases).toBeUndefined(); expect(a.strangers.now.stranded!.waited).toBeLessThan(1.2); expect(a.lines).toEqual([T.landThere]);
  });
  it("with friends the storm waits as soon as one of them comes in, as long as for one alone, whoever of them it is", () => {
    const { all: [a, b], run } = games(["heron", "swift"]); run(0.1); for (const q of [a, b]) q.strangers.wait(camp); flies(b, camp.x + 3000, camp.z); flies(a, camp.x + 300, camp.z); a.f.vx = -45; run(2);
    expect([a, b].map((q) => q.strangers.fetches)).toEqual([true, false]); expect(b.strangers.now.stranded!.waited).toBeGreaterThan(1.5);
    a.f.vx = -30; run(90); expect(a.strangers.fetches).toBe(false); for (const q of [a, b]) expect(q.strangers.now.stranded!.waited).toBeGreaterThan(PATIENCE - 0.5);
    // (One of them has flown round them until it waited no more: then it does not begin anew for the other.)
    flies(a, camp.x + 4000, camp.z); flies(b, camp.x + 300, camp.z); b.f.vx = -45; run(2); expect(b.strangers.fetches).toBe(false); expect(b.course.run.waits).not.toBeNull();
  });
  it("waits on the way by itself where a way says so, and is gone when one sets out anew", () => {
    const { all: [a], run } = games(["heron"]), way = a.course.way as unknown as { task: unknown; danger: number }; a.course.begin(); Object.assign(a.course.way!, { danger: 1, task: { type: "rescue", at: { x: camp.x, z: camp.z }, by: camp.by } }); void way;
    run(1); expect(a.strangers.now.stranded?.mood).toBe("sits"); a.course.begin(); run(1); void HERON; expect(a.strangers.now.stranded?.camp ?? null).toSatisfy((q: Camp | null) => !q || q.x === camp.x);
  });
});
