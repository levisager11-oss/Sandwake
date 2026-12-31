// The flare without a picture: how it burns, how high its smoke gets, and that it costs what was agreed.
import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3, type InstancedBufferGeometry } from "three";
import { BURNS, createFlares, strength, type Burning, type Flares } from "../src/render/flare";

const uniforms = { uLamp: { value: new Vector3(0.6, 0.6, 0.5).normalize() }, uSunLight: { value: { r: 8, g: 7, b: 6 } }, uSky0: { value: new Vector3(1, 1, 1) }, uNight: { value: 0 } } as never;
const dim = { sun: 1, sky: 1 }, wind = { x: 2.4, z: 1.2 }, origin = { x: 1e5, z: -2e5 };
const at = (burns: number): Burning => ({ x: 1e5 + 10, y: 50, z: -2e5 - 30, burns });
const camera = new PerspectiveCamera(62, 2, 0.4, 40000);

/** The cards of one kind in the picture: x, y, z, size, strength of each. */
function cards(f: Flares, kind: number): number[][] {
  const g = f.mesh.geometry as InstancedBufferGeometry, p = g.getAttribute("aPlace").array, w = g.getAttribute("aWay").array, l = g.getAttribute("aLook").array;
  return Array.from({ length: f.mesh.visible ? g.instanceCount : 0 }, (_, i) => i * 4).filter((i) => w[i + 3] === kind).map((i) => [p[i], p[i + 1], p[i + 2], p[i + 3], l[i]]);
}
const SMOKE = 0, GLOW = 2;

describe("a flare", () => {
  it("starts with a burst, burns evenly, and chokes at the end", () => {
    expect(strength(-1)).toBe(0); expect(strength(0)).toBe(0);
    const start = Array.from({ length: 30 }, (_, i) => strength(BURNS - i / 30)), middle = Array.from({ length: 400 }, (_, i) => strength(80 - i / 6)), end = Array.from({ length: 300 }, (_, i) => strength(10 - i / 30));
    expect(Math.max(...start)).toBeGreaterThan(1.3);
    expect(Math.min(...middle)).toBeGreaterThan(0.95); expect(Math.max(...middle)).toBeLessThan(1.05);
    expect(Math.min(...end)).toBeLessThan(0.15);
    // Weaker as a whole, and yet it comes back several times.
    let turns = 0; for (let i = 2; i < 270; i++) if (end[i] > end[i - 1] + 0.02 && end[i - 1] <= end[i - 2]) turns++;
    expect(turns).toBeGreaterThan(1); expect(Math.max(...end.slice(200))).toBeLessThan(0.75);
  });

  it("sends its smoke two hundred metres up, leaning with the wind, and lets it drift off when it is out", () => {
    const f = createFlares(uniforms), t0 = 5000;
    for (let i = 0; i <= 80 * 10; i++) f.show([at(BURNS - i / 10)], origin, camera, wind, dim, t0 + i / 10, 0.1);
    const up = cards(f, SMOKE), top = up.reduce((a, b) => b[4] > 0.05 && b[1] > a[1] ? b : a);
    expect(top[1] - 50).toBeGreaterThan(180); expect(top[1] - 50).toBeLessThan(330);
    expect(top[0] - 10).toBeGreaterThan(40); expect(top[2] + 30).toBeGreaterThan(15);
    // No hole in it: every stretch of the column has a puff that covers it.
    const by = up.filter((c) => c[4] > 0.03).sort((a, b) => a[1] - b[1]);
    for (let i = 1; i < by.length; i++) expect(by[i][1] - by[i - 1][1], `at ${by[i][1] - 50} m`).toBeLessThan(0.78 * (by[i][3] + by[i - 1][3]) + 0.4);
    for (const c of up) for (const v of c) expect(Number.isFinite(v)).toBe(true);
    // Out: the light is gone at once, the smoke leaves the ground.
    f.show([at(-1)], origin, camera, wind, dim, t0 + 90, 0.1);
    f.show([], origin, camera, wind, dim, t0 + 100, 0.1);
    expect(cards(f, GLOW).length).toBe(0);
    const left = cards(f, SMOKE);
    expect(left.length).toBeGreaterThan(10); expect(Math.min(...left.map((c) => c[1])) - 50).toBeGreaterThan(20);
    f.show([], origin, camera, wind, dim, t0 + 170, 0.1);
    expect(f.mesh.visible).toBe(false);
    f.dispose();
  });

  it("shows the whole column to somebody who comes later, and the same one to everybody", () => {
    const a = createFlares(uniforms), b = createFlares(uniforms), t = 700;
    for (let i = 0; i <= 600; i++) a.show([at(BURNS - i / 10)], origin, camera, wind, dim, t + i / 10, 0.1);
    b.show([at(BURNS - 60)], origin, camera, wind, dim, t + 60, 0.1);
    const p = cards(a, SMOKE), q = cards(b, SMOKE);
    expect(q.length).toBe(p.length);
    for (let i = 0; i < p.length; i += 7) for (let k = 0; k < 4; k++) expect(q[i][k]).toBeCloseTo(p[i][k], 1);
    a.dispose(); b.dispose();
  });

  it("bends after somebody who runs with it", () => {
    const f = createFlares(uniforms), still = { x: 0, z: 0 };
    for (let i = 0; i <= 200; i++) f.show([{ ...at(BURNS - i / 10), x: 1e5 + i * 0.5 }], origin, camera, still, dim, 100 + i / 10, 0.1);
    const up = cards(f, SMOKE).filter((c) => c[4] > 0.05), high = up.reduce((a, b) => b[1] > a[1] ? b : a);
    expect(high[0]).toBeLessThan(25);
    expect(Math.max(...up.filter((c) => c[1] < 54).map((c) => c[0]))).toBeGreaterThan(95);
    f.dispose();
  });

  it("draws four at once with one draw and few cards", () => {
    const f = createFlares(uniforms), four = [0, 1, 2, 3].map((k) => ({ ...at(20), x: 1e5 + k * 40 }));
    for (let i = 0; i < 5; i++) f.show(four, origin, camera, wind, dim, 300 + i / 60, 1 / 60);
    const g = f.mesh.geometry as InstancedBufferGeometry;
    expect(g.instanceCount).toBeGreaterThan(300); expect(g.instanceCount).toBeLessThan(800);
    // From the farthest to the nearest.
    const p = cards(f, SMOKE).map((c) => Math.hypot(c[0], c[1], c[2]));
    for (let i = 1; i < p.length; i++) expect(p[i]).toBeLessThanOrEqual(p[i - 1] + 1e-2);
    f.dispose();
  });
});
