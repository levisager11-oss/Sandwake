import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { createCrew, type Crew } from "../src/net/crew";
import type { Line } from "../src/net/line";
import { takeShared } from "../src/net/told";
import { say, TALK } from "../src/net/word";
import type { Offer } from "../src/run/journey";
import { fresh, meet, setOff } from "../src/run/together";
import { windAt } from "../src/world/air";
import { height } from "../src/world/dunes";
import { newWalker, type Walker } from "../src/walk/walker";
import { sayAfoot } from "../src/net/stroller";
import { createLossy } from "./lossy";

const world = { ground: height, wind: windAt }, WAYS: Offer[] = [[1, 2, 0, 0], [3, 4, 1, 3], [5, 6, 2, 1]];
/** Some devices whose clocks have nothing to do with each other. They come one after the other; the net can be cut between them. */
function devices(many: number, net: Parameters<typeof createLossy>[0] = {}) {
  const post = createLossy<{ from: number; to: number; what: unknown }>(net); let now = 0, cut: (a: number, b: number) => boolean = () => false;
  interface Device { crew: Crew; hear(from: string, w: unknown): void; gone(who: string): void; open: boolean; asleep: boolean; clock(): number; walker: Walker | null }
  const all: Device[] = [];
  const add = (): Device => {
    const i = all.length, me = "peer-" + "dbca"[i % 4] + i, clock = (): number => now * (1 + i * 1e-5) + i * 7.7e6, d = { open: true, asleep: false, clock, walker: null } as Device, f = createFlight(SPECS.heron, { x: 3000 + 40 * i, y: 200, z: -8000, heading: 1, speed: 40 }), hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
    const line: Line = { me, say(what) { all.forEach((o, k) => { if (k !== i && o.open && d.open && !cut(i, k)) post.send(now, { from: i, to: k, what }); }); }, hear(fn) { d.hear = fn; }, gone(fn) { d.gone = fn; }, close() { d.open = false; all.forEach((o, k) => { if (k !== i) o.gone(me); }); } };
    d.crew = createCrew(line, { world, clock, ways: () => WAYS, seed: 100 + i, hour: 9, name: "Pilot " + i, flight: () => ({ kind: "heron", sail: null, f, hands }), afoot: () => d.walker && sayAfoot(d.walker, "none", 0) }); all.push(d); return d;
  };
  const g = { all, add, set cut(fn: typeof cut) { cut = fn; }, get now() { return now; }, run(seconds: number) { for (let k = 0; k < seconds * 60; k++) { now += 1000 / 60; for (const p of post.due(now)) { const d = all[p.to]; if (d.open && !d.asleep) d.hear("peer-" + "dbca"[p.from % 4] + p.from, p.what); } for (const d of all) if (d.open && !d.asleep) d.crew.step(d.clock()); } } };
  // (Half a second apart: the first is the one who opened it.)
  for (let i = 0; i < many; i++) { add(); g.run(0.5); }
  return g;
}
const said = (d: { crew: Crew }): string => { const { t: _t, come: _c, age: _a, ...rest } = d.crew.shared; return JSON.stringify(rest); };

