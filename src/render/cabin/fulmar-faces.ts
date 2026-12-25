// What is painted in the Fulmar's cabin: two valves of a scallop with figures inked on their ribs, the drum that shows the weather
// to come, white lead over cedar, laid rope, and the bands the bow of whalebone climbs past.
import { SHEET_SIZE } from "../craft/cells";
import { dice, trace, type Pen, type Sheets } from "../craft/paint";
import type { Cell } from "../craft/solid";
import { FIGURES } from "./faces";
import { scale } from "./kit";
import type { Rect } from "./parts";

export const FACE = {
  speed: { x: 0, y: 0, w: 336, h: 208 }, high: { x: 336, y: 0, w: 336, h: 208 }, drum: { x: 672, y: 0, w: 176, h: 512 }, bands: { x: 848, y: 0, w: 64, h: 256 },
} satisfies Record<string, Rect>;
const LEAD: Rect = { x: 0, y: 208, w: 672, h: 200 }, CEDAR: Rect = { x: 0, y: 408, w: 420, h: 104 }, ROPE: Rect = { x: 420, y: 408, w: 252, h: 32 }, CANVAS: Rect = { x: 912, y: 0, w: 112, h: 256 }, SKIN: Rect = { x: 848, y: 256, w: 176, h: 128 };
const PLAIN = { white: [420, 444, "#e2ded2", "rgb(128,120,0)"], grey: [484, 444, "#7c858b", "rgb(128,130,0)"], black: [548, 444, "#17181a", "rgb(128,80,0)"], red: [612, 444, "#a3341d", "rgb(128,120,0)"], green: [420, 480, "#2f5a4b", "rgb(128,22,0)"], horn: [484, 480, "#b98f45", "rgb(128,84,0)"], ink: [548, 480, "#241a14", "rgb(128,110,0)"], pale: [612, 480, "#fff4da", "rgb(128,120,0)"], nacre: [852, 392, "#d9bfa2", "rgb(128,80,0)"] } as const;
const cell = (q: Rect, metres: number): Cell => ({ u: q.x / SHEET_SIZE, v: q.y / SHEET_SIZE, w: q.w / SHEET_SIZE, h: q.h / SHEET_SIZE, metres });
const plain = (name: keyof typeof PLAIN): Cell => cell({ x: PLAIN[name][0] + 6, y: PLAIN[name][1] + 6, w: 46, h: 22 }, 0.05);
/** Materials of its own. */
export const OWN = {
  lead: cell(LEAD, 0.62), cedar: cell(CEDAR, 0.5), rope: cell(ROPE, 0.36), canvas: cell(CANVAS, 0.4), oilskin: cell(SKIN, 0.4),
  white: plain("white"), grey: plain("grey"), black: plain("black"), red: plain("red"), green: plain("green"), horn: plain("horn"), ink: plain("ink"), pale: plain("pale"), nacre: plain("nacre"),
};

const TURN = Math.PI / 180;
/** The shells: how far a valve opens to each side (radians), its size (m), and how many ribs it has. */
export const SHELL = { open: 64 * TURN, r: 0.155, ribs: 16 };
/** What of a valve its piece of the sheet shows, in shares of its size: to the side, and from below its hinge to above its rim. */
export const SHOWN = { side: 0.98, low: -0.14, high: 1.07 };
/** Kilometres an hour, and metres above the sand: the closer to it, the finer. Angles from the middle of a valve. */
export const kmh = scale([0, -56 * TURN], [400, 56 * TURN]);
export const metres = scale([0, -57 * TURN], [10, -38 * TURN], [30, -14 * TURN], [100, 16 * TURN], [300, 34 * TURN], [1000, 50 * TURN], [2500, 58 * TURN]);
/** How far the drum has turned (radians) when the storm is so far away: the picture on it climbs. */
export const weather = scale([0, 5.0], [100, 4.62], [300, 4.05], [1000, 2.95], [2500, 1.7], [5000, 0.62]);
/** Where along the bands the crown of the bow stands: at rest near their foot, in the red from 0.72 on. */
export const BANDS = { calm: 0.5, high: 0.72 };

