// The pennants without a picture: cloth of its own length behind whatever tows it, never torn, never lost; and four colours that anybody can tell apart.
import { describe, expect, it } from "vitest";
import { PerspectiveCamera, type BufferGeometry } from "three";
import { createPennants, PENNANT_COLOURS, type Pennants, type Towed } from "../src/render/pennant";

const camera = new PerspectiveCamera(62, 2, 0.4, 40000), origin = { x: 3e4, z: -7e4 };
/** The middle line of the n-th, from its staff to its end. */
function line(p: Pennants, n = 0): number[][] {
  const g = p.mesh.geometry as BufferGeometry, a = g.getAttribute("position").array, rows = g.getAttribute("position").count / 4 / 3;
  return Array.from({ length: rows }, (_, r) => { const v = (n * rows * 3 + r * 3 + 1) * 3; return [a[v], a[v + 1], a[v + 2]]; });
}
const long = (l: number[][]): number => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1], p[2] - l[i][2]), 0);
const at = (x: number, y: number, z: number, vx = 0, vy = 0, vz = 0, colour = 0): Towed => ({ x: origin.x + x, y, z: origin.z + z, vx, vy, vz, colour });

describe("a pennant", () => {
  it("streams out behind the aircraft, six metres long, and hangs when that stands still", () => {
    const p = createPennants({}); camera.position.set(0, 90, -190);
    for (let i = 0; i < 240; i++) p.show([at(5, 90, -20 - i * 0.7, 0, 0, -42)], origin, camera, i / 60, 1 / 60);
    let l = line(p); const from = l[0], end = l[l.length - 1];
    expect(from[2]).toBeCloseTo(-20 - 239 * 0.7, 1);
    expect(end[2] - from[2]).toBeGreaterThan(5); expect(long(l)).toBeGreaterThan(5.8); expect(long(l)).toBeLessThan(8.5);
    for (let i = 0; i < 300; i++) p.show([at(5, 90, -20 - 239 * 0.7)], origin, camera, 4 + i / 60, 1 / 60);
    l = line(p); expect(l[l.length - 1][1]).toBeLessThan(l[0][1] - 1.5);
    p.dispose();
  });

  it("follows a turn round the way the tail has flown", () => {
    const p = createPennants({}), r = 30, w = 42 / r;
    for (let i = 0; i < 300; i++) { const a = i / 60 * w; p.show([at(Math.cos(a) * r, 80, Math.sin(a) * r, -Math.sin(a) * 42, 0, Math.cos(a) * 42)], origin, camera, i / 60, 1 / 60); }
    for (const [x, , z] of line(p)) expect(Math.abs(Math.hypot(x, z) - r)).toBeLessThan(1.6);
    p.dispose();
  });

  it("stays in one piece whatever happens to it: leaps, a halt, a slow picture, the farthest distance", () => {
    const p = createPennants({}), g = p.mesh.geometry as BufferGeometry;
    for (let i = 0; i < 400; i++) {
      const x = i > 100 ? 800 : 0, z = i > 200 ? -4000 : 0, dt = i % 50 === 0 ? 0 : i % 37 === 0 ? 0.4 : 1 / 60;
      p.show([at(x, 60 + 20 * Math.sin(i * 0.3), z - (i % 100), 0, 300 * Math.cos(i * 0.3) / 60, -60, 3)], origin, camera, i / 60, dt);
      for (const name of ["position", "aWide", "aAlong"]) for (const v of g.getAttribute(name).array) if (!Number.isFinite(v)) throw new Error(`${name} is lost in picture ${i}`);
      const l = line(p), step = long(l) / (l.length - 1);
      for (let r = 1; r < l.length; r++) expect(Math.hypot(l[r][0] - l[r - 1][0], l[r][1] - l[r - 1][1], l[r][2] - l[r - 1][2])).toBeLessThan(step * 2.6);
    }
    p.show([], origin, camera, 9, 1 / 60); expect(p.mesh.visible).toBe(false);
    p.dispose();
  });

  it("has colours that differ in brightness, not only in hue", () => {
    const linear = (c: number): number => c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4;
    const light = PENNANT_COLOURS.map((c) => 0.2126 * linear(c >> 16) + 0.7152 * linear(c >> 8 & 255) + 0.0722 * linear(c & 255)).map((y) => 116 * Math.cbrt(y) - 16).sort((a, b) => a - b);
    for (let i = 1; i < light.length; i++) expect(light[i] - light[i - 1]).toBeGreaterThan(14);
  });
});
