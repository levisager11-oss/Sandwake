// The five sails of 1.4 and what brings them: each counts exactly when it should. The course and the feats are put together here as the app does it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Controls } from "../src/core/types";
import { createCourse, type Given } from "../src/course";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, HERON, SPECS } from "../src/flight/spec";
import { hasSail, OWN, offered, SAILS, SEA, SHARED } from "../src/render/craft/sails";
import { createFeats, FEATS, sailFor, type FeatId } from "../src/run/feats";
import { freightStep, KICKS, newFreight } from "../src/run/freight";
import type { Way } from "../src/run/journey";
import { freeRun } from "../src/run/run";
import { CLOTH } from "../src/ui/choices";
import type { HavenUi } from "../src/ui/haven";
import type { LegUi } from "../src/ui/leg";
import { fresh, load } from "../src/ui/settings";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { say, take } from "../src/net/word";

const NONE: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, NEW = ["bones", "swallowed", "nights", "hands", "asleep"] as const;

/** A journey from beside a haven on, with hands that take what a test wants. */
function setting(chance = 0.4) {
  const at = havensNear(0, 0, 20000)[2], o = { f: createFlight(HERON, { x: at.x + 700, z: at.z + 700, y: height(at.x + 700, at.z + 700) + 160, heading: 1, speed: 40 }) as Flight, open: false, list: [] as Way[], pick: (_: number): void => {} };
  const havenUi: HavenUi = {
    get open() { return o.open; }, steer() {}, hide() { o.open = false; },
    gains(_p, list, pick) { o.open = true; o.pick = (k) => { o.open = false; pick(list[k]); }; }, ways(_x, _z, _s, list, pick) { o.open = true; o.list = list; o.pick = (k) => { o.open = false; pick(list[k]); }; },
  }, legUi: LegUi = { frame() {}, hide() {}, result() {} }, settings = fresh(), told: FeatId[] = [], feats = createFeats(settings.feats, (id) => told.push(id));
  vi.spyOn(Math, "random").mockReturnValue(chance);
  const course = createCourse({ flight: () => o.f, craft: () => HERON, settings, legUi, havenUi, onEarned(c) { if (c !== "heron") feats.did(c); }, onJourney: () => feats.begin(), onFlown: (danger, freight) => feats.flown(danger, freight), onLanded() {}, onAgain() {}, onOut() {}, onRetry() {}, onOver: () => ({ best: 0, name: "" }) });
  const wait = (seconds: number, beat = 0): void => { for (let i = 0; i < seconds * 60; i++) { course.wait({ ...NONE, beat }, 1 / 60, 0.08); vi.advanceTimersByTime(1000 / 60); } };
  const all = Object.assign(o, {
    course, settings, told, feats, wait,
    fly(seconds: number, c: Partial<Controls> = { beat: 1, y: 0.25 }): void { for (let i = 0; i < seconds * 120 && !course.run.end; i++) { course.step({ ...NONE, ...c }, 1 / 120); o.f.events.length = 0; } },
    land(): void { const g = course.run.goal; Object.assign(o.f, { x: g.x, z: g.z, y: g.top + HERON.stand + 0.4, vx: 0, vy: 0, vz: 0, power: 0, roll: 0, rollRate: 0, pitch: 0, pitchRate: 0, onSand: false }); if (course.tow) { const { load } = course.tow; for (const l of [load, load.real]) Object.assign(l, { x: g.x + 14, y: g.top + 2, z: g.z, vx: 0, vy: 0, vz: 0 }); load.up = true; } all.fly(6, {}); expect(course.run.end).toBe("landed"); wait(1.7); },
    /** Through the improvements to the map, and there the way of this danger. */
    choose(danger: 0 | 1 | 2): Way { wait(0.1, 1); o.pick(0); const w = o.list[danger]; expect(w.danger).toBe(danger); o.pick(danger); return w; },
    crash(): void { o.f.crashed = true; course.step(NONE, 1 / 120); expect(course.run.end).toBe("crashed"); wait(2.4); Object.assign(o.f, createFlight(HERON, { x: o.f.x, z: o.f.z, y: height(o.f.x, o.f.z) + 160, heading: 1, speed: 40 })); course.reborn(); wait(0.1, 1); expect(course.legs).toBe(0); },
  });
  return all;
}
/** Of the new ones those that have been told of. */
const news = (told: readonly FeatId[]): FeatId[] => told.filter((id) => (NEW as readonly string[]).includes(id));