const INK = "#2b1a12", EMBER = "#a2321b";
const box = (g: Pen, q: Rect, style: string): void => { g.fillStyle = style; g.fillRect(q.x, q.y, q.w, q.h); };
/** Draws on one piece only. */
function inside(s: Sheets, q: Rect, draw: () => void): void {
  const pens = [s.colour, s.form, s.wear];
  for (const g of pens) { g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); }
  draw();
  for (const g of pens) g.restore();
}

export function* draw(s: Sheets): Generator<void> {
  const { colour, form } = s, roll = dice(1911);
  for (const [name, at, long, short, text, red, unit] of [
    ["speed", kmh, [0, 100, 200, 300, 400], [50, 150, 250, 350], (v: number) => String(v / 100), [0, 61], "×100 km/h"],
    ["high", metres, [0, 10, 30, 100, 1000], [5, 20, 60, 300, 2500], (v: number) => v === 1000 ? "1k" : String(v), [0, 10], "m"],
  ] as const) { inside(s, FACE[name], () => valve(s, FACE[name], at, long, short, text, red, unit, roll)); yield; }
  yield* drum(s, roll);
  // The bands on the post: white, ochre, red.
  const b = FACE.bands;
  box(colour, b, "#dcd6c4"); box(form, b, "rgb(128,130,0)");
  const y = (t: number): number => b.y + b.h * (1 - t);
  colour.fillStyle = "#b0843c"; colour.fillRect(b.x, y(BANDS.high), b.w, y(BANDS.calm) - y(BANDS.high)); colour.fillStyle = EMBER; colour.fillRect(b.x, y(1), b.w, y(BANDS.high) - y(1));
  colour.fillStyle = "rgba(34,26,20,0.85)"; for (let k = 1; k < 10; k++) colour.fillRect(b.x + (k % 5 ? b.w * 0.45 : 0), y(k / 10) - 1.5, b.w, 3);
  yield;
  lead(s, roll);
  yield;
  cedar(s, roll); cordage(s);
  yield;
  sailcloth(s, CANVAS, "#c3bba6", roll); sailcloth(s, SKIN, "#c48d38", roll);
  for (const [x, yy, tone, shape] of Object.values(PLAIN)) { const q = { x, y: yy, w: 64, h: 36 }; box(colour, q, tone); box(form, q, shape); }
}

