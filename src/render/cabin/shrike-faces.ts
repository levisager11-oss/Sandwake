// What is painted for the Shrike's cabin: black faces with marks of bone, and plates that have been hit before.
import { dice, trace, type Sheets } from "../craft/paint";
import { SHEET_SIZE } from "../craft/cells";
import type { Cell } from "../craft/solid";
import { band, blank, degrees, FIGURES, sign, type Dress } from "./faces";
import { scale } from "./kit";
import type { Rect } from "./parts";

export const PIECE: Record<"speed" | "high" | "strain" | "storm" | "way" | "kills" | "scars" | "plain" | "hot" | "bone", Rect> = {
  speed: { x: 0, y: 0, w: 288, h: 288 }, high: { x: 288, y: 0, w: 288, h: 288 }, strain: { x: 576, y: 0, w: 224, h: 224 }, storm: { x: 800, y: 0, w: 224, h: 224 },
  way: { x: 576, y: 224, w: 448, h: 64 }, kills: { x: 0, y: 288, w: 320, h: 224 }, scars: { x: 320, y: 288, w: 320, h: 224 }, plain: { x: 640, y: 288, w: 256, h: 224 }, hot: { x: 896, y: 288, w: 128, h: 112 }, bone: { x: 896, y: 400, w: 128, h: 112 },
};
const cell = ({ x, y, w, h }: Rect): Cell => ({ u: x / SHEET_SIZE, v: y / SHEET_SIZE, w: w / SHEET_SIZE, h: h / SHEET_SIZE, metres: 0.3 });
/** Iron that glows, for the claws of the sight; and clean bone, for hands. */
export const HOT = cell(PIECE.hot), BONE = cell(PIECE.bone);

const a = degrees;
/** Kilometres an hour. */
export const kmh = scale([0, a(-128)], [500, a(128)]);
/** Metres above the sand: the closer to it, the finer. */
export const metres = scale([0, a(-128)], [10, a(-88)], [30, a(-48)], [100, a(-4)], [300, a(40)], [1000, a(88)], [2500, a(128)]);
export const tired = scale([0, a(-116)], [1, a(116)]);
/** Metres before the storm: the last thousand has half of the scale. */
export const near = scale([0, a(-116)], [300, a(-62)], [1000, a(4)], [2000, a(54)], [5000, a(116)]);
/** Where along its slot (-1 to 1) the thorn stands for an angle to the haven: a few degrees matter, half a turn does not. */
export const slot = scale([-Math.PI, -1], [-1.2, -0.78], [-0.35, -0.42], [0, 0], [0.35, 0.42], [1.2, 0.78], [Math.PI, 1]);

