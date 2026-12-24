// The caves: that nobody gets through their walls or is caught in them, that floor and sand are one, and that it is dark in there.
import { beforeAll, describe, expect, it } from "vitest";
import { newWalker, walk, RUN } from "../src/walk/walker";
import { CELL, HALF, SIDE } from "../src/world/cave-ground";
import { CAVES, isCave, nearCave, raiseCave, type CavePlace } from "../src/world/caves";
import { out } from "../src/world/couriers";
import { height } from "../src/world/dunes";
import { rand2 } from "../src/world/noise";
import { placesNear } from "../src/world/places";
import { drifted } from "../src/world/rocks";

/** Low dunes, as steep and uneven as a cave takes them. */
const sand = (x: number, z: number): number => 40 + 0.07 * x - 0.05 * z + 0.35 * Math.sin(x / 9) * Math.cos(z / 11) + 0.15 * Math.sin(z / 4.3);
const world = (p: CavePlace) => ({ ground: (x: number, z: number): number => Math.max(sand(x, z) + p.mound(x, z), p.floor!(x, z)) });
/** The stone at the height of a body, as near as it may come to anybody's middle (m). */
const BODY = [0.5, 1.0, 1.6];

CAVES.forEach((plan, layout) => describe(plan.name, () => {
  let p: CavePlace, ground: (x: number, z: number) => number;
  beforeAll(() => { p = raiseCave(4 + layout, 9, 500, -300, layout, sand); ground = world(p).ground; p.cave.ground(); }, 30000);
  /** How far the stone is from the middle of a body, felt for in all directions and at three heights: at most 0.6 (m). */
  const free = (x: number, z: number): number => {
    let r = 0.6;
    for (const b of BODY) { const y = ground(x, z) + b, d = nearCave(p, x, y, z); if (d < 0) return 0; if (d > 1) continue; for (let q = 0; q < 16; q++) { const c = Math.cos(q / 8 * Math.PI), s = Math.sin(q / 8 * Math.PI); for (let t = 0.1; t < r; t += 0.03) if (nearCave(p, x + c * t, y, z + s * t) < 0) { r = t; break; } } }
    return r;
  };
  const mouth = (k: number, off: number): { x: number; z: number } => { const m = p.cave.form.mouths[k]; return out(p, m.x + m.nx * off, m.z + m.nz * off); };

  it("lets one walk from the mouth into every room, with room for the head", () => {
    const { form } = p.cave, w = newWalker(mouth(0, 5).x, mouth(0, 5).z, 0, world(p));
    const inside = form.way.slice(1, 4).map(([x, z]) => [x, z]), goals = [...inside, ...form.rooms.map(([x, z, r]) => [x + (form.name === "hollow" ? -r * 0.4 : 0), z])];
    // (In the dome one comes to the small room first.)
    if (form.name === "dome") goals.splice(3, 2, [form.rooms[1][0] - 0.3, form.rooms[1][1] - 0.4], [6, -2.2], [2.2, 0.2], [form.rooms[0][0], form.rooms[0][1]]);
    for (const [gx, gz] of goals) {
      const g = out(p, gx, gz);
      for (let k = 0; k < 60 * 25 && Math.hypot(g.x - w.x, g.z - w.z) > 0.9; k++) { w.yaw = Math.atan2(g.x - w.x, -(g.z - w.z)); walk(w, { x: 0, y: 1, run: false, turn: 0, tilt: 0 }, world(p), [p.solid], 1 / 60); }
      expect(Math.hypot(g.x - w.x, g.z - w.z), `${gx}, ${gz}`).toBeLessThan(0.95);
      expect(nearCave(p, w.x, ground(w.x, w.z) + 2.0, w.z)).toBeGreaterThan(0.05);
    }
  });

  it("keeps everybody out of the stone who pushes about for a minute, and lets all of them out again", () => {
    const g = world(p);
    for (let n = 0; n < 7; n++) {
      const from = n % 3 ? mouth(n % p.cave.form.mouths.length, 1) : out(p, p.cave.form.rooms[0][0] - 1.6, p.cave.form.rooms[0][1] + 1), w = newWalker(from.x, from.z, rand2(n, 1, 77) * 6.28, g);
      let turn = 0;
      for (let k = 0; k < 60 * 60; k++) {
        if (k % 40 === 0) turn = (rand2(n, k, 78) - 0.5) * 0.16;
        // (Some run, some in long steps as on a slow machine.)
        walk(w, { x: rand2(n, k >> 5, 79) * 2 - 1, y: 1, run: n % 2 === 0, turn, tilt: 0 }, g, [p.solid], 1 / 60);
        if (k % 12) continue;
        const at = free(w.x, w.z);
        if (at < 0.26) expect(at, `walker ${n} after ${(k / 60).toFixed(1)} s at ${JSON.stringify(p.cave.own(w.x, w.z))}`).toBeGreaterThan(0.26);
      }
      expect(Number.isFinite(w.x + w.y + w.z)).toBe(true);
      out_(w.x, w.z, `walker ${n}`);
    }
  }, 60000);
  /** Walks out from here, always on towards the open, and has to get there. */
  function out_(x: number, z: number, who: string): void {
    const { out: far } = p.cave.ground(), N = SIDE, way = new Int32Array(N * N).fill(-1), cell = (a: number, b: number): number => { const o = p.cave.own(a, b); return Math.round((o.z + HALF) / CELL) * N + Math.round((o.x + HALF) / CELL); };
    way[0] = 0;
    for (let list = [0]; list.length;) { const next: number[] = []; for (const k of list) for (const q of [k - 1, k + 1, k - N, k + N]) if (q >= 0 && q < N * N && way[q] < 0 && far[q] <= 0) { way[q] = way[k] + 1; next.push(q); } list = next; }
    const w = newWalker(x, z, 0, world(p));
    let k = 0;
    for (; k < 60 * 60 && p.shelter!(w.x, w.z) > 0; k++) {
      const at = cell(w.x, w.z); let best = at, least = 1e9;
      for (let b = -3; b < 4; b++) for (let a = -3; a < 4; a++) { const q = at + b * N + a; if (way[q] >= 0 && way[q] < least) { least = way[q]; best = q; } }
      const g = out(p, best % N * CELL - HALF, Math.floor(best / N) * CELL - HALF);
      w.yaw = Math.atan2(g.x - w.x, -(g.z - w.z)); walk(w, { x: 0, y: 1, run: false, turn: 0, tilt: 0 }, world(p), [p.solid], 1 / 60);
    }
    expect(p.shelter!(w.x, w.z), `${who}, last at ${JSON.stringify(p.cave.own(w.x, w.z))}`).toBe(0);
  }

  it("puts whoever stands in a wall back where there is room, wherever that is", () => {
    for (let n = 0; n < 200; n++) {
      const at = out(p, (rand2(n, 1, 81) - 0.5) * 36, (rand2(n, 2, 81) - 0.5) * 40);
      for (let k = 0; k < 8; k++) p.solid(at, 0);
      expect(free(at.x, at.z), JSON.stringify(p.cave.own(at.x, at.z))).toBeGreaterThan(0.26);
      const was = { ...at }; p.solid(at, 0);
      expect(Math.hypot(at.x - was.x, at.z - was.z)).toBeLessThan(0.05);
    }
  });

  it("has a floor that grows out of the sand before it without a step", () => {
    p.cave.form.mouths.forEach((_, k) => {
      let last = ground(mouth(k, 5).x, mouth(k, 5).z);
      for (let d = 5; d > -6; d -= 0.05) { const m = mouth(k, d); if (free(m.x, m.z) < 0) continue; const y = ground(m.x, m.z); expect(Math.abs(y - last), `${d}`).toBeLessThan(0.05); last = y; }
      const before = mouth(k, 1.5);
      expect(ground(before.x, before.z) - sand(before.x, before.z) - p.mound(before.x, before.z)).toBeLessThan(0.01);
    });
  });

  it("has sand blown against it no steeper than sand lies", () => {
    let most = 0, steep = 0;
    for (let a = -36; a <= 36; a += 0.6) for (let b = -36; b <= 36; b += 0.6) { const x = p.x + a, z = p.z + b, m = p.mound(x, z); most = Math.max(most, m); steep = Math.max(steep, Math.hypot(p.mound(x + 0.1, z) - m, p.mound(x, z + 0.1) - m) / 0.1); if (Math.hypot(a, b) > 34) expect(m).toBe(0); }
    expect(most).toBeGreaterThan(0.8); expect(most).toBeLessThan(2.6); expect(steep).toBeLessThan(0.72);
  });

  it("is dark in there and safe from the storm, and neither of it outside", () => {
    for (let k = 0; k < p.cave.form.mouths.length; k++) { const m = mouth(k, 3); expect(p.dark!(m.x, m.z)).toBeLessThan(0.05); expect(p.shelter!(m.x, m.z)).toBeLessThan(0.02); }
    expect(p.dark!(p.x + 30, p.z)).toBe(0); expect(p.floor!(p.x + 30, p.z)).toBe(-Infinity);
    const { depth, dark, out: far } = p.cave.ground();
    let deep = 0, all = 0;
    for (let k = 0; k < depth.length; k++) if (depth[k] > 9 && depth[k] < 1e5 && far[k] < -0.1) { all++; if (dark[k] > 0.5) deep++; }
    expect(all).toBeGreaterThan(200); expect(deep / all).toBeGreaterThan(0.93);
    const [x, z] = p.cave.form.rooms[0], room = out(p, x - 1.6, z + 1.2);
    expect(p.shelter!(room.x, room.z)).toBe(1); expect(p.dark!(room.x, room.z)).toBeGreaterThan(0.8);
    // Nothing jumps: neither the lamp nor one's eyes may flicker.
    for (let a = -20; a < 20; a += 0.7) for (let b = -20; b < 20; b += 0.7) { const q = out(p, a, b), r = out(p, a + 0.2, b); if (nearCave(p, q.x, ground(q.x, q.z) + 1, q.z) < 0.3) continue; expect(Math.abs(p.dark!(q.x, q.z) - p.dark!(r.x, r.z)), `${a}, ${b}`).toBeLessThan(0.16); }
  });

  it("has one or two things to take, where one can reach them", () => {
    let rare = 0;
    for (let i = 0; i < 60; i++) {
      const q = raiseCave(i, 3 * i, 0, 0, layout, () => 0);
      expect(q.finds.length).toBeGreaterThan(0); expect(q.finds.length).toBeLessThan(3);
      if (q.finds.some((f) => f.kind === "rare")) rare++;
    }
    expect(rare).toBeGreaterThan(15);
    for (const f of p.finds) {
      expect(f.y - ground(f.x, f.z)).toBeGreaterThan(0.05); expect(f.y - ground(f.x, f.z)).toBeLessThan(0.3); expect(free(f.x, f.z)).toBeGreaterThan(0.1);
      const at = { x: f.x, z: f.z }; p.solid(at, 0); expect(Math.hypot(at.x - f.x, at.z - f.z)).toBeLessThan(0.8);
    }
  });
}));

it("stands on its sand all round, never over the brink of a dune", () => {
  const caves = placesNear(0, 0, 9000).filter(isCave);
  expect(caves.length).toBeGreaterThan(2);
  for (const p of caves) for (let a = 0; a < 48; a++) for (let r = 4; r < p.cave.form.r + 3; r++) {
    const x = Math.cos(a / 24 * Math.PI) * r, z = Math.sin(a / 24 * Math.PI) * r;
    if (p.cave.form.rock(x, 0.3, z) > 1) continue;
    const w = out(p, x, z);
    expect(p.cave.base(x, z) - drifted(w.x, w.z, height(w.x, w.z)) - p.mound(w.x, w.z), `${p.x}, ${p.z}`).toBeLessThan(1);
  }
}, 30000);

it("runs no faster than the test believes", () => expect(RUN).toBeLessThan(5));
