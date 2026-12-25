// What is painted in the Lammer's cabin: large faces of old ivory, and what it is made of: grey planks, a rail worn
// smooth, laid rope, a curtain of patches.
import { SHEET_SIZE } from "../craft/cells";
import { dice, type Pen, type Sheets } from "../craft/paint";
import type { Cell } from "../craft/solid";
import { age, band, blank, degrees, LETTERS, marks, sign, word, type Dress } from "./faces";
import { stormGlass } from "./heron";
import { scale } from "./kit";
import type { Rect } from "./parts";

export const FACE: Record<"gauge" | "speed" | "column" | "storm" | "way", Rect> = {
  gauge: { x: 0, y: 0, w: 384, h: 384 }, speed: { x: 56, y: 56, w: 272, h: 272 }, column: { x: 384, y: 0, w: 112, h: 512 },
  storm: { x: 496, y: 0, w: 112, h: 224 }, way: { x: 496, y: 224, w: 160, h: 160 },
};
const RAIL: Rect = { x: 0, y: 384, w: 384, h: 96 }, ROPE: Rect = { x: 0, y: 480, w: 384, h: 32 }, SAND: Rect = { x: 496, y: 424, w: 80, h: 88 }, PLANK: Rect = { x: 656, y: 0, w: 368, h: 256 }, CLOTH: Rect = { x: 656, y: 256, w: 240, h: 256 }, BONE: Rect = { x: 608, y: 0, w: 48, h: 224 }, WINE: Rect = { x: 496, y: 384, w: 80, h: 40 }, FRUIT: Rect = { x: 576, y: 384, w: 80, h: 40 };
const cell = (q: Rect, metres: number): Cell => ({ u: q.x / SHEET_SIZE, v: q.y / SHEET_SIZE, w: q.w / SHEET_SIZE, h: q.h / SHEET_SIZE, metres });
export const OWN = { rail: cell(RAIL, 0.6), rope: cell(ROPE, 0.55), sand: cell(SAND, 0.11), plank: cell(PLANK, 0.5), cloth: cell(CLOTH, 0.7), bone: cell(BONE, 0.5), wine: cell(WINE, 0.3), fruit: cell(FRUIT, 0.3) };

/** Kilometres an hour. Below the red it no longer flies. */
export const kmh = scale([0, degrees(-135)], [300, degrees(135)]);
/** Metres above the sand as a share of the column: the closer to it, the finer. */
export const metres = scale([0, 0.03], [10, 0.19], [30, 0.35], [100, 0.55], [300, 0.74], [1000, 0.9], [2500, 0.98]);
export const tired = scale([0, degrees(-108)], [1, degrees(108)]);

const IVORY: Dress = { ground: "#dccba4", ink: "#2a1a10", form: "rgb(128,118,0)", size: 0.28, mark: 0.16, inner: 0.56, font: LETTERS };
const EMBER = "#8c2a16", OCHRE = "#a67a3e", CALM = "#6b6a56";
const box = (g: Pen, q: Rect, style: string): void => { g.fillStyle = style; g.fillRect(q.x, q.y, q.w, q.h); };
const line = (g: Pen, x0: number, y0: number, x1: number, y1: number): void => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };

