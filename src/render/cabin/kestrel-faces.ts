// What the Kestrel's instruments say: a falcon's spread tail with the speed on it, the ring through which one looks down with the way
// round it, a flat quill with the height, an eye of glass. And the weave of the basket one sits in.
import { SHEET_SIZE } from "../craft/cells";
import { dice, trace, type Sheets } from "../craft/paint";
import type { Cell } from "../craft/solid";
import { FIGURES, LETTERS, sign } from "./faces";
import { scale } from "./kit";
import type { Rect } from "./parts";

export const FACE = {
  // (Only its upper half is seen: below it lies the weave.)
  fan: { x: 0, y: 0, w: 416, h: 416 }, weave: { x: 0, y: 212, w: 416, h: 300 },
  // (And in the middle of the ring, where there is nothing, the eye.)
  ring: { x: 416, y: 0, w: 352, h: 352 }, eye: { x: 498, y: 82, w: 188, h: 188 },
  quill: { x: 772, y: 0, w: 112, h: 480 }, plait: { x: 888, y: 0, w: 136, h: 220 }, tag: { x: 888, y: 224, w: 136, h: 62 },
  amber: { x: 888, y: 290, w: 66, h: 60 }, red: { x: 958, y: 290, w: 66, h: 60 }, white: { x: 888, y: 354, w: 66, h: 40 }, gilt: { x: 958, y: 354, w: 66, h: 40 }, ink: { x: 888, y: 398, w: 66, h: 40 }, wool: { x: 958, y: 398, w: 66, h: 80 },
} satisfies Record<string, Rect>;
const cell = (q: Rect, metres: number): Cell => ({ u: (q.x + 2) / SHEET_SIZE, v: (q.y + 2) / SHEET_SIZE, w: (q.w - 4) / SHEET_SIZE, h: (q.h - 4) / SHEET_SIZE, metres });
export const OWN = { amber: cell(FACE.amber, 0.05), red: cell(FACE.red, 0.05), white: cell(FACE.white, 0.05), gilt: cell(FACE.gilt, 0.05), ink: cell(FACE.ink, 0.05), wool: cell(FACE.wool, 0.1), plait: cell(FACE.plait, 0.2) };

/** The tail: half its angle (radians), its size (m), how many feathers, and where its painted part begins. */
export const FAN = { open: 1.1, r: 0.132, vanes: 11, from: 0.24 } as const;
/** Kilometres an hour to an angle. */
export const kmh = scale([0, -0.98], [100, -0.62], [200, -0.24], [300, 0.16], [400, 0.55], [500, 0.95]);
/** Metres above the sand to a share of the quill: close to the ground every step counts, for there it is let down. */
export const metres = scale([0, 0.03], [3, 0.14], [10, 0.29], [30, 0.45], [100, 0.61], [300, 0.75], [1000, 0.88], [2500, 0.98]);
/** The storm before the eye: how far its lid stands open (radians up from straight ahead). */
export const lid = scale([0, -0.85], [300, -0.2], [1000, 0.32], [2000, 0.68], [5000, 1.12]);
/** The ring: the painted band from here (share of its radius) to its rim. */
export const RING = { inner: 0.8 } as const;

const IVORY = "#eadfc2", INK = "#1f1a18", EMBER = "#c23a18", SLATE = "#28303a";

