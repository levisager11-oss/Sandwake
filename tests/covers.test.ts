import { describe, expect, it } from "vitest";
import { createCovers } from "../src/render/covers";

describe("the ground of the other lands", () => {
  it("is only drawn where it lies, over the dunes on its border and without them inside, and not before its shaders are there", async () => {
    let built = 0, done = (): void => {};
    const c = createCovers("void main() {}", {}, 20, 8, () => { built++; return new Promise<void>((r) => { done = r; }); });
    // At home nothing is built, however long one flies.
    await c.near(0, 0); await c.near(15000, -15000); expect(built).toBe(0); expect(c.told.salt).toBe("none");
    expect(c.sort(1000, 1000, 500, 0, 0, 3)).toBe(true);
    // Near the salt its own is built, once, and until that is done the dunes are drawn there.
    const ready = c.near(-40000, 2000); void c.near(-40100, 2000); expect(built).toBe(1); expect(c.told).toMatchObject({ salt: "building", black: "none" });
    c.begin(); expect(c.sort(-78000, 3000, 200, 0, 0, 2)).toBe(true); c.end(); expect(c.drawn).toBe(0); expect(c.group.children).toHaveLength(0);
    // (Two of them, one after the other: for where it is alone, and for its border.)
    done(); await new Promise((r) => setTimeout(r)); expect(built).toBe(2); expect(c.told.salt).toBe("building");
    done(); await ready; expect(c.told.salt).toBe("new"); expect(c.group.children).toHaveLength(2);
    // One picture with a single triangle of it, so that the graphics card is through with it.
    c.begin(); c.end(); expect(c.told.salt).toBe("ready");
    c.begin();
    expect(c.sort(-78000, 3000, 200, 0, 0, 2)).toBe(false); expect(c.drawn).toBe(1);
    let both = 0; for (let x = -56000; x < -44000; x += 400) { const before = c.drawn, dunes = c.sort(x, 2000, 200, 0, 0, 2); if (dunes && c.drawn > before) both++; }
    expect(both).toBeGreaterThan(2); expect(c.sort(1000, 1000, 500, 0, 0, 3)).toBe(true); expect(c.sort(71000, -9000, 200, 0, 0, 2)).toBe(true);
    c.dispose();
  });
});
