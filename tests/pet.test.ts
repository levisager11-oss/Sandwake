// The frightened animal on the aircraft: a calf in a basket, part of the mesh, that shows how it is.
import { describe, expect, it } from "vitest";
import { CELLS } from "../src/render/craft/cells";
import { frame, type Frame } from "../src/render/craft/frame";
import { jointsFor, petAt, PETS } from "../src/render/craft/joints";
import { buildPet, createPet, type PetState } from "../src/render/craft/pet";
import { AFAR, CAST, FULL, Solid } from "../src/render/craft/solid";
import { FULMAR_KIT } from "../src/render/craft/fulmar";
import { HERON_KIT } from "../src/render/craft/heron";
import { KESTREL_KIT } from "../src/render/craft/kestrel";
import { LAMMER_KIT } from "../src/render/craft/lammer";
import { SHRIKE_KIT } from "../src/render/craft/shrike";
import { SWIFT_KIT } from "../src/render/craft/swift";

const KITS = { heron: HERON_KIT, swift: SWIFT_KIT, lammer: LAMMER_KIT, shrike: SHRIKE_KIT, fulmar: FULMAR_KIT, kestrel: KESTREL_KIT };
const calm: PetState = { mood: 0, warns: false, kicks: 0, side: 1 };
/** So many seconds like this; and then where the six joints are. */
const after = (q: PetState, seconds = 4, more: PetState = q): readonly Frame[] => { const p = createPet(), base = frame(); let t = 0; for (; t < seconds; t += 1 / 60) p.move(q, base, t, 1 / 60); for (let k = 0; k < 8; k++, t += 1 / 60) p.move(more, base, t, 1 / 60); return p.frames.map((f) => f.slice() as Frame); };
const [, BELLY, NECK, HEAD, EARS, HEELS] = [0, 1, 2, 3, 4, 5];
/** How a joint's own upright stands: 1 straight up. */
const upright = (f: Frame): number => f[4];

describe("the calf in its basket", () => {
  it("costs few triangles and no joint too many, and is there on every aircraft", () => {
    for (const [name, kit] of Object.entries(KITS)) {
      expect(kit.pet, name).toBeDefined(); expect(kit.pet!.top(kit.pet!.z)).toBeGreaterThan(0.1); expect(kit.pet!.behind).toBeGreaterThan(kit.pet!.z + 0.8); const { ribs } = kit.skin.wing, first = petAt(ribs.length, kit.ropes.length); expect(jointsFor(ribs.length, kit.ropes.length), name).toBeLessThanOrEqual(256);
      const [full, afar, cast] = [FULL, AFAR, CAST].map((detail) => { const s = new Solid(detail, kit.seen); buildPet(s, CELLS, first); return (s.extras.get("pet")?.length ?? 0) / 3; }); expect(full, name).toBeLessThan(1500); expect(full).toBeGreaterThan(600); expect(afar, name).toBeLessThan(full); expect(afar).toBeGreaterThan(150); expect(cast).toBe(0);
    }
    const s = new Solid(FULL, 0.01); buildPet(s, CELLS, 40); const g = s.geometry(), on = g.getAttribute("skinIndex").array; for (let i = 0; i < on.length; i += 4) { expect(on[i]).toBeGreaterThanOrEqual(40); expect(on[i]).toBeLessThan(40 + PETS); }
    for (const v of g.getAttribute("normal").array) expect(Number.isFinite(v)).toBe(true);
  });
  it("shows its fear without a sound: asleep on the rim, head up, pressed into the corner with its ears back, and kicking", () => {
    const asleep = after(calm), wakes = after({ ...calm, mood: 0.25 }), hides = after({ ...calm, mood: 0.55 }), kicks = after({ ...calm, mood: 0.8 }, 4, { ...calm, mood: 0.8, kicks: 1 });
    expect(wakes[HEAD][10]).toBeGreaterThan(asleep[HEAD][10] + 0.25); expect(hides[HEAD][10]).toBeLessThan(wakes[HEAD][10] - 0.12); expect(upright(wakes[NECK])).toBeGreaterThan(0.85); expect(upright(asleep[NECK])).toBeLessThan(0.4);
    expect(hides[BELLY][11]).toBeLessThan(wakes[BELLY][11] - 0.06); /* (The ears, against the head they stand on.) */ const ears = (o: readonly Frame[]): number => o[EARS][3] * o[HEAD][3] + o[EARS][4] * o[HEAD][4] + o[EARS][5] * o[HEAD][5]; expect(ears(hides)).toBeLessThan(ears(wakes) - 0.4);
    const long = (f: Frame): number => Math.hypot(f[3], f[4], f[5]); expect(long(kicks[HEELS])).toBeGreaterThan(0.6); for (const o of [asleep, wakes, hides]) expect(long(o[HEELS])).toBeLessThan(0.05); expect(kicks[BELLY][10]).toBeGreaterThan(hides[BELLY][10] + 0.1);
  });
  it("never leaves its basket by itself, and nothing about it jumps", () => {
    const p = createPet(), base = frame(); let was: Float64Array[] | null = null, worst = 0;
    for (let i = 0; i < 60 * 60; i++) { const t = i / 60, mood = 0.5 - 0.5 * Math.cos(t * 0.21), k = mood > 0.6 && t % 3 < 0.42 ? Math.sin(Math.PI * (t % 3) / 0.42) : 0; p.move({ mood, warns: mood > 0.6 && t % 3 > 2.2, kicks: k, side: 1 }, base, t, 1 / 60); const b = p.frames[BELLY]; expect(Math.hypot(b[9] / 0.4, b[11] / 0.5)).toBeLessThan(0.8); if (was) for (const n of [BELLY, NECK, HEAD]) worst = Math.max(worst, Math.hypot(p.frames[n][9] - was[n][9], p.frames[n][10] - was[n][10], p.frames[n][11] - was[n][11])); was = p.frames.map((f) => f.slice()); }
    expect(worst).toBeLessThan(0.12);
  });
  it("lies in somebody's arms once it has been lifted out", () => {
    const o = after({ ...calm, held: { x: 1.4, y: 1.1, z: 0.2, yaw: 0.5, much: 1 } }); expect(Math.hypot(o[BELLY][9] - 1.4, o[BELLY][10] - 1.1, o[BELLY][11] - 0.2)).toBeLessThan(0.05); expect(o[0][9]).toBeCloseTo(0, 1);
  });
});