export function* draw(s: Sheets): Generator<void> {
  const { colour, form, wear } = s, roll = dice(1931);
  // Round the speed lies the strain: a broad band, red from where it gets dangerous.
  const o = FACE.gauge;
  blank(s, o, { ...IVORY, ground: "#4a3826", form: "rgb(128,120,60)" });
  for (const [a, b, tone] of [[0, 0.45, CALM], [0.45, 0.72, OCHRE], [0.72, 1, EMBER]] as const) band(s, o, tired(a), tired(b), 0.89, 0.19, tone);
  for (let k = 0; k <= 10; k++) band(s, o, tired(k / 10) - 0.009, tired(k / 10) + 0.009, k % 5 ? 0.94 : 0.89, k % 5 ? 0.09 : 0.19, IVORY.ink);
  { const a = tired(0.25), r = o.w * 0.443; sign(colour, "wing", o.x + o.w / 2 + Math.sin(a) * r, o.y + o.h / 2 - Math.cos(a) * r, 35, IVORY.ground); }
  age(s, o, roll, 2);
  const q = FACE.speed;
  colour.save(); colour.beginPath(); colour.arc(q.x + q.w / 2, q.y + q.h / 2, q.w / 2, 0, 7); colour.clip();
  blank(s, q, IVORY); band(s, q, kmh(0), kmh(58), 0.9, 0.07, EMBER);
  marks(s, q, { ...IVORY, mark: 0.12 }, { long: [], short: Array.from({ length: 31 }, (_, i) => i * 10), at: kmh, text: String });
  marks(s, q, { ...IVORY, size: 0.335, inner: 0.51 }, { long: [0, 100, 200, 300], short: [50, 150, 250], at: kmh, text: String });
  word(s, q, "km/h", -0.63, 0.2, IVORY.ink); age(s, q, roll, 1.4);
  colour.restore();
  yield;
  // The column: numbers stand on their lines, as on an old weather glass.
  const c = FACE.column, up = (m: number): number => c.y + c.h * (1 - metres(m));
  box(colour, c, IVORY.ground); box(form, c, IVORY.form);
  colour.fillStyle = EMBER; colour.fillRect(c.x + 42, up(10), 10, up(0) - up(10));
  colour.fillStyle = "rgba(60,38,18,0.28)"; colour.fillRect(c.x + 4, c.y, 36, c.h);
  colour.strokeStyle = colour.fillStyle = IVORY.ink; colour.textAlign = "right"; colour.textBaseline = "alphabetic"; colour.lineCap = "butt"; colour.font = `39px ${LETTERS}`;
  for (const m of [2, 4, 6, 8, 15, 20, 25, 40, 50, 60, 70, 80, 90, 150, 200, 250, 400, 500, 600, 700, 800, 900, 1500, 2000]) { colour.lineWidth = 2.2; line(colour, c.x + 40, up(m), c.x + (m === 20 || m === 50 || m === 200 ? 58 : 49), up(m)); }
  for (const m of [0, 10, 30, 100, 300, 1000]) { colour.lineWidth = 4.5; line(colour, c.x + 40, up(m), c.x + 109, up(m)); colour.fillText(m === 1000 ? "1k" : String(m), c.x + 109, up(m) - 5); }
  // Behind the storm glass: how many kilometres are left.
  const g = FACE.storm, at = (m: number): number => g.y + g.h * (0.96 - 0.92 * stormGlass(m));
  box(colour, g, IVORY.ground); box(form, g, IVORY.form);
  colour.fillStyle = "rgba(60,38,18,0.34)"; colour.fillRect(g.x + 32, g.y, 48, g.h);
  colour.fillStyle = EMBER; for (const x of [0, g.w - 20]) colour.fillRect(g.x + x, at(0), 20, at(300) - at(0));
  colour.fillStyle = IVORY.ink; colour.textAlign = "center"; colour.textBaseline = "middle"; colour.font = `39px ${LETTERS}`; colour.lineWidth = 4;
  for (const [m, text] of [[2500, "2"], [1000, "1"], [300, ""]] as const) for (const x of [0, 81]) { line(colour, g.x + x, at(m), g.x + x + 31, at(m)); if (text) colour.fillText(text, g.x + (x ? 98 : 14), at(m) - 21); }
  yield;
  // The card in the bowl: a rose of sixteen, dark as deep water.
  const w = FACE.way, SEA: Dress = { ...IVORY, ground: "#1f2b30", ink: "#e0cfa8", form: "rgb(128,105,10)" }, all = (n: number, off = 0): number[] => Array.from({ length: n }, (_, i) => (i + off) * 360 / n);
  blank(s, w, SEA);
  marks(s, w, { ...SEA, mark: 0.12, rim: 0.95 }, { long: all(8), short: all(8, 0.5), at: degrees, text: () => "" });
  for (const a of all(4, 0.5)) { const r = degrees(a), x = w.x + w.w / 2, y = w.y + w.h / 2; colour.fillStyle = "rgba(224,207,168,0.35)"; colour.beginPath(); colour.moveTo(x + Math.sin(r) * 48, y - Math.cos(r) * 48); colour.lineTo(x + Math.cos(r) * 9, y + Math.sin(r) * 9); colour.lineTo(x - Math.cos(r) * 9, y - Math.sin(r) * 9); colour.fill(); }
  box(colour, WINE, "#8a1509"); box(form, WINE, "rgb(128,34,0)"); box(colour, FRUIT, "#8e5a33"); box(form, FRUIT, "rgb(128,135,0)");
  yield;
  box(colour, BONE, "#e6dab8"); box(form, BONE, "rgb(128,90,0)");
  box(colour, SAND, "#97703f"); box(form, SAND, "rgb(128,235,0)");
  for (let k = 0; k < 900; k++) { colour.fillStyle = roll() < 0.5 ? "rgba(96,58,24,0.5)" : "rgba(226,186,120,0.5)"; colour.fillRect(SAND.x + roll() * SAND.w, SAND.y + roll() * SAND.h, 1, 1.2); }
  timber(s, PLANK, "#6d543a", "rgb(128,165,0)", roll, 420, true);
  timber(s, RAIL, "#654628", "rgb(128,108,0)", roll, 150, false);
  yield;
  // Three strands, laid to the right; thirty of them fit without a seam.
  box(colour, ROPE, "#b59a6a"); box(form, ROPE, "rgb(170,225,0)"); box(wear, ROPE, "rgb(0,40,10)");
  const step = ROPE.w / 30;
  for (const g of [colour, form]) { g.save(); g.beginPath(); g.rect(ROPE.x, ROPE.y, ROPE.w, ROPE.h); g.clip(); }
  for (let k = -4; k < 31; k++) {
    const x = ROPE.x + k * step;
    form.strokeStyle = "rgb(40,235,0)"; form.lineWidth = 4.4; line(form, x, ROPE.y + 32, x + 3 * step, ROPE.y);
    colour.strokeStyle = "rgba(58,38,18,0.75)"; colour.lineWidth = 3; line(colour, x, ROPE.y + 32, x + 3 * step, ROPE.y);
    colour.strokeStyle = "rgba(236,216,172,0.4)"; colour.lineWidth = 2.4; line(colour, x + step * 0.5, ROPE.y + 32, x + 3.5 * step, ROPE.y);
  }
  for (const g of [colour, form]) g.restore();
  patches(s, roll);
}

