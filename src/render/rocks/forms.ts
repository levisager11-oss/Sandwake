// Paints the few bare forms of `form` (world/rocks.ts) into textures, one row at a time: where the
// surface runs, which way it faces, and from which directions the sun can reach it. Every rock is
// one of these forms turned and stretched, and a straight ray stays straight when it is stretched,
// so the shadows painted here are right for every rock and at every hour.
import { ClampToEdgeWrapping, DataArrayTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, RGFormat, UnsignedByteType } from "three";
import { noise, rand2 } from "../../world/noise";
import { form, type RockKind } from "../../world/rocks";

/** Rows of the wall (from foot to rim) and of the flat top (from the rim to the middle). */
export const WALL = 112, ROWS = 128;
/** Quads along each side of a patch, and how often patches double in size. */
export const PATCH = 8, LEVELS = 5;
const TAU = Math.PI * 2;
/** Azimuths of the windows are stored as shares of this (radians). */
export const SPAN = 200 / 180 * Math.PI;
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));

export interface Kind {
  kind: RockKind;
  /** Usual height of such a rock when its radius is 1: directions are stored as they look on it. */
  aspect: number;
  /** The two steepnesses of sunlight (rise per run, both in shares of the rock) the windows are painted for. */
  low: number; high: number;
}
export const KINDS: Record<RockKind, Kind> = {
  cliff: { kind: "cliff", aspect: 1.8, low: 0.04, high: 0.5 },
  needle: { kind: "needle", aspect: 8, low: 0.01, high: 0.11 },
  table: { kind: "table", aspect: 1.6, low: 0.05, high: 0.6 },
};

/** What the choice of patches needs to know of a painted form. */
export interface Form {
  /** Reach at every column and row of the wall, columns first. */
  reach: Float32Array;
  /** Per patch, all levels one after the other: middle (x, y, z), half its width and half its height. */
  nodes: Float32Array;
  /** The least reach in each band of eight rows: what stands behind it cannot be seen. */
  core: Float32Array;
}

/** A set of forms of the same resolution. */
export interface Sheet {
  columns: number;
  shape: DataArrayTexture; skin: DataArrayTexture; window: DataArrayTexture;
  forms: (Form | null)[];
  /** Patches along the ring and up at a level, and where that level begins in `nodes`. */
  across(level: number): number; up(level: number): number; first(level: number): number;
  /** Goes on painting a form until `until` (ms, like performance.now()). True when it is done. */
  paint(layer: number, until: number): boolean;
  bytes: number;
  dispose(): void;
}

/** Finer relief that is only seen, not felt: thin beds and joints. In shares of the radius. */
function relief(k: Kind, i: number, c: number, s: number, u: number, foot: number): number {
  if (k.kind === "needle") {
    const n = noise(c * 4.5 + i, s * 4.5 + u * 2.5, 71);
    return -0.05 * (1 - Math.min(1, Math.abs(n) * 5)) + 0.045 * noise(u * 46 + i * 9, c * 1.1 + s * 0.7, 72);
  }
  const wall = k.kind === "table" ? 0.2 + 0.8 * smooth(0.15, 0.45, u) : smooth(foot, foot + 0.05, u), q = 1 - Math.min(1, Math.abs(noise(c * 14 + i * 2, s * 14 + u * 1.1, 73)) * 4.2);
  return wall * (-0.030 * q * q + 0.016 * noise(u * 33 + i * 9 + 0.5 * noise(c * 1.5, s * 1.5, 75), 3.3 + c * 0.5, 74)) + 0.008 * noise(c * 21, s * 21 + u * 9, 76);
}

