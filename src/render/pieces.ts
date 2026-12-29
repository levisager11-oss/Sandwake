// Whatever is seen for the first time in the middle of the game has to get to the graphics card first. The maps of a great room are some forty megabytes: all at once, as Three.js would send them with the first picture that needs them, they hold up a phone for a third of a second.
// So everything large goes there beforehand, in strips and one list of points at a time, so much with each picture.
import { early } from "./early";
import { BufferGeometry, DataArrayTexture, DataTexture, GLSL3, Mesh, RawShaderMaterial, RedFormat, RGBAFormat, RGFormat, Scene, Texture, UnsignedByteType, type BufferAttribute, type Camera, type IUniform, type Object3D, type ShaderMaterial, type WebGLRenderer } from "three";

/** One strip, one list; how large it is. `go` tells whether there was anything left to do. `begun`: what comes before it lies there already, so it must not be left out. */
export interface Piece { bytes: number; begun?: boolean; go(): boolean }
/** So much goes there with one picture (bytes), and only what is larger than that is worth it. */
export const MOST = 768 * 1024, WORTH = 96 * 1024;

/** The strips of a texture: from which layer and row on, so many rows. */
export function strips(wide: number, high: number, layers: number, each: number, most = MOST): { layer: number; row: number; rows: number }[] {
  const out: { layer: number; row: number; rows: number }[] = [], rows = Math.max(1, Math.floor(most / (wide * each))); for (let layer = 0; layer < layers; layer++) for (let row = 0; row < high; row += rows) out.push({ layer, row, rows: Math.min(rows, high - row) }); return out;
}

/** What goes there with one picture; false: nothing did. `stays`: what it is for is still there. If not, nothing is begun for it any more, but what is begun is finished: others may have the same map, and would find it half empty. */
export function deliver<P extends Piece>(queue: P[], stays: (p: P) => boolean): boolean {
  let much = 0; while (queue.length && (!much || much + queue[0].bytes <= MOST)) { const p = queue.shift()!; if (p.bytes && !p.begun && !stays(p)) continue; if (p.go()) much += p.bytes; } return much > 0;
}

type Known = { __webglTexture?: WebGLTexture; __version?: number };
/** `renderer.properties` and `renderer.state`: what Three.js knows of a texture, and through whom one binds it so that it stays true. */
type Inner = { properties: { has(o: object): boolean; get(o: object): Known }; state: { bindTexture(kind: number, t: WebGLTexture): void } };
const channels = (t: Texture): number => t.format === RGBAFormat ? 4 : t.format === RGFormat ? 2 : t.format === RedFormat ? 1 : 0;
const maps = (o: Object3D): Texture[] => { const out: Texture[] = [], list = (o as Mesh).material; for (const m of Array.isArray(list) ? list : list ? [list] : []) for (const u of Object.values((m as ShaderMaterial).uniforms ?? {}) as IUniform[]) if (u.value instanceof Texture) out.push(u.value); return out; };

export function createCarrier(renderer: WebGLRenderer, camera: Camera): (things: Object3D) => Piece[] {
  // (Looked up anew every time: once the graphics card has forgotten everything, Three.js begins new books.)
  const inner = renderer as unknown as Inner, sent = new WeakSet<object>();
  // (Whoever draws this draws nothing: but all its lists of points are there afterwards.)
  const geometry = new BufferGeometry(), nothing = new Mesh(geometry, new RawShaderMaterial({ name: "carrier", glslVersion: GLSL3, vertexShader: "void main() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }", fragmentShader: "precision lowp float; out vec4 o; void main() { o = vec4(0.0); }" })), alone = new Scene(); nothing.frustumCulled = false; alone.add(nothing); early(geometry, nothing.material);
  function texture(t: DataTexture | DataArrayTexture): Piece[] {
    const { data, width, height, depth = 1 } = t.image as { data: Uint8Array; width: number; height: number; depth?: number }, each = channels(t), many = t instanceof DataArrayTexture, list = strips(width, height, depth, each), gl = renderer.getContext() as WebGL2RenderingContext, kind = many ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, format = each === 4 ? gl.RGBA : each === 2 ? gl.RG : gl.RED; let mine: WebGLTexture | undefined, version = -1;
    return list.map(({ layer, row, rows }, k) => ({ bytes: rows * width * each, begun: k > 0, go() {
      const { properties, state } = inner;
      // (First only the room for it; Three.js takes it for finished from then on. Should the card forget everything meanwhile it sends all of it again by itself.)
      if (k === 0) { if (properties.has(t) && properties.get(t).__version === t.version) return false; t.source.dataReady = false; renderer.initTexture(t); t.source.dataReady = true; mine = properties.get(t).__webglTexture; version = t.version; }
      if (!mine || !properties.has(t) || properties.get(t).__webglTexture !== mine || t.version !== version) return false; const from = (layer * height + row) * width * each, part = data.subarray(from, from + rows * width * each);
      state.bindTexture(kind, mine); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (many) gl.texSubImage3D(kind, 0, 0, row, layer, width, rows, 1, format, gl.UNSIGNED_BYTE, part); else gl.texSubImage2D(kind, 0, 0, row, width, rows, format, gl.UNSIGNED_BYTE, part);
      if (k === list.length - 1 && t.generateMipmaps) gl.generateMipmap(kind); return true;
    } }));
  }
  function points(a: BufferAttribute, index: boolean): Piece {
    return { bytes: a.array.byteLength, go() {
      const was = renderer.getRenderTarget(), clears = renderer.autoClear; for (const name of Object.keys(geometry.attributes)) geometry.deleteAttribute(name); geometry.setIndex(index ? a : null); if (!index) geometry.setAttribute("some", a); geometry.setDrawRange(0, 3);
      renderer.autoClear = false; try { renderer.render(alone, camera); } finally { renderer.autoClear = clears; renderer.setRenderTarget(was); } return true;
    } };
  }
  return (things) => {
    const out: Piece[] = [], seen = new Set<object>();
    things.traverse((o) => {
      for (const t of maps(o)) {
        if (seen.has(t)) continue; seen.add(t); if (!(t instanceof DataTexture || t instanceof DataArrayTexture) || t.type !== UnsignedByteType || !channels(t) || t.version === 0) continue; const { data } = t.image as { data: ArrayBufferView | null }; if (!(data instanceof Uint8Array) || data.byteLength < WORTH) continue;
        const { properties } = inner; if (!properties.has(t) || properties.get(t).__version !== t.version) out.push(...texture(t));
      }
      const g = (o as Mesh).geometry as BufferGeometry | undefined; if (!g) return;
      for (const a of [...Object.values(g.attributes), ...(g.index ? [g.index] : [])] as BufferAttribute[]) if (!sent.has(a) && !(a as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute && a.array?.byteLength >= WORTH) { sent.add(a); out.push(points(a, a === g.index)); }
    });
    return out;
  };
}
