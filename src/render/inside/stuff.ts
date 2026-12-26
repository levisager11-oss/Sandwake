// The pictures all rooms share: the stone they are built of (tools/stone) and the paintings and carpets in them (tools/paint). Fetched once, and kept.
import { ClampToEdgeWrapping, DataArrayTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, RGFormat, SRGBColorSpace } from "three";
import { fetchBytes } from "../../audio/samples";

export async function picture(name: string): Promise<ImageBitmap> {
  const blob = new Blob([await fetchBytes("inside", name)], { type: "image/webp" });
  // (Numbers, not colours: nobody may make them prettier.)
  return createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" }).catch(() => createImageBitmap(blob));
}
/** The bytes of a picture that holds numbers. */
export function numbersOf(image: ImageBitmap): Uint8ClampedArray { const c = document.createElement("canvas"); c.width = image.width; c.height = image.height; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(image, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; image.close(); c.width = c.height = 1; return d; }
/** A texture out of grey tiles that lie side by side in one picture: which tile (across, down) goes into which channel. A few rows at a time. */
export function* tiled(from: Uint8ClampedArray, wide: number, w: number, h: number, tiles: readonly (readonly [number, number])[], small: boolean): Generator<undefined, DataTexture> {
  const n = tiles.length === 2 ? 2 : 4, to = new Uint8Array(w * h * n).fill(255);
  for (let y = 0; y < h; y++) { tiles.forEach(([tx, ty], c) => { for (let x = 0, o = ((ty * h + y) * wide + tx * w) * 4, q = y * w * n + c; x < w; x++, o += 4, q += n) to[q] = from[o]; }); if ((y & 63) === 63) yield; }
  const t = new DataTexture(to, w, h, n === 2 ? RGFormat : RGBAFormat); t.wrapS = t.wrapT = ClampToEdgeWrapping; t.magFilter = LinearFilter; t.minFilter = small ? LinearMipmapLinearFilter : LinearFilter; t.generateMipmaps = small; t.anisotropy = small ? 4 : 1; t.needsUpdate = true; return t;
}

/** The stone all rooms are built of: fetched once, and kept as long as one stays in the haven. `true`: it waits for a file. */
let stoneOf: { bytes: (Uint8ClampedArray | null)[]; failed: boolean; made: DataArrayTexture | null } | null = null;
const KINDS = 4, WIDE = 1024, HIGH = 512;
export function* quarry(): Generator<boolean, DataArrayTexture> {
  if (!stoneOf) { const s = stoneOf = { bytes: Array(KINDS).fill(null) as (Uint8ClampedArray | null)[], failed: false as boolean, made: null as DataArrayTexture | null }; void (async () => { for (let k = 0; k < KINDS; k++) { s.bytes[k] = numbersOf(await picture("stone-" + k + ".webp")); await new Promise((r) => setTimeout(r, 40)); } })().catch((e) => { console.error(e); s.failed = true; }); }
  const s = stoneOf; if (s.made) return s.made; const to = new Uint8Array(WIDE * HIGH * 4 * KINDS);
  for (let k = 0; k < KINDS; k++) {
    while (!s.bytes[k]) { if (s.failed) { stoneOf = null; throw new Error("the stone is missing"); } yield true; }
    const from = s.bytes[k]!, base = k * WIDE * HIGH * 4; for (let y = 0; y < HIGH; y++) { for (let x = 0, o = base + y * WIDE * 4, i = y * WIDE * 16; x < WIDE; x++, o += 4, i += 4) { to[o] = from[i]; to[o + 1] = from[i + WIDE * 4]; to[o + 2] = from[i + WIDE * 8]; to[o + 3] = from[i + WIDE * 12]; } if ((y & 31) === 31) yield false; } s.bytes[k] = null;
  }
  const t = new DataArrayTexture(to, WIDE, HIGH, KINDS); t.format = RGBAFormat; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 6; t.needsUpdate = true; return s.made = t;
}

/** Paintings and carpets (tools/paint): six of them, in colour. */
let paintsOf: { bytes: (Uint8ClampedArray | null)[]; failed: boolean; made: DataArrayTexture | null } | null = null;
const PAINTS = 6;
export function* paints(): Generator<boolean, DataArrayTexture> {
  if (!paintsOf) { const s = paintsOf = { bytes: Array(PAINTS).fill(null) as (Uint8ClampedArray | null)[], failed: false as boolean, made: null as DataArrayTexture | null }; void (async () => { for (let k = 0; k < PAINTS; k++) { s.bytes[k] = numbersOf(await picture("paint-" + k + ".webp")); await new Promise((r) => setTimeout(r, 40)); } })().catch((e) => { console.error(e); s.failed = true; }); }
  const s = paintsOf; if (s.made) return s.made; const to = new Uint8Array(WIDE * HIGH * 4 * PAINTS);
  for (let k = 0; k < PAINTS; k++) { while (!s.bytes[k]) { if (s.failed) { paintsOf = null; throw new Error("a painting is missing"); } yield true; } const row = WIDE * 4 * 64; for (let o = 0; o < WIDE * HIGH * 4; o += row) { to.set(s.bytes[k]!.subarray(o, o + row), k * WIDE * HIGH * 4 + o); yield false; } s.bytes[k] = null; }
  const t = new DataArrayTexture(to, WIDE, HIGH, PAINTS); t.format = RGBAFormat; t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping; t.wrapT = ClampToEdgeWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return s.made = t;
}
/** Nobody is in a haven any more: the graphics card may have its room back. (The bytes stay: at the next haven they only have to go there again.) */
export function putAway(): void { stoneOf?.made?.dispose(); paintsOf?.made?.dispose(); }
