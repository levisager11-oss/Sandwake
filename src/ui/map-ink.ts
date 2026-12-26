// The courier's chart as ink on cloth: one tile of it at a time, in small steps, from the plain lines of world/chart.ts.
import { EACH, lay, LEAST, outline, SQUARE, tintAt, type Crest } from "../world/chart";
import { HOME } from "../world/lands";
import { noise, rand2 } from "../world/noise";
import type { Island, Rock } from "../world/rocks";

/** Side of a tile (device pixels). */
export const TILE = 512;
/** Whoever drew it has been as far as this from where one is (m); from there on the cloth is bare. */
export const DRAWN = 20000;
export const INK = "#33211a", CLOTH = "#e4dac5";
const WASH = "#c6b496", PALE = "#dccfb5", FOLD = 9300, CLOTH_SIDE = 128;

/** How a tile is drawn: device pixels to a metre and to a CSS pixel, and the middle of the sheet. */
export interface Look { k: number; d: number; x: number; z: number }

/** Threads across and along, each a little lighter or darker than the next; and stains, kilometres wide. */
let weave: HTMLCanvasElement | null = null, stain: HTMLCanvasElement | null = null, pitch = 0;
function* dyed(side: number, colour: (x: number, y: number) => readonly [number, number, number, number]): Generator<undefined, HTMLCanvasElement> {
  const c = document.createElement("canvas"); c.width = c.height = side;
  const g = c.getContext("2d")!, img = g.createImageData(side, side);
  for (let y = 0; y < side; y++) { for (let x = 0; x < side; x++) img.data.set(colour(x, y), (y * side + x) * 4); if (y % 12 === 11) yield; }
  g.putImageData(img, 0, 0);
  return c;
}
/** Makes the cloth for a screen with `d` device pixels to a CSS pixel, in small steps. */
export function* spin(d: number): Generator<undefined, void> {
  const thick = d > 1.5 ? 4 : 2, n = CLOTH_SIDE / thick, dice = (x: number, y: number): number => rand2(x, y, 903);
  if (!weave || pitch !== thick) {
    const c = yield* dyed(CLOTH_SIDE, (x, y) => {
      const i = Math.floor(x / thick), j = Math.floor(y / thick), over = (i + j) % 2 === 0, long = over ? dice(i, 700 + Math.floor(j / 7 + dice(i, 1) * 7) % Math.ceil(n / 7)) : dice(900 + Math.floor(i / 7 + dice(j, 2) * 7) % Math.ceil(n / 7), j);
      const v = (long - 0.5) * 8 + (over ? 1.4 : -1.4) + (dice(x + 300, y) - 0.5) * 4 - ((over ? x : y) % thick === thick - 1 ? 2.2 : 0);
      return [228 + v, 218 + v, 197 + v * 0.95, 255];
    });
    weave = c; pitch = thick;
  }
  stain ??= yield* dyed(96, (x, y) => {
    // (The same on both sides, so that one can lie beside the next.)
    const at = (u: number, v: number): number => noise(u / 24, v / 24, 911) * 0.65 + noise(u / 9, v / 9, 912) * 0.35, u = x / 96, v = y / 96, s = (at(x, y) * (1 - u) + at(x - 96, y) * u) * (1 - v) + (at(x, y - 96) * (1 - u) + at(x - 96, y - 96) * u) * v;
    return s > 0 ? [122, 92, 58, Math.min(255, s * 66)] : [255, 250, 236, Math.min(255, -s * 80)];
  });
}
/** The bare cloth (see `spin`). */
export function cloth(g: CanvasRenderingContext2D, x0: number, z0: number, w: number, h: number, look: Look): void {
  if (!weave || !stain) { g.fillStyle = CLOTH; g.fillRect(0, 0, w, h); return; }
  const ox = -x0 * look.k, oz = -z0 * look.k, fold = g.createPattern(weave, "repeat")!;
  fold.setTransform(new DOMMatrix([1, 0, 0, 1, ox % CLOTH_SIDE, oz % CLOTH_SIDE]));
  g.fillStyle = fold; g.fillRect(0, 0, w, h);
  const wide = 13000 * look.k;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  for (let j = Math.floor(-oz / wide); j * wide + oz < h; j++) for (let i = Math.floor(-ox / wide); i * wide + ox < w; i++) g.drawImage(stain, i * wide + ox, j * wide + oz, wide + 1, wide + 1);
  g.imageSmoothingQuality = "low";
}

