import { BufferGeometry, Float32BufferAttribute, type InstancedBufferGeometry, type Mesh, type ShaderMaterial } from "three";
import { describe, expect, it } from "vitest";
import { createCovers } from "../src/render/covers";
import { depthOf } from "../src/world/lands";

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
    done(); await ready; expect(c.told.salt).toBe("new"); expect(c.group.children).toHaveLength(3);
    // One picture with a single triangle of it, so that the graphics card is through with it: at the latest when one is close.
    c.begin(); c.end(); expect(c.told.salt).toBe("new"); expect(c.firsts).toBe("");
    c.follow(-42000, 2000); c.begin(); c.end(); expect(c.told.salt).toBe("ready"); expect(c.firsts).toBe("salt");
    c.begin();
    expect(c.sort(-78000, 3000, 200, 0, 0, 2)).toBe(false); expect(c.drawn).toBe(1);
    let both = 0; for (let x = -56000; x < -44000; x += 400) { const before = c.drawn, dunes = c.sort(x, 2000, 200, 0, 0, 2); if (dunes && c.drawn > before) both++; }
    expect(both).toBeGreaterThan(2); expect(c.sort(1000, 1000, 500, 0, 0, 3)).toBe(true); expect(c.sort(71000, -9000, 200, 0, 0, 2)).toBe(true);
    c.dispose();
  });
  it("draws only the pieces at the mouth of a cave with the shader that may leave something out, and never dunes below them", async () => {
    const c = createCovers("void main() {}", {}, 40, 8, () => Promise.resolve()), shown = (): number[] => c.group.children.map((m) => (m as Mesh<InstancedBufferGeometry>).geometry.instanceCount);
    await c.near(4000, -78000); c.follow(4000, -78000); c.begin(); c.end(); expect(c.told.canyon).toBe("ready");
    const over = (): number => { let dunes = 0; c.begin(); for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) if (c.sort(4000 + i * 100, -78000 + k * 100, 104, i, k, 1)) dunes++; c.end(); return dunes; };
    const of = c.group.children.findIndex((m) => (m as Mesh<InstancedBufferGeometry, ShaderMaterial>).material.name === "canyon");
    expect(over()).toBe(0); expect(shown().slice(of, of + 3)).toEqual([36, 0, 0]);
    // In the middle of one piece; then where four of them meet.
    c.hole = { x: 4250, z: -77750, r: 26 }; expect(over()).toBe(0); expect(shown().slice(of, of + 3)).toEqual([35, 0, 1]);
    c.hole = { x: 4202, z: -77798, r: 26 }; expect(over()).toBe(0); expect(shown().slice(of, of + 3)).toEqual([32, 0, 4]);
    c.dispose();
  });
  it("is built while one looks at the title, and drawn for the first time when nobody minds, one shader at a time and with room to breathe between them", async () => {
    let building = 0, most = 0; const order: string[] = [];
    const c = createCovers("void main() {}", {}, 20, 8, async (o) => { most = Math.max(most, ++building); await Promise.resolve(); building--; order.push(((o as Mesh).material as ShaderMaterial).name); });
    const picture = async (): Promise<string> => { c.begin(); c.end(); const f = c.firsts; for (let i = 0; i < 12; i++) await Promise.resolve(); return f; };
    c.follow(20000, -3000); for (let i = 0; i < 20; i++) expect(await picture()).toBe("");
    expect(Object.values(c.told)).toEqual(["none", "none", "none", "none"]);
    // On the title: built one after the other, the nearest first, and nothing is drawn with them.
    c.idle = true; for (let i = 0; i < 40; i++) expect(await picture()).toBe("");
    expect(Object.values(c.told)).toEqual(["new", "new", "new", "new"]); expect(most).toBe(1); expect(order[0]).toBe("black"); expect(order).toHaveLength(8);
    // On the way nothing happens. In a haven each is drawn once, never two with the same picture.
    c.idle = false; for (let i = 0; i < 40; i++) expect(await picture()).toBe("");
    c.rest = true; const said: [number, string][] = []; for (let i = 0; i < 400; i++) { const f = await picture(); if (f) said.push([i, f]); }
    expect(said.map(([, f]) => f)).toEqual(["black inside", "black border", "coast inside", "coast border", "canyon inside", "canyon border", "salt inside", "salt border"]);
    for (let i = 1; i < said.length; i++) expect(said[i][0] - said[i - 1][0]).toBeGreaterThanOrEqual(30);
    expect(Object.values(c.told)).toEqual(["ready", "ready", "ready", "ready"]); expect(order).toHaveLength(8);
    c.dispose();
  });
  it("and the dunes below it move their points by one rule: both are told where the canyon or the coast begins, and pieces side by side agree on the line between them", async () => {
    // (They did not: the coast followed the rule for walls and the sand under it did not, so it stood through the grass in jagged patches and through the cliffs in triangles, in every ring where the net gets coarser.)
    const c = createCovers("void main() {}", {}, 4000, 8, () => Promise.resolve()); const net = new BufferGeometry().setAttribute("position", new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, 1], 3)).setIndex([0, 1, 2]); c.shape(net, net); await c.near(0, 0, Infinity); c.begin(); c.end(); let told = 0, plain = 0;
    const rings = (land: string): number[] => { const m = c.group.children.filter((q) => (q as Mesh<InstancedBufferGeometry, ShaderMaterial>).material.name === land)[1] as Mesh<InstancedBufferGeometry>, a = m.geometry.getAttribute("aBlock"); return Array.from({ length: m.geometry.instanceCount }, (_, k) => a.getZ(k)); };
    for (const [land, x0, z0] of [["coast", -24000, 44000], ["coast", 40000, 44000], ["canyon", -8000, -58000], ["salt", -60000, -4000]] as const) for (const wide of [250, 1000, 4000]) {
      c.begin(); const n = 16000 / wide, flags = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, k) => { c.sort(x0 + i * wide, z0 + k * wide, wide, i, k, 3); return c.walled; })); c.end();
      for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) for (const [di, dk] of [[1, 0], [0, 1]]) if (i + di < n && k + dk < n && flags[i][k] !== flags[i + di][k + dk]) for (let q = 0; q <= 8; q++) { const x = x0 + (i + di) * wide + (dk ? q / 8 * wide : 0), z = z0 + (k + dk) * wide + (di ? q / 8 * wide : 0); expect(Math.max(depthOf("coast", x, z), depthOf("canyon", x, z)), [land, wide, x, z].join(" ")).toBeLessThanOrEqual(0); }
      if (land === "salt") { plain += flags.flat().filter(Boolean).length; continue; } const all = rings(land); expect(all.length).toBeGreaterThan(0); told += all.length; for (const r of all) expect(r).toBe(3.5);
    }
    expect(told).toBeGreaterThan(50); expect(plain).toBe(0); c.sort(1000, 1000, 500, 0, 0, 3); expect(c.walled).toBe(false); c.dispose();
  });
  it("is all there after loading where that is asked for", async () => {
    const c = createCovers("void main() {}", {}, 20, 8, () => Promise.resolve());
    await c.near(0, 0, Infinity); c.begin(); c.end(); expect(Object.values(c.told)).toEqual(["ready", "ready", "ready", "ready"]); c.dispose();
  });
});
