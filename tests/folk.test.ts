import { describe, expect, it } from "vitest";
import type { Does, Mask, Somebody } from "../src/inside/folk";
import { createFolk, HELD, move, newOne, POINTS, tailor, type One } from "../src/render/inside/folk";
import { ANKLE, EACH, FOOT, HAND, HEAD, SHIN, THIGH, TOES } from "../src/render/pilot/form";
import { CLOAK, CLOAK_COLS, CLOAK_ROWS, INDEX_TIP, JOINTS, SKIRT, SKIRT_COLS, SKIRT_ROWS, TAIL } from "../src/render/inside/folk/form";
import type { Store } from "../src/render/inside/folk/sew";
import { lookOf, PIECES } from "../src/render/inside/folk/wear";

const DT = 1 / 60, flat = (): number => 0, MASKS: Mask[] = ["leather", "brass", "glass", "veil", "green"], DOES: Does[] = ["stands", "sits", "squats", "sleeps", "stirs", "kneads", "sews", "tends", "carries", "studies", "beckons", "points", "plays", "turns"];
/** Somebody at the zero who looks towards -z, with something before them that suits what they do. */
const somebody = (does: Does, more: Partial<Somebody> = {}): Somebody => {
  const at: Partial<Record<Does, [number, number, number]>> = { stirs: [0, 0.8, -0.5], kneads: [0, 0.9, -0.45], tends: [0.1, 0.12, -1.1], studies: [0.1, 1.45, -0.5], points: [2, 1.3, -3], plays: [0.05, 0.15, -0.5], turns: [0, 1.1, -0.48] }, seat = does === "sits" ? 0.45 : 0;
  return { id: 3, mask: "veil", x: 0, y: seat, z: 0, yaw: 0, does, pace: 0, looks: null, at: at[does] ?? null, seat, speaks: 0, nods: 0, ...more };
};
const run = (o: One, s: Somebody, seconds: number, each?: (t: number) => void): void => { for (let i = 0; i < seconds * 60; i++) { move(o, s, flat, DT, false); each?.(i * DT); } };
/** Where a joint is in the room. */
const joint = (o: One, j: number): number[] => { const { spots } = o.doing.bones, w = o.stand, x = spots[j * 3], z = spots[j * 3 + 2]; return [(w.x + w.cos * x - w.sin * z) * o.k, (w.y + spots[j * 3 + 1]) * o.k, (w.z + w.sin * x + w.cos * z) * o.k]; };
/** Where the tip of the right first finger is: a little beyond its last joint, the way the arm was cut. */
const fingertip = (o: One): number[] => { const m = o.doing.bones.m, h = INDEX_TIP * 12, s = Math.sin(24 * Math.PI / 180), c = Math.cos(24 * Math.PI / 180), l = 0.278 + 0.252 + 0.092 + 0.080, p = [0.166 + s * l, 1.402 - c * l, 0.016 - 0.0315], f = (k: number): number => m[h + k] * p[0] + m[h + 3 + k] * p[1] + m[h + 6 + k] * p[2] + m[h + 9 + k], w = o.stand; return [(w.x + w.cos * f(0) - w.sin * f(2)) * o.k, (w.y + f(1)) * o.k, (w.z + w.sin * f(0) + w.cos * f(2)) * o.k]; };
/** Which way that finger points. */
const pointing = (o: One): number[] => { const m = o.doing.bones.m, h = INDEX_TIP * 12, s = Math.sin(24 * Math.PI / 180), c = Math.cos(24 * Math.PI / 180), f = (k: number): number => m[h + k] * s - m[h + 3 + k] * c, w = o.stand; return [w.cos * f(0) - w.sin * f(2), f(1), w.sin * f(0) + w.cos * f(2)]; };
const far = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

let made: Store | null = null, longest = 0;
function store(): Store { if (made) return made; const steps = tailor(); for (;;) { const t = performance.now(), s = steps.next(); longest = Math.max(longest, performance.now() - t); if (s.done) return made = s.value.store; } }

