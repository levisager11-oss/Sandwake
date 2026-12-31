import { Mesh, Object3D, PerspectiveCamera, ShaderMaterial, Vector3, Vector4, Matrix4, type LOD } from "three";
import { describe, expect, it } from "vitest";
import { steer } from "../src/flight/aiming";
import { createFlight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { createBones, CLEARLY, FINELY, FINEST, PLAINLY } from "../src/render/bones";
import { TALL, WIDE } from "../src/render/bones/cast";
import { ballOf as hallAsBall } from "../src/render/bones/hall";
import { SIDE, SOFTER } from "../src/render/bones/hall.glsl";
import { sunAt } from "../src/render/light";
import { HALL } from "../src/world/bones-shape";
import { ballOf, build, missed, type Level } from "../src/render/bones/mesh";
import { freeRun, runStep } from "../src/run/run";
import { load } from "../src/ui/settings";
import { newWalker, walk, type Legs } from "../src/walk/walker";
import { BY, fromBones, fromBlock, isBones, outOf, raiseBones, REACH, SEEN, YARD, type BonesPlace } from "../src/world/bones";
import { driftsOf, GATE, MANY, MIDDLE, OLDEST, SIZE, WHALES, type Rod } from "../src/world/bones-form";
import { placeAt } from "../src/world/day";
import { height, WIND, WIND_SPEED } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { atHome } from "../src/world/lands";
import { moundAt, nearestStone, placesNear, reachOf } from "../src/world/places";
import { drifted, islandsNear } from "../src/world/rocks";

declare const process: { threadCpuUsage(): { user: number; system: number } };
const { cos, hypot, max, min, sin } = Math, all = <T>(work: Generator<undefined, T>): T => { for (;;) { const r = work.next(); if (r.done) return r.value; } };
const yard = placesNear(MIDDLE.x, MIDDLE.z, 50).find(isBones)!, { skeletons, skull, mark } = yard.bones, near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
/** The sand, as feet and aircraft know it. */
const sand = (x: number, z: number): number => drifted(x, z, height(x, z)) + moundAt(x, z), own = (x: number, z: number): number => sand(MIDDLE.x + x, MIDDLE.z + z);

describe("where the graveyard of whales lies", () => {
  it("in the dunes, some minutes from where the evening's free flight begins, and there is only the one", () => {
    const from = placeAt(16.6), far = hypot(from.x - MIDDLE.x, from.z - MIDDLE.z);
    expect(far).toBeGreaterThan(5000); expect(far).toBeLessThan(10000); expect(atHome(MIDDLE.x, MIDDLE.z, 3000)).toBe(true);
    expect(placesNear(0, 0, 42000, true).filter(isBones)).toHaveLength(1); expect(reachOf(yard)).toBe(REACH);
  });
  it("in a hollow, high dunes all round but where one comes in", () => {
    const floor = height(MIDDLE.x, MIDDLE.z), rim = Array.from({ length: 16 }, (_, k) => { let top = -1e9; for (let r = 200; r < 700; r += 20) top = max(top, height(MIDDLE.x + cos(k * Math.PI / 8) * r, MIDDLE.z + sin(k * Math.PI / 8) * r)); return top - floor; }).sort((a, b) => a - b);
    expect(rim[4]).toBeGreaterThan(35); expect(rim[8]).toBeGreaterThan(60);
  });
  it("far from every haven, every rock and every other place, so that nothing of it stands where something else is", () => {
    expect(havensNear(MIDDLE.x, MIDDLE.z, 3500)).toHaveLength(0);
    for (const is of islandsNear(MIDDLE.x, MIDDLE.z, 6000)) expect(hypot(is.x - MIDDLE.x, is.z - MIDDLE.z) - is.size).toBeGreaterThan(REACH + 300);
    for (const p of placesNear(MIDDLE.x, MIDDLE.z, 2000)) if (!isBones(p)) expect(hypot(p.x - MIDDLE.x, p.z - MIDDLE.z)).toBeGreaterThan(REACH + reachOf(p) + 200);
    for (let x = -REACH; x <= REACH; x += 80) for (let z = -REACH; z <= REACH; z += 80) { const h = height(MIDDLE.x + x, MIDDLE.z + z); expect(drifted(MIDDLE.x + x, MIDDLE.z + z, h)).toBe(h); }
  });
  it("the same bones at the same places every time, and quickly: in steps nobody notices", () => {
    const times: number[] = [], work = raiseBones((x, z) => height(x, z)); let again: BonesPlace;
    for (;;) { const a = process.threadCpuUsage(), r = work.next(), b = process.threadCpuUsage(); times.push((b.user + b.system - a.user - a.system) / 1000); if (r.done) { again = r.value; break; } }
    expect(JSON.stringify(again.bones, (_, v) => v instanceof Float64Array ? [...v] : v)).toBe(JSON.stringify(yard.bones, (_, v) => v instanceof Float64Array ? [...v] : v));
    times.sort((a, b) => a - b); expect(times[Math.floor(times.length * 0.95)]).toBeLessThan(4);
  });
  it("eleven to fifteen skeletons, the largest 180 m long, the others smaller, and none reaches out of the place", () => {
    expect(MANY).toBeGreaterThanOrEqual(11); expect(MANY).toBeLessThanOrEqual(15); expect(skeletons).toHaveLength(MANY); expect(WHALES[0].long).toBe(OLDEST); for (const w of WHALES.slice(1)) expect(w.long).toBeLessThan(160); expect(skeletons.filter((s) => hypot(s.x, s.z) > YARD)).toHaveLength(1);
    for (const s of skeletons) { for (const b of s.blocks) expect(hypot(b.x, b.z) + b.r, `${s.long}`).toBeLessThan(REACH); for (const q of s.rods) for (let k = 0; k < q.n; k++) expect(hypot(q.at[k * SIZE], q.at[k * SIZE + 2]), `${s.long}`).toBeLessThan(REACH - 3); }
    for (const h of yard.heaps) expect(hypot(h.x - yard.x, h.z - yard.z)).toBeLessThan(REACH);
  });
});

const points = (r: Rod): { x: number; y: number; z: number; r: number }[] => Array.from({ length: r.n }, (_, k) => ({ x: r.at[k * SIZE], y: r.at[k * SIZE + 1], z: r.at[k * SIZE + 2], r: min(r.at[k * SIZE + 6], r.at[k * SIZE + 7]) }));
describe("every bone", () => {
  it("lies on the sand, stands in it, or hangs on another one; none floats, and none is wholly buried", () => {
    for (const [n, s] of skeletons.entries()) {
      for (const [k, r] of s.rods.entries()) {
        const p = points(r), up = p.map((q) => q.y - q.r - own(q.x, q.z)), name = `${n}: ${r.part} ${k}`;
        if (r.part === "rope") { expect(min(...up), name).toBeGreaterThan(-0.5); continue; }
        expect(max(...p.map((q, i) => up[i] + 2 * q.r)), name).toBeGreaterThan(0);
        // (What does not touch the sand grows out of a joint, or sits in the skull.)
        if (min(...up) > 0.05) expect(min(...s.blocks.map((b) => fromBlock(b, p[0].x, p[0].y, p[0].z))), name).toBeLessThan(1.2);
      }
      for (const [k, b] of s.blocks.entries()) {
        let low = 1e9, high = -1e9; for (let a = 0; a < 400; a++) { const u = (a * 0.618) % 1 * 2 - 1, v = (a * 0.414) % 1 * 2 - 1, w = a / 200 - 1, l = hypot(u, v, w), q = { x: b.x + u / l * b.r, y: b.y + v / l * b.r, z: b.z + w / l * b.r }; for (let t = 0; t < 40; t++) { const d = fromBlock(b, q.x, q.y, q.z); if (d < 0.05) { const over = q.y - own(q.x, q.z); low = min(low, over); high = max(high, over); break; } const to = max(0.05, d * 0.8) / b.r; q.x -= u / l * b.r * to; q.y -= v / l * b.r * to; q.z -= w / l * b.r * to; } }
        expect(high, `${n}: ${b.shape} ${k}`).toBeGreaterThan(-0.1);
        // (Only the backbone of the second stands high on its ribs.)
        if (!WHALES[n]?.level) expect(low, `${n}: ${b.shape} ${k}`).toBeLessThan(0.45);
      }
    }
  });
  it("is drawn where it stops whoever comes: no point of the picture is farther from it than a hand's breadth or two", () => {
    for (const n of [0, 1, 3, 12]) {
      const s = skeletons[n], ball = ballOf([...s.rods, ...s.blocks]);
      for (const level of [0, 1] as const) {
        const l = all(build(s.rods, s.blocks, ball, own, level, 0)), at = l.geometry.getAttribute("aAt").array, how = l.geometry.getAttribute("aHow").array; let off = 0, far = 0, many = 0;
        for (let k = 0; k < l.points; k += 7) { const what = Math.floor(how[k * 4 + 3] / 32); if (what === 2) continue; const d = Math.abs(fromBones([s], ball.center.x + at[k * 4] * l.step, ball.center.y + at[k * 4 + 1] * l.step, ball.center.z + at[k * 4 + 2] * l.step)); off += d; if (d > (level ? 0.9 : 0.6)) far++; many++; }
        expect(off / many, `${n} level ${level}`).toBeLessThan(level ? 0.22 : 0.16); expect(far / many, `${n} level ${level}`).toBeLessThan(0.05);
      }
    }
  });
  it("is measured without a jump: a step of a metre never changes the way to it by much more", () => {
    let last = 1e9; for (let k = 0; k < 4000; k++) { const x = -140 + k * 0.07, y = 62 + 14 * sin(k * 0.013), z = -60 + 50 * sin(k * 0.0017), d = fromBones(skeletons, x, y, z); if (k && last < 12 && d < 12) expect(Math.abs(d - last)).toBeLessThan(1.6); last = d; }
  });
});

/** From before the oldest's ribs straight through them, along its backbone; `up` metres over the sand in their middle. */
const W = WHALES[0], ahead = [sin(W.way), -cos(W.way)] as const, floor = own(W.x, W.z), line = (s: number, up: number): { x: number; y: number; z: number } => ({ x: MIDDLE.x + W.x + ahead[0] * s, y: floor + up, z: MIDDLE.z + W.z + ahead[1] * s });
const STEP_ = 1 / 120;
function fly(craft: Craft, from: number, to: number, up: number, beside = 0): { crashed: boolean; hull: number; past: boolean; least: number } {
  const way = from < to ? 1 : -1, a = line(from, up), /* (Held into the wind already, as whoever has come a long way. In the hollow only half of it is left.) */ into = (WIND.x * -ahead[1] + WIND.z * ahead[0]) * way * WIND_SPEED * 0.5 / 42, f = createFlight(SPECS[craft], { x: a.x - ahead[1] * beside, z: a.z + ahead[0] * beside, y: a.y, heading: W.way + (way > 0 ? 0 : Math.PI) - into, speed: 42 }), run = freeRun(f, false); let least = 1e9, past = false;
  for (let t = 0; t < 12 / STEP_ && !f.crashed && !past; t++) {
    // (Whoever flies with the mouse points at a place on that line, some way ahead.)
    const s = (f.x - MIDDLE.x - W.x) * ahead[0] + (f.z - MIDDLE.z - W.z) * ahead[1], to_ = line(s + way * 55, up), x = to_.x - ahead[1] * beside, z = to_.z + ahead[0] * beside, hands = { x: 0, y: 0, beat: f.speed < 36 ? 1 : 0, fold: 0 };
    steer(f, { yaw: Math.atan2(x - f.x, -(z - f.z)), pitch: Math.atan2(floor + up - f.y, 55) }, hands); runStep(run, f, hands, STEP_);
    least = min(least, nearestStone(f.x, f.y, f.z, near).d); past = way * s > way * to;
  }
  return { crashed: f.crashed, hull: run.hull, past, least };
}
describe("whoever flies there", () => {
  it("gets through the largest ribs lengthwise without a touch, in both ways, with every aircraft but the Lammer", () => {
    for (const craft of CRAFTS) if (craft !== "lammer") for (const [from, to] of [[-105, 62], [62, -105]] as const) { const r = fly(craft, from, to, 11.5); expect(r, `${craft} ${from}`).toMatchObject({ crashed: false, past: true }); expect(r.hull, craft).toBeGreaterThan(0.999); expect(r.least).toBeLessThan(18); }
  });
  it("has least room with the Lammer, not three metres beside each tip: that takes a very steady hand; over the ribs everybody passes", () => {
    for (const craft of CRAFTS) { const r = fly(craft, -105, 62, 45); expect(r, craft).toMatchObject({ crashed: false, past: true }); expect(r.hull, craft).toBeGreaterThan(0.999); }
    const room = (craft: Craft): number => { let least = 1e9; for (let s = -45; s <= 45; s++) for (const side of [-1, 1]) { const p = line(s, 11.5), half = SPECS[craft].span / 2; least = min(least, nearestStone(p.x - ahead[1] * side * half, p.y, p.z + ahead[0] * side * half, near).d); } return least; };
    for (const craft of CRAFTS) if (craft !== "lammer") expect(room(craft), craft).toBeGreaterThan(room("lammer")); expect(room("lammer")).toBeGreaterThan(2); expect(room("lammer")).toBeLessThan(3); expect(room("fulmar")).toBeGreaterThan(1);
  });
  it("comes to grief where bone is", () => {
    for (const craft of CRAFTS) { const r = fly(craft, -105, 62, 11.5, 17.5); expect(r.crashed || r.hull < 0.98, craft).toBe(true); expect(r.least).toBeLessThan(6); }
    // Straight into the oldest skull.
    const f = createFlight(SPECS.heron, { x: MIDDLE.x + skull.o[0] - 80, z: MIDDLE.z + skull.o[2], y: own(skull.o[0], skull.o[2]) + 6, heading: Math.PI / 2, speed: 45 }), run = freeRun(f, false); for (let t = 0; t < 400 && !f.crashed; t++) { runStep(run, f, { x: 0, y: max(-0.5, min(0.5, (own(skull.o[0], skull.o[2]) + 6 - f.y) * 0.05 - f.vy * 0.07)), beat: 0, fold: 0 }, STEP_); } expect(f.crashed || run.hull < 0.95).toBe(true);
  });
  it("can fly under the gate of jaws with the widest wings", () => {
    const right = [cos(GATE.way), sin(GATE.way)], y = own(GATE.x, GATE.z); for (const up of [7, 11, 15]) for (let q = -13; q <= 13; q++) expect(fromBones(skeletons, GATE.x + right[0] * q, y + up, GATE.z + right[1] * q), `${up} ${q}`).toBeGreaterThan(1);
    expect(fromBones(skeletons, GATE.x, y + 8, GATE.z)).toBeGreaterThan(12);
  });
});

describe("whoever walks there", () => {
  const world = { ground: sand }, legs: Legs = { x: 0, y: 1, run: false, turn: 0, tilt: 0 };
  /** Walks towards a place for so many seconds; how near they came, and how near to a bone their middle was at any height. */
  function go(from: readonly [number, number], to: readonly [number, number], seconds: number): { near: number; bone: number; hangs: number; x: number; z: number } {
    const w = newWalker(from[0], from[1], 0, world); for (let k = 0; k < 9; k++) yard.solid(w, w.y); /* (nobody begins in a bone) */ let bone = 1e9, hangs = 0, best = 1e9;
    for (let t = 0; t < seconds * 30; t++) {
      const yaw = Math.atan2(to[0] - w.x, -(to[1] - w.z)); walk(w, { ...legs, turn: Math.atan2(sin(yaw - w.yaw), cos(yaw - w.yaw)) }, world, [(at, y) => yard.solid(at, y)], 1 / 30);
      best = min(best, hypot(to[0] - w.x, to[1] - w.z)); hangs = max(hangs, Math.abs(w.y - sand(w.x, w.z))); for (const h of [0.5, 1, 1.6]) bone = min(bone, fromBones(skeletons, w.x - MIDDLE.x, w.y + h, w.z - MIDDLE.z)); if (best < 0.6) break;
    }
    return { near: best, bone, hangs, x: w.x, z: w.z };
  }
  const at = (x: number, z: number): [number, number] => { const [a, , b] = outOf(skull, x, 0, z); return [MIDDLE.x + a, MIDDLE.z + b]; };
  it("gets under the beak of the oldest skull upright, into its hall and to what lies there, and out again", () => {
    for (const side of [-1, 1]) { const r = go(at(side * 13, -6), at(side * 0.5, -3), 14); expect(r.near).toBeLessThan(0.7); expect(r.bone).toBeGreaterThan(0.25); }
    const r = go(at(0, -4), [mark.x, mark.z], 14); expect(r.near).toBeLessThan(BY - 0.5); expect(r.bone).toBeGreaterThan(0.25); expect(r.hangs).toBeLessThan(0.4);
    const back = go([r.x, r.z], at(0, -6), 14); expect(back.near).toBeLessThan(0.7);
    // (There is room over one's head all the way.)
    for (let z = -6; z < 14; z++) { const [x, q] = at(0, z); expect(fromBones(skeletons, x - MIDDLE.x, sand(x, q) + 2.1, q - MIDDLE.z), `${z}`).toBeGreaterThan(0.3); }
  });
  it("walks through no bone, from wherever they come", () => {
    // Against the skull from outside, against its cheek, across the oldest's backbone, and through its ribs.
    for (const [from, to] of [[at(20, 15), at(0, 14)], [at(-20, 17), at(0, 17)], [at(0, 32), at(0, 12)]] as const) { const r = go(from, to, 16); expect(r.bone).toBeGreaterThan(0.2); expect(r.near).toBeGreaterThan(1.5); }
    for (let k = 0; k < 24; k++) { const a = k * 0.7, c: [number, number] = [MIDDLE.x + W.x + ahead[0] * (k - 12) * 3, MIDDLE.z + W.z + ahead[1] * (k - 12) * 3], r = go([c[0] + cos(a) * 34, c[1] + sin(a) * 34], c, 20); expect(r.bone, `${k}`).toBeGreaterThan(0.15); expect(r.hangs, `${k}`).toBeLessThan(0.6); }
  });
  it("is in the dusk only in the hall of the skull, and there out of the storm", () => {
    const [x, z] = [mark.x, mark.z], y = sand(x, z); expect(yard.dark!(x, z, y)).toBeGreaterThan(0.4); expect(yard.shelter!(x, z, y)).toBeGreaterThan(0.6);
    for (const [a, b] of [at(0, -12), at(30, 0), [MIDDLE.x + W.x, MIDDLE.z + W.z] as [number, number]]) { expect(yard.dark!(a, b, sand(a, b))).toBe(0); expect(yard.shelter!(a, b, sand(a, b))).toBe(0); }
  });
});

describe("the sand among the bones", () => {
  it("has been blown up against them, never steeper than sand can lie, and leaves the way through the ribs free", () => {
    expect(driftsOf().length).toBeGreaterThan(25); let steep = 0, most = 0;
    for (let x = -260; x <= 260; x += 3) for (let z = -270; z <= 220; z += 3) { const m = (a: number, b: number): number => yard.mound(MIDDLE.x + a, MIDDLE.z + b); most = max(most, m(x, z)); steep = max(steep, hypot(m(x + 0.5, z) - m(x - 0.5, z), m(x, z + 0.5) - m(x, z - 0.5))); }
    expect(steep).toBeLessThan(0.62); expect(most).toBeGreaterThan(3); expect(most).toBeLessThan(9);
    for (let s = -36; s <= 36; s += 2) { const p = line(s, 0); expect(sand(p.x, p.z) - floor, `${s}`).toBeLessThan(3.2); }
  });
});

describe("who has been there", () => {
  it("is told once when they come near, and once when they stand before what lies in the skull; it is remembered", () => {
    let sighted = 0, found = 0; const model = createBones({ sand: { uLamp: { value: new Vector3(0, 1, 0) } }, renderer: null, early: async () => {}, sighted: () => { sighted++; }, found: () => { found++; } }), from = (x: number, z: number, y = 60): void => { model.update(x, y, z, { x: MIDDLE.x, z: MIDDLE.z }, 1 / 60); model.visit({ x, y, z }, false); };
    from(MIDDLE.x + 2000, MIDDLE.z); expect(sighted).toBe(0); expect(model.heard({ x: MIDDLE.x + 2000, y: 60, z: MIDDLE.z }, 0)).toBeNull();
    from(MIDDLE.x + SEEN - 20, MIDDLE.z); from(MIDDLE.x, MIDDLE.z); expect(sighted).toBe(1); expect(found).toBe(0);
    from(mark.x, mark.z, mark.y + 20); expect(found).toBe(0); model.visit({ x: mark.x + 1.5, y: mark.y, z: mark.z }, true); model.visit({ x: mark.x, y: mark.y, z: mark.z }, true); expect(found).toBe(1);
    // The wind is heard in the ribs, loudest between them, and from the side on which they are.
    const line_ = line(0, 0), in_ = model.heard({ x: line_.x, y: floor + 2, z: line_.z }, 0)!, by = model.heard({ x: line_.x - 70, y: floor + 2, z: line_.z }, 0)!; expect(in_.near).toBeGreaterThan(0.8); expect(by.near).toBeLessThan(in_.near); expect(by.side).toBeGreaterThan(0.2); model.dispose();
    expect(load('{"bones":1}').bones).toBe(1); expect(load('{"bones":7}').bones).toBe(0); expect(load("{}").bones).toBe(0);
  });
});

describe("the picture of it", () => {
  const uniforms = { uLamp: { value: new Vector3(0.5, 0.5, 0.2).normalize() }, uRuinMap: { value: null }, uRuinSun: { value: new Matrix4() }, uRuinNear: { value: new Vector4() }, uRuinSize: { value: new Vector3() } };
  it("costs no more than it may: triangles, draw calls, points, pictures", () => {
    const sum = [0, 0, 0, 0]; for (const s of skeletons) for (const level of [0, 1, 2, 3] as Level[]) sum[level] += all(build(s.rods, s.blocks, ballOf([...s.rods, ...s.blocks]), own, level, 0)).triangles;
    expect(missed()).toBe(0); expect(sum[1]).toBeLessThan(125000); expect(sum[2]).toBeLessThan(60000); expect(sum[3]).toBeLessThan(40000);
    // (Its three pictures with their smaller copies, that of the shadows, and below it the light in the hall, drawn from a small one of a byte for each point.)
    for (const k of [0, 1, 2, 3]) { expect(WIDE[k]).toBeGreaterThanOrEqual(SIDE * SOFTER); expect((512 * 512 + 512 * 256 + 256 * 256) * 4 * 4 / 3 + WIDE[k] * (TALL[k] + SIDE) * 2 + 256 * 256 * 4 / 3).toBeLessThan(4.6e6); }
  });
  it("knows the oldest skull's hall as a ball that looks at the sun, at every hour: along a ray nothing changes but how far one is", () => {
    for (const hour of [6.6, 7, 11, 13, 17]) {
      const lamp = sunAt(hour, new Vector3()), m = hallAsBall(skull, lamp, new Matrix4()), to = (x: number, y: number, z: number): Vector3 => new Vector3(...outOf(skull, x, y, z)).applyMatrix4(m);
      expect(to(0, HALL.y, HALL.z).length()).toBeLessThan(1e-6); for (const [x, y, z] of [[HALL.a, 0, 0], [0, HALL.b, 0], [0, 0, HALL.c]]) expect(to(x, HALL.y + y, HALL.z + z).length()).toBeCloseTo(1, 6);
      const p = new Vector3(...outOf(skull, 1, 1, 12)), a = p.clone().applyMatrix4(m), b = p.clone().addScaledVector(lamp, 3).applyMatrix4(m); expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1e-6); expect(b.z - a.z).toBeGreaterThan(0.4);
    }
  });
  it("has a number for each of the five levels of quality, and more on the higher ones", () => { for (const t of [FINELY, CLEARLY, PLAINLY, FINEST, WIDE, TALL]) { expect(t).toHaveLength(5); for (let k = 1; k < 5; k++) expect(t[k]).toBeGreaterThanOrEqual(t[k - 1]); } });
  it("is made while one is still kilometres away, a little in every picture; it is seen from afar, finely from near by, and forgotten far away", async () => {
    const model = createBones({ sand: uniforms, renderer: null, early: async (o: Object3D) => { expect(o.children.length).toBeGreaterThan(5); } }), from = (far: number, up = 90): void => model.update(MIDDLE.x + far, up, MIDDLE.z, { x: MIDDLE.x, z: MIDDLE.z }, 1 / 60), camera = new PerspectiveCamera(70, 1.8, 0.4, 40000), shown = (): Mesh[] => model.group.children.filter((m): m is Mesh => (m as Mesh).isMesh && m.visible);
    from(12000); expect(model.group.children).toHaveLength(0);
    let steps = 0; while (!model.group.children.length && steps++ < 9000) from(6500); expect(steps).toBeLessThan(2400); await Promise.resolve(); await Promise.resolve();
    from(6500); expect(shown()).toHaveLength(0);
    const look = (far: number, up = 90): number => { for (let k = 0; k < 900; k++) { from(far, up); if (k > 300 && !model.numbers.waiting) break; } camera.position.set(far, up, 0); camera.lookAt(0, 55, 0); camera.updateMatrixWorld(); model.group.updateMatrixWorld(); (model.group as LOD).update(camera); return model.numbers.triangles; };
    const afar = look(3000), over = look(450), by = look(60, 60); expect(shown().length).toBeGreaterThan(10); expect(afar).toBeGreaterThan(8000); expect(afar).toBeLessThan(45000); expect(over).toBeLessThan(110000); expect(by).toBeGreaterThan(over); expect(by).toBeLessThan(140000); expect(model.numbers.calls).toBeLessThanOrEqual(14);
    for (const m of shown()) expect((m.material as ShaderMaterial).isShaderMaterial).toBe(true);
    from(12000); expect(model.group.children).toHaveLength(0); model.dispose();
  });
});
