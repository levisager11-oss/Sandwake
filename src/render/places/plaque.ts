// The names of those who came down, struck into small plates: drawn once with the letters of the interface when a wreck is
// put together. Without a name the plate shows only the sign by which the havens know the aircraft.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, UnsignedByteType } from "three";
import type { Craft } from "../../flight/spec";

/** Points of one plate, across and up; one below the other there is one for each of the two places that can be seen at once. */
const W = 512, H = 128, TILES = 2;
/** As one would scratch them into metal, 32 by 32: a heron that stands, a swift's fork, broad wings, two thorns, one long narrow wing on the other side of a wave, and a falcon that hangs over a line, its tail spread. */
const SIGNS: Record<Craft, string> = {
  heron: "M7 9l7-3c5 0 5 5 2 8-3 4-4 6 1 8 5 1 9-1 10-6M17 22v8M21 21v9M13.5 30h11",
  swift: "M3 11c6-2 10 1 13 6 3-5 7-8 13-6M16 17l-6 12M16 17l6 12M16 17v5",
  lammer: "M2 9c5-1 9 2 14 3 5-1 9-4 14-3-2 6-8 10-14 10S4 15 2 9zM11 21l5 9 5-9M8 13l2 3M24 13l-2 3",
  shrike: "M5 29c4-8 5-16 4-25 6 7 8 15 7 25M16 29c2-9 5-15 12-20-1 8-4 14-7 20",
  fulmar: "M1 12c5-5 9-4 13 1l2 2 2-2c4-5 8-6 13-1M14 13l2 5 2-5M4 24c3-3 5-3 8 0s5 3 8 0 5-3 8 0",
  kestrel: "M16 8v7M2 5c5 1 10 4 14 9 4-5 9-8 14-9M16 15l-7 8c4 3 10 3 14 0zM16 15v10M5 30h22",
};

/** In how many lines a name stands and how large (points), so that it is as large as the plate allows. `wide`: how wide a line is at one point's height. */
export function setName(name: string, wide: (line: string) => number, room: number): { lines: string[]; size: number } {
  const one = { lines: [name], size: Math.min(84, room / wide(name)) }, all = [...name];
  if (one.size > 52 || all.length < 6) return one;
  // Broken where it has a joint, the nearer to its middle the better; in the middle of a word only if there is much to be won.
  let at = Math.ceil(all.length / 2), least = Infinity;
  for (let k = 2; k < all.length - 1; k++) { const off = Math.abs(k - all.length / 2); if (off < least && off < all.length * 0.3 && (/[ _.-]/.test(all[k - 1]) || /\p{Ll}\p{Lu}|\p{L}\p{Nd}/u.test(all[k - 1] + all[k]))) { least = off; at = k; } }
  const lines = [all.slice(0, at).join("").trim(), all.slice(at).join("").trim()], two = { lines, size: Math.min(52, room / Math.max(...lines.map(wide))) };
  return two.size > one.size * (least < Infinity ? 1.1 : 1.5) ? two : one;
}

export interface Names { texture: DataTexture; /** Strikes a plate anew. */ write(tile: number, craft: Craft, name: string): void; dispose(): void }
export function createNames(): Names {
  const data = new Uint8Array(W * H * TILES), texture = new DataTexture(data, W, H * TILES, RedFormat, UnsignedByteType);
  texture.magFilter = LinearFilter; texture.minFilter = LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = 8; texture.unpackAlignment = 1; texture.needsUpdate = true;
  let c: CanvasRenderingContext2D | null = null;
  return {
    texture,
    write(tile, craft, name) {
      if (typeof document === "undefined") return; // (without a browser there is nothing to draw on)
      if (!c) { const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H; c = canvas.getContext("2d", { willReadFrequently: true })!; }
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
      c.strokeStyle = c.fillStyle = "#fff"; c.lineCap = c.lineJoin = "round";
      // A line all round it, and four rivets.
      c.lineWidth = 2.5; c.strokeRect(9, 9, W - 18, H - 18);
      for (const x of [21, W - 21]) for (const y of [21, H - 21]) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.stroke(); }
      const alone = !name, size = alone ? 2.9 : 2.45, left = alone ? W / 2 : 78;
      c.setTransform(size, 0, 0, size, left - 16 * size, H / 2 - 16 * size); c.lineWidth = 1.9; c.stroke(new Path2D(SIGNS[craft])); c.setTransform(1, 0, 0, 1, 0, 0);
      if (!alone) {
        // (The letters of the interface only know the west: a name with any other in it is set in one hand all through.)
        const pen = c, face = /^[\u0020-\u00ff]*$/.test(name) ? "Federo, serif" : "serif", font = (px: number): void => { pen.font = `400 ${px}px ${face}`; }, room = W - 168;
        font(100); const { lines, size: px } = setName(name, (l) => pen.measureText(l).width / 100, room);
        font(px); c.textAlign = "center"; c.textBaseline = "alphabetic";
        lines.forEach((l, k) => pen.fillText(l, 138 + room / 2, H / 2 + px * 0.33 + (k - (lines.length - 1) / 2) * px * 0.96));
      }
      const got = c.getImageData(0, 0, W, H).data;
      // (A picture's first row is its upper one, a texture's its lower.)
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) data[(tile * H + H - 1 - y) * W + x] = got[(y * W + x) * 4];
      texture.needsUpdate = true;
    },
    dispose() { texture.dispose(); },
  };
}
