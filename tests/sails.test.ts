// The sails, checked without a picture: a canvas that paints nothing but counts how much it would have had to.
import { DataTexture, type Mesh, type MeshStandardMaterial } from "three";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { CRAFTS, FIRST, type Craft } from "../src/flight/spec";
import { newPose } from "../src/flight/wings";
import { chartOf } from "../src/render/craft/chart";
import { FULMAR_KIT } from "../src/render/craft/fulmar";
import { KESTREL_KIT } from "../src/render/craft/kestrel";
import { HERON_KIT } from "../src/render/craft/heron";
import { LAMMER_KIT } from "../src/render/craft/lammer";
import { makeCraft, type Craft as Craft3D, type Kit } from "../src/render/craft/model";
import { RAIDER_KIT } from "../src/render/craft/raider";
import { OWN, offered, SAILS, SEA, SHARED, hasSail, type SailId } from "../src/render/craft/sails";
import { CLOTH } from "../src/ui/choices";
import { SHRIKE_KIT } from "../src/render/craft/shrike";
import { createSkin } from "../src/render/craft/skin";
import { SWIFT_KIT } from "../src/render/craft/swift";

/** The most points in one step: a little less than two full sheets. That is some two milliseconds. */
const STEP = 1.8e6;
/** Points painted, read or written since somebody last looked, and the canvases that are still held. */
const work = { points: 0, held: new Set<object>() };

/** As much of a 2D canvas as painting needs. A form is as large as the box round it, as far as that lies in what may be painted. */
function fakeCanvas(): object {
  type Box = [number, number, number, number];
  let m = [1, 0, 0, 1, 0, 0], clip: Box = [0, 0, 1e4, 1e4], xs: number[] = [], ys: number[] = [], long = 0;
  const kept: [number[], Box][] = [], c = { width: 0, height: 0, getContext: () => g };
  const at = (x: number, y: number): void => { const X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5], n = xs.length; if (n) long += Math.hypot(X - xs[n - 1], Y - ys[n - 1]); xs.push(X); ys.push(Y); };
  const box = (b: Box, wide = 0): number => Math.max(0, Math.min(b[2] + wide, clip[2], c.width) - Math.max(b[0] - wide, clip[0], 0)) * Math.max(0, Math.min(b[3] + wide, clip[3], c.height) - Math.max(b[1] - wide, clip[1], 0));
  const round = (): Box => [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], begin = (): void => { xs = []; ys = []; long = 0; };
  const rect = (x: number, y: number, w: number, h: number): void => { at(x, y); at(x + w, y); at(x + w, y + h); at(x, y + h); };
  const stops = { addColorStop: (_: number, tone: string) => tones(tone) };
  const tones = (t: unknown): void => { if (typeof t === "string" && !/^(#[0-9a-f]{3,6}|rgba?\([\d.,e-]+\))$/.test(t.replace(/\s/g, ""))) throw new Error("no colour: " + t); };
  const g = {
    canvas: c, lineWidth: 1, lineCap: "", lineJoin: "", globalAlpha: 1, globalCompositeOperation: "",
    set fillStyle(t: unknown) { tones(t); }, set strokeStyle(t: unknown) { tones(t); },
    save() { kept.push([[...m], [...clip]]); }, restore() { [m, clip] = kept.pop()!; },
    beginPath: begin, moveTo(x: number, y: number) { const was = long; at(x, y); long = was; }, lineTo: at, quadraticCurveTo(_: number, __: number, x: number, y: number) { at(x, y); }, closePath() { /* */ }, setLineDash() { /* */ },
    rect, ellipse(x: number, y: number, a: number, b: number) { rect(x - a, y - b, 2 * a, 2 * b); },
    clip() { const b = round(); clip = [Math.max(clip[0], b[0]), Math.max(clip[1], b[1]), Math.min(clip[2], b[2]), Math.min(clip[3], b[3])]; },
    fill() { if (![...xs, ...ys].every(Number.isFinite)) throw new Error("a point that is nowhere"); work.points += box(round()); },
    stroke() { if (![...xs, ...ys].every(Number.isFinite)) throw new Error("a point that is nowhere"); const w = g.lineWidth * Math.hypot(m[0], m[1]); work.points += Math.min(box(round(), w / 2), long * w + w * w); },
    fillRect(x: number, y: number, w: number, h: number) { begin(); rect(x, y, w, h); g.fill(); }, strokeRect(x: number, y: number, w: number, h: number) { begin(); rect(x, y, w, h); g.stroke(); },
    setTransform(...a: number[]) { m = a; }, transform(a: number, b: number, d: number, e: number, x: number, y: number) { m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * d + m[2] * e, m[1] * d + m[3] * e, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }, getTransform: () => ({ a: m[0], d: m[3] }),
    translate(x: number, y: number) { m = [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }, scale(x: number, y: number) { m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]]; },
    createLinearGradient: () => stops, createRadialGradient: () => stops, drawImage() { work.points += box(clip); },
    getImageData(_: number, __: number, w: number, h: number) { work.points += w * h; return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }; }, putImageData(i: { width: number; height: number }) { work.points += i.width * i.height; },
  };
  work.held.add(c);
  let wide = 0;
  Object.defineProperty(c, "width", { get: () => wide, set(v: number) { wide = v; if (v) work.held.add(c); else work.held.delete(c); } });
  return c;
}
beforeAll(() => { vi.stubGlobal("document", { createElement: fakeCanvas }); });
afterAll(() => { vi.unstubAllGlobals(); });