describe("a crazy way, three times on one journey", () => {
  beforeEach(() => { vi.useFakeTimers(); }); afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("counts with the third landing, not with setting out, and what is flown between them does not matter", () => {
    const g = setting(); g.course.begin(); g.land();
    for (const [danger, before] of [[2, 0], [1, 1], [2, 1], [0, 2]] as const) { g.choose(danger); g.fly(2); g.land(); expect(g.told, `${danger} after ${before}`).not.toContain("nights"); }
    g.choose(2); g.fly(2); expect(g.told).not.toContain("nights"); g.land(); expect(g.told.filter((id) => id === "nights")).toHaveLength(1);
    g.choose(2); g.land(); expect(g.told.filter((id) => id === "nights")).toHaveLength(1);
  }, 60000);
  it("begins again after a crash, and on another journey: two and one are not three", () => {
    const g = setting(); g.course.begin(); g.land(); for (let k = 0; k < 2; k++) { g.choose(2); g.land(); } g.choose(2); g.fly(2); g.crash();
    g.land(); for (let k = 0; k < 2; k++) { g.choose(2); g.land(); } expect(g.told).not.toContain("nights"); g.course.begin(); g.land(); g.choose(2); g.land(); expect(g.told).not.toContain("nights");
    for (let k = 0; k < 2; k++) { g.choose(2); g.land(); } expect(g.told).toContain("nights");
  }, 90000);
  it("a crazy way that is only hard is none, and to go back to the title in the middle of the third is no landing", () => {
    const g = setting(); g.course.begin(); g.land(); for (let k = 0; k < 4; k++) { g.choose(1); g.land(); } expect(g.told).not.toContain("nights");
    for (let k = 0; k < 2; k++) { g.choose(2); g.land(); } g.choose(2); g.fly(2); g.course.giveUp(); expect(g.told).not.toContain("nights");
  }, 90000);
  it("with friends a leg counts for whoever has landed by themselves, once, however often they fly out again to help; one that was lost does not", () => {
    const g = setting(), [a, b] = havensNear(0, 0, 20000), leg = (n: number): Given => ({ n, seed: 77, to: n % 2 ? a : b, from: n % 2 ? b : a, gap: 3000, haste: 0, x: g.f.x, z: g.f.z, many: 2, way: { ...g.course.way!, to: n % 2 ? a : b, danger: 2, task: { type: "carry" } } });
    g.course.begin(); g.course.join(leg(1), true); g.land(); g.course.resume(); g.land(); g.course.join(leg(2), false); g.land(); expect(g.told).not.toContain("nights");
    // The third is lost: one comes to the haven on a friend's second seat.
    g.course.join(leg(3), false); g.f.crashed = true; g.course.step(NONE, 1 / 120); g.course.stay(); g.course.arrive(); expect(g.told).not.toContain("nights"); g.f.crashed = false;
    g.course.join(leg(4), false); g.land(); expect(g.told).toContain("nights");
  }, 60000);
});

describe("a frightened animal that has slept the whole way", () => {
  /** What is on board after a flight in which it was as frightened as this at its worst. */
  const animal = (worst: number) => { const q = newFreight({ task: { type: "animal" }, cargo: { kind: "fragile", what: "seed", worth: 500, state: 1 } } as unknown as Way, { seed: 5, leg: 3 })!; q.worst = worst; return q; };
  const after = (danger: 0 | 1 | 2, freight: Parameters<ReturnType<typeof createFeats>["flown"]>[1]): FeatId[] => { const told: FeatId[] = []; createFeats({ done: [], havens: 0 }, (id) => told.push(id)).flown(danger, freight); return told; };

  it("counts if it never stirred, on whichever way, and not if it did once, however calm it is at the end", () => {
    for (const danger of [0, 1, 2] as const) { expect(after(danger, animal(0.2))).toEqual(["asleep"]); expect(after(danger, animal(KICKS))).toEqual(["asleep"]); expect(after(danger, animal(KICKS + 0.01))).toEqual([]); }
    expect(after(2, null)).toEqual([]);
    const glass = newFreight({ task: { type: "glass" }, cargo: { state: 1 } } as unknown as Way, { seed: 5, leg: 3 })!; expect(after(2, glass)).toEqual([]);
  });
  it("and so it is with one that is really flown: a dive wakes it, and no gentle flying afterwards makes up for that", () => {
    const flown = (steep: number): { stirred: boolean; got: FeatId[] } => {
      const q = animal(0), f = createFlight(HERON, { x: 0, y: 900, z: 0, heading: 0, speed: 40 }), run = freeRun(f, false); let stirred = false;
      for (let t = 0; t < 120; t += 1 / 30) { Object.assign(f, { vy: t > 20 && t < 28 ? steep : -1, above: 300, load: 1, roll: 0.2, onSand: false }); freightStep(q, run, f, null, t, 1 / 30); stirred ||= q.events.some((e) => e.type === "stirs"); q.events.length = 0; }
      expect(q.mood).toBeLessThan(0.05); return { stirred, got: after(1, q) };
    };
    expect(flown(-6)).toEqual({ stirred: false, got: ["asleep"] }); expect(flown(-38)).toEqual({ stirred: true, got: [] });
  });
  it("only on landing with it: what is still in the air has not been delivered", () => {
    vi.useFakeTimers();
    try {
      // (An animal is on one of the ways on somewhere.)
      let seen = 0;
      for (let k = 0; k < 40 && !seen; k++) {
        const g = setting(0.02 + k * 0.024); g.course.begin(); g.land(); g.wait(0.1, 1); g.pick(0); const i = g.list.findIndex((w) => w.task.type === "animal"); if (i < 0) continue;
        seen++; g.pick(i); expect(g.course.freight!.task.type).toBe("animal"); g.fly(1.5); expect(g.course.freight!.worst).toBeLessThan(KICKS); expect(g.told).not.toContain("asleep"); g.land(); expect(g.told).toContain("asleep");
      }
      expect(seen).toBe(1);
    } finally { vi.useRealTimers(); vi.restoreAllMocks(); }
  }, 90000);
});