const BLACK: Dress = { ground: "#15110e", ink: "#eadfc6", form: "rgb(128,150,0)", size: 0.36, mark: 0.2 }, RED = "#d2371a";
export function* draw(s: Sheets): Generator<void> {
  const { colour } = s, roll = dice(404);
  const tick = (q: Rect, at: number, from: number, to: number, wide: number, ink = BLACK.ink): void => band(s, q, at - wide / 2, at + wide / 2, (from + to) / 2, to - from, ink);
  const figure = (q: Rect, at: number, r: number, size: number, text: string): void => {
    const px = size * q.w / 2;
    colour.font = `${px.toFixed(1)}px ${FIGURES}`; colour.textAlign = "center"; colour.textBaseline = "middle"; colour.fillStyle = colour.strokeStyle = BLACK.ink; colour.lineWidth = px * 0.045;
    const x = q.x + q.w / 2 * (1 + Math.sin(at) * r), y = q.y + q.h / 2 * (1 - Math.cos(at) * r) + px * 0.04;
    colour.fillText(text, x, y); colour.strokeText(text, x, y);
  };
  /** A thin red line round the scale, broad where it gets dangerous; and bold marks standing on it. */
  const dial = (q: Rect, at: (v: number) => number, ends: readonly [number, number], bad: readonly [number, number], long: readonly number[], short: readonly number[], texts: Record<number, string>, size = 0.36): void => {
    blank(s, q, BLACK);
    band(s, q, at(ends[0]), at(ends[1]), 0.945, 0.022, RED); band(s, q, at(bad[0]), at(bad[1]), 0.86, 0.19, RED);
    for (const v of short) tick(q, at(v), 0.8, 0.925, 0.045);
    for (const v of long) tick(q, at(v), 0.7, 0.925, 0.075);
    for (const [v, text] of Object.entries(texts)) figure(q, at(+v), 0.5, size, text);
  };
  dial(PIECE.speed, kmh, [0, 500], [430, 500], [0, 100, 200, 300, 400, 500], [50, 150, 250, 350, 450], { 100: "1", 200: "2", 300: "3", 400: "4" }, 0.42);
  let q = PIECE.speed;
  sign(colour, "wind", q.x + q.w / 2, q.y + q.h * 0.72, 44, BLACK.ink); figure(q, Math.PI, 0.72, 0.13, "×100 km/h");
  q = PIECE.high;
  dial(q, metres, [0, 2500], [0, 10], [0, 10, 30, 100, 300, 1000], [5, 20, 60, 200, 600, 2500], { 10: "10", 100: "100", 1000: "1k" }, 0.35);
  sign(colour, "dune", q.x + q.w / 2, q.y + q.h * 0.72, 44, BLACK.ink); figure(q, Math.PI, 0.72, 0.13, "m");
  yield;
  q = PIECE.strain;
  dial(q, tired, [0, 1], [0.72, 1], [0, 0.25, 0.5, 0.72, 1], [0.125, 0.375, 0.61], {});
  sign(colour, "wing", q.x + q.w / 2, q.y + q.h * 0.7, 74, BLACK.ink);
  q = PIECE.storm;
  dial(q, near, [0, 5000], [0, 1000], [0, 300, 1000, 2000, 5000], [600, 1500, 3000], { 1000: "1", 2000: "2", 5000: "5" }, 0.42);
  sign(colour, "storm", q.x + q.w / 2, q.y + q.h * 0.72, 46, BLACK.ink); figure(q, Math.PI, 0.8, 0.15, "km");
  // The way: a gate in the middle, into which a thorn has to be brought.
  const w = PIECE.way, X = (v: number): number => w.x + w.w * (0.5 + 0.46 * v);
  blank(s, w, BLACK); colour.fillStyle = BLACK.ground; colour.fillRect(w.x, w.y, w.w, w.h);
  colour.fillStyle = RED; colour.fillRect(X(-1), w.y + w.h - 9, X(1) - X(-1), 3.5);
  colour.fillStyle = BLACK.ink;
  for (const [v, h] of [[-1.5708, 22], [-0.7854, 22], [-0.35, 15], [0.35, 15], [0.7854, 22], [1.5708, 22]] as const) colour.fillRect(X(slot(v)) - 2.5, w.y + w.h - 9 - h, 5, h);
  colour.strokeStyle = RED; colour.lineWidth = 6; colour.lineJoin = "miter"; trace(colour, [[X(0) - 25, w.y + w.h - 8], [X(0) - 25, w.y + 9], [X(0) + 25, w.y + 9], [X(0) + 25, w.y + w.h - 8]]); colour.stroke(); trace(colour, [[X(0) - 34, w.y + 9], [X(0) + 34, w.y + 9]]); colour.stroke(); colour.lineJoin = "round";
  yield;
  black(s, PIECE.kills, roll, 40); black(s, PIECE.scars, roll, 40); black(s, PIECE.plain, roll, 46);
  tally(s, PIECE.kills, roll);
  // Three claws have gone across this one.
  const { form, wear } = s, c = PIECE.scars;
  for (let k = 0; k < 3; k++) {
    const line = Array.from({ length: 9 }, (_, i): [number, number] => [c.x + 132 + k * 27 + i * 14.5 + 4 * Math.sin(i + k), c.y + 214 - i * (17 + 2 * k) + 4 * Math.sin(i * 1.7 + k)]);
    gouge(s, line, 5.5 - k);
  }
  for (const [h, ink, shape] of [[PIECE.hot, "#ff8f30", "rgb(128,190,0)"], [PIECE.bone, "#efe4ca", "rgb(128,140,0)"]] as const) {
    colour.fillStyle = ink; colour.fillRect(h.x, h.y, h.w, h.h); form.fillStyle = shape; form.fillRect(h.x, h.y, h.w, h.h); wear.fillStyle = "#000"; wear.fillRect(h.x, h.y, h.w, h.h);
  }
}

