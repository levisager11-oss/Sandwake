// Plates, leather, horn, steel and wood. Every aircraft has its hull painted by its own hand; the
// plain materials beside it, the wear and the weather are the same for all.
import { SHEET_SIZE, square, type CellName } from "./cells";
import { TILE, deep, dice, noiseTile, pen, settle, stretch, textures, trace, type Painted, type Pen, type Sheets } from "./paint";
import type { Body } from "./body";

const N = SHEET_SIZE;
/** Rows of the sheet that hold the hull. */
export const HULL_ROWS = 512;
const PI = Math.PI;

/** Other tones of the plain materials, and where needed another (relief, roughness, metal). */
export type Tones = Partial<Record<CellName, string | readonly [string, string]>>;
/** What an aircraft says about its hard parts: the paint of the hull, and tones of the plain materials where they differ. */
export interface Coat {
  /** Colour and (relief, roughness, metal) under all that is painted. */
  ground: string; form: string;
  hull(h: HullBrush): Generator<void> | void;
  tones: Tones;
  seed: number;
}

/** `share` 1 paints the sheet at its full size, 0.5 at half. */
export const paintPlates = (coat: Coat, body: Body, share: number, smooth: number): Generator<void, Painted> =>
  paintSheet(coat.ground, coat.form, (s) => coat.hull(createBrush(s, body, dice(coat.seed))) ?? [], coat.tones, share, smooth);

/** The upper half as `draw` has it, below it the plain materials. */
export function* paintSheet(ground: string, relief: string, draw: (s: Sheets) => Iterable<void>, tones: Tones, share: number, smooth: number): Generator<void, Painted> {
  const n = N * share;
  // Wear here: red is where the paint has gone, green is sand and dust, blue is soot and oil.
  const s: Sheets = { colour: pen(n, n, ground), form: pen(n, n, relief), wear: pen(n, n, "#000") }, pens = [s.colour, s.form, s.wear];
  for (const g of pens) { g.scale(share, share); g.lineCap = "round"; g.lineJoin = "round"; }
  for (const g of pens) { g.save(); g.beginPath(); g.rect(0, 0, N, HULL_ROWS); g.clip(); }
  yield* draw(s);
  for (const g of pens) g.restore();
  yield settle(s);
  paintSquares(s, dice(63), tones);
  yield settle(s);
  return yield* finish(s, share, smooth);
}

type Spot = readonly [number, number];
/** Paints in places of the hull: metres along it, and the angle round it (0 the back, positive right). */
export interface HullBrush {
  s: Sheets; roll: () => number;
  at(z: number, a: number): [number, number];
  /** Pixels for a metre along the hull, and round it. */
  long: number; round(z: number): number;
  /** A shape on one or on both flanks. */
  area(g: Pen, pts: readonly Spot[], style: string, both?: boolean): void;
  /** All round from z0 to z1. */
  band(g: Pen, z0: number, z1: number, style: string): void;
  /** A joint between two plates, dark with a light rim. `strong` 1 is black. */
  line(pts: readonly Spot[], way: number, wide?: number, strong?: number): void;
  rivet(z: number, a: number, r?: number): void;
  hatch(z0: number, z1: number, a0: number, a1: number, way: number): void;
  /** The end of a row of plates: rivets, paint rubbed off at the lip, sand behind it. */
  lap(z: number, rivets: boolean): void;
  /** Sand on the back, and scratches along it. */
  weather(scratches: number, from: number, to: number): void;
  /** Soot or oil drawn backwards from a place. */
  trail(z: number, a: number, long: number, wide: number, strong: number): void;
}

