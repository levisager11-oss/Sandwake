import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, RAIDER, SPECS, type Craft } from "../src/flight/spec";
import type { Hunter } from "../src/run/hunt";
import { noticed } from "../src/run/hunt";
import { launch, newJourney, plainWays } from "../src/run/journey";
import { letGo, newRaid, raidersOn, raidStep, release, type Mood, type Raid, type RaidEvent } from "../src/run/raiders";
import { newRun, runStep, type Run } from "../src/run/run";
import { fire, HIT } from "../src/run/shots";
import { createEyes } from "../src/run/sight";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { islandsNear, nearest, type Near } from "../src/world/rocks";
import { before } from "../src/world/storm";

const DT = 1 / 120;
const at: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** A leg from one real haven to another, with raiders beside the way. */
function leg(craft: Craft, n: number, many = 1): { f: Flight; run: Run; raid: Raid } {
  const all = havensNear(0, 0, 32000), from = all[n % all.length], s = SPECS[craft], list = plainWays(newJourney(n + 3, from), from.x, from.z, n * 1.7, s.takes), way = list[n % list.length];
  const a = Math.atan2(way.to.x - from.x, -(way.to.z - from.z)), f = createFlight(s, { x: from.x, z: from.z, y: from.table.top + s.stand + 25, heading: launch(from.x, from.table.top, from.z, a), speed: 40 });
  const run = newRun(f, a, 4, 900, null, 1, way.to.table);
  return { f, run, raid: newRaid(run, f, n * 7 + 1, many, s.darts) };
}
/** Straight on to the goal, over the dunes and round rock. `breaks`: hard aside at the flare until the dart is by. */
function pilot(breaks: boolean) {
  let side = 0, until = 0, away = 0, way = 1, rests = false, turn = 0;
  return (f: Flight, run: Run, raid: Raid): Controls => {
    const dx = run.goal.x - f.x, dz = run.goal.z - f.z, far = Math.hypot(dx, dz), s = Math.sin(f.heading), c = Math.cos(f.heading);
    let to = Math.atan2(dx, -dz), seen = false;
    for (const l of [60, 130, 220, 320]) if (nearest(f.x + s * l, f.y, f.z - c * l, at).d < 30) { seen = true; side ||= at.nx * c + at.nz * s >= 0 ? 1 : -1; until = f.t + 0.9; to = f.heading + 0.9 * side; break; }
    if (!seen && side) { if (f.t > until) side = 0; else to = f.heading + 0.25 * side; }
    if (f.strain > 0.8) rests = true; else if (f.strain < 0.4) rests = false;
    const dart = raid.darts.find((d) => !d.mine && !d.spent && Math.hypot(d.x - f.x, d.y - f.y, d.z - f.z) < 170), aims = raid.raiders.find((r) => r.mood === "aims" && r.ready > 0.32);
    if (breaks && f.above > 12) {
      if (f.t > away && (aims || dart)) { const g = (aims ?? raid.raiders[0]).f; way = turnTo(g.heading, Math.atan2(f.x - g.x, -(f.z - g.z))) >= 0 ? 1 : -1; away = f.t + 1.6; }
      if (dart && away - f.t < 0.3 && away > f.t) away = f.t + 0.3;
      if (f.t < away && !seen) return { x: way, y: f.above < 30 ? 0.6 : 0.35, beat: f.strain < 0.9 && !f.seized ? 1 : 0, fold: 0 };
    }
    turn += (clamp(turnTo(f.heading, to) * 1.6, -1, 1) - turn) * 0.02;
    const cruise = far > 600, over = cruise ? f.above : f.y - run.goal.top, want = cruise ? 70 : (far - 45) * 0.11, low = over < want;
    return { x: turn, y: low ? 0.25 : -0.12 - 0.35 * clamp((over - want) / 120, 0, 1), beat: !rests && !f.seized && low ? 1 : 0, fold: 0 };
  };
}
/** The whole leg. `each` sees every step; raiders' events are handed over and taken out. */
function fly(l: ReturnType<typeof leg>, hands: ReturnType<typeof pilot>, each: (events: RaidEvent[]) => void = () => {}): void {
  for (let i = 0; i < 420 * 120 && !l.run.end; i++) {
    runStep(l.run, l.f, hands(l.f, l.run, l.raid), DT); l.f.events.length = 0;
    if (l.run.end) break;
    raidStep(l.raid, l.run, l.f, l.run.world, DT); each(l.raid.events); l.raid.events.length = 0;
  }
}
/** High over open sand, far from rock, with one raider where one wants it. */
function open(craft: Craft, o: { behind?: number; over?: number; heading?: number; mood?: Mood } = {}): { f: Flight; run: Run; raid: Raid; h: Hunter } {
  let x = 0, z = 0;
  while (islandsNear(x, z, 2600).length) x += 700;
  const f = createFlight(SPECS[craft], { x, y: height(x, z) + 420, z, heading: 0, speed: 50 }), run = newRun(f, 0, 4, 2500), raid = newRaid(run, f, 5, 1, SPECS[craft].darts), h = raid.raiders[0] as Hunter;
  Object.assign(h.f, createFlight(RAIDER, { x, y: f.y + (o.over ?? 0), z: z + (o.behind ?? 150), heading: o.heading ?? 0, speed: 50 }));
  if (o.mood) { h.mood = o.mood; h.sure = 1; h.hunted = true; }
  return { f, run, raid, h };
}