describe("the clothes of the people inside", () => {
  it("stay within what they may cost", () => {
    const { pieces } = store(), near: number[] = []; let plain = 0, points = 0;
    for (const mask of MASKS) for (let id = 0; id < 150; id++) { let a = 0, b = 0, p = 0; for (const [name] of lookOf(id, mask).worn) { const it = pieces.get(name)!; a += it.index[0][1] / 3; b += it.index[1][1] / 3; p += it.points[0][1] + it.points[1][1]; } near.push(a); plain = Math.max(plain, b); points = Math.max(points, p); }
    near.sort((a, b) => a - b); expect(near[near.length >> 1]).toBeLessThan(6000); expect(near[near.length - 1]).toBeLessThan(6700); expect(plain).toBeLessThan(1500); expect(points).toBeLessThanOrEqual(POINTS);
    for (const tool of [["jar"], ["ladle"], ["poker"], ["needle", "mending"]]) expect(tool.reduce((n, name) => n + pieces.get(name)!.points[0][1] + pieces.get(name)!.points[1][1], 0)).toBeLessThanOrEqual(HELD);
  });
  it("hang on joints there are, and every point has a place and faces somewhere", () => {
    const s = store(), n = s.at.length / 3; expect(s.pieces.size).toBe(Object.keys(PIECES).length);
    let joints = true, sound = true, long = 0;
    for (let k = 0; k < n; k++) {
      const a = s.how[k * 4], b = s.how[k * 4 + 1]; joints &&= a < JOINTS && b < JOINTS || a >= SKIRT && a <= TAIL; sound &&= Number.isFinite(s.at[k * 3] + s.at[k * 3 + 1] + s.at[k * 3 + 2] + s.on[k * 2] + s.on[k * 2 + 1] + s.fold[k * 2] + s.fold[k * 2 + 1]);
      long = Math.max(long, Math.abs(Math.hypot(s.normal[k * 4], s.normal[k * 4 + 1], s.normal[k * 4 + 2]) - 127));
      /* (Round about it counts from 0: what lies before that is drawn as a flat plate in front.) */ if (a === SKIRT) joints &&= s.at[k * 3] >= 0 && s.at[k * 3] <= SKIRT_COLS + 0.01 && s.at[k * 3 + 1] <= SKIRT_ROWS - 0.99; if (a === CLOAK) joints &&= s.at[k * 3] <= CLOAK_COLS - 1;
    }
    expect(joints).toBe(true); expect(sound).toBe(true); expect(long).toBeLessThan(3);
  });
  it("are never quite the same twice, and nobody shows a face", () => {
    const seen = new Set<string>();
    for (let id = 0; id < 60; id++) for (const mask of MASKS) {
      const l = lookOf(id, mask), names = l.worn.map((w) => w[0]); expect(lookOf(id, mask)).toEqual(l); if (mask !== "green") seen.add(names.join() + Array.from(l.dyes).map((v) => v.toFixed(2)).join() + l.tall.toFixed(3)); expect(names).toContain("under");
      expect(names.includes("green")).toBe(mask === "green");
      expect(mask === "leather" ? names.includes("snout") && names.includes("goggles") : mask === "brass" ? names.includes("plate") : mask === "glass" ? names.includes("short") && ["visor", "broadglass", "hoodglass"].some((g) => names.includes(g)) : mask === "veil" ? names.includes("gauze") && ["veil", "tucked"].some((v) => names.includes(v)) : true).toBe(true);
      expect(new Set(names).size).toBe(names.length); expect(names.every((n) => n in PIECES)).toBe(true); expect(l.tall).toBeGreaterThan(0.9); expect(l.tall).toBeLessThan(1.09);
    }
    expect(seen.size).toBe(240);
  });
});

