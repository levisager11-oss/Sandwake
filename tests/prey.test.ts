import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { RAIDER, SPECS } from "../src/flight/spec";
import { hunt, noticed, type Hunter } from "../src/run/hunt";
import { sight, whom, type Quarry } from "../src/run/prey";
import { newRaid, raidersOn, type Mood, type Raid } from "../src/run/raiders";
import { newRun, type Run } from "../src/run/run";
import type { Flight } from "../src/flight/flight";
import { height } from "../src/world/dunes";
import { islandsNear } from "../src/world/rocks";

const DT = 1 / 120;
/** High over open sand, one raider behind somebody who flies straight on. */
function open(behind = 260): { f: Flight; run: Run; raid: Raid; h: Hunter } {
  let x = 0, z = 0; while (islandsNear(x, z, 2600).length) x += 700;
  const f = createFlight(SPECS.heron, { x, y: height(x, z) + 420, z, heading: 0, speed: 50 }), run = newRun(f, 0, 4, 2500), raid = newRaid(run, f, 5, 1, 0), h = raid.raiders[0] as Hunter;
  Object.assign(h.f, createFlight(RAIDER, { x, y: f.y, z: z + behind, heading: 0, speed: 50 })); h.mood = "hunts"; h.sure = 1; h.hunted = true; return { f, run, raid, h };
}

describe("which raiders wait for a group", () => {
  const seeds = Array.from({ length: 500 }, (_, i) => i * 13 + 5);
  it("on the same legs as for one alone, never more than two, and two sooner for three or four", () => {
    let early = 0;
    for (const s of seeds) for (let leg = 1; leg < 12; leg++) for (const many of [1, 2, 3, 4]) {
      const n = raidersOn(s, leg, false, many), alone = raidersOn(s, leg); expect(n > 0).toBe(alone > 0); expect(n).toBeLessThan(3); if (many < 3) expect(n).toBe(alone); else if (leg < 6 && n === 2) early++;
    }
    expect(early).toBeGreaterThan(200);
  });
  it("in the same place for all, wherever in the row they set out", () => {
    const { f, run } = open(), from = { x: f.x - 300, z: f.z + 40 }, at = (dx: number): Hunter[] => newRaid(run, { ...f, x: f.x + dx }, 9, 2, 0, from).raiders as Hunter[];
    for (const [i, a] of at(0).entries()) { const b = at(120)[i]; expect([a.f.x, a.f.y, a.f.z, a.f.heading]).toEqual([b.f.x, b.f.y, b.f.z, b.f.heading]); }
  });
});

describe("whom a raider is after", () => {
  const q = (who: string, sees: number, far = 300, o: Partial<Quarry> = {}): Quarry => ({ who, sees, far, ...o });
  /** Asks a few times a second for so long; gives back all it has been after, one after the other. */
  function over(was: string, mood: Mood, all: (t: number) => Quarry[], s: number): string[] { const pull = new Map<string, number>(), out = [was]; let who = was; for (let t = 0; t < s; t += 0.2) { who = whom(who, mood, all(t), pull, 0.2); if (who !== out.at(-1)) out.push(who); } return out; }

  it("sees best whoever flies high and close, and hardly whoever keeps low", () => {
    const { h, f } = open(), at = (above: number, far: number): number => sight(h, { ...f, x: h.f.x, z: h.f.z - far, y: height(h.f.x, h.f.z - far) + above, above }, 0); h.f.y = height(h.f.x, h.f.z) + 260;
    expect(at(150, 200)).toBeGreaterThan(1.4 * at(150, 600)); expect(at(150, 600)).toBeGreaterThan(at(150, 2000)); expect(at(150, 2000)).toBeGreaterThan(0); expect(at(15, 600)).toBe(0); expect(at(15, 200)).toBeLessThan(at(150, 200) * 0.6);
    expect(sight(h, { ...f }, 0.5)).toBe(0); expect(noticed(f, 999)).toBeGreaterThan(2000);
  });
  it("notices whom it sees best, and is moved by the game of whoever is nearest until then", () => {
    expect(over("", "circles", () => [q("a", 0, 4000), q("b", 0, 3500)], 1)).toEqual(["", "b"]); expect(over("b", "circles", () => [q("a", 0, 3400), q("b", 0, 3500)], 1)).toEqual(["b"]);
    expect(over("b", "circles", () => [q("a", 0.1, 2400), q("b", 0, 1000)], 1)).toEqual(["b", "a"]); expect(over("a", "circles", () => [], 1)).toEqual(["a", ""]);
  });
  it("is drawn off by somebody it sees much better, but not at once, and does not go to and fro", () => {
    expect(over("a", "hunts", () => [q("a", 0.5), q("b", 0.6)], 30)).toEqual(["a"]); expect(over("a", "hunts", () => [q("a", 0.4), q("b", 0.9)], 0.9)).toEqual(["a"]); expect(over("a", "hunts", () => [q("a", 0.4), q("b", 0.9)], 4)).toEqual(["a", "b"]);
    const flips = over("a", "hunts", (t) => Math.sin(t * 2) > 0 ? [q("a", 0.9), q("b", 0.3)] : [q("a", 0.3), q("b", 0.9)], 60); expect(flips.length - 1).toBeLessThanOrEqual(60 / 7);
    // Whoever hides loses it to somebody it sees; if it sees nobody it stays (and looks for that one).
    expect(over("a", "hunts", () => [q("a", 0), q("b", 0.1, 900)], 2)).toEqual(["a", "b"]); expect(over("a", "searches", () => [q("a", 0), q("b", 0)], 9)).toEqual(["a"]);
    // A shot is not broken off.
    expect(over("a", "aims", () => [q("a", 0.2), q("b", 0.9)], 5)).toEqual(["a"]);
  });
  it("goes to the next one when somebody is gone, or turns away; and never comes for anybody who has set down", () => {
    expect(over("a", "hunts", () => [q("b", 0.1), q("c", 0.3)], 1)).toEqual(["a", "c"]); expect(over("a", "aims", () => [q("b", 0)], 1)).toEqual(["a", ""]); expect(over("a", "hunts", () => [q("b", 0.6, 90, { low: true })], 9)).toEqual(["a", ""]);
    expect(over("a", "searches", () => [q("a", 0, 90, { low: true })], 9)).toEqual(["a"]);
  });
  it("two of them rather hunt two; and one that has given up or goes down stays with whoever it has been after", () => {
    expect(over("a", "hunts", () => [q("a", 0.5), q("b", 0.8, 200, { taken: true })], 9)).toEqual(["a"]); for (const mood of ["leaves", "falls"] as const) { expect(over("a", mood, () => [q("a", 0.1), q("b", 0.9)], 9)).toEqual(["a"]); expect(over("a", mood, () => [q("b", 0.9)], 1)).toEqual(["a", ""]); }
  });
});

