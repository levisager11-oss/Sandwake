// All aircraft, the raider's too, checked without a picture: true to their measures, nothing pulled apart, not dearer than agreed.
import { describe, expect, it } from "vitest";
import type { WingSide } from "../src/core/types";
import { CRAFTS, RAIDER, SPECS } from "../src/flight/spec";
import { newPose } from "../src/flight/wings";
import { CELLS } from "../src/render/craft/cells";
import { frame } from "../src/render/craft/frame";
import type { Model } from "../src/render/craft";
import { FULMAR_KIT } from "../src/render/craft/fulmar";
import { HERON_KIT } from "../src/render/craft/heron";
import { KESTREL_KIT } from "../src/render/craft/kestrel";
import { jointsFor, sideOf } from "../src/render/craft/joints";
import { LAMMER_KIT } from "../src/render/craft/lammer";
import { createLife } from "../src/render/craft/life";
import type { Kit } from "../src/render/craft/model";
import { RAIDER_KIT } from "../src/render/craft/raider";
import { NODES, createRig, solve } from "../src/render/craft/rig";
import { SHRIKE_KIT } from "../src/render/craft/shrike";
import { createSkin } from "../src/render/craft/skin";
import { AFAR, CAST, FULL, Solid } from "../src/render/craft/solid";
import { SWIFT_KIT } from "../src/render/craft/swift";
import { buildLeg, buildTail, createLeg, createTail, feetOf, solveLeg, solveTail } from "../src/render/craft/tail";

const KITS: Record<Model, Kit> = { heron: HERON_KIT, swift: SWIFT_KIT, lammer: LAMMER_KIT, shrike: SHRIKE_KIT, fulmar: FULMAR_KIT, kestrel: KESTREL_KIT, raider: RAIDER_KIT };
/** Triangles agreed on: in full, from where one flies, and into the shadow. A phone that is warm has only half its strength. */
const BUDGET: Record<Model, readonly [number, number, number]> = { heron: [47742, 25000, 8000], swift: [47742, 18000, 8000], lammer: [62000, 32000, 8000], shrike: [28000, 11000, 2500], fulmar: [46000, 14000, 4000], kestrel: [47742, 18000, 8000], raider: [Infinity, 14000, 1500] };
const side = (s: Partial<WingSide> = {}): WingSide => ({ flap: 0.06, sweep: 0, twist: 0, fold: 0, hand: 0.1, billow: 0.5, ...s });
const KINDS = ["none", "light", "heavy", "fragile", "urgent"] as const;

