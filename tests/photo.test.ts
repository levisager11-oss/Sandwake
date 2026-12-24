import { describe, expect, it } from "vitest";
import { createFlyer, createThumbs, fovOf, LEASH, lensOf, LONG, OFF, OVER, WIDE, type About, type Hands, type Shot } from "../src/photo";
import { fileName, sizeFor } from "../src/shoot";
import { height } from "../src/world/dunes";
import { nearestStone } from "../src/world/places";
import { islandIn, type Near } from "../src/world/rocks";

const still: Hands = { x: 0, y: 0, up: 0, slow: false, turn: 0, tilt: 0, zoom: 1 }, none = (_x: number, _y: number, _z: number, out: Near): Near => { out.d = 120; return out; };
const from: Shot = { x: 0, y: 40, z: 18, heading: 0, pitch: 0, roll: 0, fov: 60 }, about: About = { x: 0, y: 40, z: 0, keep: 3, ground: () => 0, stone: none };
const run = (f: ReturnType<typeof createFlyer>, seconds: number, h: Partial<Hands>, a = about, each?: () => void): void => { for (let i = 0; i < seconds * 60; i++) { f.step(1 / 60, { ...still, ...h }, a); each?.(); } };

describe("the camera of the photo mode", () => {
  it("flies along the view, aside and up, and glides to a halt", () => {
    const f = createFlyer(); f.begin({ ...from, heading: Math.PI / 2, pitch: 0.4 });
    run(f, 0.6, { y: 1 }); expect(f.at.x).toBeGreaterThan(1); expect(f.at.y).toBeGreaterThan(40.4); expect(Math.abs(f.at.z - 18)).toBeLessThan(0.01);
    const x = f.at.x; run(f, 0.1, {}); expect(f.at.x).toBeGreaterThan(x + 0.2);
    run(f, 4, {}); const { x: rest } = f.at; run(f, 1, {}); expect(Math.abs(f.at.x - rest)).toBeLessThan(0.01);
    f.begin(from); run(f, 0.5, { x: 1, up: 1 }); expect(f.at.x).toBeGreaterThan(0.5); expect(f.at.y).toBeGreaterThan(40.5); expect(f.at.z).toBeCloseTo(18, 3);
  });
  it("goes slower on wish and close to the aircraft", () => {
    const way = (z: number, slow: boolean): number => { const f = createFlyer(); f.begin({ ...from, z }); run(f, 1, { x: 1, slow }); return f.at.x; };
    expect(way(18, true)).toBeLessThan(way(18, false) * 0.3); expect(way(100, false)).toBeGreaterThan(way(6, false) * 3);
  });
  it("stays on its leash and out of the aircraft, from whichever side", () => {
    for (let k = 0; k < 12; k++) {
      const f = createFlyer(); f.begin({ ...from, heading: k / 12 * 6.28, pitch: (k % 3 - 1) * 0.7 });
      run(f, 30, { y: 1 }, about, () => { const r = Math.hypot(f.at.x, f.at.y - 40, f.at.z); expect(r).toBeLessThanOrEqual(LEASH + 1e-6); expect(r).toBeGreaterThan(about.keep - 0.6); });
    }
  });
  it("never gets into sand or rock, however one steers", () => {
    const is = Array.from({ length: 64 }, (_, k) => islandIn(-12 + k % 8, -6 + Math.floor(k / 8))).find((q) => q?.kind === "cliff")!, k = is.rocks[0], x = k.x + k.r * k.long + 40, y = height(x, k.z) + 40, near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
    const real: About = { x, y, z: k.z, keep: 3, ground: height, stone: nearestStone };
    for (let n = 0; n < 6; n++) {
      const f = createFlyer(); f.begin({ x: x + 12, y, z: k.z, heading: -Math.PI / 2 + (n - 2.5) * 0.3, pitch: -0.5 + n * 0.12, roll: 0, fov: 60 });
      run(f, 9, { y: 1, x: Math.sin(n) * 0.6 }, real, () => { expect(f.at.y).toBeGreaterThanOrEqual(height(f.at.x, f.at.z) + OVER - 0.02); expect(nearestStone(f.at.x, f.at.y, f.at.z, near).d).toBeGreaterThan(OFF - 1.1); });
    }
  });
  it("turns less through a long lens, and keeps between wide and long", () => {
    const turned = (fov: number): number => { const f = createFlyer(); f.begin({ ...from, fov }); f.step(1 / 60, { ...still, turn: 0.5 }, about); run(f, 1, {}); return f.at.heading; };
    expect(turned(12)).toBeLessThan(turned(60) * 0.3);
    const f = createFlyer(); f.begin(from); run(f, 1, { zoom: 1.2 }); expect(f.at.fov).toBeCloseTo(LONG, 0); run(f, 1, { zoom: 0.8 }); expect(f.at.fov).toBeCloseTo(WIDE, 0);
    for (const v of [0, 0.3, 0.8, 1]) expect(lensOf(fovOf(v))).toBeCloseTo(v, 6);
  });
  it("finds back to where it began, the shorter way round", () => {
    const f = createFlyer(); f.begin({ ...from, heading: 3.1 }); f.step(1 / 60, { ...still, turn: 0.3 }, about); run(f, 1.5, { x: 1 });
    let n = 0; while (!f.home({ ...from, heading: -3.1 }, 1 / 60) && n < 200) n++;
    expect(n).toBeLessThan(90); expect(f.at).toEqual({ ...from, heading: -3.1 });
  });
});

