import { describe, expect, it } from "vitest";
import { createStroller, sayAfoot, takeAfoot, type OnFoot } from "../src/net/stroller";
import { newWalker, walk } from "../src/walk/walker";
import { height } from "../src/world/dunes";
import { rand2 } from "../src/world/noise";
import { createLossy } from "./lossy";

describe("a friend on foot", () => {
  it("is where they really are, walks smoothly, and their feet keep the beat", () => {
    const world = { ground: height }, w = newWalker(3000, -8000, 1, world), post = createLossy<{ w: OnFoot; at: number }>({ delay: 100, jitter: 40, loss: 0.05 }), s = createStroller(), far: number[] = [], jumps: number[] = [], beat: number[] = []; let last: [number, number] | null = null;
    const legs = { x: 0, y: 1, run: false, turn: 0, tilt: 0, burden: 1 };
    for (let i = 0; i < 60 * 40; i++) {
      const t = i * 1000 / 60, k = Math.floor(i / 70); legs.y = rand2(k, 1, 5) < 0.2 ? 0 : 1; legs.run = rand2(k, 2, 5) < 0.4; legs.turn = (rand2(k, 3, 5) - 0.5) * 3;
      walk(w, legs as never, world, [], 1 / 60); w.steps.length = 0;
      if (i % 6 === 0) post.send(t, { w: sayAfoot(w, "none", 0), at: t }); for (const p of post.due(t)) s.hear(takeAfoot(p.w)!, t - p.at, t);
      s.step(t, height); if (t < 1500) continue;
      far.push(Math.hypot(s.x - w.x, s.z - w.z)); if (last) jumps.push(Math.hypot(s.x - last[0], s.z - last[1]) * 60); last = [s.x, s.z]; beat.push(Math.abs(s.gait - w.gait)); expect(Math.abs(s.y - height(s.x, s.z))).toBeLessThan(0.5);
    }
    const share = (l: number[], q: number): number => [...l].sort((a, b) => a - b)[Math.floor(l.length * q)];
    expect(share(far, 0.95)).toBeLessThan(0.45); expect(Math.max(...jumps)).toBeLessThan(11); expect(share(beat, 0.95)).toBeLessThan(0.5);
  });
  it("stands when nothing is heard any more, and is simply there when somewhere else", () => {
    const w = newWalker(0, 0, 0, { ground: height }), s = createStroller(); w.vx = 4; s.hear(sayAfoot(w, "flare", 0.3), 50, 1000); s.step(1016, height); expect(s.deed).toBe("flare"); s.step(1900, height); const { x } = s; s.step(2500, height); expect(s.x).toBeCloseTo(x, 1); expect(s.pace).toBe(0);
    w.x = 800; w.vx = 0; s.hear(sayAfoot(w, "none", 0), 50, 2600); s.step(2616, height); expect(s.x).toBeCloseTo(800, 1);
  });
  it("believes no rubbish", () => { for (const bad of [null, [], [1, 2, 3], Array(11).fill(NaN), Array(11).fill("1"), [0, 0, 0, 0, 0, 0, 0, 0, 0, 2.5, 0], [0, 0, 0, 900, 0, 0, 0, 0, 0, 0, 0]]) expect(takeAfoot(bad)).toBe(null); });
});