describe("what they do", () => {
  it("goes from each thing to each other one without a jump, with limbs as long as they are, and never through the floor", () => {
    for (const a of DOES) for (const b of DOES) {
      if (a === b) continue; const o = newOne(somebody(a)); run(o, somebody(a), 0.7); let was: number[][] | null = null, quick = 0, thighs = 0, shins = 0, low = 9, which = 0;
      run(o, somebody(b), 2.9, () => {
        const now = [joint(o, HEAD), joint(o, HAND), joint(o, HAND + EACH)]; if (was) now.forEach((p, k) => { quick = Math.max(quick, far(p, was![k]) / DT / (k ? 1.8 : 1)); }); was = now;
        for (const e of [0, EACH]) { thighs = Math.max(thighs, Math.abs(far(joint(o, THIGH + e), joint(o, SHIN + e)) / o.k - 0.428)); shins = Math.max(shins, Math.abs(far(joint(o, SHIN + e), joint(o, FOOT + e)) / o.k - 0.404)); }
        for (let j = 0; j < 38; j++) if (j !== 5) { const y = o.doing.bones.spots[j * 3 + 1] + o.stand.y; if (y < low) { low = y; which = j; } }
      });
      expect(thighs).toBeLessThan(0.005); expect(shins).toBeLessThan(0.005); expect(low, `${a} to ${b}, joint ${which}`).toBeGreaterThan(-0.07);
      expect(quick, `${a} to ${b}`).toBeLessThan(4.6);
    }
  });
  it("brings hands to where they are told", () => {
    for (const [does, at, most] of [["plays", [0.05, 0.15, -0.5], 0.05], ["plays", [-0.12, 0.15, -0.58], 0.06], ["plays", [0.24, 0.17, -0.48], 0.05], ["studies", [0.1, 1.45, -0.5], 0.13], ["points", [2, 1.3, -3], 0]] as const) for (const id of [1, 5, 9]) {
      const s = somebody(does, { at: [...at], id }), o = newOne(s); let best = 9, straight = 1; run(o, s, 14, (t) => { if (t < 2) return; const tip = fingertip(o); best = Math.min(best, far(tip, at)); const d = far(at, tip); straight = Math.min(straight, pointing(o).reduce((n, v, k) => n + v * (at[k] - tip[k]) / d, 0)); });
      if (most) expect(best, does + id).toBeLessThan(most); else expect(straight, `points, ${id}`).toBeGreaterThan(0.95);
    }
    for (const id of [2, 6]) { const s = somebody("turns", { id }), o = newOne(s); run(o, s, 3); for (const e of [0, EACH]) expect(far(joint(o, HAND + e), s.at!)).toBeLessThan(0.16); }
  });
  it("follows a crank that goes round", () => {
    const s = somebody("turns"), o = newOne(s); run(o, s, 2); let worst = 0; for (let i = 0; i < 360; i++) { const a = i / 60 * 2; s.at = [0, 1.1 + 0.18 * Math.sin(a), -0.48 + 0.12 * Math.cos(a)]; move(o, s, flat, DT, false); if (i > 30) worst = Math.max(worst, far(joint(o, HAND), s.at)); } expect(worst).toBeLessThan(0.18);
  });
  it("lets them look at whom they are told to look at, and up again, softly", () => {
    for (const does of ["stands", "sits", "squats", "kneads"] as const) for (const at of [[1.5, 1.6, -2], [-2, 1.7, -0.6]] as const) {
      const s = somebody(does, { looks: [...at] }), o = newOne(somebody(does)); run(o, somebody(does), 2); let was = o.doing.shown[9], quick = 0; run(o, s, 2.5, () => { quick = Math.max(quick, Math.abs(o.doing.shown[9] - was) / DT); was = o.doing.shown[9]; });
      const head = joint(o, HEAD), m = o.doing.bones.m, w = o.stand, x = -m[HEAD * 12 + 6], y = -m[HEAD * 12 + 7], z = -m[HEAD * 12 + 8], way = [w.cos * x - w.sin * z, y, w.sin * x + w.cos * z], d = [at[0] - head[0], at[1] - head[1] - 0.1, at[2] - head[2]], l = Math.hypot(...d);
      expect(way.reduce((n, v, k) => n + v * d[k] / l, 0), does).toBeGreaterThan(0.93); expect(quick).toBeLessThan(6);
    }
  });
  it("nods, and moves while speaking; nobody ever stands quite still", () => {
    const o = newOne(somebody("stands")), s = somebody("stands", { looks: [0, 1.6, -3] }); run(o, s, 3); const up = o.doing.shown[10]; let low = 0; for (let i = 0; i <= 48; i++) { s.nods = 1 - i / 48; move(o, s, flat, DT, false); low = Math.min(low, o.doing.shown[10] - up); } expect(low).toBeLessThan(-0.2);
    s.speaks = 1; let a = 9, b = -9; run(o, s, 4, () => { a = Math.min(a, o.doing.shown[10]); b = Math.max(b, o.doing.shown[10]); }); expect(b - a).toBeGreaterThan(0.03);
    for (const does of DOES) { const q = newOne(somebody(does)), p = somebody(does); run(q, p, 3); const from = Float64Array.from(q.doing.shown); run(q, p, 2.5); expect(q.doing.shown.some((v, k) => Math.abs(v - from[k]) > 0.002), does).toBe(true); }
  });
  it("walks without sliding, whatever the hands do", () => {
    for (const [does, pace] of [["stands", 1.05], ["carries", 0.8], ["beckons", 0.6]] as const) {
      const o = newOne(somebody(does)), s = somebody(does, { pace, yaw: 0.4 }); let worst = 0, down = 0; const was: (number[] | null)[] = [null, null];
      for (let i = 0; i < 480; i++) { s.x += Math.sin(s.yaw) * pace * DT; s.z -= Math.cos(s.yaw) * pace * DT; move(o, s, flat, DT, false); [joint(o, TOES), joint(o, TOES + EACH)].forEach((p, k) => { const there = !o.doing.gait.feet[k].up; if (i > 120 && there && was[k]) { down++; worst = Math.max(worst, Math.hypot(p[0] - was[k]![0], p[2] - was[k]![2])); } was[k] = there ? p : null; }); }
      expect(down).toBeGreaterThan(200); expect(worst, does).toBeLessThan(0.016);
    }
  });
});

