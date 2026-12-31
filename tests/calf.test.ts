// The kid that is brought home: how it is sewn, that it lies in its basket and not through it, and that it lies across somebody's shoulders with its legs in their hands. Whoever waits for it: tests/welcome.test.ts.
import { beforeAll, describe, expect, it } from "vitest";
import { createCalf, type Mood, type Place } from "../src/render/calf";
import { sewCalf } from "../src/render/calf/body";
import { carry, newCarried, type Way } from "../src/render/calf/carry";
import { AT, BASKET, BREAST, EACH, EAR, FLARE, HEAD, HIGH, JOINTS, LEG, LID, LONG, MOST, NECK, spot, STRAP, WIDE } from "../src/render/calf/form";
import { createCraft } from "../src/render/craft";
import { back, frame, place } from "../src/render/craft/frame";
import { FULMAR_KIT } from "../src/render/craft/fulmar";
import { HERON_KIT } from "../src/render/craft/heron";
import { jointsFor } from "../src/render/craft/joints";
import { KESTREL_KIT } from "../src/render/craft/kestrel";
import { LAMMER_KIT } from "../src/render/craft/lammer";
import { SHRIKE_KIT } from "../src/render/craft/shrike";
import { SWIFT_KIT } from "../src/render/craft/swift";

const KITS = { heron: HERON_KIT, swift: SWIFT_KIT, lammer: LAMMER_KIT, shrike: SHRIKE_KIT, fulmar: FULMAR_KIT, kestrel: KESTREL_KIT };

