import { describe, expect, it } from "vitest";
import { edgeAt } from "../src/world/coast";
import { height } from "../src/world/dunes";
import { cutAt, floorAt, landAt, rimAt } from "../src/world/lands";
import { rand2 } from "../src/world/noise";
import { CHEST } from "../src/run/tide";
import { brink, deepIn, goesIn, newShore } from "../src/walk/edges";
import { newWalker, walk } from "../src/walk/walker";

/** Places on the land, some tens of metres from an edge, and the way over it. */
function* rims(land: "canyon" | "coast"): Generator<{ x: number; z: number; yaw: number }> {
  for (let k = 0; k < 6000; k++) {
    const x = (rand2(k, 1, 5) - 0.5) * (land === "canyon" ? 40000 : 60000), z = land === "canyon" ? -80000 + (rand2(k, 2, 5) - 0.5) * 30000 : 53000 + (rand2(k, 2, 5) - 0.5) * 8000, l = landAt(x, z);
    if (l.land !== land || l.share < 1) continue;
    if (land === "canyon") { const c = cutAt(x, z, 0), far = (c.off - c.wide) * c.real; if (height(x, z) < rimAt(x, z) - 12 || far > 160 || c.off - c.wide < 95) continue; yield { x, z, yaw: Math.atan2(-c.ax, c.az) }; }
    else { const e = edgeAt(x, z, 20); if (e.out > -30 || e.out < -90 || height(x, z) < 120) continue; yield { x, z, yaw: Math.atan2(e.nx, -e.nz) }; }
  }
}
const sands = { ground: height, firm: () => 0 };

describe("on foot", () => {
  it.each(["canyon", "coast"] as const)("nobody runs off a cliff: %s", (land) => {
    let n = 0;
    for (const at of rims(land)) {
      if (++n > 12) break;
      for (const aslant of [0, 0.7]) {
        const w = newWalker(at.x, at.z, at.yaw + aslant, sands), y = w.y, edge = [brink(height)]; let quick = 0, before = w.y;
        for (let i = 0; i < 60 * 45; i++) { walk(w, { x: 0, y: 1, run: true, turn: 0, tilt: 0 }, sands, edge, 1 / 60); quick = Math.max(quick, before - w.y); before = w.y; }
        expect(quick, `${land} ${at.x.toFixed(0)}, ${at.z.toFixed(0)}`).toBeLessThan(1.2); expect(w.y).toBeGreaterThan(y - 60);
      }
    }
    expect(n).toBeGreaterThan(8);
  }, 60000);
  it("the sea gets deeper with every step, and carries one off before it is far", () => {
    // From the bar of a bay straight out.
    let x = -11349, z = 0; for (z = 48000; z < 62000 && !(landAt(x, z).land === "coast" && floorAt(x, z, height(x, z)) === "sea"); z += 5);
    const s = newShore(), ground = (a: number, b: number): number => { const y = height(a, b); return y - deepIn(s, a, y, b); }; let far = 0;
    for (; far < 100; far += 0.08) { const y = ground(x, z + far); goesIn(s, x, y, z + far); if (deepIn(s, x, y, z + far) > CHEST) break; }
    expect(far).toBeGreaterThan(8); expect(far).toBeLessThan(16);
    goesIn(s, x, height(x, z - 400), z - 400); expect(s.in).toBe(false);
  });
});
