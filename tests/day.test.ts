import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { FIRST, SPECS } from "../src/flight/spec";
import { AWAY, dayOf, idOf, LANDS_FROM, today, TRIES, triesLeft, untilNext } from "../src/run/day";
import { firstWay } from "../src/run/journey";
import { newRun, runStep } from "../src/run/run";
import { height } from "../src/world/dunes";
import { heatAt } from "../src/world/embers";
import { landAt, LANDS } from "../src/world/lands";
import { nearestStone } from "../src/world/places";
import { nearest, type Near } from "../src/world/rocks";

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, days = Array.from({ length: 48 }, (_, i) => idOf(new Date(Date.UTC(2026, 11, 25 + i, 13))));

describe("the daily run", () => {
  it("is the same for everybody on a day, and another one the next", () => {
    expect(dayOf("2026-12-25")).toEqual(dayOf("2026-12-25"));
    const all = days.map(dayOf); expect(new Set(all.map((d) => d.x + "," + d.z)).size).toBeGreaterThan(44); expect(new Set(all.map((d) => d.seed)).size).toBe(48);
  });
  it("changes at midnight in Greenwich, wherever one is", () => {
    expect(idOf(new Date("2026-12-25T00:30:00+02:00"))).toBe("2026-12-24"); expect(idOf(new Date("2026-12-24T23:59:59Z"))).toBe("2026-12-24"); expect(idOf(new Date("2026-12-25T00:00:00Z"))).toBe("2026-12-25");
    expect(untilNext(new Date("2026-12-24T23:59:00Z"))).toBe(60);
  });
  it("lets the four aircraft take turns, never one on two days in a row", () => {
    const all = days.map((d) => dayOf(d).craft); all.forEach((c, i) => { if (i) expect(c, days[i]).not.toBe(all[i - 1]); });
    for (const c of FIRST) expect(all.filter((o) => o === c).length).toBe(12);
    // As version 1.0 dealt them out, from Christmas 2026 on: whatever is built later, nobody's day may change.
    expect(all.slice(0, 24).map((c) => c[0]).join("")).toBe("slhslsshslshlhsslshshlss");
  });
  it("begins in free air, some eight kilometres before a haven that lies ahead", () => {
    for (const id of days) {
      const d = dayOf(id), y = height(d.x, d.z) + 45, w = firstWay(d.x, d.z, d.heading)!;
      expect(nearest(d.x, y, d.z, near).d, id).toBeGreaterThan(100); expect(w.far, id).toBeGreaterThan(6000); expect(w.far, id).toBeLessThan(11000);
      expect(Math.abs(Math.atan2(Math.sin(Math.atan2(w.to.x - d.x, -(w.to.z - d.z)) - d.heading), Math.cos(Math.atan2(w.to.x - d.x, -(w.to.z - d.z)) - d.heading))), id).toBeLessThan(0.7);
    }
  }, 60000);
  it("gives three tries a day", () => {
    const t = today({ id: "2026-12-24", used: 3, best: 900 }, "2026-12-25"); expect(t).toEqual({ id: "2026-12-25", used: 0, best: 0 }); expect(triesLeft(t)).toBe(TRIES);
    expect(triesLeft({ ...t, used: 5 })).toBe(0);
  });
  it("begins in one of the other lands now and then, but only after 1.1 is out", () => {
    const year = Array.from({ length: 365 }, (_, i) => dayOf(idOf(new Date(Date.UTC(2027, 0, 2 + i, 12))))), land = (d: { x: number; z: number }): string => landAt(d.x, d.z).land ?? "home", all = year.map(land);
    for (let i = 0; i < 8; i++) { const d = dayOf(idOf(new Date(Date.UTC(2026, 11, 25 + i, 12)))); expect(d.id < LANDS_FROM).toBe(true); expect(land(d), d.id).toBe("home"); }
    for (const l of LANDS) expect(all.filter((o) => o === l).length, l).toBeGreaterThan(15);
    const away = all.filter((o) => o !== "home").length; expect(away).toBeGreaterThan(95); expect(away).toBeLessThan(150);
  }, 60000);
  it("has good places for that in each land: over its own ground, with free air and a haven of that land ahead", () => {
    for (const l of LANDS) expect(AWAY.filter((a) => a[0] === l).length).toBeGreaterThanOrEqual(5);
    for (const [l, x, z, heading] of AWAY) {
      const name = l + " " + x + " " + z, here = { ...landAt(x, z) }, y = height(x, z) + 45, w = firstWay(x, z, heading)!;
      expect(here.land, name).toBe(l); expect(here.share, name).toBe(1); expect(nearest(x, y, z, near).d, name).toBeGreaterThan(90); expect(nearest(x + Math.sin(heading) * 160, y, z - Math.cos(heading) * 160, near).d, name).toBeGreaterThan(60);
      expect(w.to.land, name).toBe(l); expect(w.far, name).toBeGreaterThan(7000); expect(w.far, name).toBeLessThan(9500); if (l === "black") expect(heatAt(x, z, 45), name).toBe(0);
    }
  }, 60000);
  it("lets everybody fly for a while there before anything stands in the way: walls and cliffs count as well", () => {
    const told: string[] = [];
    for (const [l, x, z, heading] of AWAY) {
      const y = height(x, z) + 45, way = firstWay(x, z, heading)!; let room = Infinity;
      for (let d = 0; d <= 200; d += 10) { const px = x + Math.sin(heading) * d, pz = z - Math.cos(heading) * d; room = Math.min(room, y - height(px, pz), nearestStone(px, y, pz, near).d); }
      // (Hands almost off, as somebody does who still has to look where they are.)
      const hurt = FIRST.filter((c) => { const s = SPECS[c], f = createFlight(s, { x, z, y: y + s.stand, heading, speed: 40 }), run = newRun(f, heading, 1, undefined, null, 1, way.to.table); for (let i = 0; i < 5 * 120 && !run.end; i++) { runStep(run, f, { x: 0, y: 0.1, beat: 1, fold: 0 }, 1 / 120); f.events.length = 0; } return run.end !== null || run.hull < 1; });
      if (room < 8 || hurt.length) told.push(`${l} ${x} ${z}: ${room.toFixed(0)} m to rock or ground on the first 200 m, hurt within five seconds: ${hurt.join(" ") || "none"}`);
    }
    expect(told).toEqual([]);
  }, 60000);
});
