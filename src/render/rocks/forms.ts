// Paints the few bare forms of rock (world/rockforms.ts) into textures, one row at a time: where the
// surface runs, which way it faces, how much sky it sees, what the weather has done to it, and from
// which directions the sun can reach it. Every rock is one of these forms turned and stretched, and a
// straight ray stays straight when it is stretched, so the shadows painted here are right for every
// rock and at every hour.
import { ClampToEdgeWrapping, DataArrayTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, RGFormat, UnsignedByteType } from "three";
import { ASPECT, band, growShape, ROWS, WALL, type RockKind, type Shape } from "../../world/rockforms";

export { ROWS, WALL } from "../../world/rockforms";
/** Quads along each side of a patch, and how often patches double in size. */
export const PATCH = 8, LEVELS = 5;
/** Bands of height for which the least reach is known. */
export const CORE = 16;
const TAU = Math.PI * 2;
/** Azimuths of the windows are stored as shares of this (radians). */
export const SPAN = 200 / 180 * Math.PI;
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export interface Kind {
  kind: RockKind;
  /** Usual height of such a rock when its radius is 1: directions are stored as they look on it. */
  aspect: number;
  /** The two steepnesses of sunlight (rise per run, both in shares of the rock) the windows are painted for. */
  low: number; high: number;
}
export const KINDS: Record<RockKind, Kind> = {
  cliff: { kind: "cliff", aspect: ASPECT.cliff, low: 0.05, high: 0.55 },
  needle: { kind: "needle", aspect: ASPECT.needle, low: 0.015, high: 0.17 },
  table: { kind: "table", aspect: ASPECT.table, low: 0.05, high: 0.6 },
};

/** What the choice of patches needs to know of a painted form. */
export interface Form {
  shape: Shape;
  /** Per patch, all levels one after the other: middle (x, y, z), half its width and half its height. */
  nodes: Float32Array;
  /** The least reach in each band of height: what stands behind it cannot be seen. */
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

/** Rows of a copy of the form with even steps of height, in which rays are followed. */
const EVEN = 144;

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
  for (let k = 1; k <= W / 2; k = Math.max(k + 1, Math.round(k * 1.5))) steps.push(k);
  const above = [0.008, 0.017, 0.03, 0.05, 0.08, 0.12, 0.18, 0.27];

  const forms: (Form | null)[] = list.map(() => null);
  const none = new Float32Array(0);
  let busy = -1, stage = 0, row = 0, bare: Shape | null = null;
  // The same surface with a finer relief that is only seen: at its own rows, and at even heights.
  let seen = none, even = none, open = none, wash = none, nodes = none, core = none;

  /** Reach at a column and any height below the top. */
  const at = (i: number, y: number): number => {
    const v = y * EVEN, j = v >= EVEN ? EVEN - 1 : Math.floor(v), f = v - j, k = j * W + i;
    return even[k] + (even[k + W] - even[k]) * f;
  };
  function reliefRow(layer: number, j: number): void {
    const { kind, form: n } = list[layer], b = bare!, u = b.u[j], fine = kind.kind === "cliff" ? 1 : 0.42, A = kind.aspect, S = 1700 + n * 8 + (kind.kind === "cliff" ? 0 : 200), many = (c: number): number => Math.round(c * fine);
    for (let i = 0; i < W; i++) {
      const r = b.r[j * W + i], t = i / W;
      if (j >= WALL) { seen[j * W + i] = r; continue; }
      // On the round top all that is told by direction would run together: there it fades.
      const fall = (b.r[Math.max(0, j - 2) * W + i] - b.r[Math.min(WALL, j + 2) * W + i]) / Math.max(1e-5, (b.u[Math.min(WALL, j + 2)] - b.u[Math.max(0, j - 2)]) * A);
      // Thin cracks from top to bottom, and little steps where beds meet.
      const cells = many(61), q = 1 - Math.min(1, Math.abs(band(t, cells, u * cells * A / TAU * 0.13, S)) * 5), full = Math.min(1, r * 1.4) / Math.sqrt(fine) * (1 - 0.9 * smooth(0.8, 2.6, fall));
      seen[j * W + i] = r + full * (-0.017 * q * q + 0.0045 * band(t, many(120), u * many(120) * A / TAU, S + 1) + 0.0055 * band(t, 9, u * 47 * A + 1.4 * band(t, 7, u * 6, S + 2), S + 3));
    }
  }
  /** Fills some rows of the even copy. */
  function evenRow(j: number): void {
    const y = j / EVEN, u = bare!.u;
    let a = 0, b = WALL;
    while (b - a > 1) { const m = (a + b) >> 1; if (u[m] <= y) a = m; else b = m; }
    const f = Math.min(1, Math.max(0, (y - u[a]) / (u[b] - u[a] || 1)));
    for (let i = 0; i < W; i++) even[j * W + i] = seen[a * W + i] * (1 - f) + seen[b * W + i] * f;
  }
  function shapeOut(layer: number): void {
    const at0 = W * (H + 1) * 2 * layer, b = bare!;
    for (let j = 0; j <= H; j++) for (let i = 0; i < W; i++) {
      const k = at0 + (j * W + i) * 2;
      shapeData[k] = DataUtils.toHalfFloat(b.r[j * W + i]); shapeData[k + 1] = DataUtils.toHalfFloat(b.u[j]);
    }
    for (let j = 0; j < EVEN; j++) { const o = Math.floor(j * CORE / EVEN); for (let i = 0; i < W; i += 2) core[o] = Math.min(core[o], even[j * W + i]); }
    for (let o = 0; o + 1 < CORE; o++) core[o] = Math.min(core[o], core[o + 1] + 0.1);
  }

