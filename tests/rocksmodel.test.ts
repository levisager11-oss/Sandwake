import { type DataTexture, PerspectiveCamera, Vector3, type IUniform, type WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { createSheet, KINDS, LEVELS, PATCH, ROWS, WALL } from "../src/render/rocks/forms";
import { createPatches } from "../src/render/rocks/patches";
import { createStands } from "../src/render/rocks/stands";
import { hulk } from "../src/render/rocks/wreck";
import { height } from "../src/world/dunes";
import { FORMS, formOf, islandsNear, moundAt, moundOf, moundWide, nearBone, nearRock, reach, table, type Near, type Rock, type RockKind } from "../src/world/rocks";
import { createRocks } from "../src/render/rocks";
import { COLUMNS } from "../src/world/rockforms";

const all = islandsNear(0, 0, 30000), rocks = (kind: RockKind): Rock[] => all.flatMap((i) => i.rocks).filter((k) => k.kind === kind);
const sheetFor = (kind: RockKind) => createSheet(COLUMNS[kind], Array.from({ length: FORMS[kind] }, (_, form) => ({ kind: KINDS[kind], form })));
const half = (h: number): number => { const e = h >> 10 & 31, f = h & 1023; return (h & 32768 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * f / 1024); };

/** At a ledge `nearRock` only gives a careful guess. This measures: the way to the nearest point of the solid. */
function toSurface(k: Rock, x: number, y: number, z: number, tall: number, du: number, da: number): number {
  const a0 = Math.atan2(z, x), u0 = y / tall;
  let best = Infinity;
  for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
    const a = a0 + i / 12 * da, u = u0 + j / 12 * du, r = reach(k, a, Math.min(1, Math.max(0, u)));
    best = Math.min(best, Math.hypot(Math.cos(a) * r - x, u * tall - y, Math.sin(a) * r - z));
  }
  return best;
}

