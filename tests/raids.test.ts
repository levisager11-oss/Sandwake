// Raiders that are after a whole group: whole games, and only a bad net between them.
import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight } from "../src/flight/flight";
import { guide } from "../src/flight/guide";
import { SPECS, type Craft } from "../src/flight/spec";
import { trapStep } from "../src/run/flares";
import { down, type Hunter } from "../src/run/hunt";
import { raidersOn } from "../src/run/raiders";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { beside, cruise, raidGames, type Game, type Pilot } from "./raidgames";

const BAD = { delay: 110, jitter: 60, loss: 0.08 }, HAVENS = havensNear(0, 0, 32000);
/** A leg on which so many of them wait. */
function games(crafts: Craft[], two: number, k: number, pilots: (Pilot | undefined)[] = [], leg = 5): ReturnType<typeof raidGames> {
  let seed = 900 + k * 41; while (raidersOn(seed, leg, false, crafts.length) !== two) seed++;
  const h = HAVENS[k % HAVENS.length]; return raidGames({ crafts, seed, leg, start: { x: h.x, z: h.z, heading: k * 1.7 }, net: BAD, pilots });
}
type Games = ReturnType<typeof raidGames>;
/** Longer than one that is gone is told of (s). */
const GONE_AFTER = 4;
const AWAKE = ["comes", "hunts", "aims"], after = (g: Games, i = 0): string => g.all.find((x) => x.open)!.crew.shared.prey[i] ?? "", there = (g: Games): boolean => g.all.every((x) => !x.open || x.convoy.doing === "arrived" || x.convoy.doing === "lost" || x.convoy.doing === "down");
/** Until one of them is after somebody (or somebody in particular). */
const hunted = (g: Games, who = "", mood = AWAKE): void => { g.run(260, () => mood.includes(g.raider(g.all.find((x) => x.open)!, 0).mood) && (who ? after(g) === who : !!after(g))); expect(who ? after(g) : after(g).slice(0, 1)).toBe(who || "p"); };

/** How far apart the games have the same raider, and how much it jerks in any of them, picture after picture. */
function watch(g: Games): { each(): void; far(share: number): number; jerk(): number; seen(): number } {
  const off: number[] = [], before = new Map<string, { x: number; y: number; z: number; vx: number; vy: number; vz: number }>(); let jerk = 0;
  return {
    each() {
      const all = g.all.filter((x) => x.open && x.convoy.on && x.course.raid);
      for (let i = 0; i < (all[0]?.course.raid!.raiders.length ?? 0); i++) {
        const rs = all.map((x) => [x, g.raider(x, i)] as const), lead = rs.find(([, r]) => !r.told)?.[1]; if (!lead) continue;
        // (From three kilometres on nobody can see it.)
        for (const [x, r] of rs) { if (r !== lead && !r.done && Math.min(...rs.map(([, q]) => q.far)) < 3000) off.push(Math.hypot(r.f.x - lead.f.x, r.f.y - lead.f.y, r.f.z - lead.f.z)); const key = x.me + i, o = before.get(key), { f } = r; if (o && !r.done && r.far < 1500) jerk = Math.max(jerk, Math.hypot(f.x - o.x - (f.vx + o.vx) / 120, f.y - o.y - (f.vy + o.vy) / 120, f.z - o.z - (f.vz + o.vz) / 120)); if (r.done || !r.woken) before.delete(key); else before.set(key, { x: f.x, y: f.y, z: f.z, vx: f.vx, vy: f.vy, vz: f.vz }); }
      }
    },
    far(share) { off.sort((a, b) => a - b); return off[Math.floor(off.length * share)]; }, jerk: () => jerk, seen: () => off.length,
  };
}