describe("on which legs they wait", () => {
  const seeds = Array.from({ length: 600 }, (_, i) => i * 17 + 3), share = (leg: number): number => seeds.filter((s) => raidersOn(s, leg) > 0).length / seeds.length;
  it("never on the first two, then about every third, far out about every second", () => {
    expect(share(1)).toBe(0); expect(share(2)).toBe(0);
    for (const l of [3, 4, 5]) { expect(share(l)).toBeGreaterThan(0.25); expect(share(l)).toBeLessThan(0.42); }
    for (const l of [9, 12, 20]) { expect(share(l)).toBeGreaterThan(0.42); expect(share(l)).toBeLessThan(0.58); }
  });
  it("never twice running before the sixth, and never two at once before it", () => {
    let two = 0;
    for (const s of seeds) {
      for (const l of [3, 4]) if (raidersOn(s, l)) expect(raidersOn(s, l + 1)).toBe(0);
      for (const l of [3, 4, 5]) expect(raidersOn(s, l)).toBeLessThan(2);
      for (let l = 6; l < 12; l++) { expect(raidersOn(s, l)).toBeLessThan(3); if (raidersOn(s, l) === 2) two++; }
    }
    expect(two).toBeGreaterThan(100);
  });
  it("on every one while testing, and always the same for the same journey", () => {
    for (let l = 1; l < 9; l++) { expect(raidersOn(7, l, true)).toBeGreaterThan(0); expect(raidersOn(7, l)).toBe(raidersOn(7, l)); }
  });
  it("beside the way, neither at its start nor at the goal", () => {
    for (let n = 0; n < 12; n++) {
      const { f, run, raid } = leg("heron", n, 2);
      expect(raid.raiders.length).toBe(2);
      for (const r of raid.raiders) {
        expect(Math.hypot(r.f.x - f.x, r.f.z - f.z)).toBeGreaterThan(1900); expect(Math.hypot(r.f.x - run.goal.x, r.f.z - run.goal.z)).toBeGreaterThan(1900);
        expect(r.f.y - height(r.f.x, r.f.z)).toBeGreaterThan(50); expect(nearest(r.f.x, r.f.y, r.f.z, at).d).toBeGreaterThan(20);
      }
    }
  });
});

