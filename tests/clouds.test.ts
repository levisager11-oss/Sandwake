import { describe, expect, it } from "vitest";
import { CELLS, clouds, CLOUDS_GLSL, die, FINE } from "../src/render/inside/clouds";
import { LOOKS } from "../src/render/inside/looks";
import { roomFragment } from "../src/render/inside/room.glsl";

describe("the patches rust and soot are made of", () => {
  const g = clouds(); let steps = 0, longest = 0, s = g.next(); for (; !s.done; steps++) { const t = performance.now(); s = g.next(); longest = Math.max(longest, performance.now() - t); }
  const sheet = s.value!, N = CELLS * FINE, { data } = sheet.image as unknown as { data: Uint8Array }, at = (x: number, y: number, k: number): number => data[((y & N - 1) * N + (x & N - 1)) * 2 + k] / 255;
  /** What the graphics card reads there. */
  const read = (x: number, y: number, k: number): number => { const u = x * FINE, v = y * FINE, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (at(i, j, k) * (1 - a) + at(i + 1, j, k) * a) * (1 - b) + (at(i, j + 1, k) * (1 - a) + at(i + 1, j + 1, k) * a) * b; };
  const soft = (q: number): number => q * q * (3 - 2 * q), cloud = (x: number, y: number): number => { const i = Math.floor(x), j = Math.floor(y), a = soft(x - i), b = soft(y - j); return (die(i, j) * (1 - a) + die(i + 1, j) * a) * (1 - b) + (die(i, j + 1) * (1 - a) + die(i + 1, j + 1) * a) * b; };
  it("are what they were when they were worked out, over the edge too", () => {
    expect(data.length).toBe(N * N * 2); let far = 0, all = 0; for (let k = 0; k < 20000; k++) { const x = (k * 0.7548776662) % 1 * 140 - 40, y = (k * 0.5698402910) % 1 * 140 - 40; far = Math.max(far, Math.abs(read(x, y, 1) - cloud(x, y))); all = Math.max(all, Math.abs(read(x, y, 0) - (0.55 * cloud(x, y) + 0.29 * cloud(x * 2 + 23, y * 2 + 41) + 0.16 * cloud(x * 4 + 11, y * 4 + 5)))); }
    expect(far).toBeLessThan(0.012); expect(all).toBeLessThan(0.02); for (let k = 0; k < 500; k++) expect(at(k * 7 % CELLS * FINE, k * 13 % CELLS * FINE, 1)).toBeCloseTo(die(k * 7 % CELLS, k * 13 % CELLS), 2);
  });
  it("hold up no picture while they are made, and are made once", () => { expect(steps).toBeGreaterThan(20); expect(longest).toBeLessThan(25); expect(clouds().next()).toEqual({ done: true, value: sheet }); });
  it("whoever uses them says so, and has them once", () => {
    let some = 0; for (const [name, look] of Object.entries(LOOKS)) { const text = roomFragment(look), uses = text.includes("uClouds"); expect(uses, name).toBe(!!look.clouds); some += +uses; if (uses) expect(text.split(CLOUDS_GLSL).length, name).toBe(2); } expect(some).toBeGreaterThan(4);
  });
});
