// How cloth is cut, sewn, patched and worn. Every aircraft's wings are painted with these hands.
//
// Everything is drawn in metres of the stretched-out wing, so a seam lies where it would be sewn.
import { CLOTH_SIZE, SWATCH, THREAD, type Piece, type Sheet } from "./sheet";
import { TILE, deep, noiseLayers, pen, stretch, textures, trace, type Painted, type Pen, type Sheets } from "./paint";

export type P = readonly [number, number];
export const between = (a: P, b: P, t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** A place along a rib, v from 0 to 1. */
export function on(rib: readonly P[], v: number): [number, number] {
  const x = Math.min(rib.length - 1.0001, Math.max(0, v * (rib.length - 1))), i = Math.floor(x);
  return between(rib[i], rib[i + 1], x - i);
}
/** A place between two ribs: u from the first to the second, v along them. */
export const amid = (a: readonly P[], b: readonly P[], u: number, v: number): [number, number] => between(on(a, v), on(b, v), u);

/** Sheets to paint on, laid out one after the other. Wear here: red is dust and bleach, green is oil and dirt, blue is dye. */
export function* layOut(share: number, ground: string, relief = "rgb(128,205,255)"): Generator<void, Sheets> {
  const size = CLOTH_SIZE * share, sheets: Pen[] = [];
  // (Looked at once, so that each is there before the next: see `settle`.)
  for (const tone of [ground, relief, "#000"]) { const g = pen(size, size, tone); g.getImageData(0, 0, 1, 1); sheets.push(g); yield; }
  return { colour: sheets[0], form: sheets[1], wear: sheets[2] };
}
export function clothSheets(share: number, ground: string, form?: string): Sheets {
  const sheets = layOut(share, ground, form);
  for (;;) { const step = sheets.next(); if (step.done) return step.value; }
}
const all = (s: Sheets): Pen[] => [s.colour, s.form, s.wear];

/** Paints one wing in its own metres, seen from above; nothing gets onto its neighbours. Whoever draws may pause in between. */
export function* onWing(s: Sheets, sheet: Sheet, share: number, side: number, draw: () => Generator<void>): Generator<void> {
  const X = CLOTH_SIZE / (sheet.x1 - sheet.x0), Z = sheet.rows / (sheet.z1 - sheet.z0);
  for (const g of all(s)) {
    g.save();
    g.beginPath(); g.rect(0, side * sheet.rows * share, CLOTH_SIZE * share, sheet.rows * share); g.clip();
    g.setTransform(X * share, 0, 0, Z * share, -sheet.x0 * X * share, (side * sheet.rows - sheet.z0 * Z) * share);
    g.lineCap = "round"; g.lineJoin = "round";
  }
  yield* draw();
  for (const g of all(s)) g.restore();
}
/** Paints one piece in shares: x along it from 0 to 1, y from -1 to 1 across. `long` over `wide` in metres keeps stitches in shape. */
export function onPiece(s: Sheets, piece: Piece, share: number, long: number, wide: number, draw: () => void): void {
  for (const g of all(s)) {
    g.save();
    g.beginPath(); g.rect(piece.x * share, piece.y * share, piece.w * share, piece.h * share); g.clip();
    g.setTransform(piece.w / long * share, 0, 0, piece.h / wide * share, piece.x * share, (piece.y + piece.h / 2) * share);
    g.lineCap = "butt"; g.lineJoin = "round";
  }
  draw();
  for (const g of all(s)) g.restore();
}

/** A sewn thread: close stitches, so that from afar it is one thin line. */
export function stitch(s: Sheets, pts: readonly P[], tone = "rgba(58,44,30,0.7)", length = 0.03, gap = 0.012): void {
  for (const [g, style, wide] of [[s.form, "rgba(110,205,120,0.5)", 0.012], [s.colour, tone, 0.009]] as const) {
    g.strokeStyle = style; g.lineWidth = wide; g.lineCap = "butt"; g.setLineDash([length, gap]);
    trace(g, pts); g.stroke();
    g.setLineDash([]); g.lineCap = "round";
  }
}

/** The line moved sideways, to the right of its direction. */
export const beside = (pts: readonly P[], by: number): P[] => pts.map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  return [p[0] - dz / l * by, p[1] + dx / l * by];
});

