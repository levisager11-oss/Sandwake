// How a sail gets its pattern: cloth is dyed before it is sewn.
//
// A pattern is painted on a small sheet of its own that only says how deep each of up to three dyes lies where. Out of
// it the cloth is steeped: dye gathers at its edges and creeps on into the threads, a printing block leaves bare spots.
// So the small sheet may be coarse; what one sees from close by comes from the steeping.
import { CLOTH_SIZE, type Sheet } from "./sheet";
import { TILE, noiseLayers, pen, settle, stretch, trace, type Pen, type Sheets } from "./paint";
import { dim, field, onWing, type Look, type P } from "./sew";
import type { Plan } from "./skin";

/** Side of the small sheet. */
export const INK = 512;
/** Rows of a full finished sheet, and of the small one, that are done in one step. */
const ROWS = 8, INK_ROWS = 128;

export interface Dye {
  /** How much of red, green and blue it leaves where it lies deepest. */
  leaves: readonly [number, number, number];
  /** How much of the light that comes through it takes. */
  takes: number;
  /** 0: printed, with an edge; 1: it has crept far into the cloth. */
  creeps: number;
  /** How many bare spots the block or the brush has left, 0 to 1. */
  bare: number;
}

/** What one paints with: the small sheet, in metres of the wing or of a vane, and chance. */
export interface Vat { ink: Pen; roll: () => number }

/** One sail: its cloth, its dyes, and what is sewn on it. */
export interface Sail {
  /** The cloth before it was dyed, and what other lengths of it look like. */
  cloth: string; lengths: readonly string[];
  /** One to three. */
  dyes: readonly Dye[];
  look: Look;
  wing(v: Vat, plan: Plan, side: number): Generator<void>;
  /** A vane of the tail or a single feather of the wing, as they are counted on the sheet. x runs from its root to its end, y across (m). Where it takes long it may pause. */
  vane(v: Vat, k: number, plan: Plan): Generator<void> | void;
  /** What is drawn and sewn on the cloth after its bath, as finely as the full sheets allow: on a wing (`k` -1), then on each vane and feather. */
  sewn?(s: Sheets, plan: Plan, side: number, k: number): Generator<void>;
  /** Sewn so finely that hardly anything of it shows, and never mended: nothing shall be seen on it but its pattern. */
  plain?: true;
  /** Leather; sleeves over the ribs, the leading one last; patches; the two ends of its ribbons. */
  hide: string; sleeves: readonly [string, string]; patches: readonly string[]; ribbon: readonly [string, string];
}

/** What is left to do for the last pass: the dye is in the cloth already. How far the sun has bleached it, how strongly threads show, how much light comes through. */
export const look = (bleach: number, thread: number, thin: number): Look => ({ dye: [1, 1, 1], tint: [0, 0, 0], takes: 0, bleach, thread, thin });

const byte = (v: number): number => Math.round(255 * Math.min(1, Math.max(0, v)));
/** One light of three, the others at `rest`. */
const only = (dye: number, v: number, rest: number): string => `rgb(${[0, 1, 2].map((c) => c === dye ? v : rest).join()})`;

/** From now on the pen lays on this dye, this deep (0 to 1). Where it already lies as deep nothing changes. */
export function lay(g: Pen, dye: 0 | 1 | 2, depth: number): void { g.globalCompositeOperation = "lighten"; g.fillStyle = g.strokeStyle = only(dye, byte(depth), 0); }
/** From now on the pen takes dye away and leaves this share: wax before the bath, or wear long after it. */
export function wax(g: Pen, dye: 0 | 1 | 2 | "all", share = 0): void { const d = byte(share); g.globalCompositeOperation = "multiply"; g.fillStyle = g.strokeStyle = only(dye === "all" ? -1 : dye, d, dye === "all" ? d : 255); }

export const curve = (n: number, f: (t: number) => P): P[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
export function disc(g: Pen, c: P, r: number, squash = 1): void { g.beginPath(); g.ellipse(c[0], c[1], r, r * squash, 0, 0, 2 * Math.PI); g.fill(); }
export function shape(g: Pen, pts: readonly P[]): void { trace(g, pts, true); g.fill(); }

/** Points of a line, each moved across it by its share `at` (-1 to 1) of half the width there. */
function aside(pts: readonly P[], wide: (t: number) => number, at: number, from = 0, to = pts.length - 1): P[] {
  const out: P[] = [], n = pts.length - 1;
  for (let i = from; i <= to; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], w = wide(i / n) * at / 2 / (Math.hypot(dx, dz) || 1);
    out.push([pts[i][0] - dz * w, pts[i][1] + dx * w]);
  }
  return out;
}
/** A band along a line, `wide(t)` metres wide at each share of its way. */
export const band = (g: Pen, pts: readonly P[], wide: (t: number) => number): void => shape(g, [...aside(pts, wide, -1), ...aside(pts, wide, 1).reverse()]);
/**
 * One stroke of a broad brush: a wet body, and hairs that each carry more or less of the dye and run dry at their own
 * time, within the last `dry` share of its way. A large one is drawn a few hairs at a time.
 */