/** The other lands are washed in: red, green, blue and how thick. */
const TINTS = { salt: [250, 249, 244, 190], black: [58, 48, 44, 96], canyon: [168, 84, 48, 78], coast: [186, 164, 112, 60], sea: [74, 112, 122, 118] } as const, GRID = 40;
let wash: CanvasRenderingContext2D | null = null;
function* washed(g: CanvasRenderingContext2D, x0: number, z0: number, look: Look): Generator<undefined, void> {
  const wide = TILE / look.k;
  if (Math.max(Math.abs(x0), Math.abs(z0), Math.abs(x0 + wide), Math.abs(z0 + wide)) < HOME) return;
  // (One point more on each side: so the tiles fit together.)
  const n = GRID + 2, img = new ImageData(n, n), step = wide / GRID;
  let any = false;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = x0 + (i - 0.5) * step, z = z0 + (j - 0.5) * step, t = tintAt(x, z);
      if (!t.land || t.share < 0.04) continue;
      const c = TINTS[t.sea ? "sea" : t.land], ink = left(x, z, look) * t.share;
      any ||= ink > 0; img.data.set([c[0], c[1], c[2], c[3] * ink], (j * n + i) * 4);
    }
    if (j % 5 === 4) yield;
  }
  if (!any) return;
  if (!wash) { const c = document.createElement("canvas"); c.width = c.height = n; wash = c.getContext("2d")!; }
  wash.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  g.drawImage(wash.canvas, -TILE / GRID, -TILE / GRID, TILE + 2 * TILE / GRID, TILE + 2 * TILE / GRID);
  g.imageSmoothingQuality = "low";
}

/** The cloth has been folded a hundred times: there the ink is rubbed away. */
function folds(g: CanvasRenderingContext2D, x0: number, z0: number, look: Look): void {
  const { k, d } = look, half = 9 * d;
  for (const upright of [true, false]) {
    const from = upright ? x0 : z0, mid = (upright ? look.x : look.z) + FOLD * 0.37;
    for (let n = Math.ceil((from - half / k - mid) / FOLD); mid + n * FOLD < from + (TILE + half) / k; n++) {
      const at = (mid + n * FOLD - from) * k, deep = 0.75 + 0.25 * rand2(n, upright ? 1 : 2, 921), s = upright ? g.createLinearGradient(at - half, 0, at + half, 0) : g.createLinearGradient(0, at - half, 0, at + half);
      s.addColorStop(0, "rgba(233,222,199,0)"); s.addColorStop(0.42, `rgba(233,222,199,${0.42 * deep})`); s.addColorStop(0.495, `rgba(240,231,211,${0.72 * deep})`); s.addColorStop(0.53, `rgba(104,76,48,${0.36 * deep})`); s.addColorStop(0.62, `rgba(150,120,84,${0.16 * deep})`); s.addColorStop(1, "rgba(150,120,84,0)");
      g.fillStyle = s; if (upright) g.fillRect(at - half, 0, 2 * half, TILE); else g.fillRect(0, at - half, TILE, 2 * half);
    }
  }
}

/** How much of the ink is left at a place: worn in patches, and at the end of what has been drawn it runs out. */
function left(x: number, z: number, look: Look): number {
  const r = Math.hypot(x - look.x, z - look.z) + 1500 * noise(x / 2600, z / 2600, 931), worn = noise(x / 1700, z / 1700, 932);
  return Math.max(0, Math.min(1, (DRAWN - r) / 2200)) * (1 - 0.45 * Math.max(0, Math.min(1, (worn - 0.25) * 3)));
}

const WIDTHS = [0.4, 0.55, 0.75, 1, 1.35];
/** All strokes of one kind in a tile, so many widths at once: one path for each. */
class Strokes {
  private paths = WIDTHS.map(() => new Path2D());
  add(much: number, ax: number, ay: number, bx: number, by: number): void { const p = this.paths[Math.max(0, Math.min(WIDTHS.length - 1, Math.round(much * (WIDTHS.length - 1))))]; p.moveTo(ax, ay); p.lineTo(bx, by); }
  draw(g: CanvasRenderingContext2D, colour: string, wide: number): void { g.strokeStyle = colour; this.paths.forEach((p, i) => { g.lineWidth = WIDTHS[i] * wide; g.stroke(p); }); }
}