describe("what they see", () => {
  it("whoever flies high over open sand from far off, whoever keeps low or to a wall hardly", () => {
    for (const c of CRAFTS) {
      const f = createFlight(SPECS[c], { x: 0, y: 0, z: 0, heading: 0, speed: 45 }), from = (above: number, rock: number): number => { f.above = above; return noticed(f, rock); };
      expect(from(150, 999), c).toBeGreaterThan(2000); expect(from(15, 999), c).toBeLessThan(260); expect(from(150, 50), c).toBeLessThan(300);
      expect(from(40, 999), c).toBeGreaterThan(from(25, 999));
    }
  });
  it("not through rock, and not through a dune", () => {
    const eyes = createEyes({ x: 0, z: 90000, heading: 0 }), is = islandsNear(0, 0, 20000).find((k) => k.kind === "cliff")!, k = is.rocks.reduce((a, b) => b.top - b.foot > a.top - a.foot ? b : a), y = (k.foot + k.top) / 2;
    eyes.follow(k.x, k.z);
    expect(eyes.free(k.x - 900, y, k.z, k.x + 900, y, k.z)).toBe(false); expect(eyes.free(k.x - 900, k.top + 400, k.z, k.x + 900, k.top + 400, k.z)).toBe(true);
    let x = 0, z = 0; while (islandsNear(x, z, 1500).length) x += 700;
    eyes.follow(x, z);
    let top = 0, low = Infinity; for (let d = 0; d <= 900; d += 15) { top = Math.max(top, height(x + d, z)); low = Math.min(low, height(x + d, z)); }
    expect(eyes.free(x, top + 30, z, x + 900, top + 30, z)).toBe(true); expect(eyes.free(x, low + 1, z, x + 900, low + 1, z)).toBe(false);
  });
});

describe("a hunt", () => {
  it("is over in good time, warns before every dart, and lets whoever flies on straight mostly arrive", () => {
    let shots = 0, hits = 0, landed = 0, met = 0;
    for (const n of [0, 1, 2, 3, 4, 5]) {
      const l = leg("heron", n), h = l.raid.raiders[0] as Hunter; let seen = -1, over = -1, flare = -1;
      let x = h.f.x, y = h.f.y, z = h.f.z;
      fly(l, pilot(false), (events) => {
        // Nothing moves it by hand: it never gets farther in a step than it flies.
        expect(Math.hypot(h.f.x - x, h.f.y - y, h.f.z - z)).toBeLessThan(130 * DT); x = h.f.x; y = h.f.y; z = h.f.z;
        if (h.mood === "aims") { if (flare < 0) flare = l.run.time; }
        for (const e of events) {
          if (e.type === "seen" && seen < 0) seen = l.run.time;
          if (e.type === "fires") { shots++; expect(flare).toBeGreaterThanOrEqual(0); expect(l.run.time - flare).toBeGreaterThan(1); }
          if (e.type === "hits") hits++;
        }
        if (h.mood !== "aims") flare = -1;
        if (over < 0 && (h.mood === "leaves" || h.mood === "falls")) over = l.run.time;
      });
      if (seen >= 0) { met++; expect((over < 0 ? l.run.time : over) - seen).toBeLessThan(105); }
      if (l.run.end === "landed") landed++;
    }
    expect(met).toBeGreaterThanOrEqual(5); expect(shots / met).toBeGreaterThan(0.9); expect(hits / met).toBeGreaterThan(0.5); expect(hits / met).toBeLessThan(2.2);
    expect(landed).toBeGreaterThanOrEqual(5);
  }, 120000);
  it("rarely hits one who breaks away at the flare", () => {
    let hits = 0, shots = 0;
    for (const c of ["heron", "swift", "shrike"] as const) for (const n of [1, 3, 5]) fly(leg(c, n), pilot(true), (events) => { for (const e of events) { if (e.type === "hits") hits++; if (e.type === "fires") shots++; } });
    expect(shots).toBeGreaterThan(7); expect(hits).toBeLessThanOrEqual(1);
  }, 120000);
  it("gives up near a haven, before the storm, and when the courier is gone", () => {
    const near = open("heron", { mood: "hunts" }); near.run.left = 800; near.raid.darts.length = 0;
    for (let i = 0; i < 60; i++) raidStep(near.raid, near.run, near.f, near.run.world, DT);
    expect(near.h.mood).toBe("leaves"); expect(near.raid.shaken).toBe(1);
    const wall = open("heron", { mood: "hunts" }); const { storm } = wall.run, e = wall.h.f, on = before(storm, e.x, e.y, e.z, e.t) - 100;
    storm.x += Math.sin(storm.heading) * on; storm.z -= Math.cos(storm.heading) * on; expect(before(storm, e.x, e.y, e.z, e.t)).toBeLessThan(200);
    for (let i = 0; i < 60; i++) raidStep(wall.raid, wall.run, wall.f, wall.run.world, DT);
    expect(wall.h.mood).toBe("leaves");
    const end = open("heron", { mood: "hunts" }); letGo(end.raid);
    expect(end.h.mood).toBe("leaves"); expect(end.raid.shaken).toBe(0); // (that is no deed)
  });
  it("goes on for a while by guessing, then looks where it lost the courier, and lets go", () => {
    const s = open("heron", { mood: "hunts", behind: 700 }), told: string[] = []; let time = 0;
    s.f.vx = s.f.vz = 0;
    for (; time < 40 && s.h.mood !== "leaves"; time += DT) { s.f.above = 5; raidStep(s.raid, s.run, s.f, s.run.world, DT); for (const e of s.raid.events) told.push(e.type); s.raid.events.length = 0; s.h.far = 700; s.f.x = s.h.f.x + 700; s.f.z = s.h.f.z; }
    expect(told).toEqual(["lost", "leaves"]); expect(time).toBeGreaterThan(4); expect(time).toBeLessThan(20); expect(s.raid.shaken).toBe(1);
  });
});