describe.each(([...CRAFTS, "raider"] as Model[]).map((c) => [c, KITS[c]] as const))("the model of the %s", (name, kit) => {
  const { wing } = kit.skin, spec = name === "raider" ? RAIDER : SPECS[name];
  const reach = (s: Partial<WingSide>): number => {
    const rig = createRig(wing);
    solve(wing, rig, side(s), 0, 0, 0);
    return Math.max(...rig.ribs.map((r) => r[NODES - 1][9]));
  };

  it("spans what the flight says, and folds to a third", () => {
    expect(2 * reach({}) / spec.span).toBeGreaterThan(0.93);
    expect(2 * reach({}) / spec.span).toBeLessThan(1.07);
    expect(reach({ fold: 1, flap: 0, hand: 0 })).toBeLessThan(0.36 * reach({}));
  });

  it("stands as high as the flight says", () => {
    expect(feetOf(kit.legs)).toBeCloseTo(-spec.stand, 1);
    const leg = createLeg();
    solveLeg(kit.legs, leg, 1, { thigh: 0, shank: 0, sway: 0 }, 0);
    expect(leg.toes[10]).toBeCloseTo(-spec.stand + 0.066 * kit.legs.stout, 1);
  });

  it("keeps every ram in one piece through the whole beat", () => {
    const rig = createRig(wing), low = kit.rams.map(() => Infinity), high = kit.rams.map(() => 0);
    for (let flap = -0.5; flap <= 0.86; flap += 0.08) for (let fold = 0; fold <= 1; fold += 0.1) for (const sweep of [-0.2, 0, 0.2, name === "swift" ? 0.45 : 0.2]) for (const twist of [-0.3, 0, 0.3]) {
      // A closed wing no longer beats.
      if (fold > 0.5 && Math.abs(flap) > 0.45) continue;
      solve(wing, rig, side({ flap, fold, sweep, twist }), 0, 0, 0);
      const a = rig.arm;
      kit.rams.forEach(({ from, to }, i) => {
        const d = Math.hypot(...[0, 1, 2].map((c) => a[9 + c] + a[c] * to[0] + a[3 + c] * to[1] + a[6 + c] * to[2] - from[c]));
        low[i] = Math.min(low[i], d); high[i] = Math.max(high[i], d);
      });
    }
    kit.rams.forEach(({ barrel, rod }, i) => {
      expect(low[i], `ram ${i}, shortest`).toBeGreaterThan(Math.max(barrel, rod));
      if (rod) expect(high[i], `ram ${i}, longest`).toBeLessThan(barrel + rod - 0.02);
    });
  });

  const built = (detail: number): Solid => {
    const s = new Solid(detail, kit.seen, kit.spare?.[detail]), joint = (left: number): number => sideOf(left, wing.ribs.length);
    for (const _ of kit.build(s, CELLS, joint)) { /* piece by piece */ }
    buildTail(s, kit.skin.tail, CELLS);
    for (let left = 0; left < 2; left++) buildLeg(s, kit.legs, joint(left), left === 1, CELLS);
    for (const k of KINDS) s.variant(k, () => kit.cargo(s, CELLS, k));
    return s;
  };

  it("costs no more than agreed, with any load", () => {
    const skin = createSkin(kit.skin), cloth = skin.geometry, soft = cloth.drawRange.count / 3;
    skin.cast(true);
    const veil = cloth.drawRange.count / 3;
    const most = (s: Solid): number => s.triangles + Math.max(...KINDS.map((k) => s.variants.get(k)!.length / 3));
    const glass = (kit.glass?.().index!.count ?? 0) / 3;
    expect(most(built(FULL)) + soft + glass).toBeLessThan(BUDGET[name][0]);
    expect(most(built(AFAR)) + soft + glass).toBeLessThan(BUDGET[name][1]);
    expect(most(built(CAST)) + veil).toBeLessThan(BUDGET[name][2]);
  });

  it("is sound in every form, and turns to its shadow and back", () => {
    // Joints are numbered with one byte.
    expect(jointsFor(wing.ribs.length)).toBeLessThanOrEqual(256);
    for (const detail of [FULL, AFAR]) {
      const g = built(detail).castBy(built(CAST)).geometry(), points = g.getAttribute("position").count, index = g.index!.array;
      for (const a of ["position", "normal", "uv"]) expect((g.getAttribute(a).array as Float32Array).every(Number.isFinite), a).toBe(true);
      expect(Math.max(...[...g.getAttribute("skinIndex").array].slice(0, 100000))).toBeLessThan(jointsFor(wing.ribs.length));
      for (const k of KINDS) {
        g.show(k);
        const seen = { ...g.drawRange };
        g.cast(true);
        const shadow = { ...g.drawRange };
        g.cast(false);
        expect(g.drawRange).toEqual(seen);
        expect(shadow.start).toBeGreaterThanOrEqual(seen.start + seen.count);
        expect(shadow.start + shadow.count).toBeLessThanOrEqual(index.length);
        for (const { start, count } of [seen, shadow]) for (let i = start; i < start + count; i++) if (index[i] >= points) throw new Error("a triangle without a point");
      }
    }
  });

  it("has a skin without holes in any pose, also in wild ones", () => {
    const skin = createSkin(kit.skin), life = createLife(kit.soft), pose = newPose(), rigs = [createRig(wing), createRig(wing)], fan = createTail(kit.skin.tail), neck = frame();
    const normal = skin.geometry.getAttribute("normal").array as Float32Array, position = skin.geometry.getAttribute("position").array as Float32Array;
    for (let i = 0; i < 240; i++) {
      const t = i / 60, wild = i > 180 ? 3 : 1;
      pose.phase = (t * spec.rateFull) % 1; pose.power = i < 120 ? 1 : 0; pose.shiver = i % 90 / 90; pose.stand = i > 160 ? 1 : 0;
      for (const [k, s] of [pose.left, pose.right].entries()) { s.flap = wild * (0.1 + 0.6 * Math.cos(t * 9)); s.fold = i < 60 ? 0 : Math.min(1, (i - 60) / 60); s.hand = 0.3 * Math.sin(t * 9 + k); s.billow = wild * Math.sin(t * 7); s.twist = 0.2 * wild; }
      const p = kit.manner ? kit.manner(pose, 20 + i, t, { ...newPose() }) : pose;
      life.update(p, i > 200 ? 0 : 20 + i, 1 / 60);
      for (let left = 0; left < 2; left++) { solve(wing, rigs[left], left ? p.left : p.right, p.shiver, t, 0, life.sides[left]); skin.wing(left, rigs[left], life.sides[left], life, neck, p.right.fold); }
      solveTail(kit.skin.tail, fan, life.tail.spread, life.tail.tip, life.tail.roll, life.tail.lag, p.shiver, t);
      skin.tail(fan.vanes, 0, p.shiver, t);
      skin.ribbons(rigs, neck, fan.hub, life, 20 + i, t, 1 / 60);
      for (let k = 0; k < normal.length; k += 3) if (!(Math.hypot(normal[k], normal[k + 1], normal[k + 2]) > 0.5)) throw new Error(`point ${k / 3} has no direction in picture ${i}`);
      for (let k = 0; k < position.length; k++) if (!(Math.abs(position[k]) < 40)) throw new Error(`point ${k / 3} is lost in picture ${i}`);
    }
  });

  it("paints every piece of cloth inside the sheet", () => {
    const { pieces, rows } = kit.skin.sheet, skin = createSkin(kit.skin);
    for (const p of pieces) { expect(p.y).toBeGreaterThanOrEqual(2 * rows); expect(p.y + p.h).toBeLessThanOrEqual(1024); expect(p.x + p.w).toBeLessThanOrEqual(1024.01); }
    for (const v of skin.geometry.getAttribute("uv").array) expect(v >= 0 && v <= 1).toBe(true);
    for (const r of kit.skin.ribbons) expect(r.piece).toBeLessThan(pieces.length);
  });
});

