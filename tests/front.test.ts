import { describe, expect, it } from "vitest";
import { height } from "../src/world/dunes";
import { frontAt } from "../src/world/front";
import { havensNear } from "../src/world/havens";
import { crackAt, depthOf, landAt } from "../src/world/lands";
import { newWalker, walk } from "../src/walk/walker";
import { AWAY } from "../src/run/day";

/** Where one comes to the lava on the way out from the middle: one place for every 100 m of the border. */
const feet = Array.from({ length: 320 }, (_, k) => { const z = -16000 + k * 100; let x = 48000; while (frontAt(x, z, depthOf("black", x, z)).far < 0) x += 2; return { x, z, sand: frontAt(x, z, depthOf("black", x, z)).sand }; });
/** Straight up from there: how much higher the lava alone makes the ground, and how steep the whole of it is at most. */
const climb = feet.map(({ x, z, sand }) => {
  const e = 1, at = (a: number, b: number): number => frontAt(a, b, depthOf("black", a, b)).far, gx = at(x + e, z) - at(x - e, z), gz = at(x, z + e) - at(x, z - e), g = Math.hypot(gx, gz) || 1; let high = 0, steep = 0;
  for (let d = -4; d < 110; d += 1) { const a = x + gx / g * d, b = z + gz / g * d; high = Math.max(high, frontAt(a, b, depthOf("black", a, b)).high); steep = Math.max(steep, height(a + gx / g, b + gz / g) - height(a, b)); }
  return { x, z, sand, high, steep, gx: gx / g, gz: gz / g };
});

describe("the front of the lava", () => {
  it("is as high as a house, steep where it lies bare, and a ramp where sand has blown up it", () => {
    const bare = climb.filter((c) => c.sand < 0.1), ramps = climb.filter((c) => c.sand > 0.8);
    expect(bare.length).toBeGreaterThan(100); expect(ramps.length).toBeGreaterThan(30);
    const mean = (l: typeof climb, k: "high" | "steep"): number => l.reduce((s, c) => s + c[k], 0) / l.length;
    expect(mean(bare, "high")).toBeGreaterThan(7); expect(Math.max(...climb.map((c) => c.high))).toBeLessThan(16); expect(mean(bare, "steep")).toBeGreaterThan(0.8); expect(mean(ramps, "steep")).toBeLessThan(mean(bare, "steep") * 0.62);
  });
  it("has no step, and is gone where the land is whole", () => {
    const own = (x: number, z: number): number => frontAt(x, z, depthOf("black", x, z)).high; let worst = 0; for (const { x, z, gx, gz } of climb) for (let d = -10; d < 200; d += 0.5) worst = Math.max(worst, Math.abs(own(x + gx * (d + 0.1), z + gz * (d + 0.1)) - own(x + gx * d, z + gz * d)));
    expect(worst).toBeLessThan(0.3);
    for (let k = 0; k < 300; k++) { const x = 47000 + k * 40, z = k * 13, l = { ...landAt(x, z) }; if (l.share >= 1 || l.land !== "black" || l.depth < 500) expect(frontAt(x, z, l.depth).high).toBe(0); }
  });
  it("nothing glows where there is still sand", () => { let hot = 0; for (const { x, z } of feet) for (let d = -300; d < 200; d += 20) hot = Math.max(hot, crackAt(x + d, z).hot); expect(hot).toBe(0); });
  it("no haven and no start of a daily run lies anywhere near it", () => {
    for (const h of havensNear(72000, 0, 30000)) if (h.land === "black") expect(depthOf("black", h.x, h.z), h.name).toBeGreaterThan(2600);
    for (const [land, x, z] of AWAY) if (land === "black") expect(depthOf("black", x, z)).toBeGreaterThan(4000);
  });
  it("somebody on foot gets up it somewhere: never far to a place where one can", () => {
    // Whoever walks straight at it from the sand is up there after a while, or is not.
    const ups = climb.filter((_, k) => k % 2 === 0).map(({ x, z, gx, gz }) => { const w = newWalker(x - gx * 12, z - gz * 12, Math.atan2(gx, -gz), { ground: height }); for (let i = 0; i < 30 * 70; i++) walk(w, { x: 0, y: 1, run: true, turn: 0, tilt: 0 }, { ground: height }, [], 1 / 30); return frontAt(w.x, w.z, depthOf("black", w.x, w.z)).far > 60; });
    expect(ups.filter(Boolean).length / ups.length).toBeGreaterThan(0.25); let gap = 0, longest = 0; for (const u of ups) { gap = u ? 0 : gap + 200; longest = Math.max(longest, gap); }
    expect(longest).toBeLessThan(2600);
  });
});