describe("their robes", () => {
  it("bear everything they do: no thread longer than it is, nothing under the floor, no leg outside when they walk", () => {
    for (const does of DOES) for (const id of [0, 3, 7]) {
      const s = somebody(does, { id, pace: does === "carries" ? 1 : 0 }), o = newOne(s); let low = 9, long = 0, ahead = -9, sound = true;
      for (let i = 0; i < 300; i++) {
        if (s.pace) s.z -= s.pace * DT; move(o, s, flat, DT, false); if (i < 60) continue; const { at } = o.swing;
        for (let c = 0; c < SKIRT_COLS; c++) for (let r = 1; r < SKIRT_ROWS; r++) { const k = (c * SKIRT_ROWS + r) * 3; sound &&= Number.isFinite(at[k] + at[k + 1] + at[k + 2]); low = Math.min(low, at[k + 1]); long = Math.max(long, Math.hypot(at[k] - at[k - 3], at[k + 1] - at[k - 2], at[k + 2] - at[k - 1]) / o.swing.drop); }
        if (s.pace) for (const e of [0, EACH]) { let first = 9; for (let c = 0; c < SKIRT_COLS; c++) first = Math.min(first, at[(c * SKIRT_ROWS + 4) * 3 + 2]); ahead = Math.max(ahead, first - joint(o, SHIN + e)[2] / o.k); }
      }
      expect(sound).toBe(true); expect(low, does).toBeGreaterThan(-0.01); expect(long, does).toBeLessThan(1.6); expect(ahead).toBeLessThan(-0.01);
    }
  });
  it("bear pictures that come late, twice at once, or from somewhere else", () => {
    const o = newOne(somebody("stands", { id: 0, mask: "green" })), s = somebody("stands", { id: 0, mask: "green" }); [DT, 0, 0.4, DT, 0, 0, 1e-4, 2, DT].forEach((dt, i) => { if (i === 4) { s.x += 50; s.z -= 8; } move(o, s, flat, dt, false); expect(o.swing.at.every(Number.isFinite)).toBe(true); expect(o.doing.bones.m.every(Number.isFinite)).toBe(true); });
    for (let k = 0; k < SKIRT_COLS * SKIRT_ROWS + CLOAK_COLS * CLOAK_ROWS; k++) expect(Math.hypot(o.swing.at[k * 3] - s.x / o.k, o.swing.at[k * 3 + 2] - s.z / o.k)).toBeLessThan(1);
  });
});

describe("all of them together", () => {
  const folk = createFolk({ sunlit: "float sunlit(vec3 p) { return 0.0; }", uniforms: {}, most: 12 }), light = (_x: number, _y: number, _z: number, out: Float32Array): void => { out.fill(0.1); };
  it("are made in small steps, and nobody is there before", () => {
    folk.update([somebody("stands")], light, flat, [0, 1.6, 3], 0, DT); expect(folk.numbers.triangles).toBe(0); let n = 0; while (!folk.step(2)) expect(++n).toBeLessThan(5000); expect(folk.step(2)).toBe(true); expect(n).toBeGreaterThan(20);
  });
  it("come and go, are drawn in one go each for bodies and shade, and plainer from afar", () => {
    const all = DOES.slice(0, 12).map((d, k) => somebody(d, { id: k, x: k * 2 })); for (let i = 0; i < 40; i++) folk.update(all, light, flat, [10, 1.6, 3], 0, DT); const near = folk.numbers.triangles; expect(near).toBeGreaterThan(12000); expect(near).toBeLessThan(12 * 7000); expect(folk.numbers.calls).toBe(2);
    folk.update(all, light, flat, [10, 1.6, 80], 0, DT); expect(folk.numbers.triangles).toBeLessThan(12 * 1700); const mouth = { x: 0, y: 0, z: 0 }; folk.mouthOf(0, mouth); expect(mouth.y).toBeGreaterThan(1.35); expect(mouth.y).toBeLessThan(1.75); expect(Math.hypot(mouth.x, mouth.z)).toBeLessThan(0.35);
    folk.update([null, all[1]], light, flat, [2, 1.6, 3], 0, DT); expect(folk.numbers.triangles).toBeLessThan(7000); folk.update([], light, flat, [2, 1.6, 3], 0, DT); expect(folk.numbers.triangles).toBe(0); expect(folk.numbers.calls).toBe(0);
  });
  it("are quick enough: ten of them", () => {
    const ten = DOES.slice(0, 10).map((d, k) => somebody(d, { id: k + 20, x: k * 2, pace: k === 8 ? 1 : 0 })); let took = 0; const n = 900; for (let i = 0; i < n * 2; i++) { ten[8].z -= DT; const t = performance.now(); folk.update(ten, light, flat, [10, 1.6, 3], i / 60, DT); if (i >= n) took += performance.now() - t; }
    // (0.4 ms on the machine this was written on; other tests run beside it.)
    expect(took / n).toBeLessThan(1.6);
  });
  void ANKLE; void longest;
});
