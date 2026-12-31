// The figure in the hood: what it may cost, and its stick, which stays in the fist and out of the head, the body and the ground, whatever its bearer does.
import { describe, expect, it } from "vitest";
import { newOne, step, type PilotPose } from "../src/render/pilot";
import { makeBody } from "../src/render/pilot/body";
import { CHEST, EACH, FLARE, HAND, HEAD, JOINTS, PELVIS, SKIRT, TAIL } from "../src/render/pilot/form";
import type { Deed } from "../src/render/pilot/deeds";
import { DOWN, UP } from "../src/render/pilot/wanderer";
import { newWalker, walk, type Legs } from "../src/walk/walker";

const DT = 1 / 60, flat = { ground: () => 0 }, still: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 };
type One = ReturnType<typeof newOne>;
const joint = (o: One, j: number): number[] => [0, 1, 2].map((k) => o.bones.spots[j * 3 + k]);
/** Along the stick, which stands up its own y. */
const along = (o: One, y: number): number[] => { const { m } = o.bones, i = FLARE * 12; return [0, 1, 2].map((k) => m[i + 9 + k] + m[i + 3 + k] * y); };
/** How far a place is from the stick (m). */
function off(o: One, p: number[]): number { let least = 9; for (let y = -DOWN; y <= UP; y += 0.02) { const q = along(o, y); least = Math.min(least, Math.hypot(...q.map((v, k) => v - p[k]))); } return least; }

describe("the figure in the hood", () => {
  it("costs little more than a pilot, and hangs on the same joints", () => {
    const steps = makeBody(true); let made = steps.next(); while (!made.done) made = steps.next(); const { geometry: g, triangles } = made.value, how = g.getAttribute("aHow"), at = g.getAttribute("position"), n = g.getAttribute("aNormal");
    expect(triangles[0]).toBeLessThanOrEqual(8500); expect(triangles[1]).toBeLessThanOrEqual(1350); expect(triangles[2]).toBeLessThanOrEqual(230); expect(at.count).toBeLessThan(65536);
    for (let k = 0; k < how.count; k++) { const a = how.getX(k); expect(a >= SKIRT ? a <= TAIL : a < JOINTS && how.getY(k) < JOINTS).toBe(true); expect(Number.isFinite(at.getX(k) + at.getY(k) + at.getZ(k))).toBe(true); if (a < SKIRT) expect(Math.abs(Math.hypot(n.getX(k), n.getY(k), n.getZ(k)) - 1)).toBeLessThan(0.03); }
  });
  const does: [string, Partial<PilotPose> & { deed: Deed }, Partial<Legs>, number][] = [
    ["stands", { deed: "none" }, {}, 6], ["waves", { deed: "wave", done: 1 }, {}, 6], ["walks", { deed: "none" }, { y: 1 }, 6], ["runs", { deed: "none" }, { y: 1, run: true }, 6], ["walks in a bow", { deed: "none" }, { y: 1, turn: 0.014 }, 6],
    ["sits by the fire", { deed: "sit", seat: 0, faces: 0 }, {}, 5], ["sits behind a pilot", { deed: "sit", seat: 0.4, faces: 0, done: 1, at: { x: 0.3, y: 0.3, z: -0.25 }, also: { x: -0.3, y: 0.3, z: -0.25 } }, {}, 5],
  ];
  for (const [name, more, legs, seconds] of does) it(name + " with the stick in the left hand, clear of head and body, its foot on the ground", () => {
    const o = newOne(0, true), w = newWalker(0, 0, 0, flat); let head = 9, body = 9, fist = 0, low = 9, high = -9;
    for (let i = 0; i < seconds * 60; i++) {
      walk(w, { ...still, ...legs }, flat, [], DT); w.steps.length = 0; step(o, { ...w, wind: { x: 3, z: 0 }, done: 0, ...more }, 1, flat.ground, DT, false); if (i < 90) continue;
      const h = joint(o, HEAD); head = Math.min(head, off(o, [h[0], h[1] + 0.11, h[2]])); body = Math.min(body, off(o, joint(o, CHEST)), off(o, joint(o, PELVIS))); fist = Math.max(fist, off(o, joint(o, HAND + EACH))); const tip = along(o, -DOWN)[1]; low = Math.min(low, tip); high = Math.max(high, tip);
    }
    expect(head, "head").toBeGreaterThan(0.16); expect(body, "body").toBeGreaterThan(0.17); if (more.seat !== 0.4) { expect(fist, "fist").toBeLessThan(0.13); expect(low, "tip").toBeGreaterThan(more.deed === "sit" ? -0.75 : -0.09); } if (!legs.run && more.deed !== "sit") expect(high).toBeLessThan(0.24);
  });
  it("climbs up with it, and it goes from the hand to the seat without a leap", () => {
    const o = newOne(0, true); let was: number[] | null = null, most = 0; for (let i = 0; i < 90; i++) step(o, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, pace: 0, gait: 0, slide: 0, wind: { x: 0, z: 0 }, deed: "none", done: 0 }, 1, flat.ground, DT, false);
    for (let i = 0; i <= 144 + 60; i++) { const u = i / 144; step(o, { x: 0, y: u < 1 ? 0 : 1.5, z: u < 1 ? 0 : -1.3, yaw: u < 1 ? 0 : Math.PI, pitch: 0, pace: 0, gait: 0, slide: 0, wind: { x: 0, z: 0 }, deed: u < 1 ? "board" : "sit", done: u, at: { x: 0, y: 1.5, z: -1.3 }, faces: Math.PI, seat: 0.4 }, 1, flat.ground, DT, false); const T = o.turn, p = along(o, 0), q = [0, 1, 2].map((k) => [o.x, o.y, o.z][k] + T[k] * p[0] + T[3 + k] * p[1] + T[6 + k] * p[2]); if (was) most = Math.max(most, Math.hypot(...q.map((v, k) => v - was![k]))); was = q; }
    expect(most).toBeLessThan(0.16);
  });
});
