import { describe, expect, it } from "vitest";
import { createStroller, sayAfoot, takeAfoot, type OnFoot } from "../src/net/stroller";
import { newWalker, walk } from "../src/walk/walker";
import { height } from "../src/world/dunes";
import { rand2 } from "../src/world/noise";
import { createLossy } from "./lossy";

describe("a friend on foot", () => {
  /** Somebody who stops, runs and turns on the spot, over a line as it was between a phone and a laptop: jumps of the speed from one picture to the next (m/s), of the turning (rad/s), and how often they went backwards. */
  function stroll(delay: number, jitter: number, loss: number) {
    const world = { ground: height }, w = newWalker(3000, -8000, 1, world), post = createLossy<{ w: OnFoot; at: number }>({ delay, jitter, loss }), s = createStroller(), late: number[] = [], beat: number[] = [], real: number[][] = [], seen: number[][] = [];
    const legs = { x: 0, y: 1, run: false, turn: 0, tilt: 0, burden: 1 };
    for (let i = 0; i < 60 * 40; i++) {
      const t = i * 1000 / 60, k = Math.floor(i / 70); legs.y = rand2(k, 1, 5) < 0.3 ? 0 : 1; legs.run = rand2(k, 2, 5) < 0.4; legs.turn = rand2(k, 4, 5) < 0.5 ? 0 : (rand2(k, 3, 5) - 0.5) * 0.06;
      walk(w, legs as never, world, [], 1 / 60); w.steps.length = 0;
      if (i % 6 === 0) post.send(t, { w: sayAfoot(w, "none", 0), at: t }); for (const p of post.due(t)) s.hear(takeAfoot(p.w)!, t - p.at, t);
      s.step(t, height); real.push([w.x, w.z, w.yaw, w.gait]); if (t < 2000) continue;
      seen.push([s.x, s.z, s.yaw]); expect(Math.abs(s.y - height(s.x, s.z))).toBeLessThan(0.5);
      // They are on the way that was really walked, a little later.
      let near = 9, when = 0; for (let b = 0; b < 60; b++) { const q = real[i - b], d = Math.hypot(q[0] - s.x, q[1] - s.z) + 0.3 * Math.abs(q[3] - s.gait); if (d < near) { near = d; when = b; } } late.push(when / 60); beat.push(near);
    }
    const share = (l: number[], q: number): number => [...l].sort((a, b) => a - b)[Math.floor(l.length * q)], turned = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
    const v = seen.slice(1).map((q, i) => [(q[0] - seen[i][0]) * 60, (q[1] - seen[i][1]) * 60, turned(q[2] - seen[i][2]) * 60, q[2]]), jumps = v.slice(1).map((q, i) => Math.hypot(q[0] - v[i][0], q[1] - v[i][1])), turns = v.slice(1).map((q, i) => Math.abs(q[2] - v[i][2]));
    return { late: share(late, 0.95), off: share(beat, 0.95), jumps: share(jumps, 0.95), turns: share(turns, 0.95), back: v.filter((q) => Math.hypot(q[0], q[1]) > 0.4 && q[0] * Math.sin(q[3]) - q[1] * Math.cos(q[3]) < 0).length };
  }
  it("walks as evenly as they really do, on the way they really went, half a second late at the most", () => {
    const s = stroll(230, 30, 0.01); expect(s.late).toBeLessThan(0.55); expect(s.off).toBeLessThan(0.15); expect(s.jumps).toBeLessThan(0.35); expect(s.turns).toBeLessThan(0.25); expect(s.back).toBe(0);
  });
  it("does so over a bad line too", () => { const s = stroll(160, 120, 0.08); expect(s.late).toBeLessThan(0.75); expect(s.off).toBeLessThan(0.4); expect(s.jumps).toBeLessThan(0.45); expect(s.back).toBe(0); });
  it("stands when nothing is heard any more, and is simply there when somewhere else", () => {
    const w = newWalker(0, 0, 0, { ground: height }), s = createStroller(); w.vx = 4; s.hear(sayAfoot(w, "flare", 0.3), 50, 1000); s.step(1016, height); expect(s.deed).toBe("flare"); s.step(1900, height); const { x } = s; s.step(2500, height); expect(s.x).toBeCloseTo(x, 1); expect(s.pace).toBe(0);
    w.x = 800; w.vx = 0; s.hear(sayAfoot(w, "none", 0), 50, 2600); s.step(2616, height); expect(s.x).toBeCloseTo(800, 1);
  });
  it("believes no rubbish", () => { for (const bad of [null, [], [1, 2, 3], Array(11).fill(NaN), Array(11).fill("1"), [0, 0, 0, 0, 0, 0, 0, 0, 0, 2.5, 0], [0, 0, 0, 900, 0, 0, 0, 0, 0, 0, 0]]) expect(takeAfoot(bad)).toBe(null); });
});