describe("somebody who flies through its view", () => {
  /** How long it takes until it has lost one who goes down low after two seconds; `crosses`: a friend cuts through between the two just then. */
  function hides(crosses: boolean): { lost: number; blind: number } {
    const s = open(620), friend = createFlight(SPECS.swift, { x: 0, y: 0, z: 0, heading: Math.PI / 2, speed: 60 }); s.raid.pack = { others: [friend], patience: 99 }; let lost = 99, blind = 0;
    for (let t = 0; t < 12 && lost > 90; t += DT) {
      // (Everybody goes straight on, 620 m apart; the friend passes at half way.)
      s.f.z -= 50 * DT; s.f.vx = s.f.vy = 0; s.f.vz = -50; s.f.above = t > 2 ? 6 : 200; Object.assign(s.h.f, { x: s.f.x, y: s.f.y + 6, z: s.f.z + 620, vx: 0, vy: 0, vz: -50, heading: 0 });
      Object.assign(friend, { x: s.f.x + (crosses ? (t - 2) * 60 : 400), y: s.f.y + 3, z: s.f.z + 310, vx: crosses ? 60 : 0, vy: 0, vz: -50 });
      s.h.reload = 9; hunt(s.raid, s.h, s.run, s.f, DT); if (s.h.dazed > 0) blind += DT; if (s.raid.events.some((e) => e.type === "lost")) lost = t - 2; s.raid.events.length = 0;
    }
    return { lost, blind };
  }
  it("makes it lose the other one sooner", () => {
    const plain = hides(false), helped = hides(true); expect(plain.lost).toBeGreaterThan(2.4); expect(plain.lost).toBeLessThan(4); expect(plain.blind).toBe(0); expect(helped.blind).toBeGreaterThan(0.8); expect(helped.lost).toBeLessThan(plain.lost - 0.9);
  });
  it("only if they really cross it: whoever flies along beside it does not count, and it is not confused again at once", () => {
    const run = (vx: number, at: (t: number) => number): number => { const s = open(300), friend = createFlight(SPECS.swift, { x: 0, y: 0, z: 0, heading: 0, speed: 50 }); s.raid.pack = { others: [friend], patience: 99 }; let times = 0, was = false; for (let t = 0; t < 12; t += DT) { s.f.z -= 50 * DT; Object.assign(s.f, { vx: 0, vy: 0, vz: -50, above: 200 }); Object.assign(s.h.f, { x: s.f.x, y: s.f.y, z: s.f.z + 300, vx: 0, vy: 0, vz: -50, heading: 0 }); Object.assign(friend, { x: s.f.x + at(t), y: s.f.y, z: s.f.z + 150, vx, vy: 0, vz: -50 }); s.h.reload = 9; hunt(s.raid, s.h, s.run, s.f, DT); if (s.h.dazed > 0 && !was) times++; was = s.h.dazed > 0; } return times; };
    expect(run(0, () => 1)).toBe(0); expect(run(0, () => 60)).toBe(0); expect(run(50, (t) => (t % 2 - 1) * 50)).toBe(2);
  });
});
