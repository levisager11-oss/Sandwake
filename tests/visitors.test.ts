// The figures of friends inside of a haven: the same body as on the sand, in the light of a room; and what they do there with their hands.
import { describe, expect, it } from "vitest";
import { newOne, step, tell, type One, type PilotPose } from "../src/render/pilot";
import { makeBody } from "../src/render/pilot/body";
import { FLAME, GROUND, STICK } from "../src/render/pilot/cut";
import { HELD } from "../src/render/pilot/deeds";
import { AT_LIMBS, EACH, FINGERS, HAND, HEAD, LIMBS, SKIRT, WIDTH } from "../src/render/pilot/form";
import { AT_SHONE, ROW, visitorFragment, visitorShadeFragment, visitorShadeVertex, visitorVertex } from "../src/render/inside/visitors.glsl";
import { PLAIN } from "../src/render/inside/looks";
import { Color } from "three";

const pose = (more: Partial<PilotPose>): PilotPose => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, pace: 0, gait: 0, slide: 0, wind: { x: 0, z: 0 }, deed: "none", done: 1, ...more });
const run = (p: PilotPose, seconds = 3, o: One = newOne(1), each?: (o: One) => void): One => { for (let i = 0; i < seconds * 60; i++) { step(o, p, 0, () => (p.deed === "sit" ? p.y - (p.seat ?? 0) : p.y), 1 / 60, true); each?.(o); } return o; };
const joint = (o: One, j: number): [number, number, number] => { const s = o.bones.spots, T = o.turn, x = s[j * 3], y = s[j * 3 + 1], z = s[j * 3 + 2]; return [o.x + T[0] * x + T[3] * y + T[6] * z, o.y + T[1] * x + T[4] * y + T[7] * z, o.z + T[2] * x + T[5] * y + T[8] * z]; };
const far = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("their body", () => {
  it("has no part that is inside out: in a room its light comes from everywhere, and what looks inwards would be black", () => {
    const steps = makeBody(); let made = steps.next(); while (!made.done) made = steps.next(); const { geometry: g } = made.value, at = g.getAttribute("position"), n = g.getAttribute("aNormal"), how = g.getAttribute("aHow"), T = new Float32Array(WIDTH * 4), o = run(pose({})); tell(o, T, 0, 0, 0, new Color(1, 1, 1), 0);
    // The sleeves: every point of them looks away from the arm in it. (They were the ones.)
    let out = 0, all = 0; for (let i = 0; i < at.count; i++) { if (how.getW(i) !== 0 || how.getX(i) % EACH < 8 || how.getX(i) >= SKIRT) continue; const side = at.getX(i) > 0 ? 1 : -1, ax = side * (0.166 + 0.4067 * 0.12), d = [at.getX(i) - ax, at.getZ(i) - 0.016]; if (at.getY(i) > 1.36) continue; const along = (1.402 - at.getY(i)) / 0.9135, mid = side * (0.166 + 0.4067 * along); all++; if ((at.getX(i) - mid) * n.getX(i) + d[1] * n.getZ(i) > 0) out++; } expect(all).toBeGreaterThan(200); expect(out / all).toBeGreaterThan(0.9);
    void STICK; void FLAME; void GROUND;
  });
});

describe("what they do in there", () => {
  it("sitting on a cushion or a bench the hand goes to the stones, softly, and comes back", () => {
    for (const seat of [0.14, 0.42]) for (const [x, z] of [[0.12, -0.66], [0.36, -0.94], [-0.36, -0.94], [-0.36, -0.78]]) { const at = { x, y: seat + 0.30, z }, o = newOne(2), p = pose({ deed: "sit", y: seat, seat, faces: 0, done: 0 }); run(p, 2, o); const lap = joint(o, FINGERS); let last = lap, most = 0;
      for (let i = 0; i <= 40; i++) { step(o, { ...p, at, done: Math.min(1, i / 30) }, 0, () => 0, 1 / 60, true); const now = joint(o, FINGERS); most = Math.max(most, far(now, last)); last = now; } expect(far(last, [at.x, at.y, at.z]), `seat ${seat}, ${x} ${z}`).toBeLessThan(0.13); expect(most).toBeLessThan(0.07); expect(joint(o, HEAD)[1]).toBeGreaterThan(seat + 0.45);
      for (let i = 30; i >= 0; i--) step(o, { ...p, at, done: i / 30 }, 0, () => 0, 1 / 60, true); expect(far(joint(o, FINGERS), lap)).toBeLessThan(0.05); }
  });
  it("at a wheel both hands go round, one up and one down; a tile is held before the breast, between both", () => {
    const o = newOne(0); let high = -9, low = 9, both = 0; run(pose({ deed: "turn" }), 1, o); run(pose({ deed: "turn" }), 6, o, () => { const r = joint(o, HAND), l = joint(o, HAND + EACH); high = Math.max(high, r[1]); low = Math.min(low, r[1]); both = Math.max(both, Math.abs(r[1] - l[1])); expect(r[2]).toBeLessThan(-0.15); expect(l[2]).toBeLessThan(-0.15); expect(r[0]).toBeGreaterThan(l[0]); }); expect(high - low).toBeGreaterThan(0.15); expect(both).toBeGreaterThan(0.15);
    const h = run(pose({ deed: "hold", yaw: 1.2, x: 4, z: 5 })), r = joint(h, FINGERS), l = joint(h, FINGERS + EACH), mid = [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2, (r[2] + l[2]) / 2]; expect(far(r, l)).toBeGreaterThan(0.14); expect(far(r, l)).toBeLessThan(0.36); expect(far(mid, [4 - HELD.z * Math.sin(h.yaw), HELD.y, 5 + HELD.z * Math.cos(h.yaw)])).toBeLessThan(0.16);
  });
  it("whoever sits down does not slide there: they are on their feet, then on the seat, and the body goes from the one to the other", () => {
    const o = newOne(3), stands = pose({ x: 0, z: 0 }), sits = pose({ x: 0.1, z: -0.7, y: 0.14, deed: "sit", seat: 0.14, faces: Math.PI }); run(stands, 1, o); let last = joint(o, HEAD), most = 0; for (let i = 0; i < 120; i++) { step(o, sits, 0, () => 0, 1 / 60, true); const now = joint(o, HEAD); most = Math.max(most, far(now, last)); last = now; } expect(most).toBeLessThan(0.05); expect(last[1]).toBeLessThan(1.1);
  });
});

describe("their light", () => {
  it("stands behind the numbers of the pilot, and the shaders read it there", () => {
    expect(AT_SHONE + 8).toBe(ROW); expect(ROW).toBeGreaterThan(WIDTH); const v = visitorVertex(PLAIN.sun), f = visitorFragment(PLAIN.sun), sv = visitorShadeVertex, sf = visitorShadeFragment(PLAIN.sun);
    for (const s of [v, f, sv, sf]) { expect(s).not.toMatch(/undefined|NaN|\[object/); expect((s.match(/\{/g) ?? []).length).toBe((s.match(/\}/g) ?? []).length); expect(s).not.toMatch(/\batan\s*\(/); } expect(v).toContain(`told(${AT_LIMBS} + 2 * i, row)`); expect(v).toContain(`i < ${LIMBS}`); expect(sf).toContain(`told(${AT_SHONE}, row)`);
    // Nothing of the desert is asked for in there.
    for (const s of [v, f]) for (const no of ["sandAt", "uLamp;", "reaches(", "shaded(", "airLight", "uEye;"]) expect(s).not.toContain(no);
  });
});
