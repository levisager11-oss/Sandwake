// Nothing about rocks and havens may be seen loading in: what is exchanged, taken up or left out in one
// picture must not change the picture.
import { DataArrayTexture, type InstancedBufferGeometry, type InterleavedBufferAttribute, type IUniform, type Mesh, PerspectiveCamera, type ShaderMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createHavens } from "../src/render/havens";
import { createRocks, type Rocks } from "../src/render/rocks";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { islandsNear } from "../src/world/rocks";
import { apart, drawn, patchesOf, type Stone } from "./drawnrock";

/** Points of the picture for one radian: an iPhone 17 at its full size. */
const PIXELS = 809;
const light = (up: number, round = 0.6): Vector3 => new Vector3(Math.cos(round) * Math.cos(up), Math.sin(up), Math.sin(round) * Math.cos(up));
const camera = new PerspectiveCamera(62, 750 / 324, 0.4, 40000), origin = { x: 0, z: 0 };
const range = islandsNear(0, 0, 9000).filter((i) => i.kind === "cliff")[0], rock = range.rocks[0];
/** Draws a picture from a place, looking at the range. */
function look(model: Rocks, x: number, y: number, z: number): void {
  camera.position.set(x, y, z); camera.lookAt(rock.x, rock.foot + 120, rock.z); camera.updateMatrixWorld();
  (model.group as unknown as { update(c: PerspectiveCamera): void }).update(camera);
}
const uniformsOf = (m: unknown): Record<string, IUniform> => (m as Mesh<InstancedBufferGeometry, ShaderMaterial>).material.uniforms;

describe("on the way to a mountain", () => {
  const uniforms = { uLamp: { value: light(0.14) } }, model = createRocks(uniforms, { level: 3 }), stones = model.group.children.slice(0, 4) as Stone[];
  const at = (far: number): [number, number, number] => [rock.x - 0.8 * far, height(rock.x - 0.8 * far, rock.z + 0.6 * far) + 70, rock.z + 0.6 * far];
  const near = at(4200);
  let clock = 0;
  const pass = (x: number, z: number, dt: number): void => { clock += dt; model.update(x, z, origin, [], clock, dt); };
  for (let n = 0; n < 6000; n++) { pass(near[0], near[2], 1 / 60); if (n > 200 && !model.numbers.waiting) break; }

  it("one net takes the place of another without a jump, large and small, near and far", () => {
    let changed = 0, worst = 0, far = 4200;
    look(model, ...at(far));
    let before = stones.map(patchesOf);
    while (far > 260) {
      far *= 0.985; const eye = at(far); look(model, ...eye);
      const now = stones.map(patchesOf);
      stones.forEach((mesh, i) => {
        const had = new Set<string>(); for (let o = 0; o < before[i].length; o += 4) had.add(before[i].subarray(o, o + 4).join());
        for (let o = 0; o < now[i].length; o += 4) {
          const p = now[i].subarray(o, o + 4), size = 8 << p[1];
          if (had.has(p.join()) || changed > 90) continue;
          // What was drawn there in the last picture.
          for (const j of [i, i ^ 1]) for (let q = 0; q < before[j].length; q += 4) {
            const was = before[j].subarray(q, q + 4), s = 8 << was[1];
            if (was[0] !== p[0] || was[2] >= p[2] + size || was[2] + s <= p[2] || was[3] >= p[3] + size || was[3] + s <= p[3]) continue;
            const a = drawn(mesh, p, eye), b = drawn(stones[j], was, eye);
            worst = Math.max(worst, (s < size ? apart(b, a, eye) : apart(a, b, eye)) * PIXELS); changed++;
          }
        }
      });
      before = now;
    }
    expect(changed).toBeGreaterThan(40);
    expect(worst).toBeLessThan(0.7);
  });

  it("blocks come and go while they have no size, and shadows move in steps too small to see", () => {
    const mesh = model.group.children[4] as Mesh<InstancedBufferGeometry, ShaderMaterial>, table = uniformsOf(stones[0]).uStands.value.image.data as Float32Array;
    let far = 2600, before = new Map<string, number>(), many = 0, worst = 0, step = 0, shaded = 0;
    const shade = new Map<number, number>();
    const place = at(far); for (let n = 0; n < 90; n++) pass(place[0], place[2], 1 / 30);
    for (let n = 0; far > 150; n++) {
      // A dive at 110 metres a second, thirty pictures a second, and the sun goes down.
      far -= 110 / 30; const [x, y, z] = at(far); uniforms.uLamp.value.copy(light(0.14 - n * 0.0001, 0.6 + n * 0.0001)); pass(x, z, 1 / 30);
      const B = mesh.geometry.getAttribute("aAt") as InterleavedBufferAttribute, now = new Map<string, number>();
      for (let i = 0; i < (mesh.visible ? mesh.geometry.instanceCount : 0); i++) {
        const slot = B.data.array[i * 12 + 4] * 24, bx = table[slot] + B.getX(i), bz = table[slot + 1] + B.getZ(i), size = B.getW(i), d = Math.hypot(bx - x, B.getY(i) - y, bz - z), end = Math.min(60 + size * 190, 1200);
        now.set(`${bx.toFixed(1)} ${bz.toFixed(1)}`, d > end ? 0 : size / d * PIXELS * Math.min(1, (1 - d / end) ** 2 * 15));
      }
      if (n) { now.forEach((px, k) => { if (!before.has(k)) { many++; worst = Math.max(worst, px); } }); before.forEach((px, k) => { if (!now.has(k)) worst = Math.max(worst, px); }); }
      before = now;
      // How high the dunes shade the rocks close by: a soft edge of eighteen metres.
      look(model, x, y, z);
      for (let o = 0; o < table.length; o += 24) if (table[o + 3] && table[o + 13] === 1 && Math.hypot(table[o] - x, table[o + 1] - z) < 1500) { const is = table[o + 12], was = shade.get(o); if (was !== undefined && is > table[o + 2] && was > table[o + 2]) { step = Math.max(step, Math.abs(is - was)); shaded++; } shade.set(o, is); }
    }
    expect(many).toBeGreaterThan(30);
    expect(worst).toBeLessThan(1);
    expect(shaded).toBeGreaterThan(100);
    expect(step).toBeLessThan(1.6);
  });

  it("rock that was ready too late comes out of the sand slowly", () => {
    const [x, y, z] = at(1500), T = uniformsOf(stones[0]).uStands.value.image.data as Float32Array;
    // Far away, so that all of it is forgotten; and there again from one picture to the next.
    for (let n = 0; n < 60; n++) pass(x + 60000, z, 1 / 30);
    let before = 0, most = 0;
    for (let n = 0; n < 4000 && before < 1; n++) {
      pass(x, z, 1 / 30); look(model, x, y, z);
      let risen = 0; for (const m of stones) { const p = patchesOf(m); for (let q = 0; q < p.length; q += 4) { const o = p[q] * 24; if (Math.abs(T[o] - rock.x) < 0.1 && Math.abs(T[o + 1] - rock.z) < 0.1) risen = T[o + 13]; } }
      most = Math.max(most, risen - before); before = risen;
    }
    expect(before).toBe(1); expect(most).toBeLessThan(0.03);
    model.dispose();
  });
});

