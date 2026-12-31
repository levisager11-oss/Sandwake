// The flying trader: when it comes and along which line, what one gives and gets, who lives on deck, and that its wings are as hard as they look.
import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight } from "../src/flight/flight";
import { lifted, newOne, step as figure, type Pilots, type Shown } from "../src/render/pilot";
import { larger } from "../src/render/trader";
import { brings, fromShip, inShip, standsOn } from "../src/net/ondeck";
import { newPose, poseWings } from "../src/flight/wings";
import { createFriend } from "../src/net/friend";
import { sayAfoot } from "../src/net/stroller";
import { takeSaid, takeShared, type Said } from "../src/net/told";
import { say } from "../src/net/word";
import { windAt } from "../src/world/air";
import { newWalker } from "../src/walk/walker";
import { fresh, meet } from "../src/run/together";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { createShip } from "../src/run/aboard";
import { HELM, helmOf, LOOKOUT, newDeckLife, PORTER, SLEEPER, TRADER } from "../src/run/deckfolk";
import { brings as journeyBrings, newJourney, offered, wayOf, type Cargo, type Journey, type Way } from "../src/run/journey";
import { comesOn, crossing, roaming, waitsFor } from "../src/run/passage";
import { freeRun, runStep } from "../src/run/run";
import { bargain, givesOf, strike, WARES } from "../src/run/trade";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { rand2 } from "../src/world/noise";
import { DECK, foresee, HIGH, newShipPose, PACE, shipAt, type Passage } from "../src/world/ship-way";
import { BEAT } from "../src/world/ship-way";
import { BOXES, FREE, keepOff, onWing, ROUNDS, strokeOf, TABLE, THINGS, WING } from "../src/world/trader-form";

const all = <T>(work: Generator<undefined, T>, took?: number[]): T => { for (;;) { const from = performance.now(), r = work.next(); took?.push(performance.now() - from); if (r.done) return r.value; } };
const at = (p: Passage, t: number) => shipAt(p, t, newShipPose()), quiet = (): Controls => ({ x: 0, y: 0, beat: 0, fold: 0 });

