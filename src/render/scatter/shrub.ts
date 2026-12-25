// The pictures of thin things, drawn once into a small texture, three side by side: two kinds of dry
// shrub, and the outline of a dead tree for its shadow. How much light a twig catches is in red, how
// leafy it is in green, and alpha cuts it out.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType } from "three";
import { rand2 } from "../../world/noise";
import type { Shape } from "./forms";

/** Side of one picture (points). */
const H = 256, W = H * 3;

export function twigPictures(tree: Shape): DataTexture {
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { data[i * 4] = 120; data[i * 4 + 1] = 90; }
  let dice = 0;
  const roll = (): number => rand2(dice++, 3, 111);
  /** A dab of twig: soft at its rim, and later ones lie over earlier ones. */
  const dab = (x: number, y: number, r: number, light: number, leaf: number, left: number): void => {
    for (let j = Math.max(0, Math.floor(y - r - 1)); j <= Math.min(H - 1, y + r + 1); j++) for (let i = Math.max(left, Math.floor(x - r - 1)); i <= Math.min(left + H - 1, x + r + 1); i++) {
      const a = Math.min(1, Math.max(0, r + 0.5 - Math.hypot(i - x, j - y))), o = (j * W + i) * 4;
      if (a <= 0) continue;
      data[o] += (light - data[o]) * a; data[o + 1] += (leaf - data[o + 1]) * a; data[o + 3] = Math.max(data[o + 3], a * 255);
    }
  };
  for (const kind of [0, 1]) {
    const left = kind * H;
    const twig = (x: number, y: number, a: number, long: number, thick: number, deep: number): void => {
      const light = 80 + 150 * roll(), bow = (roll() - 0.5) * 0.02;
      for (let t = 0; t < long; t += 1) {
        x += Math.cos(a); y += Math.sin(a); a += (roll() - 0.5) * 0.13 + bow;
        if (x < left + 3 || x > left + H - 4 || y > H - 4 || y < 0) return;
        dab(x, y, Math.max(0.35, thick * (1 - 0.75 * t / long)), light, kind ? 30 + 40 * roll() : 60 + 120 * roll(), left);
        if (deep < 4 && roll() < (deep === 0 ? 0.034 : 0.040)) twig(x, y, a + (roll() < 0.5 ? -1 : 1) * (0.35 + 0.55 * roll()), (long - t) * (0.45 + 0.4 * roll()) + 8, thick * 0.66, deep + 1);
      }
      // A few dry leaves at the ends.
      if (!kind) for (let n = 0; n < 4; n++) dab(x + (roll() - 0.5) * 9, y + (roll() - 0.5) * 9, 0.8 + 1.1 * roll(), 120 + 100 * roll(), 200, left);
    };
    for (let n = 0; n < (kind ? 20 : 13); n++) twig(left + H / 2 + (roll() - 0.5) * 26, 1, Math.PI / 2 + (roll() - 0.5) * (kind ? 1.9 : 2.7), H * (0.45 + 0.45 * roll()), kind ? 1.25 : 1.7, 0);
  }
  // The tree from one side: 1.24 wide, its foot in the middle of the lower edge.
  const px = (n: number): number => (tree.at[n * 3] / 1.24 + 0.5) * H, py = (n: number): number => tree.at[n * 3 + 1] / 1.02 * H;
  for (let t = 0; t < tree.index.length; t += 3) {
    const [a, b, c] = [tree.index[t], tree.index[t + 1], tree.index[t + 2]], ax = px(a), ay = py(a), bx = px(b), by = py(b), cx = px(c), cy = py(c), area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-6) continue;
    for (let j = Math.max(0, Math.floor(Math.min(ay, by, cy) - 1)); j <= Math.min(H - 1, Math.max(ay, by, cy) + 1); j++) for (let i = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 1)); i <= Math.min(H - 1, Math.max(ax, bx, cx) + 1); i++) {
      const u = ((bx - ax) * (j - ay) - (i - ax) * (by - ay)) / area, v = ((i - ax) * (cy - ay) - (cx - ax) * (j - ay)) / area, e = 0.6 / Math.sqrt(Math.abs(area));
      if (u > -e && v > -e && u + v < 1 + e) data[(j * W + i + 2 * H) * 4 + 3] = 255;
    }
  }
  const t = new DataTexture(data, W, H, RGBAFormat, UnsignedByteType);
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
