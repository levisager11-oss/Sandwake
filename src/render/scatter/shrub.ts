// The picture of a dry shrub, drawn once into a small texture: bare twigs from one foot, two kinds side
// by side. How much light a twig catches is in red, how leafy it is in green, and alpha cuts it out.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType } from "three";
import { rand2 } from "../../world/noise";

const W = 256, H = 128;

export function shrubTexture(): DataTexture {
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { data[i * 4] = 120; data[i * 4 + 1] = 90; }
  let dice = 0;
  const roll = (): number => rand2(dice++, 3, 111);
  /** A dab of twig: soft at its rim, and lighter ones lie over darker ones. */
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
      const light = 90 + 130 * roll();
      let t = 0;
      for (; t < long; t += 0.7) {
        x += Math.cos(a) * 0.7; y += Math.sin(a) * 0.7; a += (roll() - 0.5) * 0.16 + (kind ? 0.004 : 0.0) * (a - Math.PI / 2);
        if (x < left + 3 || x > left + H - 4 || y > H - 4 || y < 0) return;
        dab(x, y, thick * (1 - 0.6 * t / long), light, kind ? 40 : 60 + 120 * roll(), left);
        if (deep < 3 && roll() < (deep === 0 ? 0.045 : 0.07)) twig(x, y, a + (roll() < 0.5 ? -1 : 1) * (0.3 + 0.5 * roll()), (long - t) * (0.5 + 0.4 * roll()) + 6, thick * 0.72, deep + 1);
      }
      // A few dry leaves at the ends.
      if (!kind) for (let n = 0; n < 3; n++) dab(x + (roll() - 0.5) * 6, y + (roll() - 0.5) * 6, 0.8 + 0.8 * roll(), 130 + 90 * roll(), 200, left);
    };
    for (let n = 0; n < (kind ? 30 : 22); n++) twig(left + H / 2 + (roll() - 0.5) * 12, 1, Math.PI / 2 + (roll() - 0.5) * (kind ? 1.7 : 2.6), H * (0.5 + 0.42 * roll()), kind ? 1.0 : 1.35, 0);
  }
  const t = new DataTexture(data, W, H, RGBAFormat, UnsignedByteType);
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