export function createBrush(s: Sheets, body: Body, roll: () => number): HullBrush {
  const { colour, form, wear } = s, { hullU, hullV, section, onHull } = body;
  const from = -hullU(0) / (hullU(1) - hullU(0)), far = 1 / (hullU(1) - hullU(0)), long = N / far;
  // Pixels per metre round the hull change with its girth; measured once a hand's breadth.
  const girth: number[] = [], p = [0, 0, 0], q = [0, 0, 0], many = Math.ceil(far / 0.1);
  for (let i = 0; i <= many; i++) {
    const z = from + i * 0.1, sec = section(z);
    let l = 0;
    onHull(z, 0, 0, p, sec);
    for (let k = 1; k <= 24; k++) { onHull(z, k / 24 * PI, 0, q, sec); l += Math.hypot(q[0] - p[0], q[1] - p[1]); p[0] = q[0]; p[1] = q[1]; }
    girth.push(2 * l);
  }
  const about = (z: number): number => Math.max(0.3, girth[Math.min(many, Math.max(0, Math.round((z - from) * 10)))]);
  const round = (z: number): number => 504 / about(z);
  const at = (z: number, a: number): [number, number] => [hullU(z) * N, hullV(a) * N];

  const brush: HullBrush = {
    s, roll, at, long, round,
    area(g, pts, style, both = true) {
      for (const way of both ? [1, -1] : [1]) { trace(g, pts.map(([z, a]) => at(z, a * way)), true); g.fillStyle = style; g.fill(); }
    },
    band(g, z0, z1, style) { g.fillStyle = style; g.fillRect(hullU(z0) * N, 0, (z1 - z0) * long, HULL_ROWS); },
    line(pts, way, wide = 2.6, strong = 0.62) {
      const px = pts.map(([z, a]) => at(z, a * way));
      form.strokeStyle = "rgb(70,190,20)"; form.lineWidth = wide; trace(form, px); form.stroke();
      colour.strokeStyle = `rgba(214,204,182,${0.34 * strong})`; colour.lineWidth = wide * 0.7; trace(colour, px.map(([x, y]): [number, number] => [x + 1.8, y + 1.8])); colour.stroke();
      colour.strokeStyle = `rgba(10,8,7,${strong})`; colour.lineWidth = wide; trace(colour, px); colour.stroke();
      wear.strokeStyle = "rgba(60,0,0,1)"; wear.lineWidth = wide * 3; wear.globalCompositeOperation = "lighter"; trace(wear, px); wear.stroke();
      wear.globalCompositeOperation = "source-over";
    },
    rivet(z, a, r = 0.0135) {
      const [x, y] = at(z, a), rx = r * long, ry = r * round(z);
      form.fillStyle = "rgb(205,120,130)"; form.beginPath(); form.ellipse(x, y, rx, ry, 0, 0, 7); form.fill();
      colour.fillStyle = "rgba(214,202,176,0.3)"; colour.beginPath(); colour.ellipse(x - 0.4, y - 0.4, rx * 0.8, ry * 0.8, 0, 0, 7); colour.fill();
      colour.strokeStyle = "rgba(10,8,6,0.4)"; colour.lineWidth = 0.9; colour.beginPath(); colour.arc(x + 0.4, y + 0.5, Math.max(rx, ry) * 1.1, 0, 2.4); colour.stroke();
      // It weeps with the airflow.
      if (roll() < 0.4) {
        const l = (0.05 + 0.16 * roll()) * long, f = colour.createLinearGradient(x, 0, x + l, 0);
        f.addColorStop(0, "rgba(62,34,18,0.5)"); f.addColorStop(1, "rgba(62,34,18,0)");
        colour.fillStyle = f; colour.fillRect(x, y - ry * 0.5, l, ry);
      }
    },
    hatch(z0, z1, a0, a1, way) {
      const c = 0.03, k = c * long / round((z0 + z1) / 2) * 0.9;
      const pts: [number, number][] = [[z0 + c, a0], [z1 - c, a0], [z1, a0 + k], [z1, a1 - k], [z1 - c, a1], [z0 + c, a1], [z0, a1 - k], [z0, a0 + k], [z0 + c, a0]];
      const px = pts.map(([z, a]) => at(z, a * way));
      trace(form, px, true); form.fillStyle = "rgb(150,150,40)"; form.fill();
      trace(colour, px, true); colour.fillStyle = roll() < 0.5 ? "rgba(236,222,190,0.14)" : "rgba(20,16,12,0.22)"; colour.fill();
      brush.line(pts, way);
      for (const [z, a] of [[z0 + 0.035, a0 + 0.05], [z1 - 0.035, a0 + 0.05], [z0 + 0.035, a1 - 0.05], [z1 - 0.035, a1 - 0.05]]) brush.rivet(z, a * way, 0.016);
    },
    lap(z, rivets) {
      if (rivets) { const n = Math.round(about(z) / 0.115); for (let k = 0; k < n; k++) brush.rivet(z - 0.055, (k / n * 2 - 1) * PI); }
      const x = hullU(z) * N, f = wear.createLinearGradient(x - 14, 0, x + 1, 0);
      f.addColorStop(0, "rgba(255,0,0,0)"); f.addColorStop(1, "rgba(255,0,0,0.5)");
      wear.globalCompositeOperation = "lighter"; wear.fillStyle = f; wear.fillRect(x - 14, 0, 15, HULL_ROWS);
      const d = wear.createLinearGradient(x, 0, x + 26, 0);
      d.addColorStop(0, "rgba(0,230,60,1)"); d.addColorStop(1, "rgba(0,0,0,1)");
      wear.fillStyle = d; wear.fillRect(x, 0, 26, HULL_ROWS);
      wear.globalCompositeOperation = "source-over";
    },
    weather(scratches, z0, z1) {
      const veil = wear.createLinearGradient(0, 0, 0, HULL_ROWS);
      for (const [y, v] of [[0, 60], [0.3, 0], [0.42, 34], [0.5, 52], [0.58, 34], [0.7, 0], [1, 60]]) veil.addColorStop(y, `rgba(0,${v},0,1)`);
      wear.globalCompositeOperation = "lighter"; wear.fillStyle = veil; wear.fillRect(0, 0, N, HULL_ROWS);
      for (let k = 0; k < scratches; k++) {
        const [x, y] = at(z0 + roll() * (z1 - z0), (roll() * 2 - 1) * PI), l = 8 + roll() * 60;
        wear.strokeStyle = `rgba(${120 + Math.floor(roll() * 135)},0,0,1)`; wear.lineWidth = 0.6 + roll() * 0.9;
        trace(wear, [[x, y], [x + l, y + (roll() - 0.5) * 10]]); wear.stroke();
      }
      wear.globalCompositeOperation = "source-over";
    },
    trail(z, a, length, wide, strong) {
      const [x, y] = at(z, a), l = length * long, h = wide * round(z), f = wear.createLinearGradient(x, 0, x + l, 0);
      f.addColorStop(0, `rgba(0,0,${strong},1)`); f.addColorStop(1, "rgba(0,0,0,1)");
      wear.globalCompositeOperation = "lighter"; wear.fillStyle = f; wear.fillRect(x, y - h / 2, l, h); wear.globalCompositeOperation = "source-over";
    },
  };
  return brush;
}