/** Two strips of cloth felled together: four layers in a flat band, sewn down along both sides. */
export function seam(s: Sheets, pts: readonly P[], wide = 0.058, strong = 1): void {
  const { colour, form } = s;
  form.lineWidth = wide; form.strokeStyle = "rgb(172,214,132)"; trace(form, pts); form.stroke();
  colour.lineWidth = wide; colour.strokeStyle = `rgba(112,92,64,${0.42 * strong})`; trace(colour, pts); colour.stroke();
  // One side of the band catches the light, the other keeps the dust and the shade.
  colour.lineWidth = 0.012; colour.strokeStyle = `rgba(48,36,24,${0.6 * strong})`; trace(colour, beside(pts, wide * 0.55)); colour.stroke();
  colour.strokeStyle = `rgba(250,242,222,${0.5 * strong})`; trace(colour, beside(pts, -wide * 0.5)); colour.stroke();
  for (const way of [-0.3, 0.3]) stitch(s, beside(pts, wide * way), "rgba(236,224,196,0.28)");
}

/** A strip along a line that gets narrower: `w0` to `w1` wide. */
export function strip(g: Pen, pts: readonly P[], w0: number, w1: number, style: string): void {
  const n = pts.length, left: P[] = [], right: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = (w0 + (w1 - w0) * (i / (n - 1))) / 2;
    left.push([pts[i][0] - (dz / l) * w, pts[i][1] + (dx / l) * w]);
    right.push([pts[i][0] + (dz / l) * w, pts[i][1] - (dx / l) * w]);
  }
  trace(g, [...left, ...right.reverse()], true);
  g.fillStyle = style; g.fill();
}

/** A field between two ribs, from u0 to u1 across and v0 to v1 along. */
export function field(g: Pen, a: readonly P[], b: readonly P[], u0: number, u1: number, v0: number, v1: number, style: string): void {
  const go: P[] = [], back: P[] = [];
  for (let j = 0; j <= 8; j++) { const v = v0 + (v1 - v0) * j / 8; go.push(amid(a, b, u0, v)); back.push(amid(a, b, u1, v)); }
  trace(g, [...go, ...back.reverse()], true); g.fillStyle = style; g.fill();
}

/** The cloth hollows and keeps its dirt where it leaves a rib: this is what draws the panels from afar. */
export function hollow(s: Sheets, rib: readonly P[], wide: number, strong: number, tint = "46,34,22"): void {
  const { colour, form } = s;
  colour.lineCap = form.lineCap = "butt";
  for (let k = 5; k >= 1; k--) { colour.lineWidth = wide * k / 5; colour.strokeStyle = `rgba(${tint},${strong / 5})`; trace(colour, rib); colour.stroke(); }
  // Less light comes through there as well.
  form.globalCompositeOperation = "multiply";
  for (let k = 4; k >= 1; k--) { form.lineWidth = wide * k / 4; form.strokeStyle = `rgb(255,255,${Math.round(255 * (1 - 0.32 * strong))})`; trace(form, rib); form.stroke(); }
  form.globalCompositeOperation = "source-over";
  colour.lineCap = form.lineCap = "round";
}

/** Makes a field between two ribs let less light through: `share` of it is left. */
export function dim(s: Sheets, a: readonly P[], b: readonly P[], u0: number, u1: number, v0: number, v1: number, share: number): void {
  s.form.globalCompositeOperation = "multiply";
  field(s.form, a, b, u0, u1, v0, v1, `rgb(255,255,${Math.round(255 * share)})`);
  s.form.globalCompositeOperation = "source-over";
}

/** Folds that never iron out, running from a rib into the panel beside it. `soft` 1 is linen; silk takes broad faint ones. */
export function folds(s: Sheets, rib: readonly P[], next: readonly P[], n: number, roll: () => number, soft = 1): void {
  const { form } = s;
  for (let k = 0; k < n; k++) {
    const from = on(rib, 0.25 + 0.75 * ((k + roll()) / n)), aim = on(next, 0.05 + roll() * 0.7), to = between(from, aim, 0.25 + 0.35 * roll());
    const wide = (0.03 + 0.03 * roll()) * soft, up = k % 2 ? 178 : 84;
    // (In coats, each narrower: the sides of a fold are slopes.)
    for (let c = 0; c < soft; c++) { form.lineWidth = wide * (1 - c / (soft + 1)); form.strokeStyle = `rgba(${up},205,235,${0.35 / soft ** 1.5})`; trace(form, [from, to]); form.stroke(); }
  }
}