describe("a wing that snaps", () => {
  const { wing } = RAIDER_KIT.skin;
  const tip = (snap: number): readonly number[] => { const rig = createRig(wing); solve(wing, rig, side(), 0, 0, 0, null, snap); return [...rig.ribs[wing.tip][NODES - 1].slice(9), ...rig.hand.slice(9)]; };

  it("hangs from the wrist, and is whole again without a trace", () => {
    const whole = tip(0), broken = tip(1.05);
    expect(broken[1]).toBeLessThan(whole[1] - 2.5);
    // The wrist itself stays where it is.
    for (let i = 3; i < 6; i++) expect(broken[i]).toBeCloseTo(whole[i], 5);
    expect(tip(0)).toEqual(whole);
  });
});

describe("the raider's sails", () => {
  it("are torn otherwise on each side, and never beyond the frame", () => {
    const { torn, gone, panels } = RAIDER_KIT.skin;
    let other = 0, holes = 0;
    for (let p = 0; p < panels; p++) for (let u = 0; u <= 1; u += 0.1) {
      const a = torn!(0, p, u), b = torn!(1, p, u);
      for (const t of [a, b]) { expect(t).toBeGreaterThanOrEqual(0); expect(t).toBeLessThan(0.6); }
      if (Math.abs(a - b) > 0.02) other++;
      for (let v = 0; v <= 1; v += 0.1) for (let k = 0; k < 2; k++) if (gone!(k, p, u, v)) holes++;
    }
    expect(other).toBeGreaterThan(30);
    expect(holes).toBeGreaterThan(20);
  });
});