/** A valve as it lies before one: hinge below, ribs running out from it, rings of growth across them; the figures are inked near the rim. */
function valve(s: Sheets, q: Rect, at: (v: number) => number, long: readonly number[], short: readonly number[], text: (v: number) => string, red: readonly [number, number], unit: string, roll: () => number): void {
  const { colour, form, wear } = s, k = q.w / (2 * SHOWN.side), x0 = q.x + q.w / 2, y0 = q.y + q.h * SHOWN.high / (SHOWN.high - SHOWN.low), ky = q.h / (SHOWN.high - SHOWN.low), spot = (a: number, r: number): [number, number] => [x0 + Math.sin(a) * r * k, y0 - Math.cos(a) * r * ky];
  const arc = (r: number, from = -SHELL.open, to = SHELL.open): [number, number][] => Array.from({ length: 33 }, (_, i) => spot(from + (to - from) * i / 32, r));
  box(colour, q, "#e4d3b8"); box(form, q, "rgb(128,92,0)"); box(wear, q, "#000");
  // Rose at the rim, cream in the middle, nearly brown at the hinge; every ring is a winter.
  for (let n = 24; n >= 0; n--) {
    const r = 1.05 * (n / 24) ** 0.8, t = roll();
    trace(colour, [spot(0, -0.02), ...arc(r, -1.25, 1.25)], true);
    colour.fillStyle = r > 0.84 ? `rgb(${212 + 14 * t},${176 + 22 * t},${150 + 22 * t})` : r > 0.3 ? `rgb(${226 + 12 * t},${208 + 14 * t},${180 + 16 * t})` : `rgb(${198 + 16 * t},${160 + 16 * t},${122 + 16 * t})`; colour.fill();
    colour.strokeStyle = `rgba(150,92,66,${0.1 + 0.24 * roll()})`; colour.lineWidth = 1 + 1.6 * roll(); trace(colour, arc(r, -1.25, 1.25)); colour.stroke();
    form.strokeStyle = "rgba(104,110,0,0.5)"; form.lineWidth = 1.6; trace(form, arc(r, -1.25, 1.25)); form.stroke();
  }
  // Between the ribs it is darker.
  for (let n = 0; n <= SHELL.ribs; n++) { const a = (n / SHELL.ribs * 2 - 1) * SHELL.open; for (const [w, o] of [[9, 0.1], [4, 0.16]] as const) { colour.strokeStyle = `rgba(122,74,50,${o})`; colour.lineWidth = w; trace(colour, [spot(a, 0.16), spot(a, 1.05)]); colour.stroke(); } }
  colour.lineCap = "butt";
  const arcs = arc(0.955, at(red[0]), at(red[1])); colour.strokeStyle = EMBER; colour.lineWidth = 0.05 * k; trace(colour, arcs); colour.stroke();
  for (const [list, from, wide] of [[short, 0.9, 2.6], [long, 0.86, 5]] as const) for (const v of list) for (const [g, style] of [[colour, INK], [form, "rgb(96,150,0)"]] as const) { g.strokeStyle = style; g.lineWidth = wide; g.lineCap = "butt"; trace(g, [spot(at(v), from), spot(at(v), 0.985)]); g.stroke(); }
  colour.fillStyle = INK; colour.textAlign = "center"; colour.textBaseline = "middle"; colour.font = `${unit === "m" ? 34 : 46}px ${FIGURES}`;
  for (const v of long) {
    // (Drawn a little towards the middle where the shell ends beside them.)
    const a = at(v), [x, y] = spot(a * 0.965, 0.7); colour.fillText(text(v), x, y);
  }
  colour.font = `19px ${FIGURES}`; { const [x, y] = spot(0, 0.42); colour.fillText(unit, x, y); }
  colour.lineCap = "round";
}

/** Once round the drum, from above downwards as it comes into the window: an empty evening sky with birds, a dark line far off, the wall
 * with its head of cloud, and at last its inside, red and black. Its edge counts the kilometres. */