/** A patch sewn on: a crooked rectangle round `c`, `w` by `h` to each side, turned by `turn`. */
export function patch(s: Sheets, c: P, w: number, h: number, turn: number, tone: string, roll: () => number, cover = 0.72): void {
  const { colour, form } = s, quad: P[] = [];
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = i * w * (0.75 + roll() * 0.4), z = j * h * (0.75 + roll() * 0.4);
    quad.push([c[0] + x * Math.cos(turn) - z * Math.sin(turn), c[1] + x * Math.sin(turn) + z * Math.cos(turn)]);
  }
  trace(form, quad, true); form.fillStyle = "rgb(188,214,96)"; form.fill();
  trace(colour, quad, true); colour.fillStyle = tone; colour.globalAlpha = cover; colour.fill(); colour.globalAlpha = 1;
  colour.lineWidth = 0.014; colour.strokeStyle = "rgba(50,38,26,0.55)"; colour.stroke();
  const inner = quad.map((q) => between(q, c, 0.12));
  stitch(s, [...inner, inner[0]], "rgba(40,28,20,0.8)");
}

/** What patches are cut from when something has torn: ticking with its edge turned in, and the thread it will be sewn on with. */
export function swatch(s: Sheets, share: number, tone: string, stripe: string, thread: string, roll: () => number): void {
  const { colour, form } = s;
  for (const [{ x, y, w, h }, dye, relief] of [[SWATCH, tone, "rgb(128,214,150)"], [THREAD, thread, "rgb(128,140,120)"]] as const) for (const [g, fill] of [[colour, dye], [form, relief]] as const) { g.fillStyle = fill; g.fillRect(x * share, y * share, w * share, h * share); }
  const { x, y, w, h } = SWATCH, at = (a: number, b: number): [number, number] => [(x + a) * share, (y + b) * share];
  colour.strokeStyle = stripe;
  for (let a = 7; a < w; a += 11) for (const [off, wide] of [[0, 2.2], [3.4, 0.9]]) { colour.lineWidth = wide * share; colour.globalAlpha = 0.45 + 0.4 * roll(); trace(colour, [at(a + off, 0), at(a + off + roll() - 0.5, h)]); colour.stroke(); }
  colour.globalAlpha = 1;
  // Turned in all round: thicker there, and dark in the fold.
  form.lineWidth = 7 * share; form.strokeStyle = "rgb(176,210,90)"; form.strokeRect((x + 2.5) * share, (y + 2.5) * share, (w - 5) * share, (h - 5) * share);
  colour.lineWidth = 1.6 * share; colour.strokeStyle = "rgba(34,24,16,0.5)"; colour.strokeRect((x + 7) * share, (y + 7) * share, (w - 14) * share, (h - 14) * share);
}

/** The free edge: folded over, with a cord in it. */
export function hem(s: Sheets, line: readonly P[], wide = 0.16): void {
  const { colour, form } = s, k = wide / 0.16;
  for (const [g, w, style] of [[colour, 0.16, "rgba(96,78,56,0.55)"], [form, 0.16, "rgb(170,215,80)"], [form, 0.05, "rgb(210,200,20)"], [colour, 0.05, "rgba(62,48,36,0.6)"]] as const) {
    g.lineWidth = w * k; g.strokeStyle = style; trace(g, line); g.stroke();
  }
  stitch(s, line.map((q): P => [q[0], q[1] - 0.095 * k]), "rgba(230,216,186,0.45)");
}

/** A sleeve of oiled canvas over a rib, laced on both sides by hand: no two lashings the same distance apart. */
export function sleeve(s: Sheets, rib: readonly P[], w0: number, w1: number, tone: string, roll: () => number): void {
  const { colour, form, wear } = s, k = w0 / 0.2;
  strip(form, rib, w0 + 0.03 * k, w1 + 0.02 * k, "rgb(110,190,90)");
  strip(form, rib, w0, w1, "rgb(190,118,14)");
  strip(colour, rib, w0 + 0.03 * k, w1 + 0.025 * k, "rgba(44,34,25,0.5)");
  strip(colour, rib, w0, w1, tone);
  strip(wear, rib, w0, w1, "rgb(0,40,0)");
  for (let v = 0.06; v < 0.95; v += 0.05 + 0.045 * roll()) {
    const a = on(rib, v), b = on(rib, v + 0.02), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const w = (w0 + (w1 - w0) * v) * 0.49, slant = (roll() - 0.5) * 0.05;
    const lash: P[] = [[a[0] - (dz / l) * w + dx / l * slant, a[1] + (dx / l) * w + dz / l * slant], [a[0] + (dz / l) * w - dx / l * slant, a[1] - (dx / l) * w - dz / l * slant]];
    form.lineWidth = 0.022; form.strokeStyle = "rgba(222,190,10,0.9)"; trace(form, lash); form.stroke();
    colour.lineWidth = 0.016; colour.strokeStyle = "rgba(40,30,22,0.6)"; trace(colour, lash); colour.stroke();
  }
}

