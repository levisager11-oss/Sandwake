// What the Swift's instruments say: figures of ivory let into black metal, and the silk of its tail and its sides.
import { dice, type Pen, type Sheets } from "../craft/paint";
import { blank, degrees, FIGURES, marks, type Dress } from "./faces";
import { scale } from "./kit";
import type { Rect } from "./parts";

export const FACE = {
  speed: { x: 0, y: 0, w: 768, h: 116 }, high: { x: 0, y: 116, w: 768, h: 116 }, way: { x: 768, y: 0, w: 232, h: 232 },
  silk: { x: 0, y: 232, w: 768, h: 280 }, tail: { x: 768, y: 232, w: 256, h: 143 },
  one: { x: 768, y: 400, w: 92, h: 92 }, two: { x: 860, y: 400, w: 92, h: 92 }, drop: { x: 954, y: 400, w: 70, h: 92 },
  white: { x: 768, y: 376, w: 80, h: 22 }, gilt: { x: 850, y: 376, w: 80, h: 22 }, red: { x: 932, y: 376, w: 92, h: 22 },
} satisfies Record<string, Rect>;

/** Slopes under which the instrument is seen: how far a wing reaches to the side, and how broad it is a share `t` along it. */
export const SPAN = 0.64;
export const thick = (t: number): number => 0.104 * (0.8 + 0.2 * Math.min(1, t / 0.3)) * Math.max(0, 1 - t ** 3.2) ** 0.8;
/** Where the painted part of a wing begins. */
export const ROOT = 0.07;
/** Where along a wing a value stands. The speed (km/h) grows towards the breast, the height (m) away from it: what is dangerous lies in the middle. */
export const SCALES = {
  speed: scale([0, 0.97], [100, 0.8], [500, 0.18]),
  high: scale([0, 0.18], [10, 0.36], [30, 0.47], [100, 0.58], [300, 0.69], [1000, 0.8], [2500, 0.93]),
};
/** The tail: how far apart its strings are at rest and when the wings seize (radians), where they pass the red threads, and its size (m). */
export const TAIL = { rest: 0.075, full: 0.7, red: 0.075 + 0.625 * 0.72, most: 0.75, wide: 0.27, high: 0.15 };
/** How long it is at an angle: it is forked. */
export const reach = (a: number): number => 0.104 + 0.082 * (Math.abs(a) / TAIL.most) ** 1.35;

const IVORY = "#f2e4bd", GOLD = "#b98f45", EMBER = "#c23a18", BLACK = "#15171b", INLAY = "rgb(128,130,0)";

/** Along a wing: `put(t, draw)` turns the pen's units into CSS pixels of a phone, x along the wing and y down from its front edge. */
function wing(s: Sheets, q: Rect, way: number, roll: () => number): (t: number, draw: (g: Pen, high: number, plain: boolean) => void) => void {
  const { colour, form } = s, across = 292, long = q.w / ((1 - ROOT) * SPAN * across * 1.09);
  colour.fillStyle = BLACK; colour.fillRect(q.x, q.y, q.w, q.h); form.fillStyle = "rgb(128,92,70)"; form.fillRect(q.x, q.y, q.w, q.h);
  // Engraved like the barbs of a feather, hardly to be seen but for the light on them.
  for (let k = 0; k < 90; k++) {
    const x = q.x + (k + roll() * 0.4) * q.w / 88;
    for (const [g, style] of [[colour, `rgba(170,150,116,${0.06 + 0.08 * roll()})`], [form, "rgba(112,100,70,0.3)"]] as const) { g.strokeStyle = style; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, q.y + q.h * 0.1); g.quadraticCurveTo(x + way * 10, q.y + q.h * 0.6, x + way * 30, q.y + q.h); g.stroke(); }
  }
  return (t, draw) => {
    const high = thick(t) * across, x = q.x + q.w * (way < 0 ? 1 - (t - ROOT) / (1 - ROOT) : (t - ROOT) / (1 - ROOT));
    for (const g of [colour, form]) { g.save(); g.translate(x, q.y); g.scale(long, q.h / high); draw(g, high, g === form); g.restore(); }
  };
}
/** A band along the front edge between two places. */
function strip(s: Sheets, q: Rect, way: number, a: number, b: number, from: number, high: number, style: string, form: string): void {
  const x = (t: number): number => q.x + q.w * (way < 0 ? 1 - (t - ROOT) / (1 - ROOT) : (t - ROOT) / (1 - ROOT)), l = Math.min(x(a), x(b)), w = Math.abs(x(b) - x(a));
  s.colour.fillStyle = style; s.colour.fillRect(l, q.y + q.h * from, w, q.h * high); s.form.fillStyle = form; s.form.fillRect(l, q.y + q.h * from, w, q.h * high);
}