describe("when the ship comes", () => {
  it("is on every third or fourth leg, never on the first, and the dice alone say on which", () => {
    let sum = 0, many = 0;
    for (let seed = 0; seed < 400; seed++) { const on = Array.from({ length: 40 }, (_, k) => k + 1).filter((leg) => comesOn(seed, leg)); expect(on[0]).toBeGreaterThanOrEqual(2); expect(on[0]).toBeLessThanOrEqual(4); for (let i = 1; i < on.length; i++) { expect([3, 4]).toContain(on[i] - on[i - 1]); sum += on[i] - on[i - 1]; many++; } }
    expect(sum / many).toBeGreaterThan(3.3); expect(sum / many).toBeLessThan(3.7);
  });
  it("crosses the way between two havens near its middle, the same for everybody, far from every haven and some 150 m up", () => {
    const havens = havensNear(0, 0, 60000).slice(0, 60), told: string[] = [], took: number[] = []; let none = 0, many = 0;
    for (const [n, from] of havens.entries()) {
      const to = havensNear(from.x, from.z, 16000).find((h) => h !== from && Math.hypot(h.x - from.x, h.z - from.z) > 5200); if (!to || many > 24) continue; many++; const p = all(crossing(n * 13, 3 + n, from, to), took), q = all(crossing(n * 13, 3 + n, from, to)); expect(q).toEqual(p); if (!p) { none++; continue; }
      // Where it meets the straight way, and when somebody who has set out with it would be there.
      const far = Math.hypot(to.x - from.x, to.z - from.z), ux = (to.x - from.x) / far, uz = (to.z - from.z) / far; let t = 0, least = Infinity; for (let s = 0; s < 600; s += 1) { const a = at(p, s), off = Math.abs((a.x - from.x) * uz - (a.z - from.z) * ux); if (off < least) { least = off; t = s; } }
      const a = at(p, t), share = ((a.x - from.x) * ux + (a.z - from.z) * uz) / far, over = a.y - height(a.x, a.z); told.push(`${(share * far / 1000).toFixed(1)} of ${(far / 1000).toFixed(1)} km after ${t} s, ${over.toFixed(0)} m up`);
      expect(least).toBeLessThan(10); expect(share).toBeGreaterThan(0.3); expect(share).toBeLessThan(0.7); expect(Math.abs(share * far / t - 40)).toBeLessThan(9); expect(over).toBeLessThan(HIGH + 170); expect(over).toBeGreaterThan(45);
      // It never appears out of nothing: when the leg begins it is kilometres away.
      const b = at(p, 0); expect(Math.hypot(b.x - from.x, b.z - from.z)).toBeGreaterThan(1900);
      for (const h of havensNear(a.x, a.z, 6000)) for (let s = -60; s < 420; s += 20) { const c = at(p, s); expect(Math.hypot(h.x - c.x, h.z - c.z)).toBeGreaterThan(900); }
    }
    took.sort((x, y) => x - y); console.log(`${many - none} of ${many} ways have room for it: ${told.slice(0, 5).join("; ")} …; steps: ${took.length}, 99 of 100 under ${took[Math.floor(took.length * 0.99)].toFixed(2)} ms, the longest ${took.at(-1)!.toFixed(1)}`); expect(none).toBeLessThan(many * 0.25);
  }, 60000);
  it("in free flight it comes every eight to fifteen minutes, out of the haze, and across one's way", () => {
    for (let n = 1; n < 40; n++) { expect(waitsFor(5, n)).toBeGreaterThanOrEqual(480); expect(waitsFor(5, n)).toBeLessThanOrEqual(900); }
    let none = 0; for (let n = 0; n < 14; n++) { const f = { x: 60000 * (rand2(n, 1, 9) - 0.5), z: 60000 * (rand2(n, 2, 9) - 0.5), heading: 6.28 * rand2(n, 3, 9) }, p = all(roaming(77, n, f)); if (!p) { none++; continue; } const a = at(p, 0); expect(Math.hypot(a.x - f.x, a.z - f.z)).toBeGreaterThan(2600); let least = Infinity; for (let t = 60; t < 140; t++) { const b = at(p, t), l = 40 * t; least = Math.min(least, Math.hypot(b.x - f.x - Math.sin(f.heading) * l, b.z - f.z + Math.cos(f.heading) * l)); } expect(least).toBeLessThan(1100); }
    expect(none).toBeLessThan(6);
  }, 60000);
  it("its line is worked out in small steps, and afterwards nothing of it has to be worked out at once", () => {
    const took: number[] = [], lines = Array.from({ length: 10 }, (_, k): Passage => ({ seed: k, x: 90000 * (rand2(k, 4, 9) - 0.5), z: 90000 * (rand2(k, 5, 9) - 0.5), way: 6.28 * rand2(k, 6, 9) })); for (const p of lines) all(foresee(p, -60, 400), took);
    took.sort((a, b) => a - b); const slow = took.at(-3)!; const asked: number[] = []; for (const p of lines) for (let t = -60; t < 400; t += 5) { const from = performance.now(); at(p, t); asked.push(performance.now() - from); } const worst = asked.sort((a, b) => a - b)[Math.floor(asked.length * 0.99)]; // (Beside others at work a single one may have had to wait.)
    console.log(`${took.length} steps, the third longest ${slow.toFixed(1)} ms; asked afterwards nearly always under ${worst.toFixed(2)} ms`); expect(took[Math.floor(took.length * 0.99)]).toBeLessThan(4); expect(worst).toBeLessThan(4);
  }, 60000);
});

