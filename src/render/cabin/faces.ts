// What is painted on the instruments: scales, numbers and signs, drawn once with the browser's own pen.
import type { Pen, Sheets } from "../craft/paint";
import type { Rect } from "./parts";

const TURN = Math.PI / 180;
/** The numbers of instruments, and the letters of the desert. Both are loaded with the page. */
export const FIGURES = '"B612", sans-serif', LETTERS = '"Federo", serif';
/** Waits until the browser has the two at hand: paint knows no second chance. */
export async function lettersReady(): Promise<void> {
  try { await Promise.race([Promise.all([document.fonts.load("40px B612", "0123456789"), document.fonts.load("40px Federo", "km")]), new Promise((r) => setTimeout(r, 1500))]); } catch { /* then with what is there */ }
}

export interface Scale {
  /** Values that get a mark: long ones have their number written beside them. */
  long: readonly number[]; short: readonly number[];
  /** Angle of a value (radians, like a clock from the top). */
  at(v: number): number;
  text(v: number): string;
}
export interface Dress {
  ground: string; ink: string;
  /** (relief, roughness, metal) of the ground. */
  form: string;
  /** Size of the numbers and length of the long marks, as shares of the radius. */
  size: number; mark: number;
  /** How far out the marks begin, and the numbers stand. */
  rim?: number; inner?: number;
  font?: string;
}

const spot = (q: Rect, a: number, r: number): [number, number] => [q.x + q.w / 2 + Math.sin(a) * r * q.w / 2, q.y + q.h / 2 - Math.cos(a) * r * q.h / 2];

