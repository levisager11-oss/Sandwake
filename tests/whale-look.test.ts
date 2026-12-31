import { describe, expect, it } from "vitest";
import { build, LID, LIP } from "../src/render/whale/build";
import { crusts } from "../src/render/whale/crusts";
import { BALL } from "../src/render/whale/eye";
import { createGaze } from "../src/render/whale/gaze";
import { createHeap } from "../src/render/whale/heap";
import { THICK } from "../src/render/whale/mouth";
import { lay, lieDown, newMind } from "../src/run/whale";
import { newSwell, swellAt } from "../src/world/swell";
import { frameAt, newBody, newFrame, placeOn, standOn } from "../src/world/whale-body";
import { EYE, wideAt } from "../src/world/whale-form";

const land = (x: number, z: number): number => 40 + 5 * Math.sin(x / 90) + 4 * Math.sin(z / 70 + 1), home = { x: 0, z: 0, far: 3000, yard: 0, sun: true };
const asleep = (): { m: ReturnType<typeof newMind>; b: ReturnType<typeof newBody> } => { const m = newMind(home, 5, 0, 0, 0.4), b = newBody(); lieDown(m, { x: 0, z: 0, way: 0.4 }); m.been = m.t = 3; lay(m, 0, b, newSwell(), land, null); return { m, b }; };
/** A place before its right eye, so far off, and so far towards its tail and up. */
const before = (b: ReturnType<typeof newBody>, far: number, back = 0, up = 0): { x: number; y: number; z: number } => { const f = frameAt(b, EYE.s, newFrame()), r = wideAt(EYE.s) + far, h = EYE.h + up; return { x: f.x + f.ax * r + f.ux * h - f.wx * back, y: f.y + f.ay * r + f.uy * h - f.wy * back, z: f.z + f.az * r + f.uz * h - f.wz * back }; };

