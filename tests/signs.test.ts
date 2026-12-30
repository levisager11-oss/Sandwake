// Signs from the air: birds stand over every cave and clear of its rock, and a wreck glints now and then for whoever flies by, but never by night and never all the time.
import { describe, expect, it } from "vitest";
import { Color, Vector3, type InstancedBufferGeometry } from "three";
import type { Light } from "../src/render/api";
import { createBirds } from "../src/render/colony";
import { flockOf, glintOf } from "../src/render/signs";
import { COLUMNS, createSmokes, GLINTS } from "../src/render/signs/smoke";
import { sunAt } from "../src/render/light";
import type { CavePlace } from "../src/world/caves";
import { height } from "../src/world/dunes";
import { placesNear } from "../src/world/places";

const light = { dir: new Vector3(0.4, 0.7, 0.5), sun: new Color(4, 3.5, 3), sky: new Color(0.4, 0.5, 0.7), bounce: new Color(0.3, 0.25, 0.2), direct: 1 } as unknown as Light, dim = { sun: 1, sky: 1 };
describe("signs from the air", () => {
  const all = placesNear(0, 0, 14000), caves = all.filter((p): p is CavePlace => p.kind === "cave"), wrecks = all.filter((p) => p.kind === "courier");
  it("birds circle over every cave, above its rock, and sit on top of it by night", () => {
    expect(caves.length).toBeGreaterThan(5);
    for (const p of caves) { const c = flockOf(p); expect(flockOf(p)).toBe(c); expect(c.round).toBe(true); for (const q of c.line) { expect(q.top - height(p.x, p.z)).toBeGreaterThan(24); const at = p.cave.own(q.sits.x, q.sits.z), y = q.sits.y - p.cave.base(at.x, at.z); expect(p.cave.form.rock(at.x, y + 0.6, at.z)).toBeGreaterThan(0); expect(Math.hypot(q.sits.x - p.x, q.sits.z - p.z)).toBeLessThan(5); } }
  });
  it("they are few, none of them fishes over the sand, and they are drawn only where there is a cave", () => {
    const birds = createBirds(light, { near: (x, z, reach) => caves.filter((p) => Math.hypot(p.x - x, p.z - z) < reach).map(flockOf), many: 17, pale: 0.2 }), g = birds.mesh.geometry as InstancedBufferGeometry, seed = g.getAttribute("aSeed"), [p] = caves;
    for (let k = 0; k < seed.count; k++) { const d = (seed.getX(k) * 53.7 + seed.getY(k) * 17.1) % 1; expect(d).toBeLessThan(0.83); }
    for (let t = 0; t < 3; t += 0.05) birds.update(p.x + 900, height(p.x, p.z) + 80, p.z, 40, { x: p.x, z: p.z }, t, 12, dim); expect(birds.mesh.visible).toBe(true); expect(g.instanceCount).toBeLessThan(60);
    birds.update(p.x + 200000, 80, p.z, 40, { x: p.x, z: p.z }, 4, 12, dim); expect(birds.mesh.visible).toBe(false);
  });
  it("a wreck flashes at somebody who flies by for some moments, in the sun alone", () => {
    const sun = new Vector3(), shares: number[] = []; let seen = 0, by = 0;
    for (const p of wrecks.slice(0, 40)) for (const hour of [8, 10.5, 13, 16]) {
      sunAt(hour, sun); let on = 0, n = 0; for (let s = -2400; s <= 2400; s += 25) { const x = s, y = 70, z = 420, l = Math.hypot(x, y, z); n++; if (glintOf(p, sun, x / l, y / l, z / l) > 0.25) on++; } shares.push(on / n); by++; if (on) seen++;
      sunAt(23, sun); for (let a = 0; a < 6; a += 0.3) expect(glintOf(p, sun, Math.sin(a), 0.1, Math.cos(a))).toBe(0);
    }
    expect(seen / by).toBeGreaterThan(0.25); expect(seen / by).toBeLessThan(0.9); expect(Math.max(...shares)).toBeLessThan(0.45);
  });
  it("one draw holds all smoke, fires and glints, and none is made where there is nothing", () => {
    const s = createSmokes(light, { value: null }), g = s.mesh.geometry as InstancedBufferGeometry; expect(g.instanceCount).toBeLessThan(450); expect(g.index!.count).toBe(6); const none = Array(COLUMNS).fill(null), dark = Array(GLINTS).fill(null);
    s.show(none, dark, { x: 0, z: 0 }, 1, dim, 0); expect(s.mesh.visible).toBe(false); s.show([{ x: 5, y: 1, z: 2, much: 1, dark: 1, large: 1, fire: 1 }, null, null, null], dark, { x: 0, z: 0 }, 1, dim, 0); expect(s.mesh.visible).toBe(true); s.show(none, [{ x: 0, y: 0, z: 0, much: 0.5 }, ...dark.slice(1)], { x: 0, z: 0 }, 1, dim, 0); expect(s.mesh.visible).toBe(true);
  });
});