describe("the fingers that lead it", () => {
  it("left moves, right turns, both at once", () => {
    const t = createThumbs(); t.down(1, 100, 200, 844, 0); t.down(2, 700, 200, 844, 60);
    expect(t.pinches).toBe(false);
    t.move(1, 100, 130); t.move(2, 740, 190); expect(t.y).toBeCloseTo(1, 5); expect(t.turn).toBeGreaterThan(0.1); expect(t.tilt).toBeGreaterThan(0.02); expect(t.zoom).toBe(1);
    t.up(1); expect([t.x, t.y]).toEqual([0, 0]);
  });
  it("two in one half, or close together at once across the middle, are a pinch: the lens, and nothing moves", () => {
    for (const [a, b, wide, gap] of [[600, 700, 844, 900], [150, 250, 390, 90]]) {
      const t = createThumbs(); t.down(1, a, 200, wide, 0); t.down(2, b, 200, wide, gap); expect(t.pinches).toBe(true);
      t.move(1, a - 50, 200); t.move(2, b + 50, 200); expect(t.zoom).toBeCloseTo(2, 5); expect([t.x, t.y, t.turn, t.tilt]).toEqual([0, 0, 0, 0]);
      t.up(2); t.move(1, a, 260); expect([t.x, t.y, t.turn]).toEqual([0, 0, 0]);
      t.up(1); t.down(3, 60, 200, wide, 2000); t.move(3, 60, 140); expect(t.y).toBeGreaterThan(0.8);
    }
  });
  it("a second thumb that comes later is no pinch, and a third finger changes nothing", () => {
    const t = createThumbs(); t.down(1, 120, 200, 390, 0); t.down(2, 280, 200, 390, 700); expect(t.pinches).toBe(false);
    t.down(3, 300, 100, 390, 710); t.move(3, 380, 100); expect(t.turn).toBe(0);
  });
});

describe("the picture that is taken", () => {
  it("is as large as the device can bear, keeps its shape, and is never smaller than the screen's", () => {
    const phone = sizeFor({ w: 1688, h: 780 }, true, 1, false, 8192), desk = sizeFor({ w: 1920, h: 1080 }, false, 3, false, 8192), box = sizeFor({ w: 780, h: 582 }, true, 3, false, 8192), weak = sizeFor({ w: 1280, h: 720 }, false, 0, true, 8192);
    expect(phone.w * phone.h).toBeLessThan(2.9e6); expect(phone.w).toBeGreaterThan(1688); expect(phone.w / phone.h).toBeCloseTo(1688 / 780, 2);
    expect(desk).toEqual({ w: 3840, h: 2160 }); expect(box.w).toBeGreaterThan(1900); expect(weak).toEqual({ w: 1280, h: 720 });
    expect(sizeFor({ w: 3840, h: 2160 }, false, 0, false, 8192).w).toBe(3840); expect(sizeFor({ w: 1000, h: 200 }, false, 3, false, 2048).w).toBe(2048);
  });
  it("has a name that sorts by time", () => { expect(fileName(new Date(2026, 11, 4, 9, 5, 7))).toBe("sandwake-2026-12-04-090507.png"); });
});