export function createSheet(columns: number, list: readonly { kind: Kind; form: number }[]): Sheet {
  const W = columns, H = ROWS, depth = list.length, WW = W / 2, WH = H / 2;
  const shapeData = new Uint16Array(W * (H + 1) * 2 * depth), skinData = new Uint8Array(W * H * 4 * depth), windowData = new Uint8Array(WW * WH * 4 * depth);
  const shape = new DataArrayTexture(shapeData, W, H + 1, depth);
  shape.format = RGFormat; shape.type = HalfFloatType; shape.minFilter = shape.magFilter = LinearFilter;
  const skin = new DataArrayTexture(skinData, W, H, depth), window = new DataArrayTexture(windowData, WW, WH, depth);
  for (const t of [skin, window]) { t.format = RGBAFormat; t.type = UnsignedByteType; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; }
  skin.anisotropy = 4;
  for (const t of [shape, skin, window]) { t.wrapS = RepeatWrapping; t.wrapT = ClampToEdgeWrapping; t.needsUpdate = true; }

  const cosT = new Float32Array(W), sinT = new Float32Array(W);
  for (let i = 0; i < W; i++) { cosT[i] = Math.cos(i / W * TAU); sinT[i] = Math.sin(i / W * TAU); }
  const across = (l: number): number => W / PATCH >> l, up = (l: number): number => H / PATCH >> l;
  const firsts: number[] = [];
  let total = 0;
  for (let l = 0; l < LEVELS; l++) { firsts.push(total); total += across(l) * up(l); }

  // How far to look to the side for something in the way: far steps are longer.
  const steps: number[] = [];
  for (let k = 1; k < W * 0.29; k = Math.max(k + 1, Math.round(k * 1.38))) steps.push(k);
  const above = [1, 2, 3, 5, 8, 12];

  const forms: (Form | null)[] = list.map(() => null);
  let busy = -1, stage = 0, row = 0;
  let bare = new Float32Array(0), seen = new Float32Array(0), nodes = bare, core = bare;

  /** Reach with the finer relief at a column and any height. */
  const at = (i: number, y: number): number => {
    const v = y * WALL, j = v >= WALL ? WALL - 1 : Math.floor(v), f = v - j, k = j * W + i;
    return seen[k] + (seen[k + W] - seen[k]) * f;
  };

  function shapeRow(layer: number, j: number): void {
    const { kind, form: n } = list[layer], u = j / WALL, foot = kind.kind === "cliff" ? 0.2 : 0;
    for (let i = 0; i < W; i++) {
      const r = form(kind.kind, n, cosT[i], sinT[i], u);
      bare[j * W + i] = r;
      seen[j * W + i] = r + relief(kind, n, cosT[i], sinT[i], u, foot);
    }
  }
  function shapeOut(layer: number): void {
    const at0 = W * (H + 1) * 2 * layer;
    for (let j = 0; j <= H; j++) for (let i = 0; i < W; i++) {
      const k = at0 + (j * W + i) * 2, share = j <= WALL ? 1 : 1 - (j - WALL) / (H - WALL);
      shapeData[k] = DataUtils.toHalfFloat(bare[Math.min(j, WALL) * W + i] * share);
      shapeData[k + 1] = DataUtils.toHalfFloat(Math.min(1, j / WALL));
    }
  }

  const lean = [0, 0, 0, 0];
  /** From where the sun reaches a place on the wall: azimuths to both sides, for two heights of the sun. */
  function windowAt(kind: Kind, i: number, y: number): number {
    const r = at(i, y);
    let closed1 = 0;
    for (let q = 0; q < 2; q++) {
      const rise = q === 0 ? kind.low : kind.high;
      let shut = 0;
      for (const m of above) {
        const dy = m / WALL;
        if (y + dy >= 1) break;
        shut = Math.max(shut, (at(i, y + dy) - r - dy / rise) / 0.012);
      }
      shut = Math.min(1, shut);
      if (q === 1) closed1 = shut;
      for (let side = 0; side < 2; side++) {
        let most = -8;
        for (const k of steps) {
          const n = side === 0 ? (i - k + W) % W : (i + k) % W, c = cosT[k], s = sinT[k];
          let o = at(n, y);
          const dx = o * c - r, dz = o * s, y1 = y + rise * Math.sqrt(dx * dx + dz * dz);
          if (y1 >= 1) continue;
          o = at(n, y1);
          const cot = (o * c - r) / (o * s);
          if (cot > most) most = cot;
        }
        const wide = Math.atan2(1, most) * (1 - shut) - 0.16 * shut;
        lean[q * 2 + side] = side === 0 ? -wide : wide;
      }
    }
    return closed1;
  }

  function windowRow(layer: number, j: number): void {
    const { kind } = list[layer], y = (j + 0.5) / WH * H / WALL, out = (layer * WH + j) * WW * 4;
    for (let i = 0; i < WW; i++) {
      if (y >= 1) { lean[0] = lean[2] = -SPAN; lean[1] = lean[3] = SPAN; }
      else windowAt(kind, i * 2 + 1, y);
      for (let c = 0; c < 4; c++) windowData[out + i * 4 + c] = byte(lean[c] / SPAN * 0.5 + 0.5);
    }
  }

  function skinRow(layer: number, j: number): void {
    const { kind, form: n } = list[layer], out = (layer * H + j) * W * 4, D = TAU / W;
    for (let i = 0; i < W; i++) {
      const o = out + i * 4;
      if (j >= WALL) {
        // The flat top. Its rim is worn and a little darker.
        skinData[o] = 128; skinData[o + 1] = 255; skinData[o + 2] = 255;
        skinData[o + 3] = byte(0.62 + 0.2 * noise(cosT[i] * (H - j) * 0.3, sinT[i] * (H - j) * 0.3, 81));
        continue;
      }
      const i1 = (i + 1) % W, a = seen[j * W + i], b = seen[j * W + i1], c = seen[j * W + W + i], d = seen[j * W + W + i1];
      const r = (a + b + c + d) / 4, turn = (b + d - a - c) / 2 / D / r, rise = (c + d - a - b) / 2 * WALL / kind.aspect, l = Math.sqrt(1 + turn * turn + rise * rise);
      skinData[o] = byte(-turn / l * 0.5 + 0.5); skinData[o + 1] = byte(-rise / l * 0.5 + 0.5);

      // Open sky: how wide the view is, and whether the place lies deeper than what is around it.
      const wx = ((i >> 1) + (layer * WH + (j >> 1)) * WW) * 4, wide = (windowData[wx + 3] - windowData[wx + 2]) / 255 * 2 * SPAN;
      let round = 0;
      const m = Math.max(2, W >> 6), hi = Math.min(WALL, j + 3), lo = Math.max(0, j - 3);
      round += seen[j * W + (i + m) % W] + seen[j * W + (i - m + W) % W] + seen[hi * W + i] + seen[lo * W + i];
      const deep = round / 4 - r, open = Math.max(0.12, Math.min(1, Math.max(0, wide) / 2.9)) * (1 - Math.min(0.5, Math.max(0, deep) * 12)) * (1 + Math.min(0.12, Math.max(0, -deep) * 3));
      skinData[o + 2] = byte(open * 0.9);

      // Colour: beds of paler and darker stone, and desert varnish running down from the ledges.
      const u = (j + 0.5) / WALL, x = cosT[i], z = sinT[i], per = kind.kind === "needle" ? 0.35 : 1;
      const beds = 0.55 * (rand2(Math.floor(u * 17 / per * 0.6 + n * 3 + 0.25 * noise(x, z, 82)), n, 83) - 0.5) + 0.35 * noise(u * 29 + n, x * 0.4 + z * 0.3, 84);
      const run = noise(x * 21 * per + n, z * 21 * per + u * 0.7, 85) * 0.7 + noise(x * 47 * per, z * 47 * per + u * 1.6 + n, 86) * 0.45;
      const wash = smooth(-0.25, 0.45, noise(x * 1.8 + n * 2, z * 1.8 + u * 2.2, 87) + 0.25 * (u - 0.4));
      skinData[o + 3] = byte(0.58 + beds * 0.42 - smooth(0.02, 0.5, run) * wash * 0.5 * smooth(0.12, 0.3, u) - Math.max(0, deep) * 2.2);
    }
  }

  /** Notes the least reach of each band, so that patches behind the rock can be left out. */
  function coreRow(j: number): void {
    let least = 9;
    for (let i = 0; i < W; i++) least = Math.min(least, bare[j * W + i]);
    const b = j >> 3;
    if (b < core.length) core[b] = Math.min(core[b], least);
    if (j % PATCH === 0 && b > 0) core[b - 1] = Math.min(core[b - 1], least);
  }
  function bounds(l: number): void {
    const size = PATCH << l, by = Math.max(1, size >> 3);
    for (let b = 0; b < up(l); b++) for (let a = 0; a < across(l); a++) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9, z0 = 9, z1 = -9;
      for (let j = b * size; j <= (b + 1) * size; j += by) for (let i = a * size; i <= (a + 1) * size; i += by) {
        const n = i % W, r = bare[Math.min(j, WALL) * W + n] * (j <= WALL ? 1 : 1 - (j - WALL) / (H - WALL)), x = cosT[n] * r, z = sinT[n] * r, y = Math.min(1, j / WALL);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      }
      const o = (firsts[l] + b * across(l) + a) * 5;
      nodes[o] = (x0 + x1) / 2; nodes[o + 1] = (y0 + y1) / 2; nodes[o + 2] = (z0 + z1) / 2; nodes[o + 3] = Math.hypot(x1 - x0, z1 - z0) / 2; nodes[o + 4] = (y1 - y0) / 2;
    }
  }

  const sheet: Sheet = {
    columns: W, shape, skin, window, forms, across, up, first: (l) => firsts[l],
    bytes: W * (H + 1) * 4 * depth + (W * H * 4 + WW * WH * 4) * depth * 4 / 3,
    paint(layer, until) {
      if (forms[layer]) return true;
      if (busy !== layer) { busy = layer; stage = row = 0; bare = new Float32Array(W * (WALL + 1)); seen = new Float32Array(W * (WALL + 1)); nodes = new Float32Array(total * 5); core = new Float32Array(WALL / PATCH).fill(9); }
      do {
        if (stage === 0) { shapeRow(layer, row); coreRow(row++); if (row > WALL) { stage = 1; row = 0; shapeOut(layer); } }
        else if (stage === 1) { windowRow(layer, row++); if (row === WH) { stage = 2; row = 0; } }
        else if (stage === 2) { skinRow(layer, row++); if (row === H) { stage = 3; row = 0; } }
        else {
          bounds(row++);
          if (row === LEVELS) {
            forms[layer] = { reach: bare, nodes, core };
            busy = -1; bare = seen = new Float32Array(0);
            for (const t of [shape, skin, window]) { t.addLayerUpdate(layer); t.needsUpdate = true; }
            return true;
          }
        }
      } while (performance.now() < until);
      return false;
    },
    dispose() { shape.dispose(); skin.dispose(); window.dispose(); },
  };
  return sheet;
}