function paintSquares(s: Sheets, roll: () => number, tones: Tones): void {
  const { colour, form, wear } = s;
  const fill = (name: CellName, tone: string, shape: string, worn: string): { x: number; y: number; size: number } => {
    const q = square(name), other = tones[name];
    if (typeof other === "string") tone = other; else if (other) [tone, shape] = other;
    colour.fillStyle = tone; colour.fillRect(q.x, q.y, q.size, q.size);
    form.fillStyle = shape; form.fillRect(q.x, q.y, q.size, q.size);
    wear.fillStyle = worn; wear.fillRect(q.x, q.y, q.size, q.size);
    return q;
  };
  /** Draws on one square only. */
  const inside = (q: { x: number; y: number; size: number }, draw: () => void): void => {
    for (const g of [colour, form, wear]) { g.save(); g.beginPath(); g.rect(q.x, q.y, q.size, q.size); g.clip(); g.translate(q.x, q.y); }
    draw();
    for (const g of [colour, form, wear]) g.restore();
  };
  const scratch = (n: number, strength: number): void => {
    for (let k = 0; k < n; k++) {
      const x = roll() * 256, y = roll() * 256, a = roll() * 6.3, l = 6 + roll() * 40;
      wear.globalCompositeOperation = "lighter"; wear.strokeStyle = `rgba(${Math.floor(strength * (0.4 + 0.6 * roll()))},0,0,1)`; wear.lineWidth = 0.6 + roll();
      trace(wear, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]]); wear.stroke();
      wear.globalCompositeOperation = "source-over";
    }
  };
  // Cast bronze, hammered.
  inside(fill("bronze", "#6a5a46", "rgb(128,104,224)", "rgb(34,50,20)"), () => {
    for (let k = 0; k < 260; k++) {
      const x = roll() * 256, y = roll() * 256, r = 4 + roll() * 9, f = form.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, "rgba(96,118,225,0.5)"); f.addColorStop(1, "rgba(128,118,225,0)");
      form.fillStyle = f; form.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    scratch(60, 170);
  });
  inside(fill("steel", "#5a6064", "rgb(128,88,235)", "rgb(60,50,50)"), () => scratch(80, 200));
  // Oxblood leather, creased, darker in the folds.
  inside(fill("leather", "#5b2a20", "rgb(128,102,0)", "rgb(30,30,20)"), () => {
    for (let k = 0; k < 130; k++) {
      const x = roll() * 256, y = roll() * 256, l = 10 + roll() * 34, a = (roll() - 0.5) * 1.2 + 1.57;
      form.strokeStyle = "rgba(84,138,0,0.55)"; form.lineWidth = 1 + roll() * 1.6; trace(form, [[x, y], [x + Math.cos(a) * l * 0.5 + 3, y + Math.sin(a) * l * 0.5], [x + Math.cos(a) * l, y + Math.sin(a) * l]]); form.stroke();
      colour.strokeStyle = "rgba(24,10,8,0.3)"; colour.lineWidth = 1; colour.stroke(); trace(colour, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]]); colour.stroke();
    }
    scratch(50, 110);
  });
  // Horn: long dark fibres, polished by hands.
  inside(fill("horn", "#8b7557", "rgb(128,78,0)", "rgb(20,20,0)"), () => {
    for (let k = 0; k < 220; k++) {
      const y = roll() * 256, x = roll() * 256, l = 40 + roll() * 160;
      colour.strokeStyle = roll() < 0.5 ? "rgba(196,170,128,0.3)" : "rgba(46,30,18,0.42)"; colour.lineWidth = 0.8 + roll() * 1.6; trace(colour, [[x, y], [x + l, y + (roll() - 0.5) * 6]]); colour.stroke();
      form.strokeStyle = "rgba(108,110,0,0.4)"; form.lineWidth = 1; trace(form, [[x, y], [x + l, y]]); form.stroke();
    }
    for (let k = 0; k < 7; k++) { const x = 18 + k * 36; colour.fillStyle = "rgba(60,42,26,0.45)"; colour.fillRect(x, 0, 5, 256); form.fillStyle = "rgba(165,120,0,0.8)"; form.fillRect(x, 0, 5, 256); }
  });
  inside(fill("rod", "#c9c5ba", "rgb(128,42,252)", "rgb(0,10,20)"), () => scratch(30, 60));
  // Coat cloth.
  inside(fill("canvas", "#8a7857", "rgb(128,228,0)", "rgb(0,70,30)"), () => {
    for (let k = 0; k < 60; k++) { const x = roll() * 256; form.strokeStyle = "rgba(90,228,0,0.4)"; form.lineWidth = 3 + roll() * 5; trace(form, [[x, roll() * 256], [x + (roll() - 0.5) * 60, roll() * 256]]); form.stroke(); }
  });
  fill("dark", "#17130f", "rgb(128,200,0)", "rgb(0,30,0)");
  fill("enamel", "#4d7a80", "rgb(128,150,0)", "rgb(40,40,20)");
}