const KITS: Record<Craft, Kit> = { heron: HERON_KIT, swift: SWIFT_KIT, lammer: LAMMER_KIT, shrike: SHRIKE_KIT, fulmar: FULMAR_KIT, kestrel: KESTREL_KIT };
const all = CRAFTS.flatMap((c) => SAILS[c].map((id) => [id, c] as const));

describe("the sails", () => {
  it("are three for each of the first four aircraft, each with a name of its own; the Fulmar has none of its own so far", () => {
    expect(OWN.fulmar).toEqual([]);
    for (const c of FIRST) { expect(OWN[c]).toHaveLength(3); for (const id of OWN[c]) expect(id.startsWith(c + "-")).toBe(true); }
    expect(new Set(CRAFTS.flatMap((c) => [...OWN[c]])).size).toBe(12);
  });
  it("and six that everybody can wear, last in every row, the first of them that of the last sea", () => {
    for (const c of CRAFTS) { expect(SAILS[c]).toEqual([...OWN[c], ...SHARED]); expect(hasSail(c, SEA)).toBe(true); } expect(new Set(all.map(([id]) => id)).size).toBe(18);
    for (const c of CRAFTS) { expect(offered(c, () => false)).toEqual([...OWN[c]]); expect(offered(c, (id) => id === SEA)).toEqual([...OWN[c], SEA]); expect(offered(c, (id) => id !== SEA)).toEqual([...OWN[c], ...SHARED.slice(1)]); }
    // (On the title it is a round of blue cloth with a pale line in its middle.)
    const [out, , line] = CLOTH[SEA].map((k) => Number.parseInt(k.slice(1), 16)); expect(CLOTH[SEA]).toHaveLength(5); expect(out & 255).toBeGreaterThan((out >> 16) * 3); expect(line >> 8 & 255).toBeGreaterThan(200);
  });

  it("are known by their aircraft and by no other", () => {
    expect(hasSail("heron", "heron-storm")).toBe(true);
    for (const wrong of ["swift-moth", "", null, undefined, "toString"]) expect(hasSail("heron", wrong)).toBe(false);
  });

  it("that fit everybody are drawn over a wing whose edges are those of each aircraft, its feathers included", () => {
    for (const c of CRAFTS) {
      const { plan, geometry } = createSkin(KITS[c].skin), chart = chartOf(plan); geometry.dispose(); const ends = [...plan.ribs.slice(1), ...plan.quills].map((r) => r[r.length - 1]), tip = Math.max(...ends.map(([x]) => x));
      expect(chart.from, c).toBeLessThan(0.7); expect(chart.to, c).toBeCloseTo(tip, 1); expect(plan.quills.length).toBe(c === "lammer" ? 6 : c === "kestrel" ? 7 : 0); expect(chart.whole < 1).toBe(plan.quills.length > 0);
      // (Rounded off a little at both edges; the one that leads ends in front.)
      for (const [k, [x, z]] of ends.entries()) { expect(z, c).toBeGreaterThan(chart.front(x) - 0.08 * chart.deep); if (k < ends.length - 1) expect(Math.abs(z - chart.back(x)), c).toBeLessThan(0.18 * chart.deep); }
      for (let t = 0; t < 0.97; t += 0.05) { const [, a] = chart.at(t, 0), [, b] = chart.at(t, 1); expect(b).toBeGreaterThan(a); }
      // What a single feather shows of it is only what lies beside it.
      if (plan.quills.length) { const one = chartOf(plan, plan.quills[0]), [x, z] = plan.quills[0][8]; expect(one.shows([x, z], 0)).toBe(true); expect(one.shows([0.5, 0.5], 0.2)).toBe(false); expect(chart.shows([0.5, 0.5], 0)).toBe(true); }
    }
  });
  it.each([...all, ...CRAFTS.map((c) => [null, c] as const)])("%s is painted in small steps, on sheets as large as ever", (id, craft) => {
    const kit = KITS[craft], { plan, geometry } = createSkin(kit.skin);
    geometry.dispose();
    for (const share of [1, 0.5]) {
      const before = work.held.size, paint = kit.paintSoft(plan, share, 1, id);
      let most = 0, steps = 0;
      for (;;) {
        work.points = 0;
        const step = paint.next();
        steps++;
        most = Math.max(most, work.points);
        if (!step.done) continue;
        const { map, form } = step.value, size = 1024 * share;
        for (const t of [map, form]) { expect([t.image.width, t.image.height]).toEqual([size, size]); expect(t.image.data!.length).toBe(size * size * 4); t.dispose(); }
        break;
      }
      expect(most, "points in one step").toBeLessThan(STEP);
      expect(work.held.size, "sheets still held").toBe(before);
    }
  });
});