  const lean = [0, 0, 0, 0];
  /** From where the sun reaches a place on the wall: azimuths to both sides, for two heights of the sun. */
  function windowAt(kind: Kind, i: number, y: number, r: number): void {
    for (let q = 0; q < 2; q++) {
      const rise = q === 0 ? kind.low : kind.high;
      // What hangs over it from the same direction.
      let shut = 0;
      for (const dy of above) {
        if (y + dy >= 1) break;
        shut = Math.max(shut, (at(i, y + dy) - r - dy / rise) / 0.02);
      }
      shut = Math.min(1, shut);
      for (let side = 0; side < 2; side++) {
        let most = -8;
        for (const k of steps) {
          const n = side === 0 ? (i - k + W) % W : (i + k) % W, c = cosT[k], s = sinT[k];
          let o = at(n, y);
          const dx = o * c - r, dz = o * s, y1 = y + rise * Math.sqrt(dx * dx + dz * dz);
          if (y1 >= 1) continue;
          o = at(n, y1);
          const cot = (o * c - r) / Math.max(1e-4, o * s);
          if (cot > most) most = cot;
        }
        const wide = Math.atan2(1, most) * (1 - shut) - 0.16 * shut;
        lean[q * 2 + side] = side === 0 ? -wide : wide;
      }
    }
  }
  /** Share of the sky that is open over a place, from how high the surface stands around it. */
  const AROUND: number[][] = [];
  for (let d = 0; d < 8; d++) { const a = d / 8 * TAU, c = Math.cos(a), s = Math.sin(a); for (const f of [0.03, 0.075, 0.17, 0.38]) AROUND.push([Math.round(c * f * W / TAU), s * f]); }
  function windowRow(layer: number, j: number): void {
    const { kind } = list[layer], b = bare!, A = kind.aspect, jj = Math.min(H - 1, j * 2 + 1), out = (layer * WH + j) * WW * 4, y = b.u[jj];
    for (let i = 0; i < WW; i++) {
      const ci = i * 2 + 1, o = jj * W + ci, r = seen[o];
      if (y >= 0.9995) { lean[0] = lean[2] = -SPAN; lean[1] = lean[3] = SPAN; open[j * WW + i] = 1; }
      else {
        windowAt(kind, ci, y, r);
        if (i & 1) open[j * WW + i] = -1; else {
        // The way it faces (radial, round, up), then the highest thing in eight directions round it.
        const c1 = (ci + 2) % W, c0 = (ci + W - 2) % W, j1 = Math.min(H, jj + 1), j0 = Math.max(0, jj - 1), dy = (b.u[j1] - b.u[j0]) * A + 1e-5, dr = seen[j1 * W + ci] - seen[j0 * W + ci], turn = (seen[jj * W + c1] - seen[jj * W + c0]) / (4 * TAU / W) / Math.max(r, 0.02);
        const l = 1 / Math.sqrt(dy * dy * (1 + turn * turn) + dr * dr), nr = dy * l, nt = -turn * dy * l, nu = -dr * l;
        let shut = 0;
        for (let d = 0; d < 8; d++) {
          let most = 0;
          for (let s = 0; s < 4; s++) {
            const g = AROUND[d * 4 + s], y1 = y + g[1] / A;
            if (y1 >= 1 || y1 < 0) continue;
            const k = Math.round(g[0] / Math.max(0.4, r)), n = ((ci + k) % W + W) % W, rr = at(n, y1), ca = cosT[((k % W) + W) % W], sa = sinT[((k % W) + W) % W];
            const vr = rr * ca - r, vt = rr * sa, vu = g[1], d2 = vr * vr + vt * vt + vu * vu + 1e-6, e = (vr * nr + vt * nt + vu * nu) / Math.sqrt(d2);
            const near = e / (1 + d2 * 2.2);
            if (near > most) most = near;
          }
          shut += most * most;
        }
        open[j * WW + i] = Math.max(0.05, 1 - shut / 8 * 1.5);
        }
      }
      for (let c = 0; c < 4; c++) windowData[out + i * 4 + c] = byte(lean[c] / SPAN * 0.5 + 0.5);
    }
    // The open sky changes slowly: every second place lies between its neighbours.
    for (let i = 1; i < WW; i += 2) if (open[j * WW + i] < 0) open[j * WW + i] = (open[j * WW + i - 1] + open[j * WW + (i + 1) % WW]) / 2;
  }

