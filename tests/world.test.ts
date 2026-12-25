import { atHome } from "../src/world/lands";
import { describe, expect, it } from "vitest";
import { columnsNear, windAt } from "../src/world/air";
import { height, slopeAt, WIND } from "../src/world/dunes";

const at = (n: number, from = 0, spread = 20000) => Array.from({ length: n }, (_, i) => {
  const a = Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1, b = Math.abs(Math.sin(i * 311.7 + 9.1) * 24634.6345) % 1;
  return [from + (a - 0.5) * spread, from + (b - 0.5) * spread] as const;
});

describe("the dunes", () => {
  it("are the same every time and stay within their range", () => {
    for (const [x, z] of at(4000)) {
      const h = height(x, z);
      expect(h).toBe(height(x, z));
      expect(h).toBeGreaterThan(-5);
      expect(h).toBeLessThan(480);
    }
  });

  it("stand high above deep valleys, with a giant in sight from anywhere", () => {
    // Cuts along the wind: from each valley up to the crest that follows.
    const rises: number[] = [];
    for (const [x0, z0] of at(120, 0, 60000)) {
      let low = height(x0, z0), top = low, climbing = true;
      for (let d = 10; d < 6000; d += 10) {
        const h = height(x0 + WIND.x * d, z0 + WIND.z * d);
        if (climbing) { if (h > top) top = h; else if (h < top - 30) { rises.push(top - low); climbing = false; low = h; } }
        else if (h < low) low = h; else if (h > low + 30) { climbing = true; top = h; }
      }
    }
    rises.sort((a, b) => a - b);
    expect(rises[rises.length >> 1]).toBeGreaterThan(60);
    expect(rises[rises.length >> 1]).toBeLessThan(130);
    for (const [x0, z0] of at(60, 0, 200000).filter(([x, z]) => atHome(x, z, 9000)).slice(0, 12)) {
      let top = 0;
      for (let x = -7000; x <= 7000; x += 70) for (let z = -7000; z <= 7000; z += 70) top = Math.max(top, height(x0 + x, z0 + z));
      expect(top).toBeGreaterThan(230);
    }
  });

  for (const [name, from] of [["near the start", 0], ["100 km out", 100000]] as const) {
    it("have no steps " + name, () => {
      for (const [x, z0] of at(6000, from)) {
        const z = -z0; // (far out only the diagonals of the north are dunes)
        expect(Math.abs(height(x + 0.1, z) - height(x, z))).toBeLessThan(0.2);
        expect(Math.abs(height(x, z + 0.1) - height(x, z))).toBeLessThan(0.2);
      }
    });
  }

  it("rise gently against the wind and fall steeply behind it", () => {
    const s = { x: 0, z: 0 };
    let up = 0, nUp = 0, steep = 0, steepLee = 0, over = 0, flat = 0, worst = 0;
    for (const [x, z] of at(40000)) {
      slopeAt(x, z, s);
      const along = s.x * WIND.x + s.z * WIND.z, deg = Math.atan(Math.hypot(s.x, s.z)) * 180 / Math.PI;
      if (along > 0.02) { up += deg; nUp++; }
      if (deg > 26) { steep++; if (along < 0) steepLee++; }
      if (deg > 38) over++;
      if (deg < 2) flat++;
      worst = Math.max(worst, deg);
    }
    expect(up / nUp).toBeLessThan(22);
    // Sand slides at about 34 degrees. Slip faces must come close to that, or the dunes are only hills.
    expect(steep / 40000).toBeGreaterThan(0.05);
    // (Not all of it lies in the lee: the giants, heaped up by winds from everywhere, are steep all round.)
    expect(steepLee / steep).toBeGreaterThan(0.87);
    // Where two crests run into each other a few square metres are steeper than sand can lie.
    expect(over / 40000).toBeLessThan(0.002);
    expect(worst).toBeLessThan(56);
    // And there is flat ground between the dunes.
    expect(flat / 40000).toBeGreaterThan(0.065);
  });

  it("are quick to work out", () => {
    // The best of several rounds: other work on the same machine must not count.
    let sum = 0, best = Infinity;
    for (let n = 0; n < 8; n++) {
      const t0 = performance.now();
      for (let i = 0; i < 25000; i++) sum += height((i + n * 25000) * 0.7, (i + n * 25000) * 0.3);
      best = Math.min(best, (performance.now() - t0) / 25000);
    }
    expect(sum).toBeGreaterThan(0);
    expect(best).toBeLessThan(0.003);
  });
});

describe("the air", () => {
  const out = { x: 0, y: 0, z: 0 }, s = { x: 0, z: 0 };
  /** The mean rise of the air over many moments, so that gusts cancel out. */
  const lift = (x: number, y: number, z: number) => {
    let sum = 0;
    for (let i = 0; i < 40; i++) sum += windAt(x, y, z, i * 7, out).y;
    return sum / 40;
  };

  it("rises on windward slopes, sinks behind crests, and high up it does neither", () => {
    let up = 0, n = 0, down = 0, m = 0, high = 0, k = 0;
    for (const [x, z] of at(1500)) {
      if (columnsNear(x, z, 400).length) continue;
      slopeAt(x, z, s, 16);
      const along = s.x * WIND.x + s.z * WIND.z, h = height(x, z);
      if (along > 0.15) { up += lift(x, h + 12, z); n++; }
      if (along < -0.2) { down += lift(x, h + 12, z); m++; }
      high += Math.abs(lift(x, h + 400, z)); k++;
    }
    expect(up / n).toBeGreaterThan(1.5);
    expect(down / m).toBeLessThan(-2);
    expect(high / k).toBeLessThan(0.3);
  });

  it("climbs at 4 m/s or more in the middle of a column, also 100 km out", () => {
    for (const far of [0, 100000]) {
      const cols = columnsNear(far, far, 4000);
      expect(cols.length).toBeGreaterThan(3);
      for (const c of cols) {
        const above = 150, y = height(c.x, c.z) + above;
        expect(lift(c.x + WIND.x * above * 0.16, y, c.z + WIND.z * above * 0.16)).toBeGreaterThan(4);
      }
    }
  });
});