describe("a crew", () => {
  it("agrees on one keeper, one clock and one state, over an ordinary net", () => {
    const g = devices(3); g.run(3); g.add(); g.run(3); const [a] = g.all;
    for (const d of g.all) { expect(d.crew.keeper).toBe(a.crew.me); expect(d.crew.people.size).toBe(4); expect(Math.abs(d.crew.time(d.clock()) - a.crew.time(a.clock()))).toBeLessThan(0.06); expect(said(d)).toBe(said(a)); expect(d.crew.shared.seed).toBe(100); }
    expect(new Set([...a.crew.people.values()].map((p) => p.seat))).toEqual(new Set([0, 1, 2, 3])); expect([...a.crew.people.values()].map((p) => p.name).sort()).toEqual(["Pilot 0", "Pilot 1", "Pilot 2", "Pilot 3"]);
    // One says something, and all know it.
    g.all[2].crew.set({ ...fresh(), doing: "down", flare: 4 }); g.all[2].crew.sign(2); g.run(1);
    for (const d of g.all) { const p = d.crew.people.get(g.all[2].crew.me)!; expect(p.facts.doing).toBe("down"); expect(p.sign).toEqual([1, 2]); }
  });
  it("whoever is there but does not lead any more is not waited for", () => {
    const g = devices(3); g.run(3); const [a, b] = g.all; a.crew.change((s, t, who) => setOff(s, who, { x: 0, z: 0, heading: 0 }, [0, -9500], t)); g.run(1);
    // The one who led begins anew under the same name, as somebody who knows nothing.
    const word = { ...say("heron", null, createFlight(SPECS.heron, { x: 0, y: 200, z: 0, heading: 0, speed: 40 }), { x: 0, y: 0, beat: 0, fold: 0 }, 1e11, a.clock()), p: { ...fresh(), name: "x", since: 10, sign: [0, 0], mark: null, harm: [], spares: 0, fix: [0, 0], deck: null, strolls: false } };
    a.asleep = true; let n = 1e11; for (let k = 0; k < 60; k++) { for (const d of g.all.slice(1)) d.hear(a.crew.me, { ...word, n: ++n, c: a.clock() }); g.run(0.1); } expect(b.crew.keeper).toBe(b.crew.me); expect(g.all[2].crew.keeper).toBe(b.crew.me);
  });
  it("back at the title: the old group is gone with all it had, and the first who begins anew leads", () => {
    const g = devices(2); g.run(3); const [a, b] = g.all; for (let k = 0; k < 4; k++) { a.crew.change((s, t, who) => setOff(s, who, { x: 0, z: 0, heading: 0 }, [0, -9500], t)); g.run(1); } expect(b.crew.shared.epoch).toBe(5);
    // The one who led leaves; somebody new is there who knows nothing of all that, and says so.
    a.crew.close(); const c = g.add(); g.run(0.2); g.run(8); expect(b.crew.keeper).toBe(c.crew.keeper); expect(b.crew.shared.seed).toBe(c.crew.shared.seed); expect(b.crew.people.size).toBe(2);
  });
  it("whoever is on foot is seen to walk, and does not stand still until they are somewhere else", () => {
    const g = devices(2); g.run(2); const [a, b] = g.all, w = b.walker = newWalker(3000, -8000, 1, world), track: number[] = []; g.run(1);
    for (let k = 0; k < 300; k++) { w.x += 2 / 60; w.vx = 2; w.y = height(w.x, w.z); g.run(1 / 60); track.push(a.crew.people.get(b.crew.me)!.walks!.x); }
    const steps = track.slice(61).map((x, k) => x - track[60 + k]); expect(Math.min(...steps)).toBeGreaterThan(0.01); expect(Math.max(...steps)).toBeLessThan(0.07); expect(Math.abs(track[299] - w.x)).toBeLessThan(1.4);
  });
  it("a warning says where to look, any other signal does not", () => {
    const g = devices(2); g.run(3); const [a, b] = g.all, seen = () => a.crew.people.get(b.crew.me)!;
    b.crew.sign(1, { x: 1200.4, y: 33.3, z: -900.2 }); g.run(1); expect(seen().sign).toEqual([1, 1]); expect(seen().mark).toEqual([1200, 33, -900]);
    b.crew.sign(3); g.run(1); expect(seen().sign).toEqual([2, 3]); expect(seen().mark).toBe(null);
  });
  it("a game of another version is noticed, and nothing it says is believed", () => {
    const g = devices(2); g.run(3); const [a, b] = g.all; expect(a.crew.strange).toBe(false);
    const { kind, sail, f, hands } = { kind: "heron" as const, sail: null, f: createFlight(SPECS.heron, { x: 0, y: 100, z: 0, heading: 0, speed: 40 }), hands: { x: 0, y: 0, beat: 0, fold: 0 } }, word = say(kind, sail, f, hands, 1, 0);
    a.hear("other", { ...word, v: TALK + 1 }); a.hear("older", { ...word, v: undefined }); g.run(0.5); expect(a.crew.people.size).toBe(2); expect(a.crew.strange).toBe(true);
    // (Rubbish is just rubbish, not another version.)
    b.hear("x", "hello"); b.hear("x", { a: 1 }); g.run(0.5); expect(b.crew.strange).toBe(false);
  });
  it("only the keeper can set out, and then all are on the way", () => {
    const g = devices(3); g.run(3);
    expect(g.all[1].crew.change((s, t, who) => setOff(s, who, { x: 0, z: 0, heading: 0 }, [0, -9500], t))).toBe(false); expect(g.all[0].crew.change((s, t, who) => setOff(s, who, { x: 0, z: 0, heading: 0 }, [0, -9500], t))).toBe(true);
    g.run(5); for (const d of g.all) { expect(d.crew.shared.stage).toBe("flies"); expect(d.crew.shared.crew.length).toBe(3); expect(Math.abs(d.crew.shared.come - g.all[0].crew.shared.come)).toBeLessThan(10); }
  });
  for (const how of ["leaves", "falls silent"] as const) it("when the keeper " + how + " the next goes on from there", () => {
    const g = devices(3); g.run(3); const [a, b, c] = g.all; a.crew.change((s, t, who) => setOff(s, who, { x: 0, z: 0, heading: 0 }, [0, -9500], t)); g.run(10); const { come } = b.crew.shared, time = b.crew.time(b.clock());
    if (how === "leaves") a.crew.close(); else a.asleep = true; g.run(4);
    expect(b.crew.keeper).toBe(b.crew.me); expect(c.crew.keeper).toBe(b.crew.me); expect(c.crew.shared.epoch).toBe(3); expect(b.crew.time(b.clock()) - time).toBeCloseTo(4, 1); expect(c.crew.shared.come - come).toBeGreaterThan(110); expect(c.crew.shared.come - come).toBeLessThan(150); expect(c.crew.shared.leg!.n).toBe(1);
    // The old one comes back, and does not take it away again.
    if (how === "falls silent") { a.asleep = false; g.run(2); for (const d of g.all) { expect(d.crew.keeper).toBe(b.crew.me); expect(said(d)).toBe(said(b)); } }
  });
  it("cut in two and joined again there is one keeper and one state", () => {
    const g = devices(4); g.run(3); g.all[0].crew.change((s, t, who) => setOff(s, who, { x: 0, z: 0, heading: 0 }, [0, -9500], t)); g.run(2);
    g.cut = (a, b) => (a < 2) !== (b < 2); g.run(8); expect(g.all[0].crew.keeper).toBe(g.all[0].crew.me); expect(g.all[3].crew.keeper).toBe(g.all[2].crew.me); g.cut = () => false; g.run(2);
    const [{ crew: { keeper } }] = g.all; for (const d of g.all) { expect(d.crew.keeper).toBe(keeper); expect(said(d)).toBe(said(g.all[0])); expect(d.crew.people.size).toBe(4); }
    // Two that began each for itself, before they heard of each other.
    const h = devices(1); h.cut = () => true; h.run(1); h.add(); h.run(5); expect(h.all[1].crew.keeper).toBe(h.all[1].crew.me); h.cut = () => false; h.run(2); expect(h.all[1].crew.keeper).toBe(h.all[0].crew.me); expect(said(h.all[1])).toBe(said(h.all[0]));
  });
  it("over a bad net as well", () => {
    const g = devices(4, { delay: 250, jitter: 80, loss: 0.15 }); g.run(5); g.all[0].crew.change((s, t, who) => setOff(s, who, { x: 0, z: 0, heading: 0 }, [0, -9500], t)); g.run(20);
    for (const d of g.all) { expect(d.crew.keeper).toBe(g.all[0].crew.me); expect(Math.abs(d.crew.time(d.clock()) - g.all[0].crew.time(g.all[0].clock()))).toBeLessThan(0.12); }
  });
  it("believes no rubbish", () => {
    const good = JSON.parse(JSON.stringify(setOff(meet(3, 9), ["a", "b"], { x: 0, z: 0, heading: 0 }, [0, -9500], 4)));
    expect(takeShared(good)).toEqual(good); for (const bad of [null, 1, "x", [], {}, { ...good, stage: "wins" }, { ...good, t: NaN }, { ...good, crew: "ab" }, { ...good, crew: [1] }, { ...good, leg: { n: 1 } }, { ...good, tally: { a: "9" } }, { ...good, offers: [[1]] }, { ...good, offers: [[1, 2]] }, { ...good, offers: [[1, 2, 3, 0]] }, { ...good, offers: [[1, 2, 1, 99]] }, { ...good, leg: { ...good.leg!, danger: 4 } }, { ...good, leg: { ...good.leg!, ask: -1 } }, { ...good, leg: { ...good.leg!, pick: 0.5 } }, { ...good, seed: null }, { ...good, log: [{ what: "wins" }] }, { ...good, crew: Array(99).fill("a") }]) expect(takeShared(bad)).toBe(null);
  });
});