export function* draw(s: Sheets): Generator<void> {
  const { colour, form } = s, roll = dice(271);
  yield* tail(s, roll);
  // The band of the ring: slate, engraved; a mark for every thirty degrees, and at the top the haven's gate.
  const q = FACE.ring, cx = q.x + q.w / 2, cy = q.y + q.h / 2, R = q.w / 2;
  colour.fillStyle = SLATE; colour.fillRect(q.x, q.y, q.w, q.h); form.fillStyle = "rgb(128,98,60)"; form.fillRect(q.x, q.y, q.w, q.h);
  for (let k = 0; k < 72; k++) {
    const a = k / 72 * 2 * Math.PI, big = k % 18 === 0, mid = k % 6 === 0, from = big ? 0.82 : mid ? 0.86 : 0.915, [x, y] = [Math.sin(a), -Math.cos(a)];
    if (k === 0) continue;
    for (const [g, ink] of [[colour, big ? "#e8c46c" : IVORY], [form, "rgb(96,120,40)"]] as const) { g.strokeStyle = ink; g.lineCap = "butt"; g.lineWidth = big ? 5 : mid ? 3.4 : 1.6; g.beginPath(); g.moveTo(cx + x * R * from, cy + y * R * from); g.lineTo(cx + x * R * 0.965, cy + y * R * 0.965); g.stroke(); g.lineCap = "round"; }
  }
  sign(colour, "gate", cx, cy - R * 0.9, 22, "#e8c46c");
  yield;
  eye(s, roll); yield;
  quill(s, roll); yield;
  weave(s, roll); yield;
  // The rim's plait: three strands that go over and under each other.
  const p = FACE.plait;
  colour.fillStyle = "#4a3420"; colour.fillRect(p.x, p.y, p.w, p.h); form.fillStyle = "rgb(84,190,0)"; form.fillRect(p.x, p.y, p.w, p.h);
  colour.save(); form.save(); for (const g of [colour, form]) { g.beginPath(); g.rect(p.x, p.y, p.w, p.h); g.clip(); }
  for (let k = -2; k < 13; k++) for (const way of [1, -1]) {
    const x = p.x + p.w * (k + (way > 0 ? 0 : 0.5)) / 9, w = p.w / 9.6;
    for (const [g, style, wide] of [[form, "rgb(168,140,0)", w * 0.92], [form, "rgb(196,120,0)", w * 0.4], [colour, strand(roll()), w * 0.92], [colour, "rgba(232,204,150,0.28)", w * 0.3]] as const) {
      g.strokeStyle = style; g.lineWidth = wide; g.lineCap = "butt";
      for (let j = 0; j < 4; j++) { const y = p.y + p.h * (j + (way > 0 ? 0 : 0.5)) / 4; g.beginPath(); g.moveTo(x - way * w, y - p.h / 13); g.bezierCurveTo(x, y, x, y, x + way * w, y + p.h / 13); g.stroke(); }
    }
  }
  colour.restore(); form.restore();
  // The maker's tag, burnt into horn.
  const t = FACE.tag;
  colour.fillStyle = "#c4a873"; colour.fillRect(t.x, t.y, t.w, t.h); form.fillStyle = "rgb(128,96,0)"; form.fillRect(t.x, t.y, t.w, t.h);
  for (let k = 0; k < 14; k++) { colour.strokeStyle = "rgba(92,60,28,0.18)"; colour.lineWidth = 1 + roll(); colour.beginPath(); const y = t.y + t.h * roll(); colour.moveTo(t.x, y); colour.lineTo(t.x + t.w, y + 4 * (roll() - 0.5)); colour.stroke(); }
  for (const [g, ink] of [[colour, "#2a170c"], [form, "rgb(74,190,0)"]] as const) { g.fillStyle = ink; g.font = `25px ${LETTERS}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("KESTREL", t.x + t.w / 2, t.y + t.h / 2 + 2); }
  // Plain colours of its own.
  for (const [k, tone, shape] of [["red", "#b9290f", "rgb(128,60,0)"], ["white", "#fff4d6", "rgb(128,120,0)"], ["gilt", "#eab04a", "rgb(128,80,90)"], ["ink", "#141214", "rgb(128,110,40)"], ["wool", "#8f2f22", "rgb(128,225,0)"]] as const) { const z = FACE[k]; colour.fillStyle = tone; colour.fillRect(z.x, z.y, z.w, z.h); form.fillStyle = shape; form.fillRect(z.x, z.y, z.w, z.h); }
  const a = FACE.amber, amber = colour.createLinearGradient(a.x, a.y, a.x + a.w, a.y + a.h); amber.addColorStop(0, "#c4650c"); amber.addColorStop(0.5, "#ffb02e"); amber.addColorStop(1, "#d8740f");
  colour.fillStyle = amber; colour.fillRect(a.x, a.y, a.w, a.h); form.fillStyle = "rgb(128,42,0)"; form.fillRect(a.x, a.y, a.w, a.h);
  const w = FACE.wool; for (let k = 0; k < 60; k++) { form.strokeStyle = roll() < 0.5 ? "rgba(90,225,0,0.5)" : "rgba(166,225,0,0.5)"; form.lineWidth = 1.5; form.beginPath(); const x = w.x + w.w * roll(), y = w.y + w.h * roll(); form.moveTo(x, y); form.lineTo(x + 9, y + 4); form.stroke(); }
}

/** Cane, a little lighter or darker. */
const strand = (v: number): string => `rgb(${142 + 26 * v},${104 + 21 * v},${60 + 14 * v})`;
/** Eleven grey feathers with the black bar: on it the numbers are left pale. Beyond four hundred the bar is red. */
function* tail(s: Sheets, roll: () => number): Generator<void> {
  const { colour, form } = s, q = FACE.fan, x0 = q.x + q.w / 2, y0 = q.y + q.h / 2, R = q.w / 2, spot = (a: number, r: number): [number, number] => [x0 + Math.sin(a) * r * R, y0 - Math.cos(a) * r * R], wide = 2 * FAN.open / FAN.vanes;
  for (const g of [colour, form]) { g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h / 2); g.clip(); }
  colour.fillStyle = "#59636c"; colour.fillRect(q.x, q.y, q.w, q.h / 2); form.fillStyle = "rgb(128,170,0)"; form.fillRect(q.x, q.y, q.w, q.h / 2);
  for (let k = 0; k < FAN.vanes; k++) {
    const a0 = -FAN.open + wide * k, a1 = a0 + wide, mid = (a0 + a1) / 2, t = roll() - 0.5, arc = (r: number, n = 8): [number, number][] => Array.from({ length: n + 1 }, (_, i) => spot(a0 + (a1 - a0) * i / n, r));
    const field = (r0: number, r1: number, style: string): void => { trace(colour, [...arc(r0), ...arc(r1).reverse()], true); colour.fillStyle = style; colour.fill(); };
    field(0, 1.05, t > 0 ? `rgb(${134 + 30 * t},${143 + 30 * t},${150 + 28 * t})` : `rgb(${134 + 34 * t},${143 + 34 * t},${150 + 34 * t})`);
    // Barbs, slanting out from the shaft.
    for (let r = 0.2; r < 1; r += 0.022) for (const w of [-1, 1]) for (const [g, style] of [[colour, "rgba(46,52,60,0.2)"], [form, "rgba(150,170,0,0.35)"]] as const) { g.strokeStyle = style; g.lineWidth = 1.5; g.beginPath(); g.moveTo(...spot(mid, r)); g.lineTo(...spot(mid + w * wide * 0.5, r + 0.05)); g.stroke(); }
    field(0.68, 0.945, mid > kmh(400) ? "#8f2412" : "#17161a"); field(0.945, 1.05, "#e6ddca");
    // Each lies over the next one, away from the middle.
    const edge = mid < 0 ? a0 : a1, inner = mid < 0 ? 1 : -1;
    if (k !== (FAN.vanes - 1) / 2) for (const [w, o] of [[0.05, 0.3], [0.025, 0.4]] as const) { trace(colour, [spot(edge, 0), spot(edge + inner * w * 0.3, 1.05), spot(edge + inner * w * 1.6, 1.05), spot(edge, 0)], true); colour.fillStyle = `rgba(14,14,18,${o})`; colour.fill(); }
    for (const [g, style, w] of [[colour, "#cdb98c", 3.2], [form, "rgb(190,110,0)", 3.6]] as const) { g.strokeStyle = style; g.lineWidth = w; g.beginPath(); g.moveTo(...spot(mid, 0.1)); g.lineTo(...spot(mid, 0.68)); g.stroke(); }
    if (k % 4 === 3) yield;
  }
  for (const v of [50, 150, 250, 350, 450]) { colour.strokeStyle = IVORY; colour.lineWidth = 2.6; colour.lineCap = "butt"; colour.beginPath(); colour.moveTo(...spot(kmh(v), 0.945)); colour.lineTo(...spot(kmh(v), 0.87)); colour.stroke(); }
  for (const v of [0, 100, 200, 300, 400, 500]) {
    const a = kmh(v); colour.strokeStyle = colour.fillStyle = "#fbf1d6"; colour.lineWidth = 4.4; colour.beginPath(); colour.moveTo(...spot(a, 0.95)); colour.lineTo(...spot(a, 0.885)); colour.stroke();
    colour.font = `45px ${FIGURES}`; colour.textAlign = "center"; colour.textBaseline = "middle"; colour.fillText(String(v / 100), ...spot(a, 0.785)); colour.lineCap = "round";
  }
  sign(colour, "wind", ...spot(0, 0.44), 40, "#1c1d21");
  colour.restore(); form.restore();
}

/** A falcon's eye: hardly any white, a brown so dark that it is nearly black, and a yellow ring round it. */
function eye(s: Sheets, roll: () => number): void {
  const { colour, form } = s, q = FACE.eye, x = q.x + q.w / 2, y = q.y + q.h / 2, r = q.w / 2;
  colour.fillStyle = "#c99a35"; colour.beginPath(); colour.arc(x, y, r * 1.03, 0, 7); colour.fill(); form.fillStyle = "rgb(128,30,0)"; form.beginPath(); form.arc(x, y, r * 1.03, 0, 7); form.fill();
  const iris = colour.createRadialGradient(x, y, r * 0.1, x, y, r * 0.62); iris.addColorStop(0, "#1a0b04"); iris.addColorStop(0.62, "#5a2a0e"); iris.addColorStop(0.93, "#a5601a"); iris.addColorStop(1, "#3a1c0a");
  colour.fillStyle = iris; colour.beginPath(); colour.arc(x, y, r * 0.62, 0, 7); colour.fill();
  for (let k = 0; k < 70; k++) { const a = roll() * 6.3, c = Math.cos(a), d = Math.sin(a), b = 0.36 + 0.24 * roll(); colour.strokeStyle = roll() < 0.5 ? "rgba(232,160,60,0.32)" : "rgba(20,8,2,0.35)"; colour.lineWidth = 1 + roll(); colour.beginPath(); colour.moveTo(x + c * r * 0.33, y + d * r * 0.33); colour.lineTo(x + c * r * b, y + d * r * b); colour.stroke(); }
  colour.fillStyle = "#050304"; colour.beginPath(); colour.arc(x, y, r * 0.33, 0, 7); colour.fill();
}

/** The height on a quill cut flat: numbers beside the shaft, red below ten metres. */
function quill(s: Sheets, roll: () => number): void {
  const { colour, form } = s, q = FACE.quill, at = (v: number): number => q.y + q.h * (1 - metres(v));
  colour.fillStyle = "#ecd9a8"; colour.fillRect(q.x, q.y, q.w, q.h); form.fillStyle = "rgb(128,104,0)"; form.fillRect(q.x, q.y, q.w, q.h);
  for (let k = 0; k < 60; k++) { colour.strokeStyle = roll() < 0.6 ? "rgba(110,76,36,0.14)" : "rgba(255,246,220,0.2)"; colour.lineWidth = 1 + 2 * roll(); const x = q.x + q.w * roll(), y = q.y + q.h * roll(); colour.beginPath(); colour.moveTo(x, y); colour.lineTo(x + 3 * (roll() - 0.5), y + 60 + 120 * roll()); colour.stroke(); }
  colour.fillStyle = EMBER; colour.fillRect(q.x + q.w * 0.76, at(10), q.w * 0.24, at(0) - at(10) + 20);
  colour.fillStyle = INK; for (const [v, long] of [[0, 1], [1, 0.4], [2, 0.4], [3, 0.8], [5, 0.5], [7, 0.4], [10, 1], [15, 0.4], [20, 0.6], [30, 1], [50, 0.6], [70, 0.4], [100, 1], [200, 0.6], [300, 1], [500, 0.6], [1000, 1], [2000, 0.7]] as const) { const y = at(v), w = q.w * 0.24 * long; colour.fillRect(q.x + q.w - w, y - (long === 1 ? 2.6 : 1.3), w, long === 1 ? 5.2 : 2.6); }
  colour.textAlign = "right"; colour.textBaseline = "middle"; colour.fillStyle = INK;
  for (const [v, text] of [[3, "3"], [10, "10"], [30, "30"], [100, "100"], [300, "300"], [1000, "1k"]] as const) { colour.font = `${text.length > 2 ? 35 : 41}px ${FIGURES}`; colour.fillText(text, q.x + q.w * 0.73, at(v) + 1); }
  sign(colour, "dune", q.x + q.w * 0.36, at(0) - 12, 34, INK);
}

/** Split cane round upright rods: over one, under the next, and in the row above the other way round. A band of it dyed red with madder. */
function weave(s: Sheets, roll: () => number): void {
  const { colour, form, wear } = s, q = FACE.weave, rows = 22, rods = 15, h = q.h / rows, w = q.w / rods;
  for (const g of [colour, form]) { g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); }
  colour.fillStyle = "#1c120a"; colour.fillRect(q.x, q.y, q.w, q.h); form.fillStyle = "rgb(60,215,0)"; form.fillRect(q.x, q.y, q.w, q.h);
  for (let k = 0; k < rods; k++) { const x = q.x + w * (k + 0.5); for (const [g, style, wide] of [[colour, "#7a5a34", w * 0.34], [form, "rgb(150,150,0)", w * 0.34], [form, "rgb(182,130,0)", w * 0.14]] as const) { g.fillStyle = style; g.fillRect(x - wide / 2, q.y, wide, q.h); } }
  for (let r = 0; r < rows; r++) for (let k = -1; k <= rods; k++) {
    if ((r + k) % 2) continue;
    const x0 = q.x + w * (k + 0.5) - w * 0.92, x1 = x0 + w * 1.84, y = q.y + h * (r + 0.5), dyed = r === 4 || r === 5 || r === 8, v = roll(), tone = dyed ? [118 + 26 * v, 48 + 14 * v, 32 + 10 * v] : [158 + 40 * v, 122 + 34 * v, 74 + 24 * v];
    // One strand's way over a rod: highest and brightest in its middle.
    const f = colour.createLinearGradient(x0, 0, x1, 0), g = form.createLinearGradient(x0, 0, x1, 0);
    for (const [t, k0] of [[0, 0.3], [0.25, 0.82], [0.5, 1], [0.75, 0.82], [1, 0.3]] as const) { f.addColorStop(t, `rgb(${tone.map((c) => Math.round(c * k0)).join()})`); g.addColorStop(t, `rgb(${Math.round(70 + 140 * k0)},140,0)`); }
    colour.fillStyle = f; colour.fillRect(x0, y - h * 0.44, x1 - x0, h * 0.88); form.fillStyle = g; form.fillRect(x0, y - h * 0.44, x1 - x0, h * 0.88);
    colour.fillStyle = "rgba(20,12,6,0.4)"; colour.fillRect(x0, y + h * 0.3, x1 - x0, h * 0.16); colour.fillStyle = "rgba(255,232,186,0.16)"; colour.fillRect(x0, y - h * 0.36, x1 - x0, h * 0.14);
  }
  colour.restore(); form.restore();
  const dust = wear.createLinearGradient(0, q.y, 0, q.y + q.h); dust.addColorStop(0, "rgb(20,0,0)"); dust.addColorStop(1, "rgb(0,60,10)"); wear.fillStyle = dust; wear.fillRect(q.x, q.y, q.w, q.h);
}
