import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, SkinnedMesh, type Object3D, type WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { buildEach, kinds, type Built } from "../src/render/builder";
import { affordable, noCard } from "../src/render/stage";

describe("building shaders a few at a time", () => {
  const g = new BoxGeometry(), a = new MeshBasicMaterial(), b = new MeshBasicMaterial(), scene = new Scene(), group = new Group();
  group.add(new Mesh(g, a), new Mesh(g, a), new SkinnedMesh(g, a)); scene.add(group, new Mesh(g, b));
  it("takes each kind once, and the same material again for a thing with bones", () => { expect(kinds(scene).length).toBe(3); });
  it("never hands over more than allowed, gets through all of them even if one fails, and tells how many are left", async () => {
    let now = 0, most = 0, n = 0; const built: Built[] = [], left: number[] = [];
    const renderer = { async compileAsync(o: Object3D) {
      let things = 0; o.traverse(() => things++); expect(things).toBe(1);
      most = Math.max(most, ++now); await new Promise((r) => setTimeout(r, 5)); now--;
      if (++n === 2) throw new Error("no");
    } } as unknown as WebGLRenderer;
    await buildEach(renderer, new PerspectiveCamera(), scene, () => {}, 2, built, (l) => left.push(l));
    expect(most).toBe(2); expect(built.length).toBe(3); expect(built.every((x) => x.ms !== undefined)).toBe(true); expect(left).toEqual([2, 1, 0]);
  });
});
describe("how large a picture a computer can draw", () => {
  const all = 2e6, least = 3e5;
  it("sets no limit where there is room for all of it", () => { expect(affordable({ n: 6e4, ms: 1 }, { n: 24e4, ms: 1.4 }, all, 13, least)).toBe(Infinity); });
  it("finds the size that just fits", () => { expect(affordable({ n: 6e4, ms: 2 }, { n: 24e4, ms: 3.8 }, all, 13, least)).toBeCloseTo(1.16e6, -4); });
  it("goes no lower than the least, however slow it is", () => { expect(affordable({ n: 6e4, ms: 400 }, { n: 24e4, ms: 1600 }, all, 13, least)).toBe(least); });
  it("does not trip over a window that is itself small, or over chance", () => {
    expect(affordable({ n: 6e4, ms: 2 }, { n: 6e4, ms: 2.2 }, 6e4, 13, 3e4)).toBe(Infinity);
    expect(affordable({ n: 6e4, ms: 5 }, { n: 24e4, ms: 3 }, all, 13, least)).toBe(Infinity);
  });
  it("knows by its name when there is no graphics card", () => {
    expect(noCard("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))")).toBe(true); expect(noCard("ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)")).toBe(true);
    expect(noCard("ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0)")).toBe(false); expect(noCard("Apple GPU")).toBe(false);
  });
});