/** One who is no ruler: flies by itself towards the goal in soft bends, holds a height, and beats whenever it is slow.
 * `quick`: seconds after the flare until it throws itself aside. Without it, it does not care. */
function sways(craft: Craft, n: number, high: number, slow: number, quick = Infinity): { aims: number[]; hits: number; seen: number; time: number } | null {
  const { f, run, raid } = leg(craft, n), out: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, r = raid.raiders[0], aims: number[] = [];
  run.storm.x -= Math.sin(run.storm.heading) * 6000; run.storm.z += Math.cos(run.storm.heading) * 6000; raid.left = 0;
  let from = -1, was = "", hits = 0, seen = 0, all = 0, flare = -1, away = -1, side = 1;
  for (let i = 0; i < 400 * 120 && !run.end; i++) {
    const t = run.time;
    autopilot(f, run.world, out, nearest, Math.atan2(run.goal.x - f.x, -(run.goal.z - f.z)));
    out.y = clamp((high - f.above) * 0.014 - f.vy * 0.035, -0.3, 0.45); out.beat = f.strain < 0.8 && !f.seized && (f.above < high - 10 || f.speed < slow) ? 1 : 0;
    if (r.mood === "aims") { if (flare < 0) flare = t; } else if (!raid.darts.some((d) => !d.spent && (f.x - d.x) * (d.vx - f.vx) + (f.y - d.y) * (d.vy - f.vy) + (f.z - d.z) * (d.vz - f.vz) > 0)) flare = -1; // (none that still comes nearer)
    if (flare >= 0 && t - flare > quick) { if (away < 0) { const off = turnTo(r.f.heading, Math.atan2(f.x - r.f.x, -(f.z - r.f.z))); side = off >= 0 ? 1 : -1; } away = 0.3; }
    if ((away -= DT) > 0) { out.x = side; out.y = 0.35; out.beat = f.strain < 0.9 && !f.seized ? 1 : 0; }
    runStep(run, f, out, DT); f.events.length = 0;
    if (run.end) break;
    raidStep(raid, run, f, run.world, DT);
    if (r.mood === "hunts" && from < 0) from = run.time;
    if (r.mood === "aims" && was !== "aims") aims.push(run.time - from);
    was = r.mood;
    for (const e of raid.events) if (e.type === "hits") hits++;
    raid.events.length = 0;
    // In the picture: as far to the side and up as a wide screen shows.
    if (from >= 0) { all++; if (Math.abs(turnTo(f.heading, Math.atan2(r.f.x - f.x, -(r.f.z - f.z)))) < 0.85 && Math.abs(Math.atan2(r.f.y - f.y, Math.hypot(r.f.x - f.x, r.f.z - f.z)) + 0.08) < 0.52) seen++; }
    if (from >= 0 && (r.mood === "leaves" || r.mood === "falls") && !raid.darts.length) break;
  }
  return from < 0 ? null : { aims, hits, seen: seen / all, time: run.time - from };
}
describe("a raid on one who sways", () => {
  const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
  const raids = (craft: Craft, quick?: number) => [[45, 54], [115, 46]].flatMap(([high, slow]) => [0, 2, 4, 5, 6, 7].map((n) => sways(craft, n, high, slow, quick)).filter((r) => r !== null));
  it("comes again and again from wherever it is, and mostly where one sees it", () => {
    const every = CRAFTS.map((c) => {
      const l = raids(c); expect(l.length, c).toBeGreaterThan(6);
      expect(mean(l.map((r) => r.aims.length)), c).toBeGreaterThan(1.7);
      for (const r of l) if (r.time > 25) expect(r.aims.length, c).toBeGreaterThan(0);
      const hits = mean(l.map((r) => r.hits)); expect(hits, c).toBeGreaterThan(0.4); expect(hits, c).toBeLessThan(1.9);
      return l;
    }).flat();
    expect(mean(every.map((r) => r.aims.length))).toBeGreaterThan(2);
    expect(every.filter((r) => r.aims.length && r.aims[0] < 15).length / every.length).toBeGreaterThan(0.8);
    expect(mean(every.flatMap((r) => r.aims.slice(1).map((t, i) => t - r.aims[i])))).toBeLessThan(20);
    expect(mean(every.map((r) => r.seen))).toBeGreaterThan(0.28);
    expect(mean(every.map((r) => r.time))).toBeLessThan(60);
  }, 120000);
  it("hardly ever hits one who breaks away 0.4 s after the flare, from wherever it comes", () => {
    // (The Lammer takes more than a second to lean over, so it is caught now and then: four hits in these ten raids.)
    for (const c of CRAFTS) expect(mean(raids(c, 0.4).map((r) => r.hits)), c).toBeLessThan(c === "lammer" ? 0.5 : 0.35);
  }, 120000);
});