describe("the drawn rocks", () => {
  it.each([["cliff", 2.5], ["needle", 1], ["table", 1]] as const)("agree with the solids: %s", (kind, most) => {
    const sheet = sheetFor(kind), stands = createStands(), W = sheet.columns, data = sheet.shape.image.data as Uint16Array;
    const list = kind === "table" ? [table(1200, 900), table(-4000, 5200)] : rocks(kind).slice(0, 12);
    let worst = 0, sum = 0, n = 0, wild = 0;
    for (const k of list) {
      const layer = formOf(k), s = stands.add(k, layer, W, [])!;
      while (!sheet.paint(layer, Infinity));
      const at = (i: number, j: number): number => half(data[((layer * (ROWS + 1) + j) * W + i % W) * 2]);
      // In the middle of the finest quads, where a flat piece is farthest from the curved solid.
      const row = sheet.forms[layer]!.shape.u;
      for (let j = 0; j < WALL; j += 3) for (let i = 0; i < W; i += 7) {
        const a = i / W * Math.PI * 2, b = (i + 1) / W * Math.PI * 2, r0 = (at(i, j) + at(i, j + 1)) / 2, r1 = (at(i + 1, j) + at(i + 1, j + 1)) / 2;
        const x = (Math.cos(a) * r0 + Math.cos(b) * r1) / 2, z = (Math.sin(a) * r0 + Math.sin(b) * r1) / 2;
        const u = (row[j] + row[j + 1]) / 2, near: Near = { d: 999, nx: 0, ny: 0, nz: 0, rock: null };
        const px = s.m[0] * x + s.m[1] * z, py = u * s.tall, pz = s.m[2] * x + s.m[3] * z;
        nearRock(k, k.x + px + k.leanX * u * u, k.foot + py, k.z + pz + k.leanZ * u * u, near);
        const off = Math.abs(near.d) < most ? Math.abs(near.d) : toSurface(k, px, py, pz, s.tall, 1.5 / WALL, 1.5 / W * Math.PI * 2 * k.long);
        if (off > worst) worst = off;
        if (off > most) wild++;
        sum += off; n++;
      }
      stands.remove(s);
      // The top is flat, at its height, and closed.
      expect(half(data[((layer * (ROWS + 1) + WALL) * W) * 2 + 1])).toBe(1);
      expect(at(5, ROWS)).toBe(0);
    }
    // (Where the wall jumps back many metres from one column to the next, a flat piece spans the edge.)
    expect(worst).toBeLessThan(most * 3);
    expect(wild / n).toBeLessThan(0.002);
    expect(sum / n).toBeLessThan(0.2);
  }, 60000);

  it("come out the same whether painted in one go or in small pieces", () => {
    const a = createSheet(256, [{ kind: KINDS.needle, form: 3 }]), b = createSheet(256, [{ kind: KINDS.needle, form: 3 }]);
    while (!a.paint(0, Infinity));
    let pieces = 1;
    while (!b.paint(0, 0)) pieces++;
    expect(pieces).toBeGreaterThan(200);
    for (const t of ["shape", "skin", "window"] as const) expect(b[t].image.data).toEqual(a[t].image.data);
    expect(b.forms[0]).toEqual(a.forms[0]);
  }, 60000);

  it("are covered by patches without gaps, and neighbours differ by one size at most", () => {
    const sheet = sheetFor("cliff"), stands = createStands(), k = rocks("cliff")[0], s = stands.add(k, formOf(k), 512, [])!;
    while (!sheet.paint(s.layer, Infinity));
    const camera = new PerspectiveCamera(70, 2, 0.4, 40000), patches = createPatches(4000), form = sheet.forms[s.layer]!;
    form.core.fill(0); // nothing is left out as hidden
    for (const d of [1.15, 1.6, 3, 9]) {
      camera.position.set(k.r * k.long * d, k.foot + s.tall * 0.5, 0); camera.lookAt(0, k.foot + s.tall * 0.5, 0); camera.updateMatrixWorld();
      patches.near = 84; patches.begin(camera); patches.add(s, sheet, 0, k.foot, 0);
      const wide = sheet.across(0), high = sheet.up(0), level = new Int8Array(wide * high).fill(-1);
      for (let n = 0; n < patches.count; n++) {
        const [, l, i, j] = patches.data.subarray(n * 4, n * 4 + 4), size = 1 << l;
        for (let y = 0; y < size && j / PATCH + y < high; y++) for (let x = 0; x < size; x++) { const c = (j / PATCH + y) * wide + i / PATCH + x; expect(level[c]).toBe(-1); level[c] = l; }
      }
      for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
        const l = level[y * wide + x], right = level[y * wide + (x + 1) % wide], up = y + 1 < high ? level[(y + 1) * wide + x] : -1;
        if (l >= 0 && right >= 0) expect(Math.abs(l - right)).toBeLessThanOrEqual(1);
        if (l >= 0 && up >= 0) expect(Math.abs(l - up)).toBeLessThanOrEqual(1);
      }
      expect(patches.count).toBeGreaterThan(3);
      expect(Math.max(...level)).toBeLessThan(LEVELS);
    }
  });
});

