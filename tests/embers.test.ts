import { describe, expect, it } from "vitest";
import { createFlight, type Flight } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { FILLS, newEmbers, overEmbers } from "../src/run/embers";
import { freeRun, runStep } from "../src/run/run";
import { windAt } from "../src/world/air";
import { height, WIND } from "../src/world/dunes";
import { ashAt, blows, breathOf, heatAt, scaldAt, ventsNear } from "../src/world/embers";
import { crackAt, landAt, VOLCANO } from "../src/world/lands";

const MID = [VOLCANO.x, VOLCANO.z] as const, STEP = 1 / 120, none = { x: 0, y: 0, beat: 0, fold: 0 };
const over = (x: number, z: number, up: number, speed = 40): Flight => createFlight(SPECS.heron, { x, z, y: height(x, z) + SPECS.heron.stand + up, heading: 0, speed });

describe("the black land", () => {
  it("glows in cracks: here and there, never everywhere, and hot only close above them", () => {
    let hot = 0, best = [0, 0, 0]; const N = 30000;
    for (let k = 0; k < N; k++) { const x = MID[0] - 14000 + (k * 7919) % 28000, z = MID[1] - 14000 + (k * 104729) % 28000, h = heatAt(x, z, 4); if (h > 0.3) hot++; if (h > best[2]) best = [x, z, h]; }
    expect(hot / N).toBeGreaterThan(0.008); expect(hot / N).toBeLessThan(0.08); expect(best[2]).toBeGreaterThan(0.9);
    const [x, z] = best; expect(heatAt(x, z, 40)).toBe(0); expect(heatAt(x, z, 20)).toBeLessThan(best[2]); expect(crackAt(x, z).far).toBeLessThan(15); expect(heatAt(0, 0, 4)).toBeLessThan(1);
  });
  it("vents stand apart, breathe every 14 to 22 seconds, and one breath carries a glider two hundred metres up and more", () => {
    const all = ventsNear(...MID, 14000); expect(all.length).toBeGreaterThan(25);
    for (const v of all) { expect(landAt(v.x, v.z).land).toBe("black"); expect(v.period).toBeGreaterThanOrEqual(14); expect(v.period).toBeLessThanOrEqual(22); for (const o of all) if (o !== v) expect(Math.hypot(o.x - v.x, o.z - v.z)).toBeGreaterThan(300); }
    let most = 0, mean = 0;
    for (const v of all.slice(0, 12)) {
      // Circling over it from the moment it begins to swell.
      const f = over(v.x + 24, v.z, 40, 32); f.t = v.period * 3 - v.phase + 40 * v.period; const run = freeRun(f, false), from = f.y; let up = 0;
      for (let i = 0; i < v.period * 120; i++) { const aim = Math.atan2(v.x - f.x, -(v.z - f.z)), off = Math.atan2(Math.sin(aim - f.heading), Math.cos(aim - f.heading)); runStep(run, f, { ...none, x: Math.max(-1, Math.min(1, off * 1.4)) }, STEP); up = Math.max(up, f.y - from); }
      most = Math.max(most, up); mean += up / 12;
    }
    expect(most).toBeGreaterThan(230); expect(mean).toBeGreaterThan(120);
  });
  it("whoever hangs right over a vent when it bursts is burned, and at other times not", () => {
    const v = ventsNear(...MID, 14000)[0]; let worst = 0, calm = 0; for (let t = 0; t < v.period; t += 0.1) { const s = scaldAt(v.x, 10, v.z, t); if (blows(breathOf(v, t)) > 0.9) worst = Math.max(worst, s); if (blows(breathOf(v, t)) === 0) calm = Math.max(calm, s); }
    expect(worst).toBeGreaterThan(0.85); expect(calm).toBe(0); expect(scaldAt(v.x, 60, v.z, 3)).toBe(0); expect(scaldAt(v.x + v.r, 10, v.z, 3)).toBe(0);
  });
  it("ash drifts down the wind from the volcano, settles on the wings and is blown off in a dive", () => {
    expect(ashAt(MID[0] + WIND.x * 5000, MID[1] + WIND.z * 5000)).toBeGreaterThan(0.9); expect(ashAt(0, 0)).toBe(0);
    const f = over(MID[0] + WIND.x * 5000, MID[1] + WIND.z * 5000, 300), e = newEmbers(); let t = 0;
    for (; e.load < 0.9 && t < 200; t += STEP) overEmbers(e, f, STEP); expect(t).toBeGreaterThan(FILLS * 0.7); expect(t).toBeLessThan(FILLS * 1.4); expect(f.burden).toBeGreaterThan(1.25);
    Object.assign(f, { speed: 74, vy: -45, fold: 1 }); for (t = 0; e.load > 0.02 && t < 20; t += STEP) overEmbers(e, f, STEP); expect(t).toBeLessThan(4);
  });
  it("heavy wings sink faster", () => {
    const glide = (load: number): number => { const f = over(0, 0, 500, 38), run = freeRun(f, false), y = f.y; run.world = { ground: () => 0, wind: (_x, _y, _z, _t, o) => { o.x = o.y = o.z = 0; return o; } }; for (let i = 0; i < 120 * 20; i++) { runStep(run, f, none, STEP); f.burden = 1 + 0.34 * load; } return y - f.y; };
    expect(glide(1)).toBeGreaterThan(glide(0) * 1.15);
  });
  it("low over glowing cracks points come twice as fast, and the hull pays for it", () => {
    let at: [number, number] | null = null; for (let k = 0; k < 60000 && !at; k++) { const x = MID[0] - 9000 + (k * 7919) % 18000, z = MID[1] - 9000 + (k * 104729) % 18000; if (heatAt(x, z, 4) > 0.95) at = [x, z]; }
    const f = over(at![0], at![1], 6), run = freeRun(f, false); runStep(run, f, none, STEP); expect(run.embers.heat).toBeGreaterThan(0.8); expect(run.hull).toBeLessThan(1); expect(run.hull).toBeGreaterThan(0.998);
  });
  it("the air over the dunes knows nothing of it", () => { const o = { x: 0, y: 0, z: 0 }, f = over(0, 0, 40), run = freeRun(f, false); for (let i = 0; i < 300; i++) runStep(run, f, none, STEP); expect(run.embers).toEqual(newEmbers()); expect(f.burden).toBe(1); expect(Number.isFinite(windAt(0, 90, 0, 5, o).y)).toBe(true); });
});
