import { describe, expect, it } from "vitest";
import { HALL } from "../src/inside/dunes/hall";
import { newGust, stepGust } from "../src/inside/gust";
import { dunesHouse } from "../src/inside/dunes/house";
import { newLife } from "../src/inside/life";
import { trickles } from "../src/render/inside/trickle";

const DT = 1 / 30;
describe("a storm over the roof", () => {
  it("comes after a while, swells, passes, and does not come again soon", () => {
    let s = 7; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647, g = newGust(dice); let t = 0, most = 0, jump = 0, last = 0, came = -1, went = -1, again = -1;
    for (; t < 700; t += DT) { stepGust(g, DT, dice); jump = Math.max(jump, Math.abs(g.over - last)); last = g.over; most = Math.max(most, g.over); if (g.over > 0 && came < 0) came = t; if (came >= 0 && g.over === 0 && went < 0 && t > came + 5) went = t; if (went >= 0 && g.over > 0 && again < 0) again = t; }
    expect(came).toBeGreaterThan(90); expect(came).toBeLessThan(210); expect(went - came).toBeGreaterThan(55); expect(went - came).toBeLessThan(90); expect(most).toBe(1); expect(jump).toBeLessThan(0.01); expect(again - went).toBeGreaterThan(250);
  });
  it("sand falls onto the open floor: not into the well, not onto the gallery", () => { const all = trickles(); expect(all).toHaveLength(6); expect(new Set(all.map((p) => p.map((v) => v.toFixed(2)).join())).size).toBe(6); for (const [x, y, z] of all) { const r = Math.hypot(x, z); expect(r).toBeGreaterThan(HALL.rim + 0.4); expect(r).toBeLessThan(HALL.front - 0.4); expect(y).toBeGreaterThan(12); } });
  it("people look up, one of them says something, and then they go on", () => {
    const life = newLife(dunesHouse(0), 17, 11), guest = { x: 0, y: 0, z: 10, yaw: 0, pace: 0 }; for (let t = 0; t < 30; t += DT) life.step(DT, guest); const before = life.people.filter((p) => p?.looks && p.looks[1] > p.y + 5).length; expect(before).toBe(0);
    const up = new Set<number>(); let hushed = 0; for (let t = 0; t < 12; t += DT) { life.over = Math.min(1, t / 6); life.step(DT, guest); hushed += life.said.filter((q) => q.mood === "hushes").length; life.people.forEach((p, i) => { if (p?.looks && p.looks[1] > p.y + 5) up.add(i); }); }
    expect(up.size).toBeGreaterThan(7); expect(hushed).toBe(1); expect(life.people.some((p) => p?.looks && p.looks[1] > p.y + 5)).toBe(false);
  });
});