describe("the tables of the rocks", () => {
  it("send only the rows that have changed, and put them where they belong", () => {
    const stands = createStands(), list = rocks("cliff").slice(0, 5), all = list.map((k) => stands.add(k, formOf(k), 512, list)!);
    for (const s of all) while (!stands.measure(s, Infinity));
    // What the graphics card would hold.
    const held = new Map([stands.table, stands.feet, stands.veils].map((t) => [t, (t.image.data as Float32Array).slice()] as const));
    const renderer = { copyTextureToTexture(from: DataTexture, to: DataTexture, _: null, at: { x: number; y: number }) { expect(at.x).toBe(0); expect(from.image.width).toBe(to.image.width); held.get(to)!.set(from.image.data as Float32Array, at.y * to.image.width * 4); } } as unknown as WebGLRenderer;
    const same = (): void => { for (const [t, d] of held) { const now = t.image.data as Float32Array; let off = 0; for (let i = 0; i < d.length; i++) if (d[i] !== now[i]) off++; expect(off).toBe(0); } };
    stands.send(renderer); same();
    expect(stands.send(renderer)).toBe(0);
    // Three rocks learn how others stand before their light, one is told that it lies in the shade.
    for (const s of all.slice(0, 3)) stands.veil(s, 1.2, 0.3);
    stands.tell(all[4], 80, 0.5, 0.05);
    const bytes = stands.send(renderer);
    expect(bytes).toBeGreaterThan(0); expect(bytes).toBeLessThan(5000); same();
    // The scene's zero point has moved: every rock, but no more than that.
    stands.shift({ x: 2048, z: -1024 });
    expect(stands.send(renderer)).toBeLessThan(5 * 96 + 1); same();
    stands.dispose();
  });
});

describe("the drawn wrecks", () => {
  it("follow their beams, and what is only for show stays near a beam or low over the sand", () => {
    const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
    for (const is of all.filter((i) => i.wreck).slice(0, 12)) {
      const w = is.wreck!, m = moundOf(w), h = hulk(w), far = (x: number, y: number, z: number): number => { near.d = 1e9; for (const b of w.bones) nearBone(b, x, y, z, near); return near.d; };
      expect(h.count).toBeLessThan(900);
      expect(h.main).toBe(w.bones.length);
      for (let n = 0; n < h.count; n++) {
        const d = h.data.subarray(n * 20, n * 20 + 20);
        for (const t of [0, 0.25, 0.5, 0.75, 1]) {
          const q = 4 * t * (1 - t), x = w.x + d[0] + (d[4] - d[0]) * t + d[12] * q, y = w.y + d[1] + (d[5] - d[1]) * t + d[13] * q, z = w.z + d[2] + (d[6] - d[2]) * t + d[14] * q;
          if (n < h.main) expect(far(x, y, z) + Math.max(d[3], d[7])).toBeLessThan(1.1);
          else if (d[11] !== 3) { const s = Math.hypot(x - m.x, z - m.z) / moundWide(w, Math.atan2(z - m.z, x - m.x)); expect(Math.min(far(x, y, z), y - height(x, z) - moundAt(m.high, s) - 4)).toBeLessThan(6); }
        }
      }
    }
  });
});

describe("the model as a whole", () => {
  it("builds what comes into sight in small pieces, and keeps within its limits", () => {
    const uniforms: Record<string, IUniform> = { uLamp: { value: new Vector3(0.7, 0.5, 0.5).normalize() } };
    const model = createRocks(uniforms, { level: 2 }), camera = new PerspectiveCamera(70, 844 / 390, 0.4, 40000), origin = { x: 0, z: 0 }, goal = [table(6000, -7000)];
    const look = (x: number, z: number): void => { camera.position.set(x, height(x, z) + 60, z); camera.lookAt(x + 60, height(x, z) + 58, z - 70); camera.updateMatrixWorld(); (model.group as unknown as { update(c: PerspectiveCamera): void }).update(camera); };
    let frames = 0;
    do model.update(0, 0, origin, goal, 0, 1 / 60); while (model.numbers.waiting > 0 && ++frames < 4000);
    expect(model.numbers.waiting).toBe(0);
    let most = 0;
    for (let i = 0; i < 900; i++) { const x = i * 6, z = -i * 7; model.update(x, z, origin, goal, i / 60, 1 / 60); look(x, z); most = Math.max(most, model.numbers.triangles); expect(model.numbers.calls).toBeLessThanOrEqual(10); }
    expect(most).toBeLessThan(90000);
    expect(most).toBeGreaterThan(8000);
    expect(model.numbers.bytes).toBeLessThan(21e6);
    model.dispose();
  }, 60000);
});
