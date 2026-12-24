import { describe, expect, it } from "vitest";
import type { Controls, World } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step } from "../src/flight/flight";
import { HERON } from "../src/flight/spec";
import { newPose, poseWings } from "../src/flight/wings";
import { windAt } from "../src/world/air";
import { height } from "../src/world/dunes";
import { islandsNear, nearest, type Near } from "../src/world/rocks";

const world: World = { ground: height, wind: windAt };

describe("flying by itself behind the title", () => {
  it("stays up, low and unhurried, for ten minutes from anywhere", () => {
    for (const [x, z] of [[260, 1240], [-9000, 4000], [120000, -80000]]) {
      const f = createFlight(HERON, { x, z, y: height(x, z) + 36, heading: 0.9, speed: 40 }), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
      let low = Infinity, high = 0, seized = false;
      for (let i = 0; i < 600 * 120; i++) {
        step(f, autopilot(f, world, c), world, 1 / 120);
        low = Math.min(low, f.above); high = Math.max(high, f.above); seized ||= f.seized;
        if (f.crashed) break;
      }
      expect(f.crashed).toBe(false);
      expect(low).toBeGreaterThan(4);
      expect(high).toBeLessThan(230); // for a moment, where a giant's side falls away below it
      expect(seized).toBe(false);
    }
  }, 60000);
});

describe("flying by itself among rocks", () => {
  it("goes round cliffs and needles", () => {
    const out: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
    let close = Infinity, met = 0, hits = 0;
    for (const is of islandsNear(0, 0, 26000).filter((i) => !i.wreck).slice(0, 40)) {
      const f = createFlight(HERON, { x: is.x - 900, z: is.z + 60, y: height(is.x - 900, is.z + 60) + 40, heading: Math.PI / 2, speed: 40 }), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
      let least = Infinity;
      for (let i = 0; i < 45 * 120 && !f.crashed; i++) {
        step(f, autopilot(f, world, c, nearest), world, 1 / 120);
        if (i % 6 === 0) least = Math.min(least, nearest(f.x, f.y, f.z, out).d);
      }
      if (least < 260) met++;
      if (least < 9 || f.crashed) hits++;
      close = Math.min(close, least);
    }
    expect(met).toBeGreaterThan(15);
    expect(hits).toBeLessThanOrEqual(2);
  }, 60000);
});

describe("the wings' pose", () => {
  it("beats evenly, folds away and never breaks, whatever the pilot does", () => {
    const f = createFlight(HERON, { x: 0, z: 0, y: height(0, 0) + 500, heading: 0, speed: 40 }), pose = newPose();
    let top = -9, bottom = 9, folded = 0;
    for (let i = 0; i < 60 * 40; i++) {
      const t = i / 60, hands: Controls = { x: Math.sin(t * 1.7), y: Math.sin(t * 0.9) * 0.6, beat: t % 8 < 4 ? 1 : 0, fold: t % 8 > 6 ? 1 : 0 };
      step(f, hands, world, 1 / 120); step(f, hands, world, 1 / 120);
      const before = pose.left.flap;
      poseWings(f, hands, pose, 1 / 60);
      expect(Math.abs(pose.left.flap - before)).toBeLessThan(0.28);
      for (const w of [pose.left, pose.right]) for (const v of Object.values(w)) expect(Number.isFinite(v) && Math.abs(v) < 1.3).toBe(true);
      if (t % 8 > 2 && t % 8 < 4) { top = Math.max(top, pose.left.flap); bottom = Math.min(bottom, pose.left.flap); }
      folded = Math.max(folded, pose.right.fold);
    }
    expect(top).toBeGreaterThan(0.6);
    expect(bottom).toBeLessThan(-0.3);
    expect(folded).toBeGreaterThan(0.95);
  });
});