  /** Dark varnish: it starts under ledges and round shoulders, where water runs over the edge, and
   * hangs down from there in curtains of uneven length. From the top down, so rows come in turn. */
  function washRow(layer: number, j: number): void {
    const { kind, form: n } = list[layer], b = bare!, S = 1900 + n * 8 + (kind.kind === "cliff" ? 0 : 200), fine = kind.kind === "cliff" ? 1 : 0.45, u = b.u[j], high = (b.u[Math.min(WALL, j + 1)] - u);
    for (let i = 0; i < W; i++) {
      const t = i / W, k = j * W + i, r = seen[k], over = seen[k + W], ledge = smooth(0.35, 1.3, (r - over) / Math.max(1e-4, high * kind.aspect));
      const long = 0.05 + 0.42 * smooth(-0.3, 0.6, band(t, Math.round(47 * fine), 0.5, S)) * smooth(-0.6, 0.5, band(t, Math.round(150 * fine), 0.5, S + 1) + 0.2);
      const from = ledge * smooth(-0.25, 0.35, band(t, Math.round(19 * fine), u * 5, S + 2)), left = j < WALL - 1 ? wash[k + W] : 0.8;
      wash[k] = Math.max(left * (1 - Math.min(1, high / long)), from);
    }
  }

  function skinRow(layer: number, j: number): void {
    const { kind, form: n } = list[layer], b = bare!, out = (layer * H + j) * W * 4, D = TAU / W, A = kind.aspect, fine = kind.kind === "cliff" ? 1 : 0.45, S = 2100 + n * 8 + (kind.kind === "cliff" ? 0 : 200);
    const u = (b.u[j] + b.u[j + 1]) / 2, high = b.u[j + 1] - b.u[j];
    let bed = b.beds.findIndex((e) => u <= e.top);
    if (bed < 0) bed = b.beds.length - 1;
    for (let i = 0; i < W; i++) {
      const o = out + i * 4, t = (i + 0.5) / W;
      const i1 = (i + 1) % W, p = seen[j * W + i], q = seen[j * W + i1], c = seen[j * W + W + i], d = seen[j * W + W + i1], r = Math.max(0.01, (p + q + c + d) / 4);
      const turn = Math.max(-6, Math.min(6, (q + d - p - c) / 2 / D / r)), dy = high * A, dr = (c + d - p - q) / 2, l = 1 / Math.sqrt(dy * dy * (1 + turn * turn) + dr * dr + 1e-12);
      if (j >= WALL) { skinData[o] = 128; skinData[o + 1] = 255; } else { skinData[o] = byte(-turn * dy * l * 0.5 + 0.5); skinData[o + 1] = byte(-dr * l * 0.5 + 0.5); }

      // Open sky, darker still in what is cut deeper than its surroundings.
      const wx = Math.min(WW - 1, i >> 1), wj = Math.min(WH - 1, j >> 1), m = Math.max(2, W >> 7), hi = Math.min(H, j + 2), lo = Math.max(0, j - 2);
      const x0 = (i - 1 + W) % W >> 1, near = (open[wj * WW + wx] + open[wj * WW + (i & 1 ? (wx + 1) % WW : x0)]) / 2;
      const deep = j >= WALL ? 0 : (seen[j * W + (i + m) % W] + seen[j * W + (i - m + W) % W] + seen[hi * W + i] + seen[lo * W + i]) / 4 - r;
      skinData[o + 2] = byte(near * (1 - Math.min(0.55, Math.max(0, deep) * 13 / fine ** 0.5)) * (1 + Math.min(0.10, Math.max(0, -deep) * 4)) * 0.92);

      // Colour: beds of paler and darker stone, clouds, varnish, fresh pale faces, the old dark foot.
      const warp = band(t, 5, u * 3, S) * 0.03, next = b.beds[Math.min(b.beds.length - 1, bed + 1)], here = b.beds[bed], edge = smooth(here.top - 0.02, here.top + 0.02, u + warp);
      const flat = smooth(0.35, 0.8, -dr * l), tone = mix(here.tone, next.tone, edge) - 0.5, broad = band(t, 7, u * 7 * A / TAU * 0.6, S + 1), mid = band(t, Math.round(26 * fine), u * 26 * fine * A / TAU, S + 2), thin = band(t, 6, u * 41 + 0.8 * broad, S + 3);
      const run = 0.62 * band(t, Math.round(58 * fine), u * 2.2, S + 4) + 0.5 * band(t, Math.round(150 * fine), u * 5, S + 5), mark = j < WALL ? b.mark[j * W + i] / 100 : 0;
      const dark = (j < WALL ? wash[j * W + i] : 0) * smooth(-0.30, 0.28, run) * (1 - 0.85 * Math.max(0, mark)) * (1 - 0.8 * flat);
      const stain = smooth(0.12, 0.5, run + 0.4 * broad) * smooth(-0.1, 0.5, broad) * 0.5 * (1 - Math.max(0, mark)) * (1 - flat);
      skinData[o + 3] = byte(0.60 + 0.20 * tone + 0.09 * broad + 0.07 * mid + 0.05 * thin - 0.40 * Math.max(dark, stain * 0.8) + 0.17 * Math.max(0, mark) - 0.20 * Math.max(0, -mark) - 0.9 * Math.max(0, Math.min(0.12, deep)));
    }
  }