describe("its wings", () => {
  it("beat once in six seconds, never far over the deck, and what is drawn moves without a jump", () => {
    let high = -Infinity, low = Infinity; const p = { x: 0, y: 0 };
    for (const after of [false, true]) for (let t = 0; t < BEAT; t += 0.05) { const k = strokeOf(t, after, { at: 0, bend: 0, turn: 0 }), q = strokeOf(t + BEAT, after, { at: 0, bend: 0, turn: 0 }); expect(q.at).toBeCloseTo(k.at, 9); onWing(k, 1, 0, p); high = Math.max(high, p.y + WING.y); low = Math.min(low, p.y + WING.y); expect(p.x).toBeGreaterThan(WING.long * 0.85); }
    console.log(`the tips go from ${low.toFixed(1)} to ${high.toFixed(1)} m`); expect(high).toBeLessThan(2.5); expect(high - low).toBeGreaterThan(14);
  });
  it("stop whoever flies through them, or let them glance off", () => {
    for (const kind of CRAFTS) for (const [x, z] of [[30, -WING.z + 3], [-42, WING.z + 3], [24, WING.z + 2]] as const) for (const from of [-1, 1]) {
      const ship = createShip({ seed: 5, x: 3000, z: -8000, way: 0.7 }, 100), spec = SPECS[kind], t = 140, o = { x: 0, y: 0, z: 0 }, s = ship.to(t); ship.outof(x, from * 26, z, o);
      const f = createFlight(spec, { x: o.x, z: o.z, y: o.y, heading: s.way, speed: 20 }); f.t = t; Object.assign(f, { vx: s.vx, vz: s.vz, vy: -from * 22, pitch: -from * 1.1 }); const run = freeRun(f, false); run.ship = ship; let through = false, touched = false;
      for (let n = 0; n < 3 * 120 && !f.crashed; n++) { runStep(run, f, { ...quiet(), y: -from, beat: from < 0 ? 1 : 0 }, 1 / 120); touched ||= f.events.some((e) => e.type === "scrape" || e.type === "crash"); f.events.length = 0; ship.to(f.t); ship.into(f.x, f.y, f.z, o); if (Math.abs(o.x) > WING.x + 3 && Math.abs(o.x) < WING.x + WING.long * 0.8 && Math.abs(Math.abs(o.z) - WING.z - 3) < 5 && !touched && o.y * from < -14) through = true; }
      expect(through, `${kind} ${x} ${z} ${from}`).toBe(false);
    }
  });
});

describe("from afar", () => {
  it("it is drawn larger, but only ever grows as one comes nearer", () => { let was = 0; for (let far = 7200; far > 20; far -= 20) { const now = larger(far) / far; expect(now).toBeGreaterThan(was); was = now; } expect(larger(400)).toBe(1); });
});

describe("its deck", () => {
  it("is free in the middle, and what stands there stands on it", () => {
    for (const t of THINGS) { const r = Math.hypot(t.hx, t.hz); expect(Math.abs(t.x) + Math.min(t.hx, t.hz)).toBeLessThan(DECK.wide / 2 + 0.05); expect(Math.abs(t.z)).toBeLessThan(DECK.long / 2); if (t.high > 0.3) expect(Math.abs(t.z) - (t.round ? t.hx : t.hz)).toBeGreaterThan(FREE - 0.1); expect(t.high).toBeLessThan(2.8); void r; }
    expect(ROUNDS.length + BOXES.length).toBeGreaterThan(30);
  });
  it("somebody who walks into a thing comes to stand beside it", () => {
    for (let k = 0; k < 4000; k++) { const p = { x: 26 * (rand2(k, 1, 5) - 0.5), z: 80 * (rand2(k, 2, 5) - 0.5) }; for (let i = 0; i < 4; i++) keepOff(p); const q = { ...p }; keepOff(q); expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(0.4); }
  });
  it("one is carried on by a clock that all share, whatever it says: nobody on the ship moves on it", () => {
    const ship = createShip({ seed: 5, x: 3000, z: -8000, way: 0.7 }, 100), f = createFlight(SPECS.heron, { x: 0, z: 0, y: 0, heading: 1, speed: 0 }), o = { x: 0, y: 0, z: 0 }, q = { x: 0, y: 0, z: 0 }; f.t = 150; ship.to(150); ship.outof(3, f.spec.stand, -5, o); Object.assign(f, { x: o.x, y: o.y, z: o.z, onSand: true, rest: 1 });
    for (const by of [0.03, -0.2, 1.5]) { ship.tune(ship.since + by, f); ship.to(f.t); ship.into(f.x, f.y - f.spec.stand, f.z, q); expect(q.x).toBeCloseTo(3, 6); expect(q.y).toBeCloseTo(0, 6); expect(q.z).toBeCloseTo(-5, 6); }
    f.t += 0.4; ship.slip(0.4); ship.to(f.t); ship.into(f.x, f.y - f.spec.stand, f.z, q); expect(q.x).toBeCloseTo(3, 9); expect(q.z).toBeCloseTo(-5, 9); // (Nor when their own clock is set to that of the group.)
    expect(ship.over(f)).toBeGreaterThan(90);
  });
});