/** Boards: grain along x; `rough` ones have knots and cracks, and are grey where the sun has been. */
function timber(s: Sheets, q: Rect, tone: string, shape: string, roll: () => number, many: number, rough: boolean): void {
  const { colour, form, wear } = s;
  box(colour, q, tone); box(form, q, shape); box(wear, q, rough ? "rgb(30,40,20)" : "rgb(0,0,10)");
  for (const g of [colour, form]) { g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); }
  for (let k = 0; k < many; k++) {
    const x = q.x + (roll() * 1.3 - 0.3) * q.w, y = q.y + roll() * q.h, l = (0.15 + 0.6 * roll()) * q.w, lift = (roll() - 0.5) * 7, dark = roll() < 0.55;
    colour.strokeStyle = dark ? `rgba(36,22,12,${0.12 + 0.3 * roll()})` : `rgba(206,176,130,${0.08 + 0.2 * roll()})`; colour.lineWidth = 0.7 + roll() * 1.8;
    colour.beginPath(); colour.moveTo(x, y); colour.quadraticCurveTo(x + l / 2, y + lift, x + l, y + lift * 0.3); colour.stroke();
    if (dark && rough) { form.strokeStyle = "rgba(92,190,0,0.4)"; form.lineWidth = 1.2; form.beginPath(); form.moveTo(x, y); form.quadraticCurveTo(x + l / 2, y + lift, x + l, y + lift * 0.3); form.stroke(); }
  }
  if (rough) for (let k = 0; k < 6; k++) {
    const x = q.x + roll() * q.w, y = q.y + (k + 0.5) / 6 * q.h, r = 4 + roll() * 5;
    for (let i = 4; i > 0; i--) { colour.strokeStyle = "rgba(34,20,10,0.4)"; colour.lineWidth = 1.5; colour.beginPath(); colour.ellipse(x, y, r * i * 0.62, r * i * 0.3, 0.06, 0, 7); colour.stroke(); }
    colour.strokeStyle = "rgba(20,12,6,0.8)"; form.strokeStyle = "rgb(40,220,0)"; const from = q.x + roll() * q.w * 0.6, h = y + 14, l = 60 + roll() * 120;
    for (const g of [colour, form]) { g.lineWidth = 1.6; g.beginPath(); g.moveTo(from, h); g.lineTo(from + l * 0.4, h + 1.5); g.lineTo(from + l, h - 1); g.stroke(); }
  }
  for (const g of [colour, form]) g.restore();
}

/** The curtain: washed-out blue, mended with whatever was there. */
function patches(s: Sheets, roll: () => number): void {
  const { colour, form, wear } = s, q = CLOTH;
  box(colour, q, "#6f8389"); box(form, q, "rgb(128,232,0)"); box(wear, q, "rgb(0,50,20)");
  for (let k = 0; k < 90; k++) { const x = q.x + roll() * q.w; colour.fillStyle = roll() < 0.5 ? "rgba(40,52,58,0.1)" : "rgba(214,214,196,0.1)"; colour.fillRect(x, q.y, 1 + roll() * 3, q.h); }
  for (const [x, y, w, h, tone] of [[18, 20, 74, 60, "#a08660"], [140, 64, 66, 84, "#bdb08e"], [44, 128, 62, 52, "#80503c"], [150, 186, 70, 46, "#8f7852"], [96, 196, 40, 44, "#d2c6a8"]] as const) {
    colour.fillStyle = tone; colour.fillRect(q.x + x, q.y + y, w, h); form.fillStyle = "rgb(150,235,0)"; form.fillRect(q.x + x, q.y + y, w, h);
    colour.strokeStyle = "rgba(240,228,196,0.85)"; colour.lineWidth = 1.7; colour.setLineDash([6, 5]); colour.strokeRect(q.x + x + 4, q.y + y + 4, w - 8, h - 8); colour.setLineDash([]);
  }
  colour.fillStyle = "rgba(200,170,110,0.8)"; for (const y of [6, 244]) colour.fillRect(q.x, q.y + y, q.w, 5);
}