export function* broad({ ink: g, roll }: Vat, pts: readonly P[], wide: (t: number) => number, dye: 0 | 1 | 2, depth: number, dry = 0.35, hairs = 18): Generator<void> {
  const n = pts.length - 1, wet = Math.max(2, Math.round(n * (1 - dry)));
  lay(g, dye, depth * 0.7);
  shape(g, [...aside(pts, wide, -0.9, 0, wet), ...aside(pts, wide, 0.9, 0, wet).reverse()]);
  yield;
  g.lineCap = "round";
  for (let h = 0; h < hairs; h++) {
    if (h % 7 === 6) yield;
    const at = (h + roll()) / hairs * 2 - 1, from = Math.floor(n * 0.04 * roll()), to = Math.max(from + 3, Math.round(n * (1 - dry * roll() ** 1.4)));
    lay(g, dye, depth * (0.55 + 0.5 * roll()));
    // A line has only one width, so each hair is drawn in three parts.
    for (let part = 0; part < 3; part++) {
      const a = from + Math.floor((to - from) * part / 3), b = from + Math.floor((to - from) * (part + 1) / 3);
      if (b <= a) continue;
      g.lineWidth = Math.max(0.008, 2 * wide((a + b) / 2 / n) / hairs * (1 - 0.25 * part * roll()));
      trace(g, aside(pts, wide, at, a, b)); g.stroke();
    }
  }
}
export function brush(...stroke: Parameters<typeof broad>): void { for (const _ of broad(...stroke)); }

