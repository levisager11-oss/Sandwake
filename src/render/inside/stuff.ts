// The pictures all rooms share: the stone they are built of (tools/stone) and the paintings and carpets in them (tools/paint). Fetched once, and kept.
import { ClampToEdgeWrapping, DataArrayTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, RGFormat, SRGBColorSpace } from "three";
import { wipe } from "./clouds";
import { fetchBytes } from "../../audio/samples";

export async function picture(name: string): Promise<ImageBitmap> {
  const blob = new Blob([await fetchBytes("inside", name)], { type: "image/webp" });
  // (Numbers, not colours: nobody may make them prettier.)
  return createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" }).catch(() => createImageBitmap(blob));
}
/** The bytes of a picture that holds numbers. */
export function numbersOf(image: ImageBitmap): Uint8ClampedArray { const c = document.createElement("canvas"); c.width = image.width; c.height = image.height; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(image, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; image.close(); c.width = c.height = 1; return d; }
/** The same, a few rows at a time, with a breath between them. */
export async function numbersGently(image: ImageBitmap, rows = 48): Promise<Uint8ClampedArray> {
  const { width: w, height: h } = image, c = document.createElement("canvas"), all = new Uint8ClampedArray(w * h * 4); c.width = w; c.height = rows; const g = c.getContext("2d", { willReadFrequently: true })!; g.globalCompositeOperation = "copy";
  for (let y = 0; y < h; y += rows) { g.drawImage(image, 0, -y); all.set(g.getImageData(0, 0, w, Math.min(rows, h - y)).data, y * w * 4); await new Promise((r) => setTimeout(r, 8)); } image.close(); c.width = c.height = 1; return all;
}
/** A texture out of grey tiles that lie side by side in one picture: which tile (across, down) goes into which channel. A few rows at a time. */
export function* tiled(from: Uint8ClampedArray, wide: number, w: number, h: number, tiles: readonly (readonly [number, number])[], small: boolean): Generator<undefined, DataTexture> {
  const n = tiles.length === 2 ? 2 : 4, to = new Uint8Array(w * h * n).fill(255);
  for (let y = 0; y < h; y++) { tiles.forEach(([tx, ty], c) => { for (let x = 0, o = ((ty * h + y) * wide + tx * w) * 4, q = y * w * n + c; x < w; x++, o += 4, q += n) to[q] = from[o]; }); if ((y & 63) === 63) yield; }
  const t = new DataTexture(to, w, h, n === 2 ? RGFormat : RGBAFormat); t.wrapS = t.wrapT = ClampToEdgeWrapping; t.magFilter = LinearFilter; t.minFilter = small ? LinearMipmapLinearFilter : LinearFilter; t.generateMipmaps = small; t.anisotropy = small ? 4 : 1; t.needsUpdate = true; return t;
}

/** Pictures of one size that lie one on the other: fetched once, and kept as long as one stays in the haven. `true`: it waits for a file. */
interface Pile { bytes: (Uint8ClampedArray | null)[]; failed: boolean; made: DataArrayTexture | null; /** Somebody has asked for it since the last haven was let go of. */ used: boolean }
let put = false; const piles = new Map<string, Pile>(), WIDE = 1024, HIGH = 512;
function* pile(names: readonly string[], gently: boolean, lay: (from: Uint8ClampedArray, to: Uint8Array, base: number) => Generator<undefined, void>, make: (t: DataArrayTexture) => void): Generator<boolean, DataArrayTexture> {
  const key = names.join(" "), many = names.length; let s = piles.get(key)!;
  if (s) s.used = true; else { if (put) { for (const [k, p] of piles) if (!p.used) piles.delete(k); put = false; } const q: Pile = s = { bytes: Array(many).fill(null) as null[], failed: false, made: null, used: true }; piles.set(key, s); void (async () => { for (let k = 0; k < many; k++) { { const p = await picture(names[k] + ".webp"); q.bytes[k] = gently ? await numbersGently(p) : numbersOf(p); } await new Promise((r) => setTimeout(r, 40)); } })().catch((e) => { console.error(e); q.failed = true; }); }
  if (s.made) return s.made; const to = new Uint8Array(WIDE * HIGH * 4 * many);
  for (let k = 0; k < many; k++) { while (!s.bytes[k]) { if (s.failed) { piles.delete(key); throw new Error(names[k] + " is missing"); } yield true; } for (const _ of lay(s.bytes[k]!, to, k * WIDE * HIGH * 4)) { void _; yield false; } s.bytes[k] = null; }
  const t = new DataArrayTexture(to, WIDE, HIGH, many); t.format = RGBAFormat; t.wrapS = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; make(t); t.needsUpdate = true; return s.made = t;
}
/** The stone (or whatever else) the rooms of a haven are built of: four kinds of it (tools/stone), `kind-0` to `kind-3`. Those of the dunes are called `stone`. */
const QUARRIES: Record<string, readonly string[]> = { stone: ["stone-0", "stone-1", "stone-2", "stone-3"], /* (And the wall opposite, as one sees it from there.) */ canyon: [0, 1, 2, 3, 4].map((k) => "canyon-" + k), /* (Of nothing but the skins of the rocks, which are there anyway.) */ none: [] };
/** Those that are unpacked while one flies: a few rows at a time, or each of them would hold up a picture for nine milliseconds. */
const GENTLY = new Set(["whale"]);
export const quarry = (kind = "stone"): Generator<boolean, DataArrayTexture> => pile(QUARRIES[kind] ?? [0, 1, 2, 3].map((k) => kind + "-" + k), GENTLY.has(kind), function* (from, to, base) {
  // (Four grey pictures one below the other: two of its slope, its height, how bright it is.)
  for (let y = 0; y < HIGH; y++) { for (let x = 0, o = base + y * WIDE * 4, i = y * WIDE * 16; x < WIDE; x++, o += 4, i += 4) { to[o] = from[i]; to[o + 1] = from[i + WIDE * 4]; to[o + 2] = from[i + WIDE * 8]; to[o + 3] = from[i + WIDE * 12]; } if ((y & 31) === 31) yield; }
}, (t) => { t.wrapT = RepeatWrapping; t.anisotropy = 6; });
/** Paintings and carpets (tools/paint), in colour: six for the dunes, called `paint`; others say how many they have. */
const PAINTS: Record<string, readonly string[]> = { paint: [0, 1, 2, 3, 4, 5].map((k) => "paint-" + k), coast: [0, 1, 2, 3, 4].map((k) => "coast-paint-" + k), canyon: [0, 1, 2, 3, 4, 5, 6].map((k) => "canyon-paint-" + k), left: [...[0, 1, 2, 3].map((k) => "left-paint-" + k), "paint-0", "paint-1"], sea: ["sea-paint-0"], none: [] };
export const paints = (kind = "paint"): Generator<boolean, DataArrayTexture> => pile(PAINTS[kind], false, function* (from, to, base) { const row = WIDE * 4 * 64; for (let o = 0; o < WIDE * HIGH * 4; o += row) { to.set(from.subarray(o, o + row), base + o); yield; } }, (t) => { t.colorSpace = SRGBColorSpace; t.wrapT = ClampToEdgeWrapping; t.anisotropy = 4; });
/** Nobody is in a haven any more: the graphics card may have its room back. (The bytes stay as long as nothing else is needed: at the next haven of the kind they only have to go there again.) */
export function putAway(): void { put = true; wipe(); for (const s of piles.values()) { s.used = false; s.made?.dispose(); } }
