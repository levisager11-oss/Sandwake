import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight, type Flight } from "../src/flight/flight";
import { HERON } from "../src/flight/spec";
import { newRun, runStep, type Run } from "../src/run/run";
import { height } from "../src/world/dunes";
import { islandsNear, nearest, type Near } from "../src/world/rocks";
import { before, PACE } from "../src/world/storm";

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
const start = (x: number, z: number, heading: number): [Flight, Run] => {
  const f = createFlight(HERON, { x, z, y: height(x, z) + 60, heading, speed: 40 });
  return [f, newRun(f, heading)];
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** A pilot of ordinary skill: flies towards the goal, keeps clear of rock, rests the wings in time. */
function ordinary(skill = { slow: 0.25, wobble: 0.12 }) {
  let turn = 0, resting = false;
  return (f: Flight, run: Run): Controls => {
    const dx = run.goal.x - f.x, dz = run.goal.z - f.z, far = Math.hypot(dx, dz);
    let to = Math.atan2(dx, -dz);
    // Looks ahead and steers round what stands there.
    for (const look of [60, 130, 220]) {
      const s = Math.sin(f.heading), c = Math.cos(f.heading);
      if (nearest(f.x + s * look, f.y, f.z - c * look, near).d < 28) { const side = near.nx * c + near.nz * s; to = f.heading + (side >= 0 ? 0.9 : -0.9); break; }
    }
    const off = Math.atan2(Math.sin(to - f.heading), Math.cos(to - f.heading));
    turn += (clamp(off * 1.6, -1, 1) - turn) * skill.slow * 0.05;
    if (f.strain > 0.75) resting = true; else if (f.strain < 0.25) resting = false;
    // On the way 55 m over the sand; near the goal down a slope towards it, not very exactly.
    const over = far > 600 ? f.above : f.y - run.goal.top, want = far > 600 ? 55 : (far - 45) * 0.11, low = over < want;
    const wobble = skill.wobble * Math.sin(f.t * 2.1);
    return { x: clamp(turn + wobble, -1, 1), y: clamp((low ? 0.25 : f.onSand ? 0 : -0.12) + wobble * 0.5, -1, 1), beat: !resting && low ? 1 : 0, fold: 0 };
  };
}
const fly = (f: Flight, run: Run, pilot: (f: Flight, r: Run) => Controls, seconds: number) => {
  for (let i = 0; i < seconds * 120 && !run.end; i++) { runStep(run, f, pilot(f, run), 1 / 120); f.events.length = 0; }
};

describe("a leg with the storm behind", () => {
  it("is won by an ordinary pilot, in three to five minutes, nearly always", () => {
    let won = 0, sum = 0; const ends: string[] = [];
    for (let i = 0; i < 12; i++) {
      const [f, run] = start(i * 7300 - 30000, i * -5100 + 9000, i * 0.9);
      fly(f, run, ordinary(), 420);
      ends.push(run.end + " " + run.time.toFixed(0) + "s left " + run.left.toFixed(0) + " hull " + run.hull.toFixed(2) + " touch " + run.touch.toFixed(1) + " x" + run.score.best.toFixed(1) + " " + run.score.points.toFixed(0));
      if (run.end === "landed") { won++; sum += run.time; }
    }
    if (won < 10) console.log(ends.join("\n"));
    expect(won).toBeGreaterThanOrEqual(10);
    expect(sum / won).toBeGreaterThan(170);
    expect(sum / won).toBeLessThan(310);
  }, 60000);

  it("is lost by one who dawdles: the storm comes and does not stop", () => {
    const [f, run] = start(500, 500, 1);
    fly(f, run, (f) => ({ x: 0.45, y: f.above < 60 ? 0.3 : 0, beat: f.above < 60 && !f.seized ? 1 : 0, fold: 0 }), 200);
    expect(["torn", "crashed"]).toContain(run.end);
    expect(run.caught).toBeGreaterThan(3);
  });

  it("lets a pilot who is caught get out again within about 20 seconds", () => {
    let out = 0;
    for (let i = 0; i < 10; i++) {
      const [f, run] = start(i * 5300, 2000 - i * 3100, 0.5 + i);
      run.storm.x = f.x + Math.sin(run.storm.heading) * 130; run.storm.z = f.z - Math.cos(run.storm.heading) * 130;
      let t = 0;
      // Nose to the way out, wings beating as long as they can, a dive when there is height.
      const escape = (f: Flight): Controls => {
        const off = Math.atan2(Math.sin(run.storm.heading - f.heading), Math.cos(run.storm.heading - f.heading));
        return { x: clamp(off * 2.2 - f.rollRate * 0.3, -1, 1), y: f.above < 35 ? 0.4 : -0.05, beat: f.seized || f.strain > 0.92 ? 0 : 1, fold: 0 };
      };
      while (t < 25 && !run.end) { runStep(run, f, escape(f), 1 / 120); f.events.length = 0; t += 1 / 120; if (run.inside < 0.02 && t > 1) break; }
      if (!run.end && run.inside < 0.02 && t < 22) out++;
    }
    expect(out).toBeGreaterThanOrEqual(7);
  });

  it("rewards one who surfs along the wall, without costing the leg", () => {
    let more = 0;
    for (let k = 0; k < 6; k++) {
      const [f, run] = start(k * 8100 - 20000, 3000 - k * 6000, k), h = run.storm.heading;
      run.storm.x = f.x - Math.sin(h) * 180; run.storm.z = f.z + Math.cos(h) * 180;
      for (let i = 0; i < 45 * 120 && !run.end; i++) {
        // Aslant along the front, straight away from it when it comes too close.
        const slant = clamp((run.ahead - 90) / 110, 0, 1) * 0.95, off = Math.atan2(Math.sin(h + slant - f.heading), Math.cos(h + slant - f.heading));
        runStep(run, f, { x: clamp(off * 1.8, -1, 1), y: f.above < 40 ? 0.15 : 0, beat: f.above < 40 && f.strain < 0.8 ? 1 : 0, fold: 0 }, 1 / 120);
        f.events.length = 0;
      }
      if (run.end) continue; // it does not look out for rock
      expect(run.whole - run.left).toBeGreaterThan(900);
      if (run.score.best > 2.5 && run.score.stormFor > 700) more++;
    }
    expect(more).toBeGreaterThanOrEqual(4);
  });

  it("moves the wall evenly", () => {
    const [f, run] = start(0, 0, 0), a = before(run.storm, f.x, f.y, f.z, 0);
    for (let i = 0; i < 1200; i++) { run.storm.x += Math.sin(run.storm.heading) * PACE / 120; run.storm.z -= Math.cos(run.storm.heading) * PACE / 120; }
    expect(a - before(run.storm, f.x, f.y, f.z, 0)).toBeCloseTo(PACE * 10, 3);
  });
});

describe("rock against wings", () => {
  // One that stands high over the sand on the way to it, so that nobody flies over it by chance.
  const cliff = islandsNear(0, 0, 30000).filter((i) => i.kind === "cliff").map((i) => i.rocks[0]).find((k) => {
    for (let q = 0; q <= 2.3; q += 0.1) if (height(k.x - k.r * k.long * q, k.z) > k.foot + (k.top - k.foot) * 0.35) return false;
    return true;
  })!;
  const towards = (off: number, speed = 45): [Flight, Run] => {
    const y = cliff.foot + (cliff.top - cliff.foot) * 0.6, d = cliff.r * cliff.long * 2.2;
    const f = createFlight(HERON, { x: cliff.x - d, z: cliff.z + off, y, heading: Math.PI / 2, speed });
    return [f, newRun(f, Math.PI / 2, 1, 5000)];
  };
  it("ends a straight flight into a cliff", () => {
    const [f, run] = towards(0);
    fly(f, run, () => ({ x: 0, y: 0.1, beat: 1, fold: 0 }), 20);
    expect(run.end).toBe("crashed");
    expect(nearest(f.x, f.y, f.z, near).d).toBeLessThan(5);
  });
  it("never lets anybody through, at any speed", () => {
    for (const speed of [30, 60, 110]) for (const off of [-0.8, -0.5, 0, 0.5, 0.8]) {
      const [f, run] = towards(off * cliff.r, speed);
      let deep = 0;
      for (let i = 0; i < 20 * 120 && !run.end; i++) { runStep(run, f, { x: 0, y: 0, beat: 1, fold: 0 }, 1 / 120); f.events.length = 0; deep = Math.min(deep, nearest(f.x, f.y, f.z, near).d); }
      expect(deep).toBeGreaterThan(-3);
    }
  });
});