describe("darts", () => {
  it("keep their identity while they fly, and are gone a step or two after they are spent", () => {
    const s = open("heron", { mood: "hunts", behind: 150 }), d = fire(s.raid, s.h.f, s.f, false, null);
    let left = 0;
    for (let i = 0; i < 8 * 120 && s.raid.darts.length; i++) { raidStep(s.raid, s.run, s.f, s.run.world, DT); if (s.raid.darts.length) expect(s.raid.darts[0]).toBe(d); if (d.spent) left++; }
    expect(d.spent).toBe(true); expect(left).toBeLessThanOrEqual(2); expect(s.raid.darts.length).toBe(0);
  });
  it("take a fifth of a whole hull, shake the cargo, and never break up at once what is whole", () => {
    for (const c of CRAFTS) for (const [hull, tough] of [[1, 1], [1, 1.5], [0.31, 1]] as const) {
      const s = open(c, { behind: 150 }); s.run.hull = hull; s.run.rules = { ...s.run.rules, tough }; s.run.harm = 0;
      fire(s.raid, s.h.f, s.f, false, null);
      for (let i = 0; i < 5 * 120 && !s.raid.events.some((e) => e.type === "hits"); i++) { s.f.x += s.f.vx * DT; s.f.z += s.f.vz * DT; raidStep(s.raid, s.run, s.f, s.run.world, DT); }
      expect(s.raid.events.some((e) => e.type === "hits"), c).toBe(true);
      expect(s.run.hull).toBeCloseTo(Math.max(0.06, hull - HIT / (tough * SPECS[c].sturdy)), 6); expect(s.run.harm).toBeCloseTo(HIT, 6);
      expect(Math.abs(s.f.rollRate)).toBeGreaterThan(1); expect(s.run.shot).toBe(false);
    }
    // What was nearly broken already breaks, and one knows by whom.
    const s = open("heron", { behind: 150 }); s.run.hull = 0.15; fire(s.raid, s.h.f, s.f, false, null);
    for (let i = 0; i < 5 * 120 && s.run.hull > 0; i++) { s.f.x += s.f.vx * DT; s.f.z += s.f.vz * DT; raidStep(s.raid, s.run, s.f, s.run.world, DT); }
    expect(s.run.shot).toBe(true); runStep(s.run, s.f, { x: 0, y: 0, beat: 0, fold: 0 }, DT); expect(s.run.end).toBe("torn");
  });
});