describe("an aircraft that changes its sail", () => {
  // Its hull is painted elsewhere and is none of a sail's business.
  const bare = (kit: Kit): Kit => ({ ...kit, *paintHard() { return { map: new DataTexture(), form: new DataTexture() }; } });
  const finish = <T>(steps: Generator<void, T>): [T, number] => { for (let n = 0; ; n++) { const step = steps.next(); if (step.done) return [step.value, n]; } };
  const built = (kit: Kit, sail?: SailId): Craft3D => finish(makeCraft(kit, { fine: false, sail }))[0];

  it("keeps its textures and their size, and shows the new sail with the last step", () => {
    const craft = built(bare(SWIFT_KIT), "swift-moth"), before = [...craft.textures], [, , map, form] = before, old = map.image, [colour, relief] = [map.version, form.version], pose = newPose();
    const steps = craft.sail("swift-flock");
    for (let i = 0; i < 50; i++) steps.next();
    // Half done: nothing can be seen of it.
    expect(map.image).toBe(old); expect(map.version).toBe(colour);
    expect(finish(steps)[1]).toBeGreaterThan(50);
    expect(craft.textures).toEqual(before);
    expect(map.image).not.toBe(old); expect(map.image.width).toBe(old.width);
    expect(map.version).toBe(colour + 1);
    // The relief follows on its own, so that no picture has to carry both.
    expect(form.version).toBe(relief);
    for (let i = 0; i < 4; i++) craft.update(pose, 40, i / 60, 1 / 60);
    expect(form.version).toBe(relief + 1); expect(map.version).toBe(colour + 1);
    craft.dispose();
  });

  it("shines a little by itself with the line of the last sea, and with nothing else", () => {
    // What the shader is told: found by building it as Three.js would.
    const gleams = (craft: Craft3D): number => { let much = -1; craft.group.traverse((o) => { const m = (o as Mesh).material as MeshStandardMaterial | undefined; if (m?.customProgramCacheKey?.() !== "craft-cloth") return; const shader = { uniforms: {} as Record<string, { value: number }>, vertexShader: "", fragmentShader: "#include <emissivemap_fragment>" }; m.onBeforeCompile(shader as never, null as never); expect(shader.fragmentShader).toContain("uGleam"); much = shader.uniforms.uGleam.value; }); return much; };
    for (const kit of [FULMAR_KIT, HERON_KIT]) { const craft = built(bare(kit), SEA); expect(gleams(craft)).toBeGreaterThan(0); finish(craft.sail(null)); expect(gleams(craft)).toBe(0); finish(craft.sail(SEA)); expect(gleams(craft)).toBeGreaterThan(0); craft.dispose(); }
    const other = built(bare(SWIFT_KIT), "swift-moth"); expect(gleams(other)).toBe(0); other.dispose();
  });

  it("holds on to nothing when somebody changes their mind", () => {
    const craft = built(bare(SHRIKE_KIT)), before = work.held.size, { version } = craft.textures[2], steps = craft.sail("shrike-ember");
    for (let i = 0; i < 30; i++) steps.next();
    expect(work.held.size).toBeGreaterThan(before);
    steps.return(undefined);
    expect(work.held.size).toBe(before); expect(craft.textures[2].version).toBe(version);
    craft.dispose();
  });

  it("goes back to the cloth it was built with", () => {
    const craft = built(bare(HERON_KIT), "heron-moons");
    expect(finish(craft.sail(null))[1]).toBeGreaterThan(20);
    craft.dispose();
  });

  it("is never a raider: they share their paint", () => {
    const kit = bare(RAIDER_KIT), one = built(kit), other = built(kit), { version } = one.textures[2];
    expect(finish(one.sail("heron-storm"))[1]).toBe(0);
    expect(one.textures[2]).toBe(other.textures[2]); expect(one.textures[2].version).toBe(version);
    one.dispose(); other.dispose();
  });
});
