// The Heron's skeleton, checked without a picture: both sides alike, nothing pulled apart.
import { describe, expect, it } from "vitest";
import type { WingSide } from "../src/core/types";
import { NODES, RIBS, createRig, solve } from "../src/render/heron/rig";
import { RAMS } from "../src/render/heron/wing";

const side = (s: Partial<WingSide> = {}): WingSide => ({ flap: 0.06, sweep: 0, twist: 0, fold: 0, hand: 0.1, billow: 0.5, ...s });
const tip = (s: Partial<WingSide>): number[] => {
  const rig = createRig();
  solve(rig, side(s), 0, 0, 0);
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
    const rig = createRig(), low = RAMS.map(() => Infinity), high = RAMS.map(() => 0);
    for (let flap = -0.5; flap <= 0.86; flap += 0.08) for (let fold = 0; fold <= 1; fold += 0.1) for (const sweep of [-0.2, 0, 0.15]) for (const twist of [-0.3, 0, 0.3]) {
      // A closed wing no longer beats.
      if (fold > 0.5 && Math.abs(flap) > 0.45) continue;
      solve(rig, side({ flap, fold, sweep, twist }), 0, 0, 0);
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
