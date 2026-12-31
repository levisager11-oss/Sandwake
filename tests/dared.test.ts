// The ways as a journey goes through them, without a screen: what is chosen is flown, paid and rewarded, and after a crash on a crazy one the next is not far.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Controls } from "../src/core/types";
import { createCourse } from "../src/course";
import { createFlight, type Flight } from "../src/flight/flight";
import { HERON } from "../src/flight/spec";
import { DARES, hasten } from "../src/run/dares";
import { closeTo } from "../src/run/again";
import { dayOf, WAYS_FROM, type Day } from "../src/run/day";
import { firstWay, gap, haste, type StrongId, type Way } from "../src/run/journey";
import { stranded } from "../src/run/tasks";
import type { HavenUi } from "../src/ui/haven";
import type { LegUi } from "../src/ui/leg";
import { fresh } from "../src/ui/settings";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";

const NONE: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
interface Plate { brought: number; what: string; saved: number }
/** A journey from beside the first haven on, with hands that take what a test wants. */
function setting(day: Day | null = null, chance = 0.4) {
  const at = day ?? { ...havensNear(0, 0, 20000)[2], heading: 1 }, start = day ? at : { x: at.x + 700, z: at.z + 700, heading: 1 };
  const o = { f: createFlight(HERON, { x: start.x, z: start.z, y: height(start.x, start.z) + 160, heading: start.heading, speed: 40 }) as Flight, open: "", list: [] as Way[], on: undefined as number | undefined, won: null as StrongId | null, pick: (_: number): void => {}, plate: null as Plate | null, dark: false, retried: 0 };
  const havenUi: HavenUi = {
    get open() { return !!o.open; }, steer() {}, hide() { o.open = ""; },
    gains(_p, list, pick, _c, won) { o.open = "gains"; o.won = won ?? null; o.pick = (k) => { o.open = ""; pick(list[k]); }; },
    ways(_x, _z, _s, list, pick, on) { o.open = "ways"; o.list = list; o.on = on; o.pick = (k) => { o.open = ""; pick(list[k]); }; },
  }, legUi: LegUi = { frame() {}, hide() {}, result(_r, _t, _b, haven) { o.plate = haven ? { brought: haven.brought, what: haven.what, saved: haven.saved ?? 0 } : null; } };
  vi.spyOn(Math, "random").mockReturnValue(chance);
  const course = createCourse({ flight: () => o.f, craft: () => HERON, onEarned() {}, settings: fresh(), legUi, havenUi, onLanded() {}, onAgain() {}, onOut(dark) { o.dark = dark; }, onRetry() { o.retried++; }, onOver: () => ({ best: 0, name: "" }) });
  const wait = (seconds: number, beat = 0): void => { for (let i = 0; i < seconds * 60; i++) { course.wait({ ...NONE, beat }, 1 / 60, 0.08); vi.advanceTimersByTime(1000 / 60); } };
  const all = Object.assign(o, {
    course, wait,
    fly(seconds: number, c: Partial<Controls> = { beat: 1, y: 0.25 }): void { for (let i = 0; i < seconds * 120 && !course.run.end; i++) { course.step({ ...NONE, ...c }, 1 / 120); o.f.events.length = 0; } },
    /** On the table by magic, and the plate read. */
    land(): void { const g = course.run.goal; Object.assign(o.f, { x: g.x, z: g.z, y: g.top + HERON.stand + 0.4, vx: 0, vy: 0, vz: 0, power: 0, roll: 0, rollRate: 0, pitch: 0, pitchRate: 0, onSand: false }); if (course.tow) { const { load } = course.tow; for (const l of [load, load.real]) Object.assign(l, { x: g.x + 14, y: g.top + 2, z: g.z, vx: 0, vy: 0, vz: 0 }); load.up = true; } all.fly(6, {}); expect(course.run.end).toBe("landed"); wait(1.7); },
    /** Through the improvements to the map, and there the way of this danger. */
    choose(danger: 0 | 1 | 2): Way { wait(0.1, 1); expect(o.open).toBe("gains"); o.pick(0); expect(o.open).toBe("ways"); const w = o.list[danger]; expect(w.danger).toBe(danger); o.pick(danger); return w; },
    crash(): void { o.f.crashed = true; course.step(NONE, 1 / 120); expect(course.run.end).toBe("crashed"); wait(2.4); },
  });
  return all;
}

