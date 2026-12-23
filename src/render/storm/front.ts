// Where the drawn wall stands: column by column along the front, from the same rule one flies by.
import { DataTexture, FloatType, NearestFilter, RGBAFormat } from "three";
import { noise } from "../../world/noise";
import { height } from "../../world/dunes";
import { before, type Storm } from "../../world/storm";

/** The wall is drawn this far to each side (m). Long before that the haze has swallowed it. */
export const REACH = 13000;
/** Sizes of the repeats of the four layers of billows (m), each a quarter of the one before. */
export const TILES = [1720, 430, 107.5, 26.875] as const;
/** The whole pattern across the wall comes back after this many metres, and up the wall after these. */
export const PERIOD = TILES[0] * 8, PERIOD_UP = TILES[0] * 4;
/** How high the two drawn layers of billows stand out of the wall (m): near the ground, and high up. */
export const STAND = { low: [34, 17], high: [235, 92], from: 90, to: 620 } as const;
/** How far a billow hangs over what is below it, as a share of how far it stands out. */
export const HANG = 0.42;
/** How far the wall's crown runs back from its edge (m). */
export const CROWN = 650;

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How far the wall hangs back at a height, as in world/storm.ts. */
export const back = (y: number): number => 90 * (Math.max(0, y) / 420) ** 1.5;
/** How high the wall stands at a place along it (m): 850 to 1550, never level. */
export const top = (across: number, t: number): number => 1210 + 260 * noise(across / 3100, t / 260, 91) + 110 * noise(across / 940, t / 120, 92);

/** The outline of the wall from its foot (0) over its top and back (1): height and metres back. */
export function outline(s: number, ground: number, high: number, out: { y: number; back: number }): void {
  const r = 1 - s;
  out.y = ground + (high - ground) * (1 - r ** 1.75);
  out.back = back(out.y) + CROWN * s ** 5;
}
/** Share of the outline that a row of points stands for: closer together near the ground. */
export const rowAt = (j: number, rows: number): number => (j / rows) ** 1.25;

export interface Front {
  /** First row: metres from the eye, front, ground, top. Second row: slope of the front. */
  texture: DataTexture;
  columns: number;
  /** Metres along the wall at which the eye stands. */
  across: number;
  /** Metres from the eye along the wall for a share from -1 to 1. */
  place(share: number): number;
  /** Width of a column right before the eye (m), and the distance at which they start to widen. */
  readonly step: number; readonly near: number;
  update(storm: Storm, x: number, z: number, ahead: number, t: number): void;
}

/** How far the front runs ahead of the storm's straight line, some metres along it. */
export const bulge = (s: Storm, ch: number, sh: number, along: number, t: number): number => -before(s, s.x + ch * along, 0, s.z + sh * along, t);

export function createFront(columns: number): Front {
  const data = new Float32Array(columns * 2 * 4), texture = new DataTexture(data, columns, 2, RGBAFormat, FloatType);
  texture.minFilter = texture.magFilter = NearestFilter;
  let near = 100, curl = Math.asinh(REACH / near), next = 0, ready = false;
  const ground = new Float32Array(columns);
  const front: Front = {
    texture, columns, across: 0,
    place: (share) => near * Math.sinh(share * curl),
    get step() { return near * curl * 2 / (columns - 1); }, get near() { return near; },
    update(storm, x, z, ahead, t) {
      const sh = Math.sin(storm.heading), ch = Math.cos(storm.heading);
      const across = front.across = (x - storm.x) * ch + (z - storm.z) * sh;
      // Close by the columns crowd together before the eye, from afar they spread out evenly.
      near = Math.min(1200, Math.max(75, Math.abs(ahead) * 0.4)); curl = Math.asinh(REACH / near);
      for (let i = 0; i < columns; i++) {
        const off = front.place(i / (columns - 1) * 2 - 1), a = across + off, k = i * 4, b = bulge(storm, ch, sh, a, t);
        data[k] = off; data[k + 1] = b;
        data[k + 3] = top(a, t);
        data[k + columns * 4] = (bulge(storm, ch, sh, a + 12, t) - b) / 12;
        // Its foot is hidden in dust, so the ground there may be a few pictures old.
        if ((i + next) % 4 === 0 || !ready) ground[i] = height(storm.x + ch * a + sh * b, storm.z + sh * a - ch * b);
      }
      ready = true;
      // Dust does not follow every edge of the sand.
      for (let i = 0; i < columns; i++) {
        let sum = 0;
        for (let j = -3; j <= 3; j++) sum += ground[Math.min(columns - 1, Math.max(0, i + j))];
        data[i * 4 + 2] = sum / 7;
      }
      next++;
      texture.needsUpdate = true;
    },
  };
  return front;
}

/** The two drawn layers of billows at a height: metres they stand out from their mean. */
export function stand(y: number, layer: 0 | 1): number {
  return STAND.low[layer] + (STAND.high[layer] - STAND.low[layer]) * smooth(STAND.from, STAND.to, y);
}
