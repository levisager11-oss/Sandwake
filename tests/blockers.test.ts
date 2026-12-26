import { describe, expect, it } from "vitest";
import { createBlockers } from "../src/render/blockers";
import { height } from "../src/world/dunes";
import { islandsNear, reach, table, type Rock } from "../src/world/rocks";

/** Whether a rock really stands in the way of a ray: small steps through its true form. */
function hit(k: Rock, x: number, y: number, z: number, angle: number, slope: number): boolean {
  const dx = Math.cos(angle), dz = Math.sin(angle), mid = (k.x - x) * dx + (k.z - z) * dz, wide = k.r * k.long * 1.9 + Math.hypot(k.leanX, k.leanZ);
  if (mid + wide < 0 || Math.abs((k.x - x) * dz - (k.z - z) * dx) > wide) return false;
  for (let t = Math.max(0, mid - wide), step = Math.max(0.7, k.r / 45); t < mid + wide; t += step) {
    const u = (y + slope * t - k.foot) / (k.top - k.foot);
    if (u < 0 || u > 1) continue;
    const px = x + dx * t - k.x - k.leanX * u * u, pz = z + dz * t - k.z - k.leanZ * u * u, d = Math.hypot(px, pz);
    if (d < k.r * 0.2 || (d < wide && d < reach(k, Math.atan2(pz, px), u))) return true;
  }
  return false;
}
const near = (kind: string) => islandsNear(0, 0, 14000).filter((i) => i.kind === kind).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));

describe("the shadows of rocks", () => {
  it("lie where rays through the rock's true form say, for cliffs, needles and tables", () => {
    for (const [name, rocks] of [["cliff", near("cliff")[0].rocks], ["cliff", near("cliff")[2].rocks], ["needles", near("needles")[0].rocks.filter((k) => k.kind === "needle")], ["table", [table(300, 200)]]] as const) {
      const b = createBlockers(), k = rocks[0];
      b.follow(k.x, k.z, name === "table" ? rocks : [], true);
      const others = islandsNear(k.x, k.z, 9000).flatMap((i) => i.rocks).concat(name === "table" ? rocks : []);
      let n = 0, wrong = 0, dark = 0;
      for (const [angle, slope] of [[3.4, 0.14], [3.5, 0.35], [0.6, 0.3]]) for (let i = 0; i < 260; i++) {
        // Points in the strip behind the first rock, seen from the light, and a little beside it.
        const tall = k.top - k.foot, away = k.r * 0.8 + (i * 0.618 % 1) * tall / slope * 1.15, side = ((i * 0.7549 % 1) - 0.5) * 2.4 * k.r;
        const x = k.x - Math.cos(angle) * away - Math.sin(angle) * side, z = k.z - Math.sin(angle) * away + Math.cos(angle) * side, y = height(x, z) + 1;
        if (others.some((o) => Math.hypot(x - o.x, z - o.z) < reach(o, Math.atan2(z - o.z, x - o.x), 0) + 4)) continue;
        const real = others.some((o) => hit(o, x, y, z, angle, slope)), told = b.light(x, y, z, angle, slope, 0.0047) < 0.5;
        n++; if (real) dark++; if (real !== told) wrong++;
      }
      expect(dark / n).toBeGreaterThan(0.2);
      // (Needles are so slim that half a metre along their outline is a twentieth of the strip, and some stand on a low worn stump.)
      expect(wrong / n).toBeLessThan(name === "needles" ? 0.09 : 0.04);
      b.dispose();
    }
  }, 60000);

  it("take up new islands a little at a time, tell when they are ready, and rest in between", () => {
    const b = createBlockers();
    expect(b.follow(0, 0, [], true)).toBe(true);
    const first = b.groups.value;
    expect(first).toBeGreaterThan(0);
    let ready = 0;
    for (let i = 0; i < 400; i++) if (b.follow(0, 0, [], false)) ready++;
    // (Everything at once if somebody has asked for all these islands before.)
    expect(ready).toBeLessThanOrEqual(1);
    expect(b.groups.value).toBeGreaterThanOrEqual(first);
    expect(b.groups.value).toBeGreaterThan(20);
    const goal = [table(500, 500)];
    ready = 0;
    for (let i = 0; i < 20; i++) if (b.follow(0, 0, [...goal], false)) ready++;
    expect(ready).toBe(1);
    b.dispose();
  });

  it("have room for all rocks in reach, wherever one flies", () => {
    for (const [x, z] of [[0, 0], [30000, -20000], [-130000, 5000], [100000, -100000]]) {
      const b = createBlockers();
      for (let i = 0; i < 400 && !(b.follow(x, z, [], i === 0) && i > 0); i++);
      b.turn(0, 1);
      const data = b.tables[0].image.data as Float32Array;
      let rocks = 0;
      for (let g = 0; g < b.groups.value; g++) rocks = Math.max(rocks, data[(64 + g) * 4 + 1]);
      expect(rocks).toBeGreaterThan(2);
      expect(rocks).toBeLessThan(400);
      expect(b.groups.value).toBeLessThan(64);
      b.dispose();
    }
  });
});