/** The bare round, a little darker to its edge as old enamel is. */
export function blank(s: Sheets, q: Rect, d: Dress): void {
  const { colour, form, wear } = s, cx = q.x + q.w / 2, cy = q.y + q.h / 2;
  colour.fillStyle = d.ground; colour.fillRect(q.x, q.y, q.w, q.h);
  form.fillStyle = d.form; form.fillRect(q.x, q.y, q.w, q.h);
  wear.fillStyle = "#000"; wear.fillRect(q.x, q.y, q.w, q.h);
  const g = colour.createRadialGradient(cx, cy, q.w * 0.24, cx, cy, q.w * 0.52);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(38,22,8,0.38)");
  colour.fillStyle = g; colour.fillRect(q.x, q.y, q.w, q.h);
}
/** The marks of a scale with their numbers. */
export function marks(s: Sheets, q: Rect, d: Dress, scale: Scale): void {
  const { colour } = s, rim = d.rim ?? 0.93, R = q.w / 2;
  colour.strokeStyle = colour.fillStyle = d.ink; colour.lineCap = "butt";
  for (const [list, long, wide] of [[scale.short, 0.55, 0.018], [scale.long, 1, 0.034]] as const) for (const v of list) {
    const a = scale.at(v), [x0, y0] = spot(q, a, rim), [x1, y1] = spot(q, a, rim - d.mark * long);
    colour.lineWidth = wide * R; colour.beginPath(); colour.moveTo(x0, y0); colour.lineTo(x1, y1); colour.stroke();
  }
  words(colour, d.size * R, d.font ?? FIGURES);
  for (const v of scale.long) { const [x, y] = spot(q, scale.at(v), d.inner ?? rim - d.mark - d.size * 0.62); colour.fillText(scale.text(v), x, y); }
  colour.lineCap = "round";
}
function words(g: Pen, px: number, font: string): void { g.font = `${px.toFixed(1)}px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; }
/** A few letters across, `y` up from the middle and `size` as shares of the radius. */
export function word(s: Sheets, q: Rect, text: string, y: number, size: number, ink: string, font = LETTERS, x = 0): void {
  words(s.colour, size * q.w / 2, font); s.colour.fillStyle = ink;
  s.colour.fillText(text, q.x + q.w / 2 * (1 + x), q.y + q.h / 2 - y * q.h / 2);
}
/** A band along the rim from one angle to another. */
export function band(s: Sheets, q: Rect, from: number, to: number, r: number, wide: number, style: string): void {
  s.colour.strokeStyle = style; s.colour.lineWidth = wide * q.w / 2; s.colour.lineCap = "butt";
  s.colour.beginPath(); s.colour.arc(q.x + q.w / 2, q.y + q.h / 2, r * q.w / 2, from - Math.PI / 2, to - Math.PI / 2); s.colour.stroke(); s.colour.lineCap = "round";
}
/** Signs that need no words: a wing, the storm's wall, dunes, a haven's gate. Drawn round (0, 0), about as wide as `size` pixels. */
export function sign(g: Pen, what: "wing" | "storm" | "dune" | "gate" | "wind", x: number, y: number, size: number, ink: string): void {
  g.save(); g.translate(x, y); g.scale(size / 24, size / 24); g.strokeStyle = ink; g.lineWidth = 1.9; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
  if (what === "wing") { g.moveTo(-12, 3); g.bezierCurveTo(-8, -6, -2, -6, 0, -2); g.bezierCurveTo(2, -6, 8, -6, 12, 3); g.moveTo(-8.4, -1); g.lineTo(-7, 4); g.moveTo(-4.2, -3.6); g.lineTo(-3.6, 3); g.moveTo(8.4, -1); g.lineTo(7, 4); g.moveTo(4.2, -3.6); g.lineTo(3.6, 3); }
  else if (what === "storm") { g.moveTo(-10, 7); g.bezierCurveTo(-13, 0, -7, -3, -6, -4); g.bezierCurveTo(-5, -10, 3, -10, 4, -5); g.bezierCurveTo(10, -6, 13, 1, 9, 7); g.moveTo(-5, 3); g.lineTo(4, 3); g.moveTo(-2, 7); g.lineTo(7, 7); }
  else if (what === "dune") { g.moveTo(-12, 5); g.bezierCurveTo(-6, 4, -3, -4, 1, -5); g.bezierCurveTo(2, -1, 5, 4, 12, 5); g.moveTo(1, -5); g.bezierCurveTo(0, -1, -1, 2, -4, 5); }
  else if (what === "gate") { g.moveTo(-10, -6); g.lineTo(10, -6); g.moveTo(-6, -6); g.lineTo(-6, 7); g.moveTo(6, -6); g.lineTo(6, 7); }
  else { g.moveTo(-11, -3); g.bezierCurveTo(-4, -5, 2, -1, 7, -3); g.bezierCurveTo(12, -5, 9, -10, 6, -7); g.moveTo(-11, 3); g.bezierCurveTo(-4, 1, 3, 5, 11, 3); }
  g.stroke(); g.restore();
}
/** Small cracks and stains of an old enamel face, always the same for a face. */
export function age(s: Sheets, q: Rect, roll: () => number, much = 1): void {
  const { colour, wear } = s;
  for (let k = 0; k < 9 * much; k++) {
    const a = roll() * 6.3, r = 0.7 + 0.3 * roll(), [x, y] = spot(q, a, r), l = (0.05 + 0.13 * roll()) * q.w;
    colour.strokeStyle = `rgba(60,36,16,${0.1 + 0.2 * roll()})`; colour.lineWidth = 0.8 + roll();
    colour.beginPath(); colour.moveTo(x, y); colour.quadraticCurveTo(x + (roll() - 0.5) * l, y + (roll() - 0.5) * l, x - Math.sin(a) * l, y + Math.cos(a) * l); colour.stroke();
  }
  for (let k = 0; k < 5 * much; k++) { const [x, y] = spot(q, roll() * 6.3, 0.94), r = (0.02 + 0.04 * roll()) * q.w, g = wear.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(255,0,0,0.9)"); g.addColorStop(1, "rgba(255,0,0,0)"); wear.fillStyle = g; wear.fillRect(x - r, y - r, 2 * r, 2 * r); }
}
export const degrees = (d: number): number => d * TURN;