describe("a way that has been chosen", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("has the storm nearer and faster, more raiders, and night if its card says so", () => {
    for (const danger of [0, 1, 2] as const) {
      const g = setting(); g.course.begin(); g.land(); const won = 0 + (g.course.run.goal.x - g.course.run.storm.x) * Math.sin(g.course.run.storm.heading) - (g.course.run.goal.z - g.course.run.storm.z) * Math.cos(g.course.run.storm.heading), w = g.choose(danger), { run } = g.course;
      expect(run.ahead, "danger " + danger).toBeCloseTo(gap(1, won) * DARES[danger].lead, -1); expect(run.rules.haste).toBeCloseTo(haste(1) * hasten(danger, "heron", w.task.type), 6); if (danger === 2 && w.task.type !== "animal") expect(g.course.raid!.raiders.length).toBe(1);
      expect(g.dark).toBe(!!w.dark); expect(g.course.way).toBe(w);
    }
  }, 30000);
  it("pays for what arrives whole, says what it was, and never asks for the same twice running", () => {
    const g = setting(null, 0.13); g.course.begin(); g.land(); let last = "";
    for (let leg = 2; leg < 8; leg++) {
      const w = g.choose(leg % 2 ? 1 : 2); expect(w.task.type).not.toBe("carry"); expect(w.task.type).not.toBe(last); last = w.task.type;
      // (Somebody who is stranded is no freight: they are paid for beside the cargo, once they sit behind one.)
      if (w.task.type === "rescue") { expect(g.course.freight).toBe(null); g.fly(3); g.course.host(true); g.land(); expect(g.plate!.saved).toBe(w.pays - w.cargo.worth); expect(g.plate!.brought).toBeGreaterThan(0); continue; }
      expect(g.course.freight!.task).toBe(w.task); expect(g.course.load === null).toBe(w.task.type === "rope" || w.task.type === "animal"); /* (What hangs on a rope is not lashed on, and the calf has its basket.) */
      // (Goods for the ship are paid on its deck; whoever brings them to the haven gets a third of it: goods.test.ts.)
      if (w.task.type === "ship") { g.fly(3); const { state } = g.course.freight!.cargo; g.land(); expect(g.plate!.brought).toBe(Math.round(0.35 * Math.round(w.pays * state))); expect(g.plate!.what).toBe(w.cargo.what); continue; }
      g.fly(3); const { state } = g.course.freight!.cargo; g.land(); expect(g.plate!.brought).toBeGreaterThan(0.6 * w.pays * state); expect(g.plate!.brought).toBeLessThanOrEqual(w.pays); expect(g.plate!.what).toBe(w.task.type === "clock" || w.task.type === "rope" ? w.task.what : w.task.type);
    }
  }, 60000);
  it("has no raiders where an animal has to be kept calm, however much one dares: whoever gets out of their way frightens it as well (a player could not do it)", () => {
    let animals = 0, others = 0;
    for (let k = 0; k < 40 && (animals < 3 || others < 3); k++) {
      const g = setting(null, 0.01 + k * 0.024); g.course.begin(); g.land(); g.wait(0.1, 1); g.pick(0); const w = g.list[2]; if (!w) continue; g.pick(2); g.fly(0.5);
      if (w.task.type === "animal") { animals++; expect(g.course.raid?.raiders.length ?? 0).toBe(0); } else { others++; expect(g.course.raid!.raiders.length).toBeGreaterThan(0); }
    }
    expect(animals).toBeGreaterThanOrEqual(3); expect(others).toBeGreaterThanOrEqual(3);
  }, 60000);
  it("brings a strong part at the end of a crazy one, which no haven offers, and the parts do what they say", () => {
    const g = setting(null, 0.55), got: StrongId[] = []; g.course.begin(); g.land(); expect(g.course.won).toBe(null);
    for (let leg = 2; leg < 7; leg++) {
      g.choose(2); g.fly(2); g.land(); const { won } = g.course; if (leg < 6) { expect(got).not.toContain(won); got.push(won!); } else expect(won).toBe(null);
      g.wait(0.1, 1); expect(g.won).toBe(won); g.pick(0); g.pick(0); const { rules } = g.course.run;
      expect(rules.quiet).toBe(got.includes("quiet") ? 0.5 : undefined); expect(rules.skin).toBe(got.includes("skin2") ? 0.5 : undefined); expect(!!rules.feet).toBe(got.includes("feet")); expect(g.f.spec.crash > 20).toBe(got.includes("feet"));
      // Seized wings: they come back after two seconds with a second heart, and else only when they are rested.
      g.fly(3); g.f.y += 500; g.f.strain = 1; g.f.seized = true; g.fly(1.8, {}); expect(g.f.seized).toBe(true); g.fly(0.5, {}); expect(g.f.seized).toBe(!got.includes("heart")); g.land();
    }
    expect([...got].sort()).toEqual(["feet", "heart", "quiet", "skin2"]);
  }, 60000);
  it("pays the cargo even if one comes without the one who is stranded, and more if they sit behind one", () => {
    const real = stranded.at, paid: number[] = []; stranded.at = (_s, _l, a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, by: "sand" });
    try {
      for (const fetched of [false, true]) for (let k = 0; k < 40; k++) {
        const g = setting(null, 0.001 + k * 0.02); g.course.begin(); g.land(); g.wait(0.1, 1); g.pick(0); const i = g.list.findIndex((w) => w.task.type === "rescue"); if (i < 0) continue;
        const w = g.list[i]; g.pick(i); expect(g.course.guest).toBe(false); expect(g.course.freight).toBe(null); g.fly(2); g.course.host(fetched); g.land(); const all = g.plate!.brought + g.plate!.saved; expect(g.plate!.saved).toBe(fetched ? w.pays - w.cargo.worth : 0); expect(all).toBeGreaterThan(0.3 * (fetched ? w.pays : w.cargo.worth)); if (!fetched) expect(all).toBeLessThan(1.6 * w.cargo.worth); paid.push(all); break;
      }
    } finally { stranded.at = real; }
    expect(paid.length).toBe(2); expect(paid[1]).toBeGreaterThan(paid[0] * 1.8);
  }, 60000);
  it("pays for whom one brings home even if the cargo has been traded away on the flying ship meanwhile, and a hull made whole there still feels their weight", () => {
    const real = stranded.at; stranded.at = (_s, _l, a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, by: "sand" }); let met = false;
    try {
      for (let k = 0; k < 40 && !met; k++) {
        const g = setting(null, 0.001 + k * 0.02); g.course.begin(); g.land(); g.wait(0.1, 1); g.pick(0); const i = g.list.findIndex((w) => w.task.type === "rescue"); if (i < 0) continue; met = true;
        const w = g.list[i]; g.pick(i); g.fly(2); const light = g.f.spec.power; g.course.host(true); const heavy = g.f.spec.power; expect(heavy).toBeLessThan(light);
        g.course.journey.cargo = null; g.course.refit(); const both = g.f.spec.power; g.course.host(false); expect(both).toBeCloseTo(0.92 * g.f.spec.power, 6); g.course.host(true); g.land(); expect(g.plate!.brought).toBe(0); expect(g.plate!.saved).toBe(w.pays - w.cargo.worth);
      }
    } finally { stranded.at = real; }
    expect(met).toBe(true);
  }, 60000);
  it("after a crash on a crazy one the next journey has its first haven nearer, and there the mark is on the crazy way again; after any other crash all is as ever", () => {
    for (const danger of [2, 1] as const) {
      const g = setting(); g.course.begin(); g.land(); g.choose(danger); g.fly(4); g.crash(); g.course.aim(g.f.x, g.f.z, 2.2); expect(g.course.way!.to).toBe(firstWay(g.f.x, g.f.z, 2.2, danger === 2)!.to);
      Object.assign(g.f, createFlight(HERON, { x: g.f.x, z: g.f.z, y: height(g.f.x, g.f.z) + 160, heading: 2.2, speed: 40 })); g.course.reborn(); g.wait(0.1, 1); expect(g.course.legs).toBe(0); expect(g.course.run.end).toBe(null); expect(g.course.way!.danger).toBe(0); g.land(); g.wait(0.1, 1); g.pick(0); expect(g.on).toBe(danger === 2 ? 2 : undefined);
      g.pick(0); g.land(); g.wait(0.1, 1); g.pick(0); expect(g.on).toBe(undefined);
    }
  }, 60000);
  it("and it waits there: however long somebody looks at the plate, the haven is a minute away, and the storm behind them", () => {
    for (const seconds of [3, 25, 90, 240]) {
      const g = setting(); g.course.begin(); g.land(); g.choose(2); g.fly(4); g.crash(); expect(g.course.hurries).toBe(true);
      const at = closeTo(g.f.x, g.f.z)!; Object.assign(g.f, createFlight(HERON, { x: at.x, z: at.z, y: height(at.x, at.z) + 160, heading: at.heading, speed: 40 })); g.course.aim(at.x, at.z, at.heading); g.course.reborn(); const { to } = g.course.way!;
      // (Nobody flies it: it turns as such a one does, some twenty degrees a second.)
      for (let t = 0; t < seconds; t += 0.1) { const want = g.course.idle(0.1)!, off = Math.atan2(Math.sin(want - g.f.heading), Math.cos(want - g.f.heading)); g.f.heading += Math.max(-0.035, Math.min(0.035, off)); g.f.x += Math.sin(g.f.heading) * 4.5; g.f.z -= Math.cos(g.f.heading) * 4.5; }
      const far = Math.hypot(to.x - g.f.x, to.z - g.f.z); expect(far, seconds + " s").toBeGreaterThan(1700); expect(far, seconds + " s").toBeLessThan(4200);
      g.wait(0.1, 1); expect(g.course.run.end).toBe(null); expect(g.course.way!.to, seconds + " s").toBe(to); const a = Math.atan2(to.x - g.f.x, -(to.z - g.f.z)); expect(Math.cos(g.course.run.storm.heading - a)).toBeGreaterThan(0.999);
    }
  }, 60000);
  it("and nearer it is: about half as far, never next door", () => {
    let usual = 0, soon = 0, n = 0; for (const h of havensNear(0, 0, 36000)) for (const a of [0.4, 2.5, 4.6]) { const x = h.x + 3900 * Math.sin(a * 2), z = h.z - 3900 * Math.cos(a * 2), o = firstWay(x, z, a), q = firstWay(x, z, a, true); if (!o || !q) continue; n++; usual += o.far; soon += q.far; expect(q.far).toBeGreaterThan(2800); expect(q.far).toBeLessThanOrEqual(o.far + 1500); }
    expect(n).toBeGreaterThan(60); expect(soon / n).toBeLessThan(0.65 * usual / n); expect(soon / n).toBeLessThan(6000);
  }, 30000);
  it("the daily run has the three ways from its day on, and the ways it always had before", () => {
    const before = setting(dayOf("2027-02-28")); before.course.begin(dayOf("2027-02-28")); before.land(); before.wait(0.1, 1); before.pick(0); expect(before.list.every((w) => w.danger === 0 && w.task.type === "carry")).toBe(true);
    const from = setting(dayOf(WAYS_FROM)); from.course.begin(dayOf(WAYS_FROM)); from.land(); from.wait(0.1, 1); from.pick(0); expect(from.list.map((w) => w.danger)).toEqual([0, 1, 2]);
    const again = setting(dayOf(WAYS_FROM), 0.9); again.course.begin(dayOf(WAYS_FROM)); Object.assign(again.f, { x: again.f.x + 30 }); again.land(); again.f.x += 6; again.wait(0.1, 1); again.pick(0); expect(again.list.map((w) => [w.to.name, w.task, w.dark])).toEqual(from.list.map((w) => [w.to.name, w.task, w.dark]));
  }, 30000);
});