/** Leather along the leading edge, sewn down behind. */
export function bound(s: Sheets, edge: readonly P[], w0: number, w1: number, tone: string): void {
  strip(s.form, edge, w0, w1, "rgb(182,98,8)");
  strip(s.colour, edge, w0 + 0.04, w1 + 0.03, "rgba(40,28,20,0.4)");
  strip(s.colour, edge, w0, w1, tone);
  stitch(s, edge.map((q): P => [q[0], q[1] + 0.43 * w0]), "rgba(214,190,150,0.6)");
}

/** A rounded piece of leather sewn on, `long` along the wing's depth. */
export function gusset(s: Sheets, c: P, r: number, long: number, tone: string, roll: () => number): void {
  const { colour, form } = s, pts: P[] = [], p1 = roll() * 6, p2 = roll() * 6;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, k = r * (1 + 0.09 * Math.sin(a * 2 + p1) + 0.05 * Math.sin(a * 5 + p2));
    pts.push([c[0] + Math.cos(a) * k, c[1] + Math.sin(a) * k * long]);
  }
  trace(form, pts, true); form.fillStyle = "rgb(178,96,8)"; form.fill();
  trace(colour, pts, true); colour.fillStyle = tone; colour.fill();
  colour.lineWidth = 0.016; colour.strokeStyle = "rgba(30,20,14,0.5)"; colour.stroke();
  const inner = pts.map((q) => between(q, c, 0.1));
  stitch(s, [...inner, inner[0]], "rgba(206,184,146,0.5)");
}

/** Oil, dirt or dust in a soft spot; `tint` as in the wear sheet. */
export function blot(g: Pen, c: P, r: number, long: number, tint: string): void {
  g.save(); g.translate(c[0], c[1]); g.scale(1, long);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, r);
  f.addColorStop(0, `rgba(${tint},0.9)`); f.addColorStop(0.5, `rgba(${tint},0.35)`); f.addColorStop(1, `rgba(${tint},0)`);
  g.globalCompositeOperation = "lighter"; g.fillStyle = f; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore();
}

/** Dye in thin coats from `from[p]` (share along a rib) to the hem, so that its upper edge fades. `coats` times 11 of 255 is its depth. */
export function dyed(s: Sheets, a: readonly P[], b: readonly P[], from: P, coats: number, spread: number): void {
  const { wear } = s;
  wear.globalCompositeOperation = "lighter"; wear.fillStyle = "rgb(0,0,11)";
  for (let c = 0; c < coats; c++) {
    const lift = -spread * 0.55 + c * spread / coats, line: P[] = [];
    for (let i = 0; i <= 8; i++) line.push(between(on(a, from[0] + lift - 0.03 * Math.sin(i / 8 * Math.PI)), on(b, from[1] + lift - 0.03 * Math.sin(i / 8 * Math.PI)), i / 8));
    for (let i = 8; i >= 0; i--) line.push(between(on(a, 1), on(b, 1), i / 8));
    trace(wear, line, true); wear.fill();
  }
  wear.globalCompositeOperation = "source-over";
}

/** What a dye does: how much of the cloth's own colour it leaves, what it adds, and how much light it takes. */
export interface Look {
  dye: readonly [number, number, number]; tint: readonly [number, number, number]; takes: number;
  /** How much colour the sun has bleached out (0 to 1), and how strongly threads show. */
  bleach: number; thread: number;
  /** Light that comes through clean cloth, 0 to 1. */
  thin: number;
  /** Only its upper side was dipped: from below one sees the cloth as it was woven. */
  lined?: boolean;
  /** How unevenly the cloth took its dye: 1 as if it had been brushed on, less where it was dipped. */
  even?: number;
}

/** What a share of the paint is in light: the graphics card divides by it to get back to the cloth below the dye (see cloth.ts). */
const LINED = 2.2 * 1.16;
/** Rows of a full sheet that are finished in one step. */
const ROWS = 16;

