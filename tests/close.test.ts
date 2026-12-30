import { describe, expect, it } from "vitest";
import { BESIDE, createCloseness, OPEN } from "../src/walk/close";
import { sightFor } from "../src/walk/eyes";
import { newWalker, type Solid } from "../src/walk/walker";

const flat = { ground: (): number => 0, firm: (): number => 1 }, BODY = 0.34;
/** A wall along x = 0; nobody comes nearer than a body is wide. */
const wall: Solid = (at) => { if (at.x > -BODY) at.x = -BODY; };
const corner = (near: number): number => Math.max(...[2.4, 16 / 9, 0.46].map((a) => { const t = Math.tan(sightFor(a) * Math.PI / 360); return near * Math.hypot(1, t, t * a); }));

describe("what stands close to whoever walks out there", () => {
  it("is never cut open: before it could be, the camera sees from nearer", () => { for (let yaw = 0; yaw < 6.2; yaw += 0.37) for (const far of [BODY, 0.5, corner(OPEN)]) { const c = createCloseness(), w = newWalker(-far, 0, yaw, flat); let near = OPEN; for (let n = 0; n < 4; n++) near = c.step(w, [wall], false, 1 / 60); expect(near, "wall at " + far + ", looking " + yaw.toFixed(2)).toBe(BESIDE); } expect(corner(BESIDE)).toBeLessThan(BODY); });
  it("does not matter further off: there the horizon stays quiet", () => { const c = createCloseness(), w = newWalker(-2, 0, 0, flat); for (let n = 0; n < 30; n++) expect(c.step(w, [wall], false, 1 / 60)).toBe(OPEN); });
  it("holds a moment, so that nothing flickers, and under a ceiling always", () => { const c = createCloseness(), w = newWalker(-0.4, 0, 0, flat); for (let n = 0; n < 8; n++) c.step(w, [wall], false, 1 / 60); w.x = -3; expect(c.step(w, [wall], false, 1 / 60)).toBe(BESIDE); let near = 0; for (let n = 0; n < 60; n++) near = c.step(w, [wall], false, 1 / 60); expect(near).toBe(OPEN); expect(c.step(w, [], true, 1 / 60)).toBe(BESIDE); });
});