describe("the other three", () => {
  it("five people brought home: with the fifth, not with the fourth, and together with the Kestrel", () => {
    vi.useFakeTimers();
    try {
      const g = setting(); g.course.begin();
      for (let n = 1; n <= 6; n++) { g.fly(1); g.course.host(true); g.land(); expect(g.settings.deeds.saved).toBe(n); expect(g.told.includes("hands"), n + " saved").toBe(n >= 5); expect(g.told.includes("kestrel")).toBe(n >= 5); g.choose(0); }
      expect(g.told.filter((id) => id === "hands")).toHaveLength(1);
    } finally { vi.useRealTimers(); vi.restoreAllMocks(); }
  }, 90000);
  it("the graveyard and the way out of the whale are told of from outside, by name; nothing else brings them", () => {
    const told: FeatId[] = [], feats = createFeats({ done: [], havens: 0 }, (id) => told.push(id));
    for (const id of FEATS) if (id !== "bones" && id !== "swallowed") feats.did(id); feats.begin(); for (let k = 0; k < 4; k++) feats.flown(2, null); expect(feats.has("bones") || feats.has("swallowed")).toBe(false);
    feats.did("bones"); feats.did("bones"); feats.did("swallowed"); expect(told.slice(-2)).toEqual(["bones", "swallowed"]);
  });
});

describe("sails that fit everybody", () => {
  it("are six, the same for all aircraft, at the end of every row; on the title only whoever has earned one sees it", () => {
    expect(SHARED).toEqual([SEA, ...NEW]);
    for (const c of CRAFTS) {
      expect(SAILS[c]).toEqual([...OWN[c], ...SHARED]); for (const id of SHARED) expect(hasSail(c, id)).toBe(true);
      expect(offered(c, () => false)).toEqual([...OWN[c]]); expect(offered(c, (id) => id === "hands")).toEqual([...OWN[c], "hands"]); expect(offered(c, () => true)).toEqual(SAILS[c]);
    }
    for (const id of SHARED) expect(sailFor(id)).toBe("all");
    // (Each has a round of cloth of its own on the title.)
    expect(new Set(SHARED.map((id) => CLOTH[id].join())).size).toBe(6);
  });
  it("stand last in the list of feats, for Toki shows thirty at most", () => { expect(FEATS.slice(-5)).toEqual([...NEW]); expect(FEATS.slice(0, -5).some((id) => (NEW as readonly string[]).includes(id))).toBe(false); });
  it("are seen by friends, on whichever aircraft", () => {
    for (const c of CRAFTS) for (const s of [...SHARED, null]) expect(take(JSON.parse(JSON.stringify(say(c, s, createFlight(SPECS[c], { x: 0, y: 300, z: 0, heading: 0, speed: 40 }), NONE, 1, 1))))?.s).toBe(s);
  });
  it("are kept, and what was kept before loads as it was", () => {
    const before = { ...fresh(), craft: "swift", deeds: { farthest: 7, loads: 12, shaken: 3, sea: 1, saved: 2 }, feats: { done: ["school", "haven", "sea", "swift-moth"], havens: 21 }, sails: { swift: "swift-moth", heron: "sea" }, record: 9000 };
    const after = load(JSON.stringify(before)); expect(after).toEqual({ ...before, begun: after.begun });
    // (From before there were stranded people at all.)
    const { saved: _, ...deeds } = before.deeds; expect(load(JSON.stringify({ ...before, deeds }))).toEqual({ ...before, begun: after.begun, deeds: { ...deeds, saved: 0 } });
    const now = { ...before, feats: { done: [...before.feats.done, ...NEW], havens: 21 }, sails: { swift: "nights", kestrel: "hands", fulmar: "bones", lammer: "swallowed", shrike: "asleep", heron: "a sail nobody knows" } }, { heron: __, ...known } = now.sails;
    const later = load(JSON.stringify(now)); expect(later.sails).toEqual(known); expect(later.feats.done.slice(-5)).toEqual([...NEW]);
  });
});