const kid = await createCalf(), bones = (): Float32Array => kid.mesh.skeleton.boneMatrices as Float32Array, EYE = { x: 0, y: 2, z: 5 };
/** Every point of it that hangs on these joints, where it is now. */
function points(from: number, to: number): [number, number, number][] {
  const g = kid.mesh.geometry, p = g.getAttribute("position").array, j = g.getAttribute("skinIndex").array, w = g.getAttribute("skinWeight").array, m = bones(), all: [number, number, number][] = [];
  for (let i = 0; i < p.length / 3; i++) { if (j[i * 4] < from || j[i * 4] > to) continue; const q: [number, number, number] = [0, 0, 0]; for (let n = 0; n < 2; n++) { const o = j[i * 4 + n] * 16, much = w[i * 4 + n]; for (let k = 0; k < 3; k++) q[k] += much * (m[o + k] * p[i * 3] + m[o + 4 + k] * p[i * 3 + 1] + m[o + 8 + k] * p[i * 3 + 2] + m[o + 12 + k]); } all.push(q); } return all;
}
const calm: Mood = { mood: 0, warns: false, kicks: 0, side: 1 }, inBasket = (more: Partial<Place> = {}): Place => ({ basket: frame(), size: 1, hangs: null, sees: null, held: null, wind: 0, gone: false, ...more });
const runs = (q: Mood, p: Place, s = 3, t0 = 0): number => { let t = t0; for (; t < t0 + s; t += 1 / 60) kid.show(q, p, EYE, t, 1 / 60); return t; };
const root = frame(), joint = (j: number, rest: readonly number[]): number[] => { const m = bones(), o = j * 16; return [0, 1, 2].map((k) => m[o + k] * rest[0] + m[o + 4 + k] * rest[1] + m[o + 8 + k] * rest[2] + m[o + 12 + k]); }, far = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("the kid as it is sewn", () => {
  it("has as many triangles as it may have, fewer from afar, and none that is inside out", () => {
    for (const fine of [true, false]) {
      const g = sewCalf(fine), p = g.getAttribute("position").array, n = g.getAttribute("normal").array, j = g.getAttribute("skinIndex").array, ix = g.index!.array, up = Array.from({ length: p.length / 3 }, (_, i) => i), first = (i: number): number => { while (up[i] !== i) i = up[i]; return i; };
      expect(ix.length / 3).toBeLessThanOrEqual(fine ? MOST : MOST * 0.45); for (let i = 0; i < j.length; i += 4) { expect(j[i]).toBeLessThan(JOINTS); expect(j[i + 1]).toBeLessThan(JOINTS); }
      for (let k = 0; k < ix.length; k += 3) { const a = first(ix[k]); up[first(ix[k + 1])] = a; up[first(ix[k + 2])] = a; } const parts = new Map<number, { much: number; joint: number; n: number }>();
      for (let k = 0; k < ix.length; k += 3) {
        const [a, b, c] = [ix[k] * 3, ix[k + 1] * 3, ix[k + 2] * 3], r = first(ix[k]), q = parts.get(r) ?? { much: 0, joint: j[ix[k] * 4], n: 0 }; parts.set(r, q); q.n++;
        const u = [0, 1, 2].map((i) => p[b + i] - p[a + i]), w = [0, 1, 2].map((i) => p[c + i] - p[a + i]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; q.much += x[0] * p[a] + x[1] * p[a + 1] + x[2] * p[a + 2]; if (Math.hypot(...x) > 1e-6) expect(x[0] * (n[a] + n[b] + n[c]) + x[1] * (n[a + 1] + n[b + 1] + n[c + 1]) + x[2] * (n[a + 2] + n[b + 2] + n[c + 2]), String(q.joint)).toBeGreaterThan(0);
      }
      // (What is closed holds something. Ears, the wall of the basket and the straps have two sides, each its own sheet.)
      for (const q of parts.values()) if (q.joint !== BASKET && (q.joint < STRAP || q.joint === LID) && (q.joint < EAR || q.joint > EAR + 1)) expect(q.much, String(q.joint)).toBeGreaterThan(0);
    }
  });
});
describe("in its basket", () => {
  const through = (q: [number, number, number]): number => { const y = Math.min(1, Math.max(0, q[1] / HIGH)), r = 1 + (FLARE - 1) * y; return q[1] > HIGH + 0.01 ? -1 : Math.max(Math.hypot(q[0] / (WIDE * r), q[2] / (LONG * r)) - 1.03, -q[1]); };
  it("lies in it and never through its wall, asleep, awake and frightened; asleep its chin is on the rim, awake its head is high over it", () => {
    for (const [name, mood, most] of [["asleep", 0, 0.03], ["awake", 0.2, 0.03], ["frightened", 0.7, 0.03]] as const) for (const t0 of [0, 7, 31]) {
      kid.hide(); runs({ ...calm, mood }, inBasket(), 3, t0); const all = points(1, 19); expect(all.every((q) => q.every(Number.isFinite))).toBe(true); expect(Math.max(...all.map(through)), name).toBeLessThan(most);
      const head = joint(HEAD, AT.head); if (name === "asleep") { expect(head[1]).toBeGreaterThan(HIGH); expect(head[1]).toBeLessThan(HIGH + 0.12); } if (name === "awake") expect(head[1]).toBeGreaterThan(HIGH + 0.10); if (name === "frightened") expect(head[1]).toBeLessThan(HIGH + 0.08);
    }
  });
  it("throws its hind legs out when it kicks, and lies again afterwards", () => {
    kid.hide(); let t = runs({ ...calm, mood: 0.8 }, inBasket()); const high = (): number => Math.max(...[2, 3].map((l) => joint(LEG + l * EACH + 2, spot(l, 2))[1])), before = high(); for (let i = 0; i < 12; i++) kid.show({ ...calm, mood: 0.8, kicks: 1 }, inBasket(), EYE, t += 1 / 60, 1 / 60); expect(high()).toBeGreaterThan(before + 0.3); runs({ ...calm, mood: 0.2 }, inBasket(), 3, t); expect(high()).toBeLessThan(HIGH);
  });
  it("lays its ears back in the wind", () => { const tip = (): number => { const e = joint(EAR, [AT.ear[0] + 0.1, AT.ear[1] + 0.13, AT.ear[2]]), h = joint(HEAD, AT.head); return e[2] - h[2]; }; kid.hide(); runs({ ...calm, mood: 0.2 }, inBasket()); const still = tip(); kid.hide(); runs({ ...calm, mood: 0.2 }, inBasket({ wind: 40 })); expect(tip()).toBeLessThan(still - 0.04); });
});
describe("on the back of every aircraft", () => {
  beforeAll(() => { const pen = new Proxy({}, { get: (_, name) => name === "getImageData" ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() { /* nothing */ } }), set: () => true }); Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } }); });
  it("stands on the hull, looks to the rear, moves back for whoever sits down there, and joints of the aircraft stay below 256", () => {
    for (const [name, kit] of Object.entries(KITS)) {
      const { z, behind, k, top } = kit.saddle!; expect(top(z), name).toBeGreaterThan(0.1); expect(behind).toBeGreaterThan(z + 0.8); expect(jointsFor(kit.skin.wing.ribs.length), name).toBeLessThanOrEqual(256);
      const m = createCraft(name as keyof typeof KITS, { fine: false }), out = frame(); m.group.position.set(5, 9, -3); m.group.rotation.set(0, -0.6, 0, "YXZ"); expect(m.saddle!(out)).toBe(true); expect(Math.hypot(out[6], out[7], out[8])).toBeCloseTo(k, 3); const rear = [-Math.sin(0.6), Math.cos(0.6)];
      expect((out[6] * rear[0] + out[8] * rear[1]) / k, name).toBeGreaterThan(0.75); expect((out[9] - 5) * rear[0] + (out[11] + 3) * rear[1], name).toBeCloseTo(z, 1); expect(out[10] - 9).toBeGreaterThan(0.1); m.seat!(1, true); m.saddle!(out); expect((out[9] - 5) * rear[0] + (out[11] + 3) * rear[1], name).toBeCloseTo(behind, 1); m.inside(true); expect(m.saddle!(out)).toBe(false); expect(m.saddle!(null)).toBe(false); m.dispose();
    }
  }, 60000);
});
describe("across somebody's shoulders", () => {
  const c = newCarried(), way = (u: number, side: 1 | -1, more: Partial<Way> = {}): Way => ({ u, side, from: back(place(frame(), 0, 0.85, -0.7), -side * Math.PI / 2), size: 1.3, sleeps: 0, looks: [0, 0], strokes: 0, on: 0, waves: 0, neck: kid.neck, t: 0, ...more });
  const held = (u: number, side: 1 | -1, more: Partial<Way> = {}, s = 2): void => { for (let t = 0; t < s; t += 1 / 60) kid.show(calm, inBasket({ basket: u < 1 ? frame() : null, held: { ...carry(c, way(u, side, more), root, root), struggles: 0 } }), EYE, t, 1 / 60); };
  it("lies behind their neck, its feet are in their hands, and its legs are as long as they are", () => {
    for (const side of [1, -1] as const) {
      kid.hide(); held(1, side); const body = points(1, 2), nearest = Math.min(...body.map((q) => q[1] > 1.40 && q[1] < 1.56 ? Math.hypot(q[0], q[2] - 0.02) : 9)); expect(nearest).toBeGreaterThan(0.045); expect(nearest).toBeLessThan(0.13);
      const head = joint(HEAD, AT.head); expect(head[0] * side).toBeGreaterThan(0.14); expect(head[1]).toBeGreaterThan(1.40); expect(head[2]).toBeLessThan(0.05);
      for (let l = 0; l < 4; l++) { const j = LEG + l * EACH, [a, b, d] = [0, 1, 2].map((k) => joint(j + k, spot(l, k as 0))), rest = [0, 1, 2].map((k) => spot(l, k as 0)); expect(far(a, b)).toBeCloseTo(c.size * Math.hypot(rest[0][1] - rest[1][1], rest[0][2] - rest[1][2]), 2); expect(far(b, d)).toBeCloseTo(c.size * Math.hypot(rest[1][1] - rest[2][1], rest[1][2] - rest[2][2]), 2); expect(Math.min(far(d, c.hands[0]), far(d, c.hands[1])), `${side} ${l}`).toBeLessThan(0.05); }
    }
  });
  it("comes there in one go, without a jump, and never through their head", () => {
    for (const side of [1, -1] as const) {
      kid.hide(); held(0, side); let last = joint(BREAST, AT.breast), hands = c.hands.map((q) => [...q]); for (let i = 0; i <= 150; i++) { const u = i / 150; kid.show(calm, inBasket({ held: { ...carry(c, way(u, side), root, root), struggles: 0 } }), EYE, 5 + i / 60, 1 / 60); const now = joint(BREAST, AT.breast); expect(far(now, last)).toBeLessThan(0.07); c.hands.forEach((q, k) => expect(far(q, hands[k])).toBeLessThan(0.07)); last = now; hands = c.hands.map((q) => [...q]); for (const q of points(1, 2)) expect(Math.hypot(q[0] / 0.09, (q[1] - 1.64) / 0.13, q[2] / 0.10), `${side} ${u}`).toBeGreaterThan(1); }
    }
  });
  it("sleeps there with its head hanging, and is stroked along its neck", () => { kid.hide(); held(1, -1, { sleeps: 1 }); const head = joint(HEAD, AT.head), neck = joint(NECK, AT.neck); expect(head[1]).toBeLessThan(neck[1]); kid.hide(); held(1, -1, { strokes: 1, on: 0.5 }); expect(Math.min(...points(3, 3).map((q) => far(q, c.hands[0])))).toBeLessThan(0.08); expect(c.hands[1][1]).toBeLessThan(1.3); });
});