  function bounds(l: number): void {
    const size = PATCH << l, by = Math.max(1, size >> 3), b0 = bare!;
    for (let b = 0; b < up(l); b++) for (let a = 0; a < across(l); a++) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9, z0 = 9, z1 = -9;
      for (let j = b * size; j <= (b + 1) * size; j += by) for (let i = a * size; i <= (a + 1) * size; i += by) {
        const n = i % W, r = b0.r[j * W + n], x = cosT[n] * r, z = sinT[n] * r, y = b0.u[j];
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
      if (busy !== layer) {
        const { kind, form } = list[layer];
        bare = growShape(kind.kind, form, until);
        if (!bare) return false;
        busy = layer; stage = row = 0;
        seen = new Float32Array(W * (H + 1)); even = new Float32Array(W * (EVEN + 1)); open = new Float32Array(WW * WH); wash = new Float32Array(W * (H + 1)); nodes = new Float32Array(total * 5); core = new Float32Array(CORE).fill(9);
      }
      do {
        if (stage === 0) { reliefRow(layer, row++); if (row > H) { stage = 1; row = 0; } }
        else if (stage === 1) { evenRow(row++); if (row > EVEN) { stage = 2; row = 0; shapeOut(layer); } }
        else if (stage === 2) { windowRow(layer, row++); if (row === WH) { stage = 3; row = WALL - 1; } }
        else if (stage === 3) { washRow(layer, row--); if (row < 0) { stage = 4; row = 0; } }
        else if (stage === 4) { skinRow(layer, row++); if (row === H) { stage = 5; row = 0; } }
        else {
          bounds(row++);
          if (row === LEVELS) {
            forms[layer] = { shape: bare!, nodes, core };
            busy = -1; bare = null; seen = even = open = wash = none;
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
