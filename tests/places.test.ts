import { Mesh, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import { createBlockers } from "../src/render/blockers";
import { createPlaces } from "../src/render/places";
import { CORNERS, FRAYED, HULL, Mould, POINTS, type Parts } from "../src/render/places/mould";
import { KITS, puppetOf } from "../src/render/places/puppet";
import { raise } from "../src/render/places/raise";
import { SHEETS } from "../src/render/places/sheets";
import { seamAt, type Seam } from "../src/render/places/wreck";
import { LAYOUTS, out } from "../src/world/couriers";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { lookAhead, moundAt, NET, placeIn, placesNear, type Place } from "../src/world/places";
import { drifted, islandsNear } from "../src/world/rocks";
import { EYES } from "../src/walk/walker";

const sand = (x: number, z: number): number => drifted(x, z, height(x, z));
const all = placesNear(0, 0, 16000), couriers = all.filter((p) => p.kind === "courier"), run = <T>(g: Generator<void, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };

describe("where places lie", () => {
  it("one or two of them near the way of most legs, and rarely none", () => {
    const havens = havensNear(0, 0, 36000), found: number[] = [];
    for (const a of havens) for (const b of havens) {
      const l = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / l, uz = (b.z - a.z) / l;
      if (a === b || l < 7000 || l > 16000) continue;
      found.push(placesNear((a.x + b.x) / 2, (a.z + b.z) / 2, l / 2).filter((p) => Math.abs((p.x - a.x) * uz - (p.z - a.z) * ux) < 500).length);
    }
    expect(found.length).toBeGreaterThan(40);
    expect(found.filter((n) => n === 0).length / found.length).toBeLessThan(0.15);
    expect(found.filter((n) => n === 1 || n === 2).length / found.length).toBeGreaterThan(0.6);
    expect(Math.max(...found)).toBeLessThan(7);
  }, 60000);

  it("on open level sand, far from rock and havens, with room to land beside them", () => {
    expect(all.length).toBeGreaterThan(90);
    for (const p of all) {
      const name = `${p.i},${p.j}`, slope = Math.hypot(sand(p.x + 8, p.z) - sand(p.x - 8, p.z), sand(p.x, p.z + 8) - sand(p.x, p.z - 8)) / 16;
      expect(slope, name).toBeLessThan(0.25);
      // (Its sand must not reach into the next square of the net, see `moundAt`.)
      expect(Math.max(Math.abs(p.x - (p.i + 0.5 + (p.j & 1) * 0.5) * NET), Math.abs(p.z - (p.j + 0.5) * NET)), name).toBeLessThan(NET / 2 - 20);
      for (const is of islandsNear(p.x, p.z, 3000)) expect(Math.hypot(is.x - p.x, is.z - p.z) - is.size, name).toBeGreaterThan(399);
      for (const h of havensNear(p.x, p.z, 3000)) expect(Math.hypot(h.x - p.x, h.z - p.z), name).toBeGreaterThan(1400);
      let best = Infinity;
      for (let q = 0; q < 24; q++) { const a = q / 24 * Math.PI * 2, x = p.x + Math.cos(a) * 88, z = p.z + Math.sin(a) * 88; best = Math.min(best, Math.hypot(sand(x + 20, z) - sand(x - 20, z), sand(x, z + 20) - sand(x, z - 20)) / 40); }
      expect(best, name).toBeLessThan(0.15);
    }
  }, 60000);

  it("always the same, whether at once or in small steps, and no two alike side by side", () => {
    const there = placesNear(60000, 60000, 5000);
    expect(there.length).toBeGreaterThan(5);
    // (Far off, where nobody has asked before.)
    let steps = 0;
    while (!lookAhead(-130000, 30000, 4000, 0)) steps++;
    expect(steps).toBeGreaterThan(50);
    const known = placesNear(-130000, 30000, 4000, true);
    expect(known.length).toBeGreaterThan(3);
    for (const p of known) expect(placeIn(p.i, p.j)).toBe(p);
    for (const p of all) for (const o of all) if (p !== o && p.kind === o.kind && Math.hypot(p.x - o.x, p.z - o.z) < NET * 1.1) expect(p.layout, `${p.i},${p.j} and ${o.i},${o.j}`).not.toBe(o.layout);
    expect(new Set(couriers.map((p) => p.layout)).size).toBe(LAYOUTS.length);
  }, 60000);
});

describe("what one meets there on foot", () => {
  it("every find lies on the sand, within reach of somebody who stands beside it, and not inside the wreck", () => {
    let rare = 0;
    for (const p of couriers) {
      const name = `${LAYOUTS[p.layout].name} ${p.i},${p.j}`;
      expect(p.finds.length, name).toBeGreaterThan(0);
      expect(p.finds.some((f) => f.kind !== "rare"), name).toBe(true);
      for (const f of p.finds) {
        if (f.kind === "rare") rare++;
        const up = f.y - sand(f.x, f.z) - p.mound(f.x, f.z);
        expect(up, name).toBeGreaterThan(0.03); expect(up, name).toBeLessThan(0.3);
        // Walking up to it from anywhere one gets close enough to take it.
        let least = Infinity;
        for (let q = 0; q < 16; q++) { const a = q / 16 * Math.PI * 2, at = { x: f.x + Math.cos(a) * 0.7, z: f.z + Math.sin(a) * 0.7 }; p.solid(at, 0); least = Math.min(least, Math.hypot(at.x - f.x, at.z - f.z)); }
        expect(Math.hypot(least, EYES), `${name}: ${f.kind}`).toBeLessThan(2.2);
        const in_ = { x: f.x, z: f.z }; p.solid(in_, 0);
        expect(Math.hypot(in_.x - f.x, in_.z - f.z), `${name}: ${f.kind} lies in the wreck`).toBeLessThan(0.36);
      }
    }
    expect(rare / couriers.length).toBeGreaterThan(0.08); expect(rare / couriers.length).toBeLessThan(0.3);
  });

  it("nobody walks through a wreck, and nobody is held where nothing is", () => {
    for (const p of couriers.slice(0, 24)) {
      for (const [sx, sz] of LAYOUTS[p.layout].solids) { const at = out(p, sx + 0.01, sz), was = { ...at }; p.solid(at, 0); expect(Math.hypot(at.x - was.x, at.z - was.z)).toBeGreaterThan(0.1); }
      const far = { x: p.x + 9, z: p.z + 9 }; p.solid(far, 0);
      expect(far).toEqual({ x: p.x + 9, z: p.z + 9 });
    }
  });

  it("sand lies against it in low mounds that run out softly", () => {
    for (const p of couriers.slice(0, 24)) {
      let most = 0, steep = 0;
      for (let i = -24; i <= 24; i++) for (let j = -24; j <= 24; j++) { const x = p.x + i * 0.5, z = p.z + j * 0.5, m = p.mound(x, z); most = Math.max(most, m); steep = Math.max(steep, Math.abs(p.mound(x + 0.1, z) - m) / 0.1); }
      expect(most).toBeGreaterThan(0.35); expect(most).toBeLessThan(1.3); expect(steep).toBeLessThan(0.62);
      expect(p.mound(p.x + 14, p.z)).toBe(0);
      expect(placeIn(p.i, p.j)).toBeTruthy(); // (only what has been worked out of late counts as ground)
      for (const [dx, dz] of [[0, 0], [2, -1], [-4, 3], [40, 0]]) expect(moundAt(p.x + dx, p.z + dz)).toBe(p.mound(p.x + dx, p.z + dz));
      for (const h of p.heaps) expect(h.at.length).toBe(192);
    }
  });
});

describe("the sand one sees", () => {
  it("knows the mounds as the walker does, and hears of new ones", () => {
    const p = placeIn(all[0].i, all[0].j)!, b = createBlockers();
    for (let i = 0; i < 4000 && !b.follow(p.x, p.z, [], true); i++) { /* until all rock round about is there */ }
    const t = b.heaps.image.data as Float32Array, W = b.heaps.image.width;
    // The same sum as in the shader, from the same table.
    const heaped = (x: number, z: number): number => {
      let up = 0;
      for (let g = 0; g < t[W * 4 + 2]; g++) for (let k = t[(W + g) * 4]; k < t[(W + g) * 4 + 1]; k++) {
        const o = k * W * 4, dx = x - t[o + 3], dz = z - t[o + 7], far = Math.hypot(dx, dz);
        if (far > t[o + 11]) continue;
        const a = (Math.atan2(dz, dx) / (2 * Math.PI) + 1) * 64, i = Math.floor(a), f = a - i, u = o + i % 64 * 4, v = o + (i + 1) % 64 * 4, r = [0, 1, 2].map((c) => t[u + c] * (1 - f) + t[v + c] * f), q = 1 - Math.min(far * far / (r[2] * r[2]), 1), s = Math.max(1 - (far - r[0]) / r[2], 0);
        up = Math.max(up, r[1] < 0 ? -r[1] * q * q : r[1] * Math.min(1.7, s * s));
      }
      return up;
    };
    let most = 0;
    for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) { const x = p.x + i * 0.9, z = p.z + j * 0.9; most = Math.max(most, p.mound(x, z)); expect(heaped(x, z)).toBeCloseTo(p.mound(x, z), 3); }
    expect(most).toBeGreaterThan(0.3);
    expect(b.heaped().some(([x, z]) => p.heaps.some((h) => h.x === x && h.z === z))).toBe(true);
    b.dispose();
  }, 60000);
});