describe("the Shrike", () => {
  it("holds on to what stays before its nose, and its dart brings that down", () => {
    const s = open("shrike", { behind: -260, mood: "leaves" }), told: string[] = []; s.h.rests = 99; // (one that does nothing clever)
    let held = -1, time = 0;
    expect(s.raid.left).toBe(2); expect(release(s.raid, s.f)).toBe(false); expect(s.raid.left).toBe(2);
    for (; time < 60 && !s.h.done; time += DT) {
      s.f.x = s.h.f.x; s.f.y = s.h.f.y; s.f.z = s.h.f.z + 260; s.f.heading = 0; s.f.pitch = 0;
      if (s.h.mood === "leaves") { const e = s.h.f; e.heading = 0; e.vx = 0; }
      raidStep(s.raid, s.run, s.f, s.run.world, DT);
      if (held < 0 && s.raid.lock.share >= 1) { held = time; expect(s.raid.lock.on).toBe(s.h); expect(release(s.raid, s.f)).toBe(true); expect(s.raid.left).toBe(1); expect(s.raid.lock.share).toBe(0); }
      for (const e of s.raid.events) if (e.type === "releases" || e.type === "strikes" || e.type === "down") told.push(e.type);
      s.raid.events.length = 0;
      if (s.h.mood === "falls") break;
    }
    expect(held).toBeGreaterThan(1); expect(held).toBeLessThan(1.7);
    // Now it goes down by itself, turning over, and lies there.
    for (; time < 90 && !s.h.done; time += DT) { raidStep(s.raid, s.run, s.f, s.run.world, DT); for (const e of s.raid.events) if (e.type === "releases" || e.type === "strikes" || e.type === "down") told.push(e.type); s.raid.events.length = 0; }
    expect(told).toEqual(["releases", "strikes", "down"]); expect(s.h.done).toBe(true); expect(s.raid.shaken).toBe(1);
    expect(s.h.f.y - height(s.h.f.x, s.h.f.z)).toBeLessThan(3);
  });
  it("does not hold on to what is too far off, or beside its nose", () => {
    for (const o of [{ behind: -950 }, { behind: 200 }]) {
      const s = open("shrike", { ...o, mood: "leaves" });
      for (let i = 0; i < 240; i++) { s.f.x = s.h.f.x; s.f.y = s.h.f.y; s.f.z = s.h.f.z - o.behind; s.f.heading = 0; raidStep(s.raid, s.run, s.f, s.run.world, DT); }
      expect(s.raid.lock.on).toBe(null);
    }
  });
  it("is the only one with darts", () => { for (const c of CRAFTS) expect(leg(c, 1).raid.left).toBe(c === "shrike" ? 2 : 0); });
});