describe("its eye", () => {
  it("follows whoever stands before it, slowly, and blinks now and then", () => {
    const { m, b } = asleep(); m.mood = "wakes"; b.eye = 1; const g = createGaze(), here = before(b, 9, 7, 2); let was = g.x, quick = 0, shuts = 0, shut = false; for (let n = 0; n < 60 * 60; n++) { g.step(m, b, here, 1 / 60); quick = Math.max(quick, Math.abs(g.x - was) * 60); was = g.x; if (g.lid < 0.1 && !shut) shuts++; shut = g.lid < 0.1; }
    expect(g.x, "towards its tail, where they stand").toBeGreaterThan(0.2); expect(quick, "of its ball in a second").toBeLessThan(1.1); expect(shuts).toBeGreaterThan(4); expect(shuts).toBeLessThan(16);
    const there = before(b, 9, -7, 0); for (let n = 0; n < 60 * 6; n++) g.step(m, b, there, 1 / 60); expect(g.x).toBeLessThan(-0.2); expect(Math.abs(g.x)).toBeLessThan(0.5);
  });
  it("is shut while it sleeps; if somebody stands right before it it opens for some breaths, and shuts again", () => {
    const { m, b } = asleep(), g = createGaze(); for (let n = 0; n < 300; n++) g.step(m, b, before(b, 40), 1 / 60); expect(g.lid).toBeLessThan(0.02); let most = 0; for (let n = 0; n < 60 * 9; n++) { g.step(m, b, before(b, 6), 1 / 60); most = Math.max(most, g.lid); } expect(most).toBeGreaterThan(0.5); for (let n = 0; n < 60 * 14; n++) g.step(m, b, before(b, 6), 1 / 60); expect(g.lid).toBeLessThan(0.05);
  });
  it("has lids that meet when they shut, and lie on the ball, not in it", () => {
    const w = build(3); let r = w.next(); while (!r.done) r = w.next(); const g = r.value, p = g.attributes.position.array, q = g.attributes.aWhat.array, v = g.attributes.aLook.array; let gap = 0, n = 0, least = Infinity; const up: [number, number][] = [], down: [number, number][] = [];
    // (Shut, every point of a lid has gone as far as it says itself: see LID_GLSL.)
    for (let i = 0; i < p.length / 3; i++) if (q[i * 4] === LID && p[i * 3 + 1] > 0) { const x = p[i * 3] - EYE.s, y = p[i * 3 + 2] - EYE.h, far = v[i * 2 + 1]; if (q[i * 4 + 2] === 0 && Math.abs(far) > 0.05) (far > 0 ? up : down).push([x, y - far]); if (Math.hypot(x, y) < BALL.r * 0.9) least = Math.min(least, Math.hypot(x, y, 0)); }
    for (const [x, y] of up) for (const [x1, y1] of down) if (Math.abs(x - x1) < 0.03) { n++; gap = Math.max(gap, Math.abs(y - y1)); } expect(n).toBeGreaterThan(8); expect(gap, "between them (m)").toBeLessThan(0.08); expect(least).toBeGreaterThan(0.1);
  });
});
describe("what has grown on it", () => {
  it("is the same on every whale, of very different sizes, crowded and hardly ever one in the other, and more on the finer levels", () => { let had = 0; for (const l of [0, 1, 2, 3, 4]) { const all = crusts(l), sizes = all.map((c) => c.size); expect(all.length).toBeGreaterThan(had); had = all.length; expect(Math.max(...sizes) / Math.min(...sizes)).toBeGreaterThan(5); for (const c of all) expect(Math.hypot(...c.n)).toBeCloseTo(1, 6); } expect(crusts(4)).toEqual(crusts(4)); expect(crusts(4).filter((c) => c.tall > 1.3 * c.size).length, "long ones").toBeGreaterThan(4); });
  it("has lips on both jaws from corner to corner and a fold behind them, and all of them look outwards", () => {
    const w = build(2); let r = w.next(); while (!r.done) r = w.next(); const g = r.value, p = g.attributes.position.array, n = g.attributes.aWay.array, q = g.attributes.aWhat.array, joints = new Map<number, [number, number]>();
    // (Round a roll of so many points: away from its middle.)
    const at: number[] = []; for (let i = 0; i < q.length / 4; i++) if (q[i * 4] === LIP) at.push(i); let k = 0; while (k < at.length) { const joint = q[at[k] * 4 + 1], M = joint === 0 ? 6 : THICK[2], all = at.slice(k, k + M + 1); k += M + 1; const mid = [0, 1, 2].map((c) => all.reduce((sum, i) => sum + p[i * 3 + c] / all.length, 0)), o = joints.get(joint) ?? [0, 0]; joints.set(joint, o); for (const i of all) o[(p[i * 3] - mid[0]) * n[i * 4] + (p[i * 3 + 1] - mid[1]) * n[i * 4 + 1] + (p[i * 3 + 2] - mid[2]) * n[i * 4 + 2] > 0 ? 0 : 1]++; }
    expect([...joints.keys()].sort()).toEqual([0, 1, 2]); for (const [yes, no] of joints.values()) expect(no / (yes + no)).toBeLessThan(0.2);
  });
});
describe("the sand against its skin", () => {
  const s = newSwell(), ground = (x: number, z: number): number => land(x, z) + swellAt(x, z, s);
  it("lies all round it where it sleeps: on the line where its skin goes into the ground", () => {
    const { b } = asleep(), h = createHeap(3); for (let n = 0; n < 90; n++) h.step(b, 1 / 60, land); const there = h.places.filter((q) => q.much > 0.5), on = { s: 0, r: 0, y: 0 }; expect(there.length).toBeGreaterThan(h.places.length * 0.8);
    for (const q of there) { expect(Math.abs(q.y - land(q.x, q.z)), "on the ground").toBeLessThan(0.35); expect(q.high).toBeLessThan(1.4); }
    // (Outwards is away from its middle.)
    const mid = { x: 0, y: 0, z: 0 }; for (const q of there) { standOn(b, q.x - q.ox * 2, q.z - q.oz * 2, on); if (!(on.s > 10 && on.s < 90)) continue; placeOn(b, on.s, 0, 0, mid); expect((q.x - mid.x) * q.ox + (q.z - mid.z) * q.oz).toBeGreaterThan(0); }
  });
  it("is a closed ring that boils round all of it where it bursts out", () => {
    const m = newMind(home, 5, 0, 0, 0), b = newBody(), h = createHeap(3); m.mood = "bursts"; m.leap = { x: 0, z: 0, way: 0, fast: 27, side: 1, swells: 1.6 };
    for (let n = 0; n < 130; n++) { const t = 0.1 + n / 60; m.been = 1.6 + t; lay(m, 0, b, s, land, { leap: m.leap, t }); h.step(b, 1 / 60, ground); } expect(h.closed).toBe(true); const there = h.places.filter((q) => q.much > 0.4); expect(there.length).toBeGreaterThan(h.places.length * 0.75); for (const q of there) { expect(Math.abs(q.y - ground(q.x, q.z))).toBeLessThan(0.6); expect(q.boils).toBeGreaterThan(0.5); }
    // On every side of it: before it, behind it, to the right and to the left.
    for (const a of [0, 1.57, 3.14, 4.71]) expect(there.some((q) => q.ox * Math.sin(a) - q.oz * Math.cos(a) > 0.8), "towards " + a).toBe(true);
  });
});