function* finish(s: Sheets, share: number, smooth: number): Generator<void, Painted> {
  const size = N * share, c = s.colour.getImageData(0, 0, size, size).data;
  yield;
  const form = s.form.getImageData(0, 0, size, size).data;
  yield;
  const wear = s.wear.getImageData(0, 0, size, size).data;
  yield;
  const cloud = noiseTile(4, 32, 0.65, 15), grit = noiseTile(16, 128, 0.85, 16);
  yield;
  const height = new Float32Array(size * size), out = new Uint8Array(size * size * 4), M = TILE - 1, step = 1 / share;
  const wides = new Float32Array(size), runs = new Float32Array(size);
  for (let y = 0, i = 0; y < size; y++) {
    if (y % 64 === 63) yield;
    const Y = y * step, row = (Y & M) * TILE;
    // Broad stains, and lines drawn out by the wind.
    if (y % 2 === 0) stretch(cloud, wides, Y / 2 + 31, 9, step / 4);
    stretch(grit, runs, Y, 0, step / 16);
    for (let x = 0; x < size; x++, i++) {
      const k = i * 4, X = (x * step) & M;
      const n = cloud[row + X], g = grit[row + X], wide = wides[x], run = runs[x];
      let r = c[k], e = c[k + 1], b = c[k + 2], metal = form[k + 2] / 255, rough = form[k + 1] / 255;
      const grime = 0.78 + 0.3 * wide + 0.12 * (g - 0.5) + 0.1 * (run - 0.5);
      r *= grime; e *= grime; b *= grime;
      let up = form[k] / 255 + (g - 0.5) * 0.03;
      // Paint chips where it is worn and the noise agrees; bare bronze shows, brighter at the rim.
      let bare = wear[k] / 255 * 0.9 + (g - 0.5) * 0.62 + (n - 0.5) * 0.34;
      bare = bare < 0.5 ? 0 : bare > 0.66 ? 1 : (bare - 0.5) / 0.16;
      if (bare > 0) {
        const l = 0.8 + 0.5 * g, old = metal > 0.7;
        r += ((old ? 206 : 138) * l - r) * bare; e += ((old ? 198 : 120) * l - e) * bare; b += ((old ? 184 : 96) * l - b) * bare;
        metal += (0.94 - metal) * bare; rough += (0.27 - rough) * bare;
        up -= bare * 0.035 * (1 - metal);
      }
      const soot = Math.min(1, wear[k + 2] / 255 * (0.45 + 0.9 * run));
      r *= 1 - 0.7 * soot; e *= 1 - 0.72 * soot; b *= 1 - 0.74 * soot;
      rough += (0.75 - rough) * soot * 0.6; metal *= 1 - 0.6 * soot;
      const dust = Math.min(1, wear[k + 1] / 255 * (0.2 + 1.35 * run * (0.4 + n)));
      r += (176 - r) * dust * 0.55; e += (146 - e) * dust * 0.55; b += (106 - b) * dust * 0.55;
      rough += (0.94 - rough) * dust * 0.8; metal *= 1 - 0.85 * dust;
      const pale = (0.3 * r + 0.59 * e + 0.11 * b) * 0.22;
      r = r * 0.78 + pale; e = e * 0.78 + pale; b = b * 0.78 + pale;
      c[k] = deep(r); c[k + 1] = deep(e); c[k + 2] = deep(b);
      // The fourth channel is grain: where edges wear first and sand holds on.
      const grain = 0.5 + 0.62 * (g - 0.5) + 0.55 * (n - 0.5);
      c[k + 3] = grain < 0.01 ? 2 : grain > 1 ? 255 : 255 * grain;
      height[i] = up;
      // Streaks of wiping and wind break up every highlight.
      rough += (n - 0.5) * 0.16 + (g - 0.5) * 0.06 + (run - 0.5) * 0.14;
      out[k + 2] = 255 * (rough < 0.13 ? 0.13 : rough > 1 ? 1 : rough); out[k + 3] = 255 * metal;
    }
  }
  yield;
  return yield* textures(size, c, height, out, 3.2 * share, smooth);
}