/** Threads, streaks, dirt and dye over what was drawn, and out of it the finished textures. */
export function* finishCloth(s: Sheets, share: number, smooth: number, look: Look): Generator<void, Painted> {
  const size = CLOTH_SIZE * share, rows = ROWS / share;
  const cloud = yield* noiseLayers(4, 32, 0.6, 5), grit = yield* noiseLayers(32, 128, 0.8, 6);
  const c = new Uint8ClampedArray(size * size * 4), out = new Uint8Array(size * size * 4);
  yield;
  const height = new Float32Array(size * size), M = TILE - 1, step = 1 / share;
  const runs = new Float32Array(size), wides = new Float32Array(size), warp = new Float32Array(size), weft = new Float32Array(size);
  const [dr, de, db] = look.dye, [ar, ae, ab] = look.tint, { bleach } = look, own = 1 - bleach, even = look.even ?? 1;
  // What was drawn is looked at a strip at a time.
  let form = c, wear = c;
  for (let y = 0, i = 0, top = 0; y < size; y++) {
    if (y % rows === 0) {
      if (y) yield;
      top = y * size * 4;
      c.set(s.colour.getImageData(0, y, size, rows).data, top); form = s.form.getImageData(0, y, size, rows).data; wear = s.wear.getImageData(0, y, size, rows).data;
    }
    const Y = y * step, row = (Y & M) * TILE;
    // Streaks run with the air, from front to back. Threads of uneven thickness run both ways.
    // What hardly changes from row to row is read for every fourth only.
    if (y % 4 === 0) { stretch(cloud, runs, Y / 8, 60, 2 * step); stretch(cloud, wides, Y / 4, 0, step / 4); stretch(grit, weft, Y / 26, 7, step * 0.8); }
    stretch(grit, warp, Y * 0.8, 0, step / 26);
    for (let x = 0; x < size; x++, i++) {
      const k = i * 4, q = k - top, X = (x * step) & M;
      const n = cloud[row + X], g = grit[row + X], run = runs[x], wide = wides[x];
      let r = c[k], e = c[k + 1], b = c[k + 2], thin = form[q + 2] / 255 * look.thin, rough = form[q + 1];
      // Leather has no threads.
      const thread = rough > 150 ? (warp[x] + weft[x] - 1) * look.thread : 0;
      // Dye: faded to brown at its edge, deepest at the hem.
      const blue = wear[q + 2];
      let above = 1;
      if (blue > 0) {
        let d = blue / 255 + ((n - 0.5) * 0.2 + (run - 0.5) * 0.34) * even;
        d = d < 0.3 ? 0 : d > 0.86 ? 1 : (d - 0.3) / 0.56;
        if (d > 0) {
          const fade = 0.8 + 0.4 * wide + 0.35 * thread, much = d * (0.86 + 0.14 * n);
          const tr = r * dr * fade + ar, te = e * de * fade + ae, tb = b * db * fade + ab;
          const warm = 1 - Math.abs(d - 0.45) * 2, m = warm > 0 ? warm * 14 : 0;
          if (look.lined) above = 0.3 * r + 0.59 * e + 0.11 * b;
          r += (tr - r) * much + m; e += (te - e) * much + m * 0.4; b += (tb - b) * much - m * 0.5;
          if (look.lined) above = Math.min(1, ((0.3 * r + 0.59 * e + 0.11 * b) / above) ** LINED);
          thin *= 1 - look.takes * d;
        }
      }
      const oil = Math.min(1, wear[q + 1] / 255 * (0.5 + n)), dust = Math.min(1, wear[q] / 255 * (0.3 + 1.2 * run));
      const shade = (0.9 + 0.12 * wide + 0.07 * (n - 0.5) + 0.06 * (g - 0.5) + 0.08 * (run - 0.5) + 0.12 * thread) * (1 - 0.42 * oil);
      r *= shade; e *= shade * (1 - 0.06 * oil); b *= shade * (1 - 0.16 * oil);
      r += (212 - r) * dust * 0.45; e += (190 - e) * dust * 0.45; b += (152 - b) * dust * 0.45;
      // Bleached: evening light brings colour enough.
      const pale = (0.3 * r + 0.59 * e + 0.11 * b) * bleach;
      r = r * own + pale; e = e * own + pale; b = b * own + pale;
      c[k] = deep(r); c[k + 1] = deep(e); c[k + 2] = deep(b); c[k + 3] = 255 * above;
      height[i] = form[q] / 255 + (g - 0.5) * 0.03 + (n - 0.5) * 0.1 + thread * 0.085;
      rough = rough * (0.94 + 0.12 * g) - 70 * oil + 30 * dust;
      out[k + 2] = rough > 255 ? 255 : rough < 72 ? 72 : rough;
      // (Oiled cloth lets more light through, not less, unless dirt has settled in it.)
      const through = 255 * thin * (0.72 + 0.28 * n + 0.2 * thread) * (1 - 0.25 * oil);
      out[k + 3] = through > 255 ? 255 : through < 0 ? 0 : through;
    }
  }
  yield;
  return yield* textures(size, c, height, out, 3.4 * share, smooth);
}