describe("the trade", () => {
  const cargo = (what: Cargo["what"], worth: number, kind: Cargo["kind"] = "light"): Cargo => ({ what, kind, worth, state: 1 }), way = (type: string, great?: "bell"): Pick<Way, "task" | "great"> => ({ task: { type } as Way["task"], great }), with_ = (o: Partial<Journey>): Journey => ({ ...newJourney(5), ...o });
  it("one gives plain cargo or a crate one has found, never what a mission is about, nor the great load", () => {
    expect(givesOf(with_({ cargo: cargo("seeds", 300) }), way("carry"))).toEqual({ what: "cargo", cargo: cargo("seeds", 300) }); expect(givesOf(with_({ cargo: cargo("seeds", 300) }), way("rescue"))?.what).toBe("cargo");
    for (const t of ["clock", "glass", "animal", "rope"]) { expect(givesOf(with_({ cargo: cargo("glass", 900) }), way(t))).toBeNull(); expect(givesOf(with_({ cargo: cargo("glass", 900), crates: [400, 250] }), way(t))).toEqual({ what: "crate", n: 1, worth: 250 }); }
    expect(givesOf(with_({ cargo: cargo("ore", 900) }), way("carry", "bell"))).toBeNull(); expect(givesOf(with_({}), way("carry"))).toBeNull(); expect(givesOf(with_({ crates: [270] }), null)?.what).toBe("crate");
  });
  it("there are always two or three different things to choose from, and each does what it says", () => {
    for (let seed = 0; seed < 200; seed++) for (const takes of ["all", "light"] as const) {
      const j = with_({ seed, cargo: cargo("cloth", 400) }), had: string[] = []; for (let leg = 3; leg < 24; leg += 3) {
        j.cargo = cargo("cloth", 400); const g = givesOf(j, way("carry"))!, list = bargain(j, leg % 2 ? 0.5 : 1, g, seed, leg, takes); expect(list.length).toBeGreaterThanOrEqual(2); expect(new Set(list.map((o) => o.type === "ware" ? o.id : o.type)).size).toBe(list.length); expect(bargain(j, leg % 2 ? 0.5 : 1, g, seed, leg, takes)).toEqual(list);
        const o = list[Math.floor(rand2(seed, leg, 3) * list.length)], run = { hull: 0.5, leg }; strike(j, run, g, o); if (o.type === "ware") { expect(had).not.toContain(o.id); had.push(o.id); expect(j.wares).toEqual(had); if (o.id === "chart") expect(j.chart).toBe(leg + 1); expect(j.cargo).toBeNull(); } else if (o.type === "mend") { expect(run.hull).toBe(1); expect(j.cargo).toBeNull(); } else { expect(j.cargo!.worth).toBeGreaterThan(550); expect(j.cargo!.worth).toBeLessThan(760); expect(j.cargo!.what).not.toBe("cloth"); if (takes === "light") expect(j.cargo!.kind).toBe("light"); }
      }
      expect(had.length).toBeLessThanOrEqual(WARES.length);
    }
  });
  it("on a real journey somebody who takes the safe way always has something to give", () => { const h = havensNear(0, 0, 30000)[0], j = with_({ at: h, legs: 3 }), [o] = offered(j, h.x, h.z, 0), w = wayOf(havensNear(o[0], o[1], 10)[0], 0, o, j.seed, 4, h); j.cargo = w.cargo; expect(givesOf(j, w)?.what).toBe("cargo"); });
});

