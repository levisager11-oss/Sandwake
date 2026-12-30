import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { FIRST } from "../src/inside/trail";
import { isStuck, letOut, stuckFor, under } from "../src/run/pier";
import { havensNear } from "../src/world/havens";
import { RING } from "../src/world/lighthouse";
import { nearestStone } from "../src/world/places";

const quays = [[0, 0], [9000, 4000], [-9000, 6000], [4000, -9000]].flatMap(([x, z]) => havensNear(FIRST.coast.x + x, FIRST.coast.z + z, 9000)).filter((h, i, all) => h.land === "coast" && all.indexOf(h) === i);
describe("under the quay of a lighthouse", () => {
  it("whoever comes to rest in there is let out into free air; whoever shoots through, or stands on top, is not", () => {
    expect(quays.length).toBeGreaterThan(2);
    for (const h of quays) {
      const f = createFlight(SPECS.heron, { x: h.x + 9, z: h.z - 12, y: h.table.top - 14, heading: 1, speed: 3 }); expect(under(f, h)).toBe(true); let since = 0, n = 0; while (!isStuck(since) && n < 600) { since = stuckFor(since, f, h, 1 / 60); n++; } expect(n / 60).toBeLessThan(3);
      f.vx = 24; expect(stuckFor(1, f, h, 1 / 60)).toBe(0); f.vx = 0; f.y = h.table.top + f.spec.stand; expect(stuckFor(1, f, h, 1 / 60)).toBe(0);
      const o = letOut(h); expect(Math.hypot(o.x - h.x, o.z - h.z)).toBeGreaterThan(RING + 30); for (let d = 0; d < 200; d += 10) expect(nearestStone(o.x + Math.sin(o.heading) * d, o.y, o.z - Math.cos(o.heading) * d, { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, [h.table]).d, h.name + " " + d).toBeGreaterThan(12);
    }
  });
});