/** (Of Node, which runs the tests.) */
declare const process: { threadCpuUsage(): { user: number; system: number } };
describe("how they are built", () => {
  it("the skins of the aircraft are laid out as the wrecks take them to be", () => {
    for (const kind of SHEETS) {
      const p = puppetOf(kind), { skin } = KITS[kind], many = p.skin.getAttribute("position").count, s: Seam = { part: "panel", side: 0, p: 0, u: 0, v: 0 }, kinds: Record<string, number> = {};
      for (let k = 0; k < many; k++) { seamAt(p, k, s); kinds[s.part] = (kinds[s.part] ?? 0) + 1; expect(s.u).toBeLessThanOrEqual(1); expect(s.v).toBeLessThanOrEqual(1); }
      expect(kinds.panel, kind).toBe(2 * skin.panels * (skin.across + 1) * (skin.along + 1));
      expect(kinds.vane, kind).toBe(skin.tail.vanes * 50);
      expect(kinds.ribbon, kind).toBe(skin.ribbons.reduce((n, r) => n + (r.parts + 1) * 2, 0));
      // The last point belongs to the last ribbon.
      seamAt(p, many - 1, s); expect([s.part, s.p, s.u, s.v], kind).toEqual(["ribbon", skin.ribbons.length - 1, 1, 1]);
    }
  });

  const place = (layout: number, seed: number, mirror = false): Place => ({ layout, seed, mirror, turn: 0.7, craft: LAYOUTS[layout].craft, age: LAYOUTS[layout].age[1] }) as Place;
  const built = (p: Place): { m: Mould; parts: Parts } => { const m = new Mould(); m.clear(p.turn, p.mirror); m.ground = (x, z) => 0.05 * x + 0.1 * Math.sin(z); return { m, parts: run(raise(m, p)) }; };

  it("each within its budget, whole and sound", () => {
    LAYOUTS.forEach((l, layout) => {
      for (const seed of [0.13, 0.77]) {
        const { m, parts: { near, far: plain, cast } } = built(place(layout, seed, seed > 0.5)), many = (a: [number, number]): number => (a[1] - a[0]) / 3;
        expect(m.lost, l.name).toBe(0); expect(m.points).toBeLessThan(POINTS); expect(m.corners).toBeLessThan(CORNERS);
        expect(many(plain), l.name).toBeLessThan(15000); expect(many(near), l.name).toBeLessThan(48000); expect(many(plain), l.name).toBeGreaterThan(4000);
        for (let k = 0; k < m.points * 3; k++) if (!Number.isFinite(m.at[k])) throw new Error(l.name + ": a place that is no number");
        for (let k = 0; k < m.points * 4; k++) if (!Number.isFinite(m.on[k])) throw new Error(l.name + ": a point without its numbers");
        let agree = 0, seen = 0, far = 0;
        for (let i = cast[0]; i < cast[1]; i += 3) {
          const [a, b, c] = [m.index[i], m.index[i + 1], m.index[i + 2]], at = (k: number): Vector3 => new Vector3().fromArray(m.at, k * 3), n = at(b).sub(at(a)).cross(at(c).sub(at(a)));
          far = Math.max(far, Math.hypot(m.at[a * 3], m.at[a * 3 + 2]));
          if ((m.how[a * 4] & 15) !== HULL || n.length() < 1e-5) continue;
          seen++; if (n.dot(new Vector3(m.normal[a * 4], m.normal[a * 4 + 1], m.normal[a * 4 + 2])) > 0) agree++;
        }
        // (Faces that look the other way than their light would show their inside, painted as such.)
        expect(agree / seen, l.name).toBeGreaterThan(0.93);
        expect(far, l.name).toBeLessThan(16);
      }
    });
  }, 60000);

  it("lies in the sand wherever it is, on level ground and on a slope", () => {
    for (const p of all.filter((q) => LAYOUTS[q.layout].name !== "dart").slice(0, 14)) {
      const g = (x: number, z: number): number => sand(p.x + x, p.z + z) + p.mound(p.x + x, p.z + z), zero = g(0, 0), m = new Mould();
      m.clear(p.turn, p.mirror); m.lie((x, z) => g(x, z) - zero, (x, z) => sand(p.x + x, p.z + z));
      run(raise(m, p));
      // By stretches of a metre along the hull: how high its lowest part is.
      const low = new Map<number, number>();
      for (let k = 0; k < m.body; k++) { const [x, , z] = m.own(k); if (Math.abs(x) < 1.3 && Math.abs(z) < 2.5 && m.on[k * 4 + 2] > 0) low.set(Math.round(z), Math.min(low.get(Math.round(z)) ?? 9, m.on[k * 4 + 3])); }
      for (const [z, up] of low) expect(up, `${LAYOUTS[p.layout].name} ${p.i},${p.j} at ${z}`).toBeLessThan(0.12);
    }
  }, 60000);

  it("the same every time, and every one torn in its own way", () => {
    const a = built(place(0, 0.3)).m, b = built(place(0, 0.3)).m, c = built(place(0, 0.6)).m, sum = (m: Mould): number => { let s = 0; for (let k = 0; k < m.points; k++) s += m.on[k * 4 + 2] < FRAYED ? 1 : m.at[k * 3] * 0.001; return s; };
    expect(b.points).toBe(a.points); expect(b.corners).toBe(a.corners); expect(sum(b)).toBeCloseTo(sum(a), 3);
    expect(sum(c)).not.toBeCloseTo(sum(a), 1);
  });

  it("come into sight in time, a little in every picture, and give up what is taken", () => {
    // (Its own time, not that of the clock: other work on the same machine must not count as its own.)
    const own = vi.spyOn(performance, "now").mockImplementation(() => { const { user, system } = process.threadCpuUsage(); return (user + system) / 1000; });
    const uniforms = { uLamp: { value: new Vector3(0.6, 0.45, 0.66).normalize() } }, places = createPlaces(uniforms), goal = all.find((p) => p.finds.length > 1)!, origin = { x: 0, z: 0 };
    const mesh = places.group.children.filter((o) => o instanceof Mesh);
    expect(mesh.length).toBeGreaterThan(2);
    let x = goal.x + 3400;
    for (let i = 0; i < 6000 && x > goal.x + 20; i++, x -= 1.2) places.update(x, goal.z, 200, origin, i / 60, 1 / 60);
    expect([places.near[0].i, places.near[0].j]).toEqual([goal.i, goal.j]);
    const shown = (): number => places.group.children.filter((o) => Math.abs(o.position.x - goal.finds[0].x) < 1e-6 && Math.abs(o.position.z - goal.finds[0].z) < 1e-6).length;
    // (What can be taken there only has its place once all of it is there. Others farther off may still be built.)
    expect(shown()).toBe(1);
    for (let i = 0; i < 6000 && places.numbers.waiting; i++) places.update(x, goal.z, 200, origin, 60, 1 / 60);
    expect(places.numbers.waiting).toBe(false);
    places.take(goal.finds[0]);
    expect(shown()).toBe(0);
    // It does not come back either.
    for (let i = 0; i < 200; i++) places.update(goal.x + 9000, goal.z, 200, origin, 100, 1 / 60);
    for (let i = 0; i < 1500; i++) places.update(goal.x + 300, goal.z, 200, origin, 200 + i / 60, 1 / 60);
    expect([places.near[0].i, places.near[0].j]).toEqual([goal.i, goal.j]); expect(shown()).toBe(0);
    for (const kind of ["cargo", "part", "rare"] as const) {
      const g = (places.createFind(kind).group as Mesh).geometry, at = g.getAttribute("aAt"), low = new Vector3(9, 9, 9), high = new Vector3(-9, -9, -9), v = new Vector3();
      for (let k = 0; k < at.count; k++) { v.set(at.getX(k), at.getY(k), at.getZ(k)); low.min(v); high.max(v); }
      expect(low.clone().add(high).length() / 2, kind).toBeLessThan(0.08); expect(high.sub(low).length(), kind).toBeGreaterThan(0.3); expect(high.length(), kind).toBeLessThan(1.2);
      expect(g.index!.count / 3, kind).toBeLessThan(9000);
    }
    places.dispose(); own.mockRestore();
  }, 60000);
});