/** A crest: its line, stronger the higher it is, and short strokes down its slip face. `both`: an arm of a giant falls off on both sides. */
function crest(c: Crest, look: Look, x0: number, z0: number, line: Strokes, strokes: Strokes, both: boolean): void {
  const { k, d } = look, gap = Math.max(3.1 * d, 46 * k), reach = TILE + 60 * d;
  let since = gap * 0.5;
  for (let i = 0; i + EACH < c.length; i += EACH) {
    const j = i + EACH, ax = (c[i] - x0) * k, ay = (c[i + 1] - z0) * k, bx = (c[j] - x0) * k, by = (c[j + 1] - z0) * k, l = Math.hypot(bx - ax, by - ay);
    const high = Math.min(c[i + 2], c[j + 2]);
    if (high < LEAST || Math.max(ax, bx) < -60 * d || Math.max(ay, by) < -60 * d || Math.min(ax, bx) > reach || Math.min(ay, by) > reach) { since = (since + l) % gap; continue; }
    const ink = left(c[i], c[i + 1], look);
    if (ink <= 0.03) continue;
    const much = Math.min(1, (high + 8) / 105) * ink;
    line.add(much, ax, ay, bx, by);
    for (since += l; since >= gap; since -= gap) {
      const u = 1 - (since - gap) / Math.max(l, 1e-6), fx = (c[i + 3] + (c[j + 3] - c[i + 3]) * u) * k, fy = (c[i + 4] + (c[j + 4] - c[i + 4]) * u) * k, px = ax + (bx - ax) * u, py = ay + (by - ay) * u, dice = rand2(Math.round((px / k + x0) * 2), Math.round((py / k + z0) * 2), 941);
      if (dice > 0.35 + ink) continue;
      const long = (0.60 + 0.34 * dice) * Math.min(1, high / 40 + 0.35);
      if (!both) { strokes.add(0.12 + 0.3 * much, px, py, px + fx * long, py + fy * long); continue; }
      // (The light comes from the upper left, as on every chart.)
      const dark = fx + fy > 0 ? 1 : -1;
      strokes.add(0.35 + 0.3 * much, px, py, px + fx * long * dark, py + fy * long * dark);
      if (dice < 0.55) strokes.add(0, px, py, px - fx * long * 0.55 * dark, py - fy * long * 0.55 * dark);
    }
  }
}

/** The same ring without its smallest notches. */
function eased(o: Float32Array): Float32Array { const n = o.length, out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = o[i] * 0.3 + (o[(i + 2) % n] + o[(i - 2 + n) % n]) * 0.22 + (o[(i + 4) % n] + o[(i - 4 + n) % n]) * 0.13; return out; }
/** One rock: a wash inside of its real outline, and strokes down its walls, dense where they lie in the shade. */
function rock(g: CanvasRenderingContext2D, r: Rock, look: Look, x0: number, z0: number): void {
  const { k, d } = look, size = r.r * k, x = (r.x - x0) * k, y = (r.z - z0) * k;
  if (size < 4.5 * d) {
    // Too slim to show its outline: a tooth, as tall as it is.
    const h = (3.2 + 0.030 * (r.top - r.foot)) * d, w = Math.max(size, 1.5 * d);
    g.beginPath(); g.moveTo(x - w, y + h * 0.35); g.lineTo(x - w * 0.2, y - h * 0.65); g.lineTo(x + w, y + h * 0.35); g.closePath();
    g.fillStyle = PALE; g.fill(); g.lineWidth = 0.8 * d; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(x - w * 0.2, y - h * 0.65); g.lineTo(x + w, y + h * 0.35); g.lineTo(x + w * 0.1, y + h * 0.35); g.closePath(); g.fillStyle = INK; g.fill();
    return;
  }
  const n = Math.max(36, Math.min(130, Math.round(size * r.long * 6.3 / (2.7 * d)))), foot = outline(r, 0.13, n), low = outline(r, 0.42, n), top = eased(outline(r, 0.80, n)), px = (o: Float32Array, i: number): number => (o[i * 2] - x0) * k, py = (o: Float32Array, i: number): number => (o[i * 2 + 1] - z0) * k;
  const ring = (o: Float32Array): void => { g.beginPath(); for (let i = 0; i < n; i++) if (i) g.lineTo(px(o, i), py(o, i)); else g.moveTo(px(o, 0), py(o, 0)); g.closePath(); };
  ring(foot); g.fillStyle = WASH; g.fill(); g.lineWidth = 1.15 * d; g.strokeStyle = INK; g.stroke();
  ring(top); g.fillStyle = PALE; g.fill();
  // Each stroke begins broad at the edge of the top and runs out towards the foot, as an engraver cuts it.
  const strokes = new Path2D(), every = Math.max(1, Math.round(n * 2.7 * d / (size * r.long * 6.3)));
  for (let i = 0; i < n; i += every) {
    const ax = px(foot, i), ay = py(foot, i), bx = px(top, i), by = py(top, i), cx = px(low, i), cy = py(low, i), l = Math.hypot(ax - bx, ay - by) || 1, ux = (ax - bx) / l, uy = (ay - by) / l, shade = (ux + uy) / 1.414, dice = rand2(i, Math.round(r.x), 951);
    if (shade < -0.2 && dice < 0.4) continue;
    const long = shade > 0.05 ? 0.90 + 0.1 * dice : 0.28 + 0.4 * dice, half = (0.38 + 0.5 * Math.max(0, shade)) * d, ex = bx + (ax - bx) * long, ey = by + (ay - by) * long, mx = cx * 0.6 + (bx + ex) * 0.2, my = cy * 0.6 + (by + ey) * 0.2;
    strokes.moveTo(bx - uy * half, by + ux * half); strokes.quadraticCurveTo(mx - uy * half * 0.7, my + ux * half * 0.7, ex, ey); strokes.quadraticCurveTo(mx + uy * half * 0.7, my - ux * half * 0.7, bx + uy * half, by - ux * half); strokes.closePath();
  }
  g.fillStyle = INK; g.fill(strokes);
}
function island(g: CanvasRenderingContext2D, is: Island, look: Look, x0: number, z0: number): void {
  const { k, d } = look;
  if (is.wreck) {
    // The ribs of a stranded carrier, as long as it is but never too small to be seen.
    const w = is.wreck, l = Math.max(w.length * k, 15 * d), wide = Math.max(w.width * k * 0.5, 3.4 * d), ribs = 7;
    g.save(); g.translate((w.x - x0) * k, (w.z - z0) * k); g.rotate(w.heading);
    g.beginPath(); g.moveTo(0, -l / 2); g.lineTo(0, l / 2);
    for (let i = 0; i < ribs; i++) { const u = (i + 0.7) / ribs, y = (u - 0.5) * l, a = wide * Math.sin(Math.PI * (0.12 + 0.76 * u)); g.moveTo(-a, y + a * 0.35); g.quadraticCurveTo(0, y - a * 0.3, rand2(i, Math.round(w.x), 961) < 0.3 ? a * 0.4 : a, y + a * 0.35); }
    g.lineWidth = 0.9 * d; g.strokeStyle = "#684935"; g.stroke(); g.restore();
    return;
  }
  const all = [...is.rocks].sort((a, b) => a.top - b.top);
  g.fillStyle = "rgba(70,44,26,.16)";
  for (const r of all) if (r.r * k >= 4.5 * d) { const o = outline(r, 0.13, 40), s = 2.6 * d; g.beginPath(); for (let i = 0; i < 40; i++) g.lineTo((o[i * 2] - x0) * k + s, (o[i * 2 + 1] - z0) * k + s); g.fill(); }
  for (const r of all) rock(g, r, look, x0, z0);
}