describe("life on deck", () => {
  const inside = (q: { x: number; z: number }): boolean => Math.abs(q.x) < DECK.wide / 2 && Math.abs(q.z) < DECK.long / 2;
  it("everybody has a place, nobody walks through what stands there, through an aircraft or over the rim, for ten minutes", () => {
    for (const craft of [null, { x: 0.5, z: -1, turn: 0.6, long: 6, wide: 1.8 }]) {
      const life = newDeckLife(3, false); let went = 0, last = { ...life.people[PORTER] }, tight = 0; const spoken = new Set<number>();
      for (let n = 0; n < 600 * 30; n++) {
        life.step(1 / 30, null, craft); for (const s of life.said) spoken.add(s.who); life.said.length = 0; for (const [k, q] of life.people.entries()) { expect(inside(q), "" + k).toBe(true); expect(Math.abs(q.pace)).toBeLessThan(1.7); }
        const p = life.people[PORTER], q = { x: p.x, z: p.z }; keepOff(q, 0.2); tight = Math.max(tight, Math.hypot(q.x - p.x, q.z - p.z)); went += Math.hypot(p.x - last.x, p.z - last.z); expect(Math.hypot(p.x - last.x, p.z - last.z)).toBeLessThan(0.12); last = { ...p };
        if (craft) { const sn = Math.sin(craft.turn), cs = Math.cos(craft.turn), dx = p.x - craft.x, dz = p.z - craft.z, a = dx * sn - dz * cs, b = dx * cs + dz * sn; expect((a / craft.long) ** 2 + (b / craft.wide) ** 2).toBeGreaterThan(1); }
        expect(Math.hypot(life.goat.x - 8.6, life.goat.z + 30.6)).toBeLessThan(2.6);
      }
      expect(went).toBeGreaterThan(200); expect(tight).toBeLessThan(0.12); expect(spoken.size).toBeGreaterThan(4);
    }
  });
  it("what has been agreed on is done: a crate is carried off, another one comes back, and then the one with the water goes on", () => {
    const craft = { x: 0, z: 0, turn: 0.4, long: 5, wide: 1.6 }, guest = { x: TABLE.x, z: TABLE.z + 1.9, yaw: 0 };
    for (const brings of ["load", "mend", null] as const) {
      const life = newDeckLife(9, false); for (let n = 0; n < 300; n++) life.step(1 / 30, guest, craft); life.fetch(true, brings); let off = 0, back = 0, mended = -1, n = 0, empty = false; const p = life.people[PORTER];
      for (; n < 90 * 30; n++) { life.step(1 / 30, guest, craft); const b = life.borne; if (b) { expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeLessThan(0.6); const near = Math.hypot(p.x, p.z) < 6, stack = Math.hypot(p.x + 4, p.z + 22) < 2.5; if (!empty && stack) off++; if (empty && near) back++; } else if (off) empty = true; mended = Math.max(mended, life.mends); if (off && p.does === "carries") break; }
      expect(off, "" + brings).toBeGreaterThan(0); expect(back > 0).toBe(brings === "load"); expect(mended).toBeCloseTo(brings === "mend" ? 1 : -1, 6); expect(n).toBeLessThan(90 * 30);
    }
  });
  it("the trader waves whoever climbs out over, looks at them, and the steersman's hands are on the tiller", () => {
    const life = newDeckLife(1, false); let waved = false; for (let n = 0; n < 300; n++) { life.step(1 / 30, { x: 3, z: 4, yaw: 0 }, { x: 0, z: 0, turn: 0, long: 5, wide: 1.6 }); waved ||= life.people[TRADER].does === "beckons"; } expect(waved).toBe(true); expect(life.people[TRADER].looks).not.toBeNull(); expect(life.people[SLEEPER].does).toBe("sleeps"); expect(life.people[LOOKOUT].seat).toBeGreaterThan(0.3);
    expect(Math.hypot(life.people[HELM].at![0], life.people[HELM].at![2] - 33)).toBeLessThan(0.5); for (let t = 0; t < 100; t++) expect(Math.abs(helmOf(t))).toBeLessThan(0.07); expect(PACE).toBe(9);
    const at0 = { x: life.people[TRADER].x + 0.1, z: life.people[TRADER].z }; life.solid(at0); expect(Math.hypot(at0.x - life.people[TRADER].x, at0.z - life.people[TRADER].z)).toBeGreaterThan(0.7);
  });
});