function* drum(s: Sheets, roll: () => number): Generator<void> {
  const { colour, form, wear } = s, q = FACE.drum, y = (a: number): number => q.y + q.h * a / (2 * Math.PI), pens = [colour, form, wear];
  for (const g of pens) { g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); }
  box(form, q, "rgb(128,150,0)"); box(wear, q, "#000");
  const sky = colour.createLinearGradient(0, q.y, 0, q.y + q.h);
  for (const [a, tone] of [[0, "#1a0f0b"], [0.2, "#7f8f92"], [0.62, "#9fb0ae"], [1.7, "#d9d3bb"], [2.4, "#e3c792"], [2.95, "#c99355"], [3.3, "#a5632f"], [4.05, "#74351a"], [4.62, "#4a1c10"], [5.0, "#2a110b"], [6.28, "#1a0f0b"]] as const) sky.addColorStop(a / (2 * Math.PI), tone);
  colour.fillStyle = sky; colour.fillRect(q.x, q.y, q.w, q.h);
  // Clouds in thin strokes of the brush, and birds that fly before it.
  for (let k = 0; k < 26; k++) { const a = 0.5 + 1.5 * roll(), x = q.x + q.w * roll(), l = 20 + 60 * roll(); colour.strokeStyle = `rgba(250,244,226,${0.12 + 0.25 * roll()})`; colour.lineWidth = 1.5 + 3 * roll(); colour.beginPath(); colour.moveTo(x, y(a)); colour.quadraticCurveTo(x + l / 2, y(a) - 5, x + l, y(a) + 2); colour.stroke(); }
  colour.strokeStyle = "#3b4144"; colour.lineWidth = 2.4;
  for (const [u, a, w] of [[0.62, 0.92, 15], [0.8, 1.12, 11], [0.55, 1.36, 9], [0.74, 1.62, 13], [0.88, 1.9, 8]] as const) { const x = q.x + q.w * u, m = y(a); colour.beginPath(); colour.moveTo(x - w, m - 3); colour.quadraticCurveTo(x - w * 0.4, m - w * 0.5, x, m); colour.quadraticCurveTo(x + w * 0.4, m - w * 0.5, x + w, m - 3); colour.stroke(); }
  yield;
  // The head of the storm: heap upon heap, each lit on its left shoulder and lost in the dust below.
  for (let row = 0; row < 6; row++) {
    const a = 2.5 + 0.26 * row, dark = row / 6, shade = (r: number, e: number, b: number, o: number): string => `rgba(${Math.round(r * (1 - 0.62 * dark))},${Math.round(e * (1 - 0.7 * dark))},${Math.round(b * (1 - 0.72 * dark))},${o})`;
    for (let k = 0; k < 6; k++) {
      const x = q.x + q.w * (k + 0.2 + 0.8 * roll()) / 6, wide = 20 + 26 * roll(), high = wide * (0.5 + 0.3 * roll()), m = y(a) + 14 * (roll() - 0.5);
      for (let i = 0; i < 6; i++) {
        const u = roll() * 2 - 1, cx = x + u * wide * 0.8, cy = m - (1 - u * u) * high * roll(), r = wide * (0.26 + 0.28 * roll());
        for (const [dx, dy, share, tone] of [[0, 0, 1, shade(176, 110, 58, 0.5)], [-0.28, -0.3, 0.72, shade(236, 186, 118, 0.34)]] as const) { const f = colour.createRadialGradient(cx + dx * r, cy + dy * r, 0, cx + dx * r, cy + dy * r, r * share); f.addColorStop(0, tone); f.addColorStop(0.55, tone); f.addColorStop(1, tone.replace(/[\d.]+\)$/, "0)")); colour.fillStyle = f; colour.fillRect(cx - 2 * r, cy - 2 * r, 4 * r, 4 * r); }
      }
      const f = colour.createLinearGradient(0, m, 0, m + high * 1.3); f.addColorStop(0, shade(170, 98, 48, 0)); f.addColorStop(1, shade(170, 98, 48, 0.55)); colour.fillStyle = f; colour.fillRect(x - wide, m, 2 * wide, high * 1.3);
    }
  }
  yield;
  // Within: driven sand, and a crooked light.
  for (let k = 0; k < 90; k++) { const a = 3.7 + 1.9 * roll(), x = q.x + q.w * (roll() * 1.2 - 0.2), l = 30 + 80 * roll(); colour.strokeStyle = roll() < 0.6 ? `rgba(20,8,5,${0.12 + 0.2 * roll()})` : `rgba(206,104,52,${0.08 + 0.16 * roll()})`; colour.lineWidth = 1 + 2.4 * roll(); colour.beginPath(); colour.moveTo(x, y(a)); colour.lineTo(x + l, y(a) - 5 - 6 * roll()); colour.stroke(); }
  colour.strokeStyle = "#ffe2a8"; colour.lineWidth = 2.6; trace(colour, [[0.62, 4.1], [0.7, 4.24], [0.6, 4.33], [0.76, 4.5], [0.68, 4.58], [0.8, 4.76]].map(([u, a]) => [q.x + q.w * u, y(a)])); colour.stroke();
  // The edge: a strip of white with the kilometres.
  colour.fillStyle = "#dfd8c4"; colour.fillRect(q.x, q.y, 48, q.h); colour.fillStyle = EMBER; colour.fillRect(q.x, y(weather(300)), 48, y(5.4) - y(weather(300)));
  colour.strokeStyle = colour.fillStyle = INK; colour.textAlign = "center"; colour.textBaseline = "middle"; colour.font = `35px ${FIGURES}`; colour.lineCap = "butt";
  for (const [m, text] of [[3000, "3"], [2000, "2"], [1000, "1"]] as const) { const at = y(weather(m)); colour.lineWidth = 4; for (const [a, b] of [[0, 8], [40, 48]]) { colour.beginPath(); colour.moveTo(q.x + a, at); colour.lineTo(q.x + b, at); colour.stroke(); } colour.fillText(text, q.x + 24, at + 2); }
  for (const m of [500, 1500, 2500, 4000]) { colour.lineWidth = 2.4; colour.beginPath(); colour.moveTo(q.x + 34, y(weather(m))); colour.lineTo(q.x + 48, y(weather(m))); colour.stroke(); }
  colour.fillStyle = "rgba(30,20,14,0.55)"; colour.fillRect(q.x + 47, q.y, 2.5, q.h);
  for (const g of pens) g.restore();
}