/** Draws a tile whose upper left corner lies at (x0, z0), in steps of about a millisecond at most. True: the next one takes longer (see `lay`). */
export function* paint(g: CanvasRenderingContext2D, x0: number, z0: number, look: Look): Generator<true | undefined, void> {
  const { k, d } = look, wide = TILE / k, about = 900, squares = [], islands: Island[] = [];
  g.setTransform(1, 0, 0, 1, 0, 0); g.lineCap = "round"; g.lineJoin = "round";
  cloth(g, x0, z0, TILE, TILE, look);
  yield;
  yield* washed(g, x0, z0, look);
  for (let j = Math.floor((z0 - about) / SQUARE); j <= Math.floor((z0 + wide + about) / SQUARE); j++) for (let i = Math.floor((x0 - about) / SQUARE); i <= Math.floor((x0 + wide + about) / SQUARE); i++) {
    if (Math.hypot((i + 0.5) * SQUARE - look.x, (j + 0.5) * SQUARE - look.z) > DRAWN + 2 * SQUARE) continue;
    const s = yield* lay(i, j); squares.push(s);
    if (s.island && Math.hypot(s.island.x - look.x, s.island.z - look.z) < DRAWN - 300) islands.push(s.island);
  }
  const line = new Strokes(), strokes = new Strokes(), thin = new Path2D();
  for (const s of squares) {
    for (const c of s.crests) crest(c, look, x0, z0, line, strokes, false);
    for (const a of s.arms) crest(a, look, x0, z0, line, strokes, true);
    yield;
    // (Seen from far up the long slopes stay bare.)
    if (k / d > 0.03) for (const l of s.slopes) for (let i = 0; i + 3 < l.length; i += 2) if (noise(l[i] / 260, l[i + 1] / 260, 971) > -0.12 && left(l[i], l[i + 1], look) > 0.4) { thin.moveTo((l[i] - x0) * k, (l[i + 1] - z0) * k); thin.lineTo((l[i + 2] - x0) * k, (l[i + 3] - z0) * k); }
  }
  yield;
  g.strokeStyle = "rgba(122,90,62,.30)"; g.lineWidth = 0.55 * d; g.stroke(thin);
  strokes.draw(g, "rgba(116,84,58,.72)", d); line.draw(g, "#765439", d);
  yield;
  for (const is of islands) if (is.x + is.size > x0 - 200 && is.x - is.size < x0 + wide + 200 && is.z + is.size > z0 - 200 && is.z - is.size < z0 + wide + 200) { island(g, is, look, x0, z0); yield; }
  folds(g, x0, z0, look);
}