describe("friends on the ship", () => {
  const line: Passage = { seed: 5, x: 3000, z: -8000, way: 0.7 }, said = { ...fresh(), name: "x", since: 10, sign: [0, 0], mark: null, harm: [], spares: 0, fix: [0, 0], deck: [1.5, -3, 0.4], strolls: true }, shared = { ...meet(5, 12), ship: { n: 2, line, began: 512.3 } };
  it("one sees them where they are on it, though their game has the ship three metres farther on", () => {
    const theirs = createShip(line, 100), mine = createShip(line, 40), f = createFlight(SPECS.lammer, { x: 0, z: 0, y: 0, heading: 1.1, speed: 0 }), g = createFlight(SPECS.lammer, { x: 0, z: 0, y: 200, heading: 0, speed: 0 }), o = { x: 0, y: 0, z: 0 }; f.t = 250; theirs.to(250); mine.to(190.33);
    expect(standsOn(theirs, f)).toBeNull(); theirs.outof(3, f.spec.stand, -5, o); Object.assign(f, o, { onSand: true, rest: 1 }); const at = standsOn(theirs, f)!; mine.seats(g, ...at);
    mine.into(g.x, g.y - g.spec.stand, g.z, o); expect(o.x).toBeCloseTo(3, 1); expect(o.y).toBeCloseTo(0, 2); expect(o.z).toBeCloseTo(-5, 1); expect(Math.hypot(g.x - f.x, g.z - f.z)).toBeGreaterThan(2); expect(g.heading - mine.at.way).toBeCloseTo(f.heading - theirs.at.way, 2); expect(g.vx).toBe(mine.at.vx); expect(standsOn(mine, g)).toEqual(at);
    // On foot, walking over it: their feet are on the deck, and they go as fast as they do there.
    theirs.outof(-4, 0, 9, o); const w = newWalker(o.x, o.z, theirs.at.way + 0.5, { ground: () => 0 }); w.y = o.y; w.vx = Math.sin(w.yaw) * 1.5; w.vz = -Math.cos(w.yaw) * 1.5; const q = inShip(theirs, sayAfoot(w, "none", 0)), who = { x: 0, y: 0, z: 0, yaw: 0 };
    expect(q[0]).toBeCloseTo(-4, 1); expect(q[1]).toBeCloseTo(0, 1); expect(q[2]).toBeCloseTo(9, 1); expect(Math.hypot(q[3], q[4])).toBeCloseTo(1.5, 1); expect(q[5]).toBeCloseTo(0.5, 2); expect(Math.atan2(q[3], -q[4])).toBeCloseTo(0.5, 1);
    brings(mine, who, { x: q[0], y: q[1], z: q[2], yaw: q[5] }); mine.into(who.x, who.y, who.z, o); expect(o.x).toBeCloseTo(-4, 1); expect(o.y).toBeCloseTo(0, 1); expect(o.z).toBeCloseTo(9, 1);
  });
  it("their aircraft stands there with folded wings, as in their own game: nothing falls through a deck that only stands in for sand where they are", () => {
    const friend = createFriend({ ground: height, wind: windAt }), f = createFlight(SPECS.heron, { x: 3000, z: -8000, y: height(3000, -8000) + 150, heading: 1.1, speed: 0 }), hands = { x: 0, y: 0, beat: 0, fold: 0 }; Object.assign(f, { onSand: true, rest: 4, vx: 6, vz: -7 });
    for (let n = 0; n < 60; n++) { const now = n * 100; f.rest += 0.1; f.t += 0.1; friend.hear({ ...say("heron", null, f, hands, n + 1, now), p: said as unknown as Said }, 30, now); for (let k = 1; k < 6; k++) { friend.step(now + k * 100 / 6); expect(friend.f.onSand).toBe(true); expect(friend.f.rest).toBeGreaterThan(3.9); } }
    expect(poseWings(friend.f, friend.hands, newPose(), 5).left.fold).toBeGreaterThan(0.8); expect(friend.f.t).toBeCloseTo(f.t, 0);
    // (And as soon as they fly off they fly.)
    f.onSand = false; f.rest = 0; hands.beat = 1; friend.hear({ ...say("heron", null, f, hands, 100, 6000), p: { ...said, deck: null } as unknown as Said }, 30, 6000); friend.step(6100); expect(friend.f.onSand).toBe(false); expect(friend.f.power).toBeGreaterThan(0.1);
  });
  it("their feet stay where they were set on the deck, although it flies on under the open sky", () => {
    const ship = createShip(line, 0), one = newOne(1), o = { x: 0, y: 0, z: 0 }; let ox = 0, moved = 0, last: number[] | null = null, calls = 0;
    const pilots = { show(all: readonly (Shown | null)[], origin: { x: number; z: number }, _l: unknown, _c: unknown, ground: (x: number, z: number) => number, _t: number, dt: number) { calls++; const q = all[0]; if (!q) { one.there = false; one.gait.fresh = true; one.swing.there = false; return; } ox = q.pose.x - origin.x; figure(one, q.pose, 1, ground, dt, true); }, flareOf() {}, lift(_n: number, by: number) { lifted(one, by); } } as unknown as Pilots; fromShip(pilots, () => ship.at);
    for (let n = 0; n < 600; n++) { ship.to(200 + n / 60); ship.outof(4, 0, 6, o); const { at } = ship; pilots.show([{ colour: 0, pose: { ...o, yaw: 1, pitch: 0, pace: 0, gait: 0, slide: 0, wind: { x: at.vx, z: at.vz }, deed: "none", done: 0 } }], { x: 2900, z: -8100 }, null as never, null as never, (x, z) => ship.under(x, z, at.y + 1), n / 60, 1 / 60); expect(ox).toBeCloseTo(o.x - 2900, 6); const f = one.gait.feet.flatMap((q) => [q.x, q.z]); if (last) moved = Math.max(moved, Math.hypot(...f.map((v, i) => v - last![i]))); last = f; }
    expect(calls).toBe(601); expect(moved).toBeLessThan(0.2); expect(Math.hypot(ship.at.vx, ship.at.vz)).toBeCloseTo(9, 1);
  });
  it("and they go up and down with the deck, however long they stand there: the ship follows the land", () => {
    const ship = createShip(line, 0), one = newOne(1), o = { x: 0, y: 0, z: 0 }; let off = 0, low = 1e9, high = -1e9, cloth = 0;
    const pilots = { show(all: readonly (Shown | null)[], _o: unknown, _l: unknown, _c: unknown, ground: (x: number, z: number) => number, _t: number, dt: number) { const q = all[0]; if (!q) { one.there = false; one.gait.fresh = true; one.swing.there = false; return; } figure(one, q.pose, 1, ground, dt, true); }, flareOf() {}, lift(_n: number, by: number) { lifted(one, by); } } as unknown as Pilots; fromShip(pilots, () => ship.at);
    for (let n = 0; n < 2400; n++) {
      ship.to(200 + n / 30); ship.outof(4, 0, 6, o); const { at } = ship; low = Math.min(low, at.y); high = Math.max(high, at.y); pilots.show([{ colour: 0, pose: { ...o, yaw: 1, pitch: 0, pace: 0, gait: 0, slide: 0, wind: { x: at.vx, z: at.vz }, deed: "none", done: 0 } }], { x: 2900, z: -8100 }, null as never, null as never, (x, z) => ship.under(x, z, at.y + 1), n / 30, 1 / 30);
      for (const f of one.gait.feet) off = Math.max(off, Math.abs(f.y - ship.under(f.x + at.x, f.z + at.z, at.y + 1))); for (let k = 1; k < one.swing.at.length; k += 3) cloth = Math.max(cloth, Math.abs(one.swing.at[k] - o.y));
    }
    expect(high - low).toBeGreaterThan(3); expect(off).toBeLessThan(0.05); expect(cloth).toBeLessThan(2.2);
  });
  it("what is said of it is looked at before it is believed", () => {
    expect(takeSaid(JSON.parse(JSON.stringify(said)))).toMatchObject({ deck: [1.5, -3, 0.4], strolls: true }); expect(takeSaid({ ...said, deck: null, strolls: false })).toMatchObject({ deck: null, strolls: false });
    for (const deck of [undefined, 1, [], [1, 2], [900, 0, 0], [0, 900, 0], [0, 0, 1e9], [NaN, 0, 0], ["1", 0, 0]]) expect(takeSaid({ ...said, deck })).toBeNull(); expect(takeSaid({ ...said, strolls: 1 })).toBeNull();
    expect(takeShared(JSON.parse(JSON.stringify(shared)))!.ship).toEqual(shared.ship); expect(takeShared({ ...shared, ship: null })!.ship).toBeNull();
    for (const ship of [undefined, 7, {}, { ...shared.ship, n: -1 }, { ...shared.ship, began: "x" }, { ...shared.ship, line: null }, { ...shared.ship, line: { ...line, x: 1e12 } }, { ...shared.ship, line: { ...line, way: NaN } }, { ...shared.ship, line: { ...line, seed: 0.5 } }]) expect(takeShared({ ...shared, ship })).toBeNull();
  });
});