/** Black lacquer over steel, rubbed towards the slit (above), sooty away from it, with old scratches. */
function black({ colour, form, wear }: Sheets, q: Rect, roll: () => number, scratches: number): void {
  colour.fillStyle = "#26211d"; colour.fillRect(q.x, q.y, q.w, q.h);
  form.fillStyle = "rgb(128,112,200)"; form.fillRect(q.x, q.y, q.w, q.h);
  const soot = wear.createLinearGradient(0, q.y, 0, q.y + q.h);
  soot.addColorStop(0, "rgb(96,14,20)"); soot.addColorStop(0.3, "rgb(44,20,90)"); soot.addColorStop(1, "rgb(26,20,190)");
  wear.fillStyle = soot; wear.fillRect(q.x, q.y, q.w, q.h);
  wear.globalCompositeOperation = "lighter";
  for (let k = 0; k < scratches; k++) {
    // Most of them run the way an arm or a strap moves past.
    const x = q.x + roll() * q.w, y = q.y + roll() * q.h, l = (8 + 60 * roll() ** 2) * (roll() < 0.5 ? 1 : 0.5), b = (roll() - 0.5) * 0.9 + (roll() < 0.2 ? 1.3 : 0.2);
    wear.strokeStyle = `rgba(${90 + Math.floor(165 * roll())},0,0,1)`; wear.lineWidth = 0.7 + 1.1 * roll() ** 2; trace(wear, [[x, y], [x + Math.cos(b) * l * 0.5, y + Math.sin(b) * l * 0.5 + 2 * roll()], [x + Math.cos(b) * l, y + Math.sin(b) * l]]); wear.stroke();
  }
  wear.globalCompositeOperation = "source-over";
}
/** Cut down to the bare metal, with a lip thrown up beside it. */
function gouge({ colour, form, wear }: Sheets, line: readonly [number, number][], wide: number): void {
  form.strokeStyle = "rgb(170,90,235)"; form.lineWidth = wide * 1.9; trace(form, line); form.stroke();
  form.strokeStyle = "rgb(40,70,250)"; form.lineWidth = wide; trace(form, line); form.stroke();
  colour.strokeStyle = "#b9b2a4"; colour.lineWidth = wide * 1.1; trace(colour, line); colour.stroke();
  wear.strokeStyle = "#000"; wear.lineWidth = wide * 1.4; trace(wear, line); wear.stroke();
}
/** Every kill is a thorn scratched into the plate; four and one across. */
function tally(s: Sheets, q: Rect, roll: () => number): void {
  for (let k = 0; k < 13; k++) {
    const group = Math.floor(k / 5), n = k % 5, x = q.x + 28 + group * 76 + n * 14, y = q.y + 126 + 6 * roll(), lean = 3 + 4 * roll();
    if (n < 4) gouge(s, [[x, y], [x + lean * 0.5, y - 22], [x + lean, y - 44 - 7 * roll()]], 3);
    else gouge(s, [[x - 64, y - 10], [x - 30, y - 24], [x - 2, y - 42]], 2.7);
  }
}
