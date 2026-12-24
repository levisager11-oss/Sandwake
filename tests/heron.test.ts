// The Heron's skeleton, checked without a picture: both sides alike, nothing pulled apart.
import { describe, expect, it } from "vitest";
import type { WingSide } from "../src/core/types";
import { NODES, createRig, solve } from "../src/render/craft/rig";
import { createLife } from "../src/render/craft/life";
import { SOFT, WING } from "../src/render/craft/heron/plan";
import { RAMS } from "../src/render/craft/heron/wing";
import { newPose } from "../src/flight/wings";

const RIBS = WING.ribs.length;
const side = (s: Partial<WingSide> = {}): WingSide => ({ flap: 0.06, sweep: 0, twist: 0, fold: 0, hand: 0.1, billow: 0.5, ...s });
const tip = (s: Partial<WingSide>): number[] => {
  const rig = createRig(WING);
  solve(WING, rig, side(s), 0, 0, 0);
  return [...rig.ribs[RIBS - 1][NODES - 1].slice(9, 12)];
};

describe("wing of the Heron", () => {
  it("spans about fifteen metres and folds to a falcon's width", () => {
    const open = tip({})[0] * 2, shut = tip({ fold: 1, flap: 0, hand: 0 })[0] * 2;
    expect(open).toBeGreaterThan(13.5);
    expect(open).toBeLessThan(16);
    expect(shut).toBeLessThan(open * 0.35);
  });

  it("moves its tip without jumps while it folds", () => {
    let last = tip({ fold: 0 });
    for (let f = 0.02; f <= 1.0001; f += 0.02) {
      const now = tip({ fold: f });
      expect(Math.hypot(now[0] - last[0], now[1] - last[1], now[2] - last[2])).toBeLessThan(0.45);
      last = now;
    }
  });

  it("stays finite far outside the usual poses", () => {
    for (const v of [-2, 2]) for (const n of tip({ flap: v, sweep: v, twist: v, fold: v / 2, hand: v })) expect(Number.isFinite(n)).toBe(true);
  });

  it("keeps every ram in one piece through the whole beat", () => {
    const rig = createRig(WING), low = RAMS.map(() => Infinity), high = RAMS.map(() => 0);
    for (let flap = -0.5; flap <= 0.86; flap += 0.08) for (let fold = 0; fold <= 1; fold += 0.1) for (const sweep of [-0.2, 0, 0.15]) for (const twist of [-0.3, 0, 0.3]) {
      // A closed wing no longer beats.
      if (fold > 0.5 && Math.abs(flap) > 0.45) continue;
      solve(WING, rig, side({ flap, fold, sweep, twist }), 0, 0, 0);
      const a = rig.arm;
      RAMS.forEach(({ from, to }, i) => {
        const d = Math.hypot(...[0, 1, 2].map((c) => a[9 + c] + a[c] * to[0] + a[3 + c] * to[1] + a[6 + c] * to[2] - from[c]));
        low[i] = Math.min(low[i], d); high[i] = Math.max(high[i], d);
      });
    }
    RAMS.forEach(({ barrel, rod }, i) => {
      expect(low[i], `ram ${i}, shortest`).toBeGreaterThan(Math.max(barrel, rod));
      if (rod) expect(high[i], `ram ${i}, longest`).toBeLessThan(barrel + rod - 0.02);
    });
  });
});

describe("what gives way on the Heron", () => {
  /** Beats for some seconds, then flies on without; returns what was seen thirty times a second. */
  const ride = (fps: number): number[][] => {
    const life = createLife(SOFT), pose = newPose(), seen: number[][] = [];
    for (let i = 1; i <= fps * 6; i++) {
      const t = i / fps, w = t < 3 ? 1 : 0, a = t * 2.4 * 2 * Math.PI;
      pose.phase = (t * 2.4) % 1; pose.power = w; pose.headYaw = w ? 0.2 : -0.2;
      for (const s of [pose.left, pose.right]) { s.flap = 0.16 + 0.55 * w * Math.cos(a); s.billow = 0.4 + 0.5 * w * Math.sin(a); s.hand = 0.2 * w * Math.sin(a); }
      life.update(pose, 40, 1 / fps);
      if (i % (fps / 30) === 0) seen.push([...life.sides[0].ribs, ...life.sides[1].air, life.neck.yaw, life.tail.tip, life.sides[0].thigh]);
    }
    return seen;
  };

  it("moves alike at 30 and at 120 pictures a second", () => {
    const fine = ride(120), coarse = ride(30);
    // The ribs bend by half a radian; where the beat stops dead, a coarse clock is up to a picture late.
    fine.forEach((row, i) => row.forEach((v, k) => expect(Math.abs(v - coarse[i][k])).toBeLessThan(0.2)));
  });

  it("bends the outer fingers most, and comes to rest when nothing moves it", () => {
    const seen = ride(60), most = (k: number, a: number, b: number): number => Math.max(...seen.slice(a, b).map((r) => Math.abs(r[k])));
    expect(most(RIBS - 1, 30, 90)).toBeGreaterThan(most(0, 30, 90) * 1.5);
    const last = seen.slice(-10).map((r) => r[RIBS - 1]);
    expect(Math.max(...last) - Math.min(...last)).toBeLessThan(0.01);
  });

  it("stands still while time stands still, and survives a long pause", () => {
    const life = createLife(SOFT), pose = newPose();
    life.update(pose, 40, 1 / 60);
    pose.right.flap = 0.7;
    const before = life.sides[0].ribs[5];
    life.update(pose, 40, 0);
    expect(life.sides[0].ribs[5]).toBe(before);
    life.update(pose, 40, 3);
    for (const v of life.sides[0].ribs) expect(Number.isFinite(v)).toBe(true);
  });
});
