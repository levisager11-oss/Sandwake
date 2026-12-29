import { BufferAttribute, BufferGeometry, DataArrayTexture, DataTexture, Mesh, PerspectiveCamera, RawShaderMaterial, RGBAFormat, RGFormat, Texture, type WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { createCarrier, deliver, MOST, strips, type Piece } from "../src/render/pieces";

/** A graphics card that only writes down what it is sent. */
function card() {
  const known = new Map<object, { __webglTexture?: object; __version?: number }>(), got = new Map<object, Uint8Array>(), points: object[] = []; let bound: object | null = null, mips = 0, sent = 0;
  const gl = { TEXTURE_2D: 1, TEXTURE_2D_ARRAY: 2, RGBA: 4, RG: 2, RED: 1, UNSIGNED_BYTE: 9, pixelStorei() {}, generateMipmap() { mips++; }, texSubImage2D(_k: number, _l: number, _x: number, y: number, w: number, _h: number, f: number, _t: number, part: Uint8Array) { got.get(bound!)!.set(part, y * w * f); sent = Math.max(sent, part.length); }, texSubImage3D(_k: number, _l: number, _x: number, y: number, z: number, w: number, _h: number, _d: number, f: number, _t: number, part: Uint8Array) { const all = got.get(bound!)!; all.set(part, (z * (all.length / 4) + y * w * f)); sent = Math.max(sent, part.length); } };
  const renderer = { autoClear: true, properties: { has: (o: object) => known.has(o), get: (o: object) => { let k = known.get(o); if (!k) known.set(o, k = {}); return k; } }, state: { bindTexture(_k: number, t: object) { bound = t; } }, getContext: () => gl, getRenderTarget: () => null, setRenderTarget() {},
    initTexture(t: Texture) { expect(t.source.dataReady).toBe(false); const id = {}; known.set(t, { __webglTexture: id, __version: t.version }); got.set(id, new Uint8Array((t.image as unknown as { data: Uint8Array }).data.length)); }, render(s: { children: Mesh[] }) { const g = s.children[0].geometry; points.push(...Object.values(g.attributes), ...(g.index ? [g.index] : [])); } } as unknown as WebGLRenderer;
  return { renderer, known, got, points, get mips() { return mips; }, get largest() { return sent; } };
}
const noise = (n: number): Uint8Array => { const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = (i * 7919 + (i >> 9)) & 255; return a; };

describe("what goes to the graphics card a little at a time", () => {
  it("strips cover every row of every layer once, and none is too large", () => { for (const [w, h, d, e] of [[2048, 2048, 1, 2], [1024, 512, 7, 4], [333, 17, 3, 1]]) { const seen = new Uint8Array(h * d); for (const { layer, row, rows } of strips(w, h, d, e)) { expect(rows * w * e).toBeLessThanOrEqual(MOST); for (let y = row; y < row + rows; y++) seen[layer * h + y]++; } expect(seen.every((n) => n === 1)).toBe(true); } });
  it("every map arrives whole, once, with its smaller copies; every long list of points too; small and unready things are left to Three.js", () => {
    const c = card(), carry = createCarrier(c.renderer, new PerspectiveCamera()), flat = new DataTexture(noise(1024 * 1024 * 2), 1024, 1024, RGFormat), pile = new DataArrayTexture(noise(512 * 256 * 4 * 4), 512, 256, 4), little = new DataTexture(noise(64), 4, 4), empty = new Texture(); pile.format = RGBAFormat; pile.generateMipmaps = true; for (const t of [flat, pile, little]) t.needsUpdate = true;
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(90000), 3)); g.setAttribute("few", new BufferAttribute(new Float32Array(30), 1)); g.setIndex(new BufferAttribute(new Uint32Array(60000), 1)); const m = new Mesh(g, new RawShaderMaterial({ uniforms: { a: { value: flat }, b: { value: pile }, c: { value: little }, d: { value: empty }, e: { value: 3 }, f: { value: flat } } }));
    const all = carry(m); expect(Math.max(...all.map((p) => p.bytes))).toBeLessThanOrEqual(MOST); for (const p of all) p.go();
    for (const t of [flat, pile]) { expect(c.got.get(c.known.get(t)!.__webglTexture!)).toEqual((t.image as unknown as { data: Uint8Array }).data); expect(t.source.dataReady).toBe(true); } expect(c.known.has(little)).toBe(false); expect(c.known.has(empty)).toBe(false); expect(c.mips).toBe(1); expect(c.points).toEqual([g.attributes.position, g.index]); expect(c.largest).toBeLessThanOrEqual(MOST);
    // Asked for once more there is nothing left to do; and a map somebody has let go of in between is not filled any more.
    expect(carry(m)).toHaveLength(0); const other = new DataTexture(noise(1024 * 1024 * 2), 1024, 1024, RGFormat); other.needsUpdate = true; const some = carry(new Mesh(new BufferGeometry(), new RawShaderMaterial({ uniforms: { a: { value: other } } }))); some[0].go(); const id = c.known.get(other)!.__webglTexture!, half = c.got.get(id)!.slice(); c.known.delete(other); for (const p of some.slice(1)) p.go(); expect(c.got.get(id)).toEqual(half);
  });
  it("when the graphics card has forgotten everything (a phone that was put away), maps still arrive whole", () => {
    const c = card(), carry = createCarrier(c.renderer, new PerspectiveCamera()), one = (): DataTexture => { const t = new DataTexture(noise(1024 * 1024 * 2), 1024, 1024, RGFormat); t.needsUpdate = true; return t; }, hung = (t: Texture): Mesh => new Mesh(new BufferGeometry(), new RawShaderMaterial({ uniforms: { a: { value: t } } })), before = one(), after = one(); for (const p of carry(hung(before))) p.go();
    // (Three.js begins new books then.)
    const books = new Map<object, { __webglTexture?: object; __version?: number }>(); (c.renderer as unknown as { properties: unknown }).properties = { has: (o: object) => books.has(o), get: (o: object) => { let k = books.get(o); if (!k) books.set(o, k = {}); return k; } }; (c.renderer as unknown as { initTexture(t: Texture): void }).initTexture = (t) => { const id = {}; books.set(t, { __webglTexture: id, __version: t.version }); c.got.set(id, new Uint8Array((t.image as unknown as { data: Uint8Array }).data.length)); };
    for (const t of [before, after]) { const all = carry(hung(t)); expect(all.length).toBeGreaterThan(1); for (const p of all) p.go(); expect(c.got.get(books.get(t)!.__webglTexture!)).toEqual((t.image as unknown as { data: Uint8Array }).data); }
  });
  it("goes on with what is begun even if the room it was for is let go of (others may have the same map), and begins nothing for it", () => {
    const went: string[] = [], piece = (name: string, bytes: number, begun = false, does = true): Piece & { stays: boolean } => ({ bytes, begun, stays: !name.startsWith("x"), go() { if (does) went.push(name); return does; } }), stays = (p: Piece): boolean => (p as Piece & { stays: boolean }).stays;
    const queue = [piece("x1", 100, true), piece("x2", 100, true), piece("x3", 100), piece("a", MOST - 250), piece("b", 100), { ...piece("done", 0), begun: false }];
    expect(deliver(queue, stays)).toBe(true); expect(went).toEqual(["x1", "x2", "a"]); expect(deliver(queue, stays)).toBe(true); expect(went).toEqual(["x1", "x2", "a", "b", "done"]); expect(deliver(queue, stays)).toBe(false);
    // What has nothing to do any more takes up no picture.
    const idle = [...Array.from({ length: 50 }, (_, k) => piece("n" + k, MOST, true, false)), piece("c", MOST)]; expect(deliver(idle, stays)).toBe(true); expect(idle).toHaveLength(0); expect(went.at(-1)).toBe("c");
  });
});
