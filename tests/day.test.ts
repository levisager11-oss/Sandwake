import { describe, expect, it } from "vitest";
import { FIRST } from "../src/flight/spec";
import { dayOf, idOf, today, TRIES, triesLeft, untilNext } from "../src/run/day";
import { firstWay } from "../src/run/journey";
import { height } from "../src/world/dunes";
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
});