describe("raiders after a group", () => {
  it("two friends see the same raider at the same place, without a jerk, whoever it is after", () => {
    const g = games(["heron", "swift"], 1, 2, [undefined, beside(40, 10, 3)]), w = watch(g), by = new Set<string>(); g.run(330, () => { w.each(); if (AWAKE.includes(g.raider(g.all[0], 0).mood)) by.add(after(g)); return there(g); });
    expect(w.seen()).toBeGreaterThan(3000); expect(w.far(0.5)).toBeLessThan(2); expect(w.far(0.95)).toBeLessThan(3); expect(w.jerk()).toBeLessThan(0.75); expect(by.size).toBeGreaterThan(0);
    for (const x of g.all) expect(x.longest).toBeLessThan(4000);
  }, 120000);
  it("four friends and two raiders: the same in all four games, and each is after one of them at a time", () => {
    const g = games(["heron", "swift", "lammer", "shrike"], 2, 3, [undefined, beside(44, 16, 2), beside(-46, 24, 6), beside(4, -60, 10)]), w = watch(g); let both = 0, wrong = 0, many = 0; const meant = g.all.map(() => new Set<object>());
    g.run(330, () => {
      w.each(); for (const [k, x] of g.all.entries()) { expect(x.course.raid!.raiders.length).toBe(2); for (const d of x.course.raid!.darts) if (!d.told && !d.mine) meant[k].add(d); }
      for (const i of [0, 1]) { const own = g.all.filter((x) => !g.raider(x, i).told); if (own.length > 1) both++; if (own.length === 1 && AWAKE.includes(g.raider(own[0], i).mood)) { many++; if (own[0].me !== after(g, i)) wrong++; } }
      return there(g);
    });
    expect(w.seen()).toBeGreaterThan(9000); expect(w.far(0.95)).toBeLessThan(3); expect(w.jerk()).toBeLessThan(0.75);
    // Only for the blink of an eye, while one hands it to the other, do two games move the same one.
    expect(many).toBeGreaterThan(1500); expect(both / many).toBeLessThan(0.05); expect(wrong / many).toBeLessThan(0.05);
    // Alone there would be one raider here, with three darts: nobody gets more than that, though all of them get some between them.
    expect(raidersOn(g.all[0].crew.shared.seed, 5)).toBe(1); for (const m of meant) expect(m.size).toBeLessThanOrEqual(3); expect(meant.reduce((n, m) => n + m.size, 0)).toBeGreaterThan(3);
    // Whoever is hit has been hit in their own game, and all the others have seen it.
    const hits = g.all.map((x) => x.told.filter((e) => e.type === "hits").length), struck = g.all.map((x) => x.told.filter((e) => e.type === "struck").length), sum = hits.reduce((a, b) => a + b, 0); expect(struck).toEqual(hits.map((n) => sum - n));
  }, 120000);
  it("whoever flies high draws it off, whoever keeps low slips by", () => {
    let high = 0, low = 0;
    for (const k of [2, 5]) { const g = games(["heron", "swift"], 1, k, [(x) => cruise(x, 170), (x) => cruise(x, 24)]); g.run(330, () => { const r = g.raider(g.all[0], 0); if (AWAKE.includes(r.mood)) after(g) === "p0" ? high++ : low++; return there(g); }); }
    expect(high).toBeGreaterThan(1500); expect(low).toBeLessThan(high * 0.12);
  }, 120000);

  it("a Shrike brings down the one that is after a friend: once, in all games, and it counts for whoever was hunted", () => {
    const c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; let locked = 0;
    /** After the raider that hunts the other one, from behind, and lets go as soon as it is held and near enough. */
    const chase: Pilot = (x) => { const r = x.course.raid!.raiders[0], { f } = x; if (!AWAKE.includes(r.mood) || r.far > 1500) return cruise(x, 150); const to = Math.hypot(r.f.x - f.x, r.f.z - f.z), s = to / 130; guide(f, c, f.above - 40, Math.atan2(r.f.x + r.f.vx * s - f.x, -(r.f.z + r.f.vz * s - f.z)), Math.atan2(r.f.y - f.y, Math.max(30, to)), 74); if (x.course.raid!.lock.share >= 1 && r.told && r.far < 260) { locked++; x.course.release(); } return c; };
    // (Not every dart hits, and not every raider comes near enough: on some two legs in five it works, so there are several.)
    let g!: Games, shaken = [0, 0, 0]; const falls = new Map<string, number>();
    for (const k of [6, 7, 15, 3, 4, 10, 2, 12]) {
      g = games(["heron", "shrike", "swift"], 1, k, [(x) => cruise(x, 190), chase, (x) => cruise(x, 40)]);
      g.run(330, () => { if (g.all.some((x) => !x.course.raid) || g.all.every((x) => g.raider(x, 0).done)) return true; if (!falls.size) shaken = g.all.map((x) => x.course.raid!.shaken); for (const x of g.all) if (g.raider(x, 0).mood === "falls" && !falls.has(x.me)) falls.set(x.me, g.t); return falls.size === 3; });
      if (falls.size) break;
    }
    const [a, b, s] = g.all;
    expect(locked).toBeGreaterThan(0); expect(falls.size).toBe(3); expect(Math.max(...falls.values()) - Math.min(...falls.values())).toBeLessThan(0.6); const by = after(g); g.run(25, () => g.all.every((x) => g.raider(x, 0).done));
    const times = (x: Game, type: string): number => x.told.filter((e) => e.type === type).length;
    expect(times(b, "strikes")).toBe(1); for (const x of [a, s]) expect(times(x, "strikes")).toBe(0);
    // It lies in the sand at the same place for all.
    for (const x of g.all) { const r = g.raider(x, 0); expect(r.done).toBe(true); expect(r.mood).toBe("falls"); expect(times(x, "down")).toBe(1); expect(r.f.y - height(r.f.x, r.f.z)).toBeLessThan(3); expect(Math.hypot(r.f.x - g.raider(b, 0).f.x, r.f.z - g.raider(b, 0).f.z)).toBeLessThan(6); }
    expect(g.all.map((x) => x.course.raid!.shaken)).toEqual(g.all.map((x, i) => shaken[i] + (x.me === by ? 1 : 0))); expect(b.course.raid!.left).toBeLessThan(2);
    // And it never held on to a friend: there is nothing to hold on to but raiders.
    expect(b.course.raid!.raiders.includes(b.course.raid!.lock.on!) || b.course.raid!.lock.on === null).toBe(true);
  }, 120000);

  it("the keeper leaves in the middle of a hunt: it goes on as if nothing were", () => {
    const g = games(["swift", "heron", "heron"], 1, 4, [(x) => cruise(x, 30), (x) => cruise(x, 170), beside(-200, -260, 30)]), [a, b, c] = g.all; hunted(g, "p1", ["hunts"]); const w = watch(g); g.run(1, w.each);
    expect(b.crew.keeper).toBe("p0"); a.crew.close(); const { mood } = g.raider(b, 0); expect(AWAKE).toContain(mood); let moved = 0, n = 0; g.run(6, () => { w.each(); n++; if (!g.raider(b, 0).told) moved++; });
    expect(b.crew.keeper).toBe("p1"); expect(moved).toBeGreaterThan(n * 0.8); expect(w.far(0.95)).toBeLessThan(3); expect(w.jerk()).toBeLessThan(0.75); expect(c.crew.shared.prey.length).toBe(1);
  }, 120000);
  it("the keeper is the one it is after, and their phone goes dark: somebody else has it, or it turns away, and it never stands still", () => {
    const g = games(["heron", "heron"], 1, 6, [(x) => cruise(x, 170), beside(60, -120, 10)]), [a, b] = g.all; hunted(g, "p0", ["hunts"]); g.run(1); a.open = false; const r = g.raider(b, 0); let { x, z } = r.f, way = 0, still = 0;
    g.run(5, () => { const by = Math.hypot(r.f.x - x, r.f.z - z); way += by; if (by < 0.2) still++; ({ x, z } = r.f); }); expect(still).toBe(0); expect(way).toBeGreaterThan(150); expect(b.crew.keeper).toBe("p1"); expect(r.told).toBe(false); expect(["p1", ""]).toContain(after(g) === "p0" ? "p0" : b.crew.shared.prey[0]);
    // Back again, the other game is not contradicted.
    a.open = true; const w = watch(g); g.run(2); g.run(6, w.each); if (w.seen()) expect(w.far(0.95)).toBeLessThan(3); expect(g.all.filter((q) => !g.raider(q, 0).told).length).toBe(1);
  }, 120000);

  it("the one it is after goes down: nobody shoots at them there, not beside their flare either; the next one is hunted, or it turns away", () => {
    let dives = false; const dive: Pilot = (x) => dives ? { x: 0.3, y: -1, beat: 0, fold: 1 } : cruise(x, 170);
    const g = games(["heron", "swift"], 1, 8, [dive, beside(50, -140, 10)]), [a, b] = g.all; hunted(g, "p0", ["hunts"]); dives = true; g.run(40, () => a.convoy.doing === "down"); expect(a.convoy.doing).toBe("down"); g.run(1); a.convoy.light(); const fired = a.told.length; expect(after(g)).not.toBe("p0");
    let mine = 0; g.run(20, () => { if (after(g) === "p0") mine++; const r = g.raider(a, 0); if (!r.told && AWAKE.includes(r.mood)) mine++; }); expect(mine).toBe(0); expect(a.told.slice(fired).filter((e) => e.type === "hits" || e.type === "passes")).toEqual([]);
    expect(b.course.run.hull).toBeGreaterThan(0); expect(["p1", ""]).toContain(after(g)); expect(a.course.raid!.shaken).toBe(0);
  }, 120000);
  it("the one it is after is swallowed by the whale, the keeper at that: it looks for somebody else or turns away, and stands still in nobody's game", () => {
    for (const k of [6, 8]) {
      const g = games(["heron", "swift"], 1, k, [(x) => cruise(x, 170), beside(60, -120, 10)]), [a, b] = g.all; hunted(g, "p0", ["hunts"]); expect(a.crew.keeper).toBe("p0"); a.eaten = true; g.run(1.5); expect(b.crew.people.get("p0")!.facts.eaten).toBe(true); expect(after(g)).not.toBe("p0");
      const r = g.raider(b, 0); let { x, z } = r.f, still = 0, mine = 0; g.run(14, () => { if (!r.done && Math.hypot(r.f.x - x, r.f.z - z) < 0.2) still++; ({ x, z } = r.f); if (after(g) === "p0") mine++; }); expect(still).toBe(0); expect(mine).toBe(0); expect(a.told.filter((e) => e.type === "hits")).toEqual([]);
    }
  }, 120000);
  it("those who have lain in wait come out of the sun in both games, and if one falls it falls in both, and does not hang in the air for whoever only hears of it", () => {
    const g = games(["heron", "swift"], 1, 6, [(x) => cruise(x, 120), beside(60, -120, 10)]), [a, b] = g.all; g.run(1); const at = { x: a.f.x + Math.sin(a.f.heading) * 900, z: a.f.z - Math.cos(a.f.heading) * 900 }, traps = g.all.map((x) => x.course.snare(at)); g.run(2); for (const x of g.all) expect(x.course.raid!.raiders.map((r) => r.done)).toEqual([true, true]);
    const low = (x: Game): void => { Object.assign(x.f, { x: at.x + 40, z: at.z, y: height(at.x + 40, at.z) + 25, above: 23 }); }; low(a); low(b); g.run(1.2, () => { g.all.forEach((x, i) => trapStep(traps[i], x.course.raid!, x.f, null, { x: 0.6, y: 0.5, z: 0.6 }, 1 / 60)); });
    for (const x of g.all) expect(x.course.raid!.raiders.some((r) => !r.done), x.me).toBe(true); const own = g.all.find((x) => !g.raider(x, 0).told)!, other = g.all.find((x) => x !== own)!; expect(g.raider(other, 0).told).toBe(true); g.run(GONE_AFTER); { const r = g.raider(own, 0); r.mood = "falls"; down(own.course.raid!, r); } g.run(6); // (Straight into a dune.)
    expect(g.raider(own, 0).done).toBe(true); expect(g.raider(other, 0).done).toBe(true);
  }, 120000);
  it("somebody on a second seat is not hunted, but whoever carries them; and they feel what the pilot feels", () => {
    const g = games(["heron", "swift"], 1, 9, [(x) => cruise(x, 150), () => ({ x: 0.2, y: -1, beat: 0, fold: 1 })]), [a, b] = g.all; g.run(60, () => b.convoy.doing === "down"); expect(b.convoy.doing).toBe("down");
    a.f = createFlight(SPECS.heron, { x: b.f.x + 5, z: b.f.z, y: height(b.f.x + 5, b.f.z) + SPECS.heron.stand, heading: 0, speed: 0 }); a.f.onSand = true; a.f.rest = 1; g.pilots[0] = () => ({ x: 0, y: 0, beat: 0, fold: 0 }); g.run(1.5); b.convoy.ride("p0"); g.run(1); expect(b.convoy.doing).toBe("rides");
    a.f = createFlight(SPECS.heron, { x: a.f.x, z: a.f.z, y: a.f.y + 90, heading: a.f.heading, speed: 45 }); g.pilots[0] = (x) => cruise(x, 150); let near = 0; g.run(330, () => { expect(after(g)).not.toBe("p1"); const r = g.raider(b, 0); if (AWAKE.includes(r.mood) && !r.other) near++; return there(g) || a.convoy.doing === "arrived"; });
    expect(near).toBeGreaterThan(600); expect(b.course.run.hull).toBe(1); expect(b.course.raid!.left).toBe(0);
  }, 120000);
  it("near a haven nobody is hunted any more, and whoever has brought one as far as that has shaken it off", () => {
    const g = games(["heron"], 1, 10, [(x) => cruise(x, 170)]), [a] = g.all; hunted(g, "p0", ["hunts"]); const { goal } = a.course.run, h = g.raider(a, 0) as Hunter, dx = goal.x + 1100 - a.f.x, dz = goal.z - a.f.z;
    // (Both a good way on, towards the haven.)
    for (const f of [a.f, h.f, h.last]) { f.x += dx; f.z += dz; f.y = height(f.x, f.z) + 190; } a.f.heading = -Math.PI / 2; a.f.vx = -45; a.f.vz = 0; h.x += dx; h.z += dz; h.since = 0; g.run(8, () => h.mood === "leaves"); expect(h.mood).toBe("leaves"); expect(after(g)).toBe(""); expect(a.course.raid!.shaken).toBe(1);
  }, 120000);
});