/** Fine cracks in the wax, through which a little dye has come. */
export function crackle({ ink: g, roll }: Vat, dye: 0 | 1 | 2, depth: number, c: P, r: number, many: number): void {
  g.lineCap = "round";
  for (let k = 0; k < many; k++) {
    let a = roll() * 7, x = c[0] + (roll() - 0.5) * r * 1.6, z = c[1] + (roll() - 0.5) * r * 1.6;
    const pts: P[] = [];
    for (let i = 0; i < 6 && Math.hypot(x - c[0], z - c[1]) < r; i++) { pts.push([x, z]); a += (roll() - 0.5) * 1.1; x += Math.cos(a) * r * 0.18; z += Math.sin(a) * r * 0.18; }
    if (pts.length < 2) continue;
    lay(g, dye, depth * (0.4 + 0.6 * roll())); g.lineWidth = 0.01 + 0.014 * roll(); trace(g, pts); g.stroke();
  }
}
/** Where it lay folded in a chest for years the dye is rubbed off, along straight lines and never evenly. */
export function creases({ ink: g, roll }: Vat, lines: readonly (readonly [P, P])[], left = 0.5): void {
  g.lineCap = "butt";
  for (const [a, b] of lines) for (let k = 0; k < 30; k++) {
    const at = (t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    wax(g, "all", 1 - (1 - left) * roll()); g.lineWidth = 0.02 + 0.03 * roll();
    trace(g, [at(k / 30), at((k + 0.5 + 0.8 * roll()) / 30)]); g.stroke();
  }
}
/** A length that was cut out and sewn in again a hand's breadth off: at its seams the pattern no longer meets. */
export function recut({ ink: g }: Vat, a: readonly P[], b: readonly P[], u0: number, u1: number, v0: number, v1: number, dx: number, dz: number): void {
  const m = g.getTransform();
  g.save();
  // (All of it is traced, but nothing filled: here it is a stencil.)
  g.globalCompositeOperation = "source-over"; field(g, a, b, u0, u1, v0, v1, "rgba(0,0,0,0)"); g.clip();
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(g.canvas, dx * m.a, dz * m.d);
  g.restore();
}

/** All of a cloth that lies under its seams: lengths of it side by side, then the pattern, then the bath. `vane` gives length and width of what a piece of the sheet shows. */
export function* dyeCloth(s: Sheets, sheet: Sheet, share: number, plan: Plan, sail: Sail, strips: (panel: number) => number, vane: (k: number) => readonly [number, number], vanes: number, roll: () => number): Generator<void> {
  for (let side = 0; side < 2; side++) yield* onWing(s, sheet, share, side, function* () {
    for (let p = 0; p + 1 < plan.ribs.length; p++) {
      const a = plan.ribs[p], b = plan.ribs[p + 1], n = strips(p);
      for (let k = 0; k < n; k++) {
        dim(s, a, b, k / n, (k + 1) / n, 0, 1, 0.84 + 0.16 * roll());
        s.colour.globalAlpha = 0.2 + 0.5 * roll(); field(s.colour, a, b, k / n, (k + 1) / n, 0, 1, sail.lengths[Math.floor(roll() * sail.lengths.length)]); s.colour.globalAlpha = 1;
      }
      s.colour.getImageData(0, 0, 1, 1); s.form.getImageData(0, 0, 1, 1); yield;
    }
  });
  const g = pen(INK, INK, "#000"), v: Vat = { ink: g, roll }, small = INK / CLOTH_SIZE;
  try {
    const X = INK / (sheet.x1 - sheet.x0), Z = sheet.rows * small / (sheet.z1 - sheet.z0);
    for (let side = 0; side < 2; side++) {
      g.save(); g.beginPath(); g.rect(0, side * sheet.rows * small, INK, sheet.rows * small); g.clip();
      g.setTransform(X, 0, 0, Z, -sheet.x0 * X, side * sheet.rows * small - sheet.z0 * Z); g.lineJoin = "round";
      for (const _ of sail.wing(v, plan, side)) { g.getImageData(0, 0, 1, 1); yield; }
      g.restore();
    }
    for (let k = 0; k < vanes; k++) {
      const [long, wide] = vane(k), { x, y, w, h } = sheet.pieces[k];
      g.save(); g.beginPath(); g.rect(x * small, y * small, w * small, h * small); g.clip();
      g.setTransform(w / long * small, 0, 0, h / wide * small, x * small, (y + h / 2) * small);
      for (const _ of sail.vane(v, k, plan) ?? []) { g.getImageData(0, 0, 1, 1); yield; }
      g.restore(); g.getImageData(0, 0, 1, 1); yield;
    }
    yield* steep(s, share, yield* soak(g, sail.dyes), sail.dyes);
  } finally { g.canvas.width = 0; }
  if (!sail.sewn) return;
  for (let side = 0; side < 2; side++) yield* onWing(s, sheet, share, side, function* () { for (const _ of sail.sewn!(s, plan, side, -1)) yield settle(s); });
  for (let k = 0; k < vanes; k++) {
    const [long, wide] = vane(k), { x, y, w, h } = sheet.pieces[k], both = [s.colour, s.form];
    for (const g of both) { g.save(); g.beginPath(); g.rect(x * share, y * share, w * share, h * share); g.clip(); g.setTransform(w / long * share, 0, 0, h / wide * share, x * share, (y + h / 2) * share); g.lineCap = g.lineJoin = "round"; }
    for (const _ of sail.sewn(s, plan, 0, k)) yield settle(s);
    for (const g of both) g.restore();
    yield settle(s);
  }
}

/** Gives back at once what the sheets take up: whoever tries on one sail after the other would soon have a dozen of them. */
export function letGo(s: Sheets): void { s.colour.canvas.width = s.form.canvas.width = s.wear.canvas.width = 0; }

/** How far dye creeps, in pixels of the small sheet. */
const REACH = 7;
/** It gathers just inside its edges and stains what lies beside them. */
function* soak(g: Pen, dyes: readonly Dye[]): Generator<void, Uint8Array> {
  const all = INK * INK, many = dyes.length, deep = new Uint8Array(all * 4), out = new Uint8Array(all * many), half = new Float32Array(all), sums = new Float32Array(INK), over = 1 / (2 * REACH + 1) ** 2;
  for (let y = 0; y < INK; y += INK_ROWS) { deep.set(g.getImageData(0, y, INK, INK_ROWS).data, y * INK * 4); yield; }
  for (let c = 0; c < many; c++) {
    const rim = 0.6 - 0.25 * dyes[c].creeps, halo = 0.05 + 0.4 * dyes[c].creeps;
    for (let y = 0; y < INK; y++) {
      if (y % INK_ROWS === 0) yield;
      const row = y * INK;
      let sum = 0;
      for (let x = -REACH; x < REACH; x++) sum += deep[(row + (x < 0 ? 0 : x)) * 4 + c];
      for (let x = 0; x < INK; x++) { const to = x + REACH, from = x - REACH; sum += deep[(row + (to < INK ? to : INK - 1)) * 4 + c]; half[row + x] = sum; sum -= deep[(row + (from > 0 ? from : 0)) * 4 + c]; }
    }
    // Down the sheet row by row and not column by column: that is how it lies in memory.
    sums.fill(0);
    for (let y = -REACH; y < REACH; y++) for (let x = 0, row = Math.max(0, y) * INK; x < INK; x++) sums[x] += half[row + x];
    for (let y = 0; y < INK; y++) {
      if (y % INK_ROWS === 0) yield;
      const add = Math.min(INK - 1, y + REACH) * INK, less = Math.max(0, y - REACH) * INK, row = y * INK;
      for (let x = 0; x < INK; x++) {
        const sum = sums[x] + half[add + x], soft = sum * over, a = deep[(row + x) * 4 + c], share = a / 255;
        sums[x] = sum - half[less + x];
        out[(row + x) * many + c] = Math.min(255, a + (a > soft ? rim * (a - soft) * share : 0) + halo * soft * (1 - share));
      }
    }
  }
  return out;
}

/** Into the threads: what lies on the small sheet becomes colour, and takes away light. */
function* steep(s: Sheets, share: number, ink: Uint8Array, dyes: readonly Dye[]): Generator<void> {
  const size = CLOTH_SIZE * share, step = 1 / share, many = dyes.length, M = TILE - 1, rows = ROWS / share;
  const cloud = yield* noiseLayers(4, 32, 0.6, 15), grit = yield* noiseLayers(32, 128, 0.8, 16);
  // What a dye this deep leaves of red, green, blue, and of the light that comes through.
  const leaves = dyes.map(({ leaves: l, takes }) => Float32Array.from({ length: 1024 }, (_, i) => i % 4 < 3 ? l[i % 4] ** ((i >> 2) / 255) : 1 - takes * (i >> 2) / 255));
  const run = new Float32Array(size), warp = new Float32Array(size), weft = new Float32Array(size), far = new Float32Array(size), sway = new Float32Array(size), last = INK - 1.01;
  for (let from = 0; from < size; from += rows) {
    const colour = s.colour.getImageData(0, from, size, rows), form = s.form.getImageData(0, from, size, rows), c = colour.data, f = form.data;
    for (let j = 0, k = 0; j < rows; j++) {
      const Y = (from + j) * step, tile = (Y & M) * TILE;
      stretch(cloud, run, Y / 9, 31, 1.6 * step); stretch(grit, warp, Y * 0.8, 0, step / 26); stretch(grit, weft, Y / 26, 7, step * 0.8);
      // (Larger than the tile, and out of step with it: nothing may repeat.)
      stretch(cloud, far, Y * 0.43 + 17, 11, step * 0.31); stretch(cloud, sway, Y * 0.29 + 90, 140, step * 0.37);
      for (let x = 0; x < size; x++, k += 4) {
        const X = x * step, a = X & M, n = cloud[tile + a];
        // Drawn by hand: no line is quite where it should be, and its edge follows the threads.
        let u = (X + (sway[x] - 0.5) * 12 + (n - 0.5) * 3 + (warp[x] - 0.5) * 2.6) * 0.5, v = (Y + (far[x] - 0.5) * 12 + (n - 0.5) * 3 + (weft[x] - 0.5) * 2.6) * 0.5;
        u = u < 0 ? 0 : u > last ? last : u; v = v < 0 ? 0 : v > last ? last : v;
        const i = u | 0, l = v | 0, at = (l * INK + i) * many, low = at + INK * many;
        for (let d = 0; d < many; d++) {
          const p0 = ink[at + d], p1 = ink[at + many + d], q0 = ink[low + d], q1 = ink[low + many + d];
          if ((p0 | p1 | q0 | q1) < 5) continue;
          const { creeps, bare } = dyes[d], fu = u - i, top = p0 + (p1 - p0) * fu, g = grit[tile + a], thread = warp[x] + weft[x] - 1;
          let deep = (top + (q0 + (q1 - q0) * fu - top) * (v - l)) / 255;
          // Where there is only a little of it, it lies in some threads and not in others.
          const edge = (deep + (n - 0.5) * 0.14 * creeps + (run[x] - 0.5) * 0.3 * creeps + thread * 0.1 + (g - 0.5) * 0.08 - 0.06) * (7 - 3.5 * creeps);
          if (edge <= 0) continue;
          // Bare spots come in patches, where block and cloth did not quite meet, and there along the threads.
          const spot = bare > 0 ? 1.7 + (g - 0.5) * 1.1 + thread * 1.5 + (deep - 1) * 1.2 - bare * 2.6 * (0.4 + 1.5 * far[x] * run[x]) : 1;
          deep *= (edge < 1 ? edge : 1) * (spot < 1 ? spot < 0.12 ? 0.12 : spot : 1) * (0.86 + 0.16 * sway[x] + 0.1 * n + 0.2 * (run[x] - 0.5) + 0.3 * thread);
          const q = (deep >= 1 ? 255 : deep > 0 ? deep * 255 | 0 : 0) * 4, t = leaves[d];
          c[k] *= t[q]; c[k + 1] *= t[q + 1]; c[k + 2] *= t[q + 2]; f[k + 2] *= t[q + 3];
        }
      }
    }
    s.colour.putImageData(colour, 0, from); s.form.putImageData(form, 0, from);
    yield;
  }
}