export function* draw(s: Sheets): Generator<void> {
  const { colour, form } = s, roll = dice(41);
  const figures = (q: Rect, way: number, at: (v: number) => number, long: readonly number[], short: readonly number[], text: (v: number) => string, red: readonly [number, number], unit: string): void => {
    const put = wing(s, q, way, roll);
    strip(s, q, way, ROOT, 1, 0.045, 0.03, GOLD, "rgb(150,70,225)");
    strip(s, q, way, at(red[0]), at(red[1]), 0.045, 0.13, EMBER, INLAY);
    for (const [list, w, l] of [[short, 1.3, 0.24], [long, 2.4, 0.33]] as const) for (const v of list) put(at(v), (g, high, plain) => { g.fillStyle = plain ? INLAY : IVORY; g.fillRect(-w / 2, high * 0.045, w, high * l); });
    for (const v of long) if (text(v)) put(at(v), (g, high, plain) => {
      g.fillStyle = plain ? INLAY : IVORY; g.font = `${Math.min(15.5, high * 0.56).toFixed(1)}px ${FIGURES}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text(v), 0, high * 0.68);
    });
    put(0.88, (g, high, plain) => { g.fillStyle = plain ? INLAY : GOLD; g.font = `8.5px ${FIGURES}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(unit, 0, high * 0.56); });
  };
  figures(FACE.speed, -1, SCALES.speed, [100, 200, 300, 400, 500], [150, 250, 350, 450], (v) => String(v / 100), [400, 500], "km/h");
  yield;
  figures(FACE.high, 1, SCALES.high, [0, 10, 100, 1000], [5, 30, 300], (v) => v === 1000 ? "1k" : String(v), [0, 10], "m");
  yield;
  // The head: a dark round in which a rose of fine rays turns the eye to the needle.
  const w = FACE.way, NIGHT: Dress = { ground: "#12161b", ink: IVORY, form: "rgb(128,100,40)", size: 0.3, mark: 0.15 };
  blank(s, w, NIGHT);
  marks(s, w, { ...NIGHT, mark: 0.2, rim: 0.94 }, { long: [0, 90, 180, 270], short: [30, 60, 120, 150, 210, 240, 300, 330], at: degrees, text: () => "" });
  tail(s, roll); yield;
  for (const [q, text] of [[FACE.one, "1"], [FACE.two, "2"]] as const) {
    colour.fillStyle = "#d8c9a2"; colour.fillRect(q.x, q.y, q.w, q.h); form.fillStyle = "rgb(128,90,0)"; form.fillRect(q.x, q.y, q.w, q.h);
    for (const [g, ink] of [[colour, "#1d120c"], [form, "rgb(70,200,0)"]] as const) { g.fillStyle = ink; g.font = `70px ${FIGURES}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, q.x + q.w / 2, q.y + q.h / 2 + 4); }
  }
  for (const [q, tone, shape] of [[FACE.white, "#fff6da", "rgb(128,120,0)"], [FACE.gilt, "#f3b63f", "rgb(128,85,70)"], [FACE.red, "#c8240c", "rgb(128,70,0)"]] as const) { colour.fillStyle = tone; colour.fillRect(q.x, q.y, q.w, q.h); form.fillStyle = shape; form.fillRect(q.x, q.y, q.w, q.h); }
  const d = FACE.drop, glass = colour.createLinearGradient(d.x, 0, d.x + d.w, 0);
  for (const [t, c] of [[0, "#4a6660"], [0.35, "#3b5a55"], [0.62, "#7fa69a"], [0.85, "#e6f2dc"], [1, "#9cc0ae"]] as const) glass.addColorStop(t, c);
  colour.fillStyle = glass; colour.fillRect(d.x, d.y, d.w, d.h); form.fillStyle = "rgb(128,20,0)"; form.fillRect(d.x, d.y, d.w, d.h);
  yield;
  yield* silk(s, roll);
}

/** Silk of the tail as it lies: its root at the middle of the upper edge. Beyond the red threads it is dyed. */
function tail(s: Sheets, roll: () => number): void {
  const { colour, form } = s, q = FACE.tail, x0 = q.x + q.w / 2, m = q.w / TAIL.wide, ray = (a: number, r = 0.3): [number, number] => [x0 + Math.sin(a) * r * m, q.y + Math.cos(a) * r * m];
  colour.fillStyle = "#0f0d0d"; colour.fillRect(q.x, q.y, q.w, q.h); form.fillStyle = "rgb(128,150,0)"; form.fillRect(q.x, q.y, q.w, q.h);
  for (const way of [1, -1]) { colour.fillStyle = "#74190a"; colour.beginPath(); colour.moveTo(x0, q.y); colour.lineTo(...ray(way * TAIL.red)); colour.lineTo(...ray(way * 1.1)); colour.fill(); }
  for (let k = 0; k < 40; k++) { const a = (roll() - 0.5) * 2 * TAIL.most; form.strokeStyle = roll() < 0.5 ? "rgba(112,150,0,0.25)" : "rgba(142,146,0,0.25)"; form.lineWidth = 1 + 2 * roll(); form.beginPath(); form.moveTo(x0, q.y); form.lineTo(...ray(a)); form.stroke(); }
}

/** The silk of the sides, from the nose to behind the pilot: dark as soot where it lies on its ribs, amber where the light comes through. */
function* silk(s: Sheets, roll: () => number): Generator<void> {
  const { colour, form, wear } = s, q = FACE.silk, edges = [0, ...VEINS, 1];
  colour.fillStyle = "#1a1512"; colour.fillRect(q.x, q.y, q.w, q.h); form.fillStyle = "rgb(128,112,0)"; form.fillRect(q.x, q.y, q.w, q.h);
  for (let k = 1; k < edges.length; k++) {
    // (A soft glow over the whole of a panel, strongest low down, where the sand throws the light through it.)
    const a = q.x + q.w * edges[k - 1], b = q.x + q.w * edges[k], cx = (a + b) / 2;
    for (const [y, r, c] of [[0.6, 1, "118,82,40"], [0.72, 0.8, "150,100,46"]] as const) {
      colour.save(); colour.beginPath(); colour.rect(a, q.y, b - a, q.h); colour.clip(); colour.translate(cx, q.y + q.h * y); colour.scale((b - a) * 0.62 * r / 100, q.h * 0.62 * r / 100);
      const light = colour.createRadialGradient(0, 0, 0, 0, 0, 100);
      for (const [t, o] of [[0, 0.62], [0.3, 0.55], [0.6, 0.32], [0.85, 0.08], [1, 0]] as const) light.addColorStop(t, `rgba(${c},${o})`);
      colour.fillStyle = light; colour.fillRect(-100, -100, 200, 200); colour.restore();
    }
    // It is held at its corners: from there it is drawn tight in fine straight folds.
    for (let n = 0; n < 9 + (b - a) / 7; n++) {
      const x0 = n % 2 ? a : b, x1 = n % 2 ? b : a, y0 = n % 4 < 2 ? q.y : q.y + q.h, t = 0.35 + 0.6 * roll(), y1 = q.y + q.h * roll(), dark = roll() < 0.5;
      for (const [g, style] of [[colour, dark ? "rgba(14,9,6,0.3)" : "rgba(222,164,86,0.13)"], [form, dark ? "rgba(108,112,0,0.3)" : "rgba(148,106,0,0.3)"]] as const) { g.strokeStyle = style; g.lineWidth = 0.8 + 1.8 * (1 - t); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); g.stroke(); }
    }
    yield;
  }
  // Rolled round a saffron cord at the hem and under the rim, and laid double over each rib.
  for (const y of [0.02, 0.98]) { colour.fillStyle = "#a8782e"; colour.fillRect(q.x, q.y + q.h * y - 3, q.w, 6); form.fillStyle = "rgb(180,150,0)"; form.fillRect(q.x, q.y + q.h * y - 3, q.w, 6); }
  for (const t of VEINS) { const x = q.x + q.w * t; colour.fillStyle = "rgba(15,10,8,0.8)"; colour.fillRect(x - 6, q.y, 12, q.h); colour.fillStyle = "rgba(190,150,84,0.55)"; for (const w of [-6.5, 5.5]) colour.fillRect(x + w, q.y, 1.2, q.h); }
  const dust = wear.createLinearGradient(0, q.y, 0, q.y + q.h); dust.addColorStop(0, "rgb(0,0,0)"); dust.addColorStop(1, "rgb(0,45,0)"); wear.fillStyle = dust; wear.fillRect(q.x, q.y, q.w, q.h);
}
/** Where the side ribs cross the silk, as shares of its length. */
export const VEINS = [0.3, 0.42, 0.54, 0.66, 0.8] as const;