/** White lead over cedar: laid on thick with a wide brush, gone to the wood where knees and boots rub. */
function lead(s: Sheets, roll: () => number): void {
  const { colour, form, wear } = s, q = LEAD;
  inside(s, q, () => {
    box(colour, q, "#d8d4c7"); box(form, q, "rgb(128,142,0)"); box(wear, q, "rgb(26,16,6)");
    for (let k = 0; k < 340; k++) { const x = q.x + (roll() * 1.3 - 0.3) * q.w, y = q.y + roll() * q.h, l = 40 + 190 * roll(), up = roll() < 0.5; for (const [g, style] of [[colour, up ? `rgba(248,246,238,${0.1 + 0.2 * roll()})` : `rgba(140,132,114,${0.06 + 0.14 * roll()})`], [form, up ? "rgba(140,138,0,0.35)" : "rgba(116,146,0,0.35)"]] as const) { g.strokeStyle = style; g.lineWidth = 1 + 2.6 * roll(); trace(g, [[x, y], [x + l, y + 2 * (roll() - 0.5)]]); g.stroke(); } }
    // It has gone in splinters along the grain, a few at a time where something rubs; the wood below is grey at the rim.
    for (let k = 0; k < 13; k++) {
      const cx = q.x + roll() * q.w, cy = q.y + roll() * q.h, much = 2 + 7 * roll();
      for (let n = 0; n < much; n++) {
        const x = cx + 70 * (roll() - 0.5), y = cy + 11 * (roll() - 0.5), l = 5 + 34 * roll() ** 2, h = 0.7 + 1.9 * roll();
        const pts = [...Array.from({ length: 7 }, (_, i): [number, number] => [x - l + 2 * l * i / 6, y - h * (i % 6 ? 0.4 + roll() : 0)]), ...Array.from({ length: 5 }, (_, i): [number, number] => [x + l - 2 * l * (i + 1) / 6, y + h * (0.4 + roll())])];
        for (const [g, rim, fill] of [[colour, "#8f8676", "#7d5d40"], [form, "rgb(112,160,0)", "rgb(92,178,0)"]] as const) { trace(g, pts, true); g.strokeStyle = rim; g.lineWidth = 1.6; g.stroke(); g.fillStyle = fill; g.fill(); }
      }
    }
    for (let k = 0; k < 24; k++) { const x = q.x + roll() * q.w, y = q.y + roll() * q.h, l = 30 + 120 * roll(); colour.strokeStyle = "rgba(58,46,34,0.5)"; colour.lineWidth = 0.9; trace(colour, [[x, y], [x + l * 0.5, y + 1.5], [x + l, y]]); colour.stroke(); }
    for (let k = 0; k < 16; k++) { const x = q.x + roll() * q.w, y = q.y + roll() * q.h, r = 12 + 34 * roll(), f = wear.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, "rgba(0,120,30,0.7)"); f.addColorStop(1, "rgba(0,120,30,0)"); wear.fillStyle = f; wear.fillRect(x - r, y - r, 2 * r, 2 * r); }
  });
}
/** Bare cedar, silvered by the weather and polished by hands. */
function cedar(s: Sheets, roll: () => number): void {
  const { colour, form, wear } = s, q = CEDAR;
  inside(s, q, () => {
    box(colour, q, "#8d6a48"); box(form, q, "rgb(128,112,0)"); box(wear, q, "rgb(0,10,8)");
    for (let k = 0; k < 230; k++) { const x = q.x + (roll() * 1.3 - 0.3) * q.w, y = q.y + roll() * q.h, l = 40 + 190 * roll(), lift = 5 * (roll() - 0.5), dark = roll() < 0.55; colour.strokeStyle = dark ? `rgba(56,34,20,${0.1 + 0.26 * roll()})` : `rgba(206,176,140,${0.1 + 0.2 * roll()})`; colour.lineWidth = 0.7 + 1.7 * roll(); colour.beginPath(); colour.moveTo(x, y); colour.quadraticCurveTo(x + l / 2, y + lift, x + l, y); colour.stroke(); if (dark) { form.strokeStyle = "rgba(104,128,0,0.4)"; form.lineWidth = 1; form.beginPath(); form.moveTo(x, y); form.quadraticCurveTo(x + l / 2, y + lift, x + l, y); form.stroke(); } }
  });
}
/** Three strands of tarred hemp, laid to the right; they fit without a seam. */
function cordage(s: Sheets): void {
  const { colour, form, wear } = s, q = ROPE, step = q.w / 20;
  inside(s, q, () => {
    box(colour, q, "#9a8a6a"); box(form, q, "rgb(170,225,0)"); box(wear, q, "rgb(0,30,30)");
    for (let k = -4; k < 21; k++) {
      const x = q.x + k * step;
      form.strokeStyle = "rgb(40,235,0)"; form.lineWidth = 4.4; trace(form, [[x, q.y + 32], [x + 3 * step, q.y]]); form.stroke();
      colour.strokeStyle = "rgba(44,34,24,0.75)"; colour.lineWidth = 3; trace(colour, [[x, q.y + 32], [x + 3 * step, q.y]]); colour.stroke();
      colour.strokeStyle = "rgba(226,212,176,0.4)"; colour.lineWidth = 2.4; trace(colour, [[x + step * 0.5, q.y + 32], [x + 3.5 * step, q.y]]); colour.stroke();
    }
  });
}
/** Cloth in close folds, sewn once across. */
function sailcloth(s: Sheets, q: Rect, tone: string, roll: () => number): void {
  const { colour, form, wear } = s;
  inside(s, q, () => {
    box(colour, q, tone); box(form, q, "rgb(128,205,0)"); box(wear, q, "rgb(0,30,14)");
    for (let k = 0; k < 90; k++) { const x = q.x + roll() * q.w, y = q.y + roll() * q.h, l = 30 + 90 * roll(), up = roll() < 0.5, d = 14 * (roll() - 0.5); for (const [g, style] of [[colour, up ? "rgba(255,246,222,0.13)" : "rgba(40,28,16,0.16)"], [form, up ? "rgba(158,205,0,0.4)" : "rgba(98,205,0,0.4)"]] as const) { g.strokeStyle = style; g.lineWidth = 2 + 4 * roll(); trace(g, [[x, y], [x + l, y + d]]); g.stroke(); } }
    colour.strokeStyle = "rgba(240,230,204,0.7)"; colour.lineWidth = 1.6; colour.setLineDash([7, 5]); trace(colour, [[q.x, q.y + q.h * 0.5], [q.x + q.w, q.y + q.h * 0.5]]); colour.stroke(); colour.setLineDash([]);
  });
}