describe("on the way to a haven", () => {
  it.each([1, 3] as const)("what is left out from afar has faded before, on level %i", (level) => {
    const model = createHavens({ uLamp: { value: light(0.5) }, uNight: { value: 0 } }, { level, skins: new DataArrayTexture() }), haven = havensNear(0, 0, 40000).filter((h) => h.temper === "warm")[0], dx = Math.sin(haven.wall), dz = -Math.cos(haven.wall);
    const at = (far: number): [number, number] => [haven.x - dx * far, haven.z - dz * far];
    let far = 7000; const [x0, z0] = at(far);
    for (let n = 0; n < 30000; n++) { model.update(haven, null, x0, z0, origin, 0, 1 / 60, 200); if (n > 5 && !model.numbers.waiting) break; }
    const [, holes, solid, , outer] = model.group.children as Mesh<InstancedBufferGeometry, ShaderMaterial>[], folk = (model.group.children as Mesh<InstancedBufferGeometry, ShaderMaterial>[]).find((m) => m.material.uniforms.uCrowd)!;
    let was: { corners: number; from: number; folk: boolean; holes: boolean; shares: number[] } | null = null, exchanged = 0;
    for (let n = 0; far > 60; n++) {
      far -= 110 / 30; const [x, z] = at(far); model.update(haven, null, x, z, origin, n / 30, 1 / 30, 200);
      const own = solid.material.uniforms, now = { corners: solid.geometry.drawRange.count, from: outer.geometry.drawRange.start, folk: folk.visible, holes: holes.visible, shares: [own.uAt.value.w, own.uSmall.value, own.uSoft.value, folk.material.uniforms.uCrowd.value] as number[] };
      if (was && was.corners) {
        // In the picture in which something is added, none of it can be seen yet; and from then on it comes evenly.
        if (now.corners !== was.corners) { exchanged++; expect(now.shares[1]).toBeLessThan(0.02); }
        if (now.from !== was.from) { exchanged++; expect(now.shares[2]).toBeLessThan(0.02); }
        if (now.folk !== was.folk) { exchanged++; expect(now.shares[3]).toBeLessThan(0.02); }
        expect(now.holes).toBe(was.holes);
        now.shares.forEach((s, i) => { if (i < 3 || was!.folk) expect(Math.abs(s - was!.shares[i])).toBeLessThan(0.2); });
      }
      was = now;
    }
    expect(exchanged).toBeGreaterThan(1); // (On the lowest levels it never comes close enough for all of them.)
    model.dispose();
  });
});
