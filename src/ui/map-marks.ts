// What is drawn over the chart itself and keeps its size however near one looks: small signs, names, the storm, one's own
// bird and the thread to the goal.
import { frontOf } from "../world/chart";
import { rand2 } from "../world/noise";
import type { Storm } from "../world/storm";
import { CLOTH, INK } from "./map-ink";

export type MarkKind = "wave" | "warm" | "cold" | "left" | "cave" | "giant" | "ship" | "falls" | "boat" | "observatory" | "village" | "stair" | "bones" | "courier" | "fallen";
/** Where the world lies on the canvas (device pixels): x on it is ox + x * k. */
export interface View { ox: number; oz: number; k: number; d: number; w: number; h: number }

export const RUST = "#9a3413";
const RING = "M7.6 0A7.6 7.6 0 1 1-7.6 0A7.6 7.6 0 1 1 7.6 0Z";
const HULL = "M-15.5 5C-14.5-.6-9-3.8-2.8-3.8L-4-1.4L-1.8.4L-3 2.4L-1.4 5ZM1.8 5L3 2.6L1.4.6L3.4-1.2L2.6-3.4C8.6-3.2 13.6.4 15.6 5Z", ARM = "M-7-3.7C-9.8-10-7-15.6 2-16.6C6-17 9.6-16 12.4-13.2M-6.4-13L-3.2-7.2M-2.6-15.6L.8-8.4M1.8-16.6L5.2-9.4M6.2-16.6L9-11.2";
const KEEL = "M-12.4 1.4C-11.6 3.4-10.8 4.6-9.6 5.4H9.4C11.4 3.6 12.8.4 13.6-3.6L7.8-2.9L6.6-.2C1.6.7-5.4.3-12.4-2.9C-13.2-3.3-14.2-4.2-15-5.4C-14.6-2.6-13.6-.4-12.4 1.4Z", SPARS = "M.4.4L1.8-17.6M9.4-3.2L10.4-12.6M-7.2-1.2L-6.9-5.4M-6.2-6.2L-13.8 1.2M-6.6-7.6L7.8-18.4M4.6-8.4L13.8-13.6M1.8-17.2L-11.4-3M1.8-17.2L7.2-3M1.7-14.6L10.2-11.8";
const BROKEN = "M-3.7-7.6C-2.3-6.4-1.5-5.1-.9-3.7C2.6-7.5 7.5-8.4 11.6-6.2C7.8-5.9 4-4 1.1-.8L2.1 3.1L5.3 5.6L1.6 5.8L-.9 8.5L-1.4 4.6L-3.4 1.3L-5 1.9L-6.2-.6L-3.7-2.9C-4.2-4.4-4.3-6-3.7-7.6ZM-7.6.6L-6.7 3.1C-8.2 4.5-9.3 6.5-9.8 9.2C-11.2 5.8-10.4 2.4-7.6.6Z";
const SPIRE = "M-9.4 3.4V-7L-5.8-17L-2.2-7V3.4Z", GABLE = "M1.8 3.4V-1.8L6.2-7L10.6-1.8V3.4Z";
const TOWER = "M-7 6L-6.4-2.6A6.4 6.4 0 0 1 6.4-2.6L7 6Z";
interface Sign { /** Filled with cloth, drawn, and filled with ink. */ ground?: string; line: string; solid?: string; wide: number }
const SIGNS: Readonly<Record<MarkKind, Sign>> = {
  // The small wave beside a haven in which there is something one still lacks.
  wave: { line: "M-9 4.5C-4.6 4.5-4-4.5 1.4-4.5C5-4.5 6.6-2 5.8.4C5.2 2.2 2.6 2 2.7.3C2.8-.6 3.6-1.1 4.3-.6M1.4 4.5H9", wide: 1.9 },
  // Havens carry a ring: with a flame, with a closed eye of a gate, or broken and full of sand.
  warm: { ground: RING, line: RING, solid: "M0-5.2C2.9-1.6 3.7 0 3.7 1.7A3.7 3.7 0 0 1-3.7 1.7C-3.7 0-2.9-1.6 0-5.2ZM0 .4C-1.2 1.6-1.5 2.4-1.5 3A1.5 1.5 0 0 0 1.5 3C1.5 2.4 1.2 1.6 0 .4Z", wide: 1.7 },
  cold: { ground: RING, line: RING + "M-5 0L0-4.4L5 0L0 4.4Z", solid: "M0-1.5L1.7 0L0 1.5L-1.7 0Z", wide: 1.7 },
  left: { ground: RING, line: "M7.6-1A7.6 7.6 0 1 0 2.4 7.2M6 4.8A7.6 7.6 0 0 0 7.4 1.8M-5.2 1.4C-3.4-.4-1.6-.4 0 1.2S3.6 2.8 5 1M-3.6 4.2C-2.2 3-.8 3 .6 4.2M-3.6-1.8C-2-3.2-.4-3 1-1.8S3.2-.6 4.4-2", wide: 1.6 },
  cave: { ground: "M-9.5 5.5C-9-2-6-7.6-1-7.8C5-8 8.6-2.6 9.6 5.5Z", line: "M-9.5 5.5C-9-2-6-7.6-1-7.8C5-8 8.6-2.6 9.6 5.5M-11.6 5.6H11.6M5.6-1.6L6.8 2M-6.4-2L-7.4 1.2M3-5L4.2-3", solid: "M-4 5.5C-4.2.8-2.2-2.4.4-2.4C3-2.4 4.4 1 4.2 5.5Z", wide: 1.35 },
  // Its hull broken in two, and the bare arm of one wing that still stands up against the sky.
  giant: { ground: HULL, line: HULL + ARM + "M-11 5V0M-7.4 5V-2M7 5V-1.4M10.8 5V1M-18 5.4H18", wide: 1.3 },
  // High astern and long in the waist, two masts with their slanting yards, the third one over the bow; and the salt it stands in.
  ship: { ground: KEEL, line: KEEL + SPARS + "M-19 5.4H18.6", wide: 1.2 },
  // The edge of the plateau, three threads of water that sway a little on their way down, and what they stir up.
  falls: { ground: "M-15-9.6H15C13.6-6 14.6-1.6 12.8 5H-12.8C-14.6-1.6-13.6-6-15-9.6Z", line: "M-16-9.4C-13-10-9.4-9.6-6.4-9.4C-5.2-9.2-5.6-7-6-5C-6.6-2-5.4.6-6.8 5M6.4-9.4C9.4-9.8 13-9.6 16-9.2M6.4-9.4C5.2-9.2 5.6-7 6-5C6.6-2 5.4.6 6.8 5M-2.9-8.6C-2.2-5.4-3.8-2.2-2.7 1M.2-9C.8-4.6-.8-1 .3 4M3-8.4C2.4-5 3.8-2.4 2.8.2M-12.6-5.4L-9.6-5.2M-12-.6L-9.8-.8M12.6-4.6L9.8-4.8M12 .8L10 .6M-11.8 8.8C-9.9 7.2-8 7.2-6.1 8.8S-2.3 10.4-.4 8.8S3.4 7.2 5.3 8.8S9.1 10.4 11 8.8", wide: 1.15 },
  // A small boat on its side, and an oar upright beside it.
  boat: { ground: "M-7.6-1.6C-6.4 2.6-3 4.6 1 4.4C4.4 4.2 6.6 2.4 7.8-.6C3 .8-3 .6-7.6-1.6Z", line: "M-7.6-1.6C-6.4 2.6-3 4.6 1 4.4C4.4 4.2 6.6 2.4 7.8-.6C3 .8-3 .6-7.6-1.6ZM-1.2.2L.6-7.4M9.8 4.6V-5.4M9.8-5.4L11-9H8.6ZM-10 4.8H12.4", wide: 1.1 },
  // A round tower on the edge of the crater, its dome open, and what still looks out of it.
  observatory: { ground: TOWER, line: TOWER + "M-7.8-2.6H7.8M-2.6-8.7C-2.3-6.4-2.2-4.6-2.2-2.6M1.4-8.9C1.6-6.8 1.7-4.6 1.7-2.6M-16 6H9.8C12.2 6.6 13.6 8.4 15.4 11.4", solid: "M-1.1-4.6L-9.9-14.4L-7.2-16.6L.9-6.2ZM-1.4 6V2.6A1.5 1.5 0 0 1 1.6 2.6V6Z", wide: 1.3 },
  // A spire and a gable that stand out of the waves.
  village: { ground: SPIRE + GABLE, line: "M-9.4 3V-7L-5.8-17L-2.2-7V3M-10.6-7H-1M1.8 3V-1.8L6.2-7L10.6-1.8V3M-16 5.2C-13.8 3.2-11.6 3.2-9.4 5.2S-5 7.2-2.8 5.2S1.6 3.2 3.8 5.2S8.2 7.2 10.4 5.2S14.4 3.4 16 4.6M-9.6 9.6C-7.8 8.2-6 8.2-4.2 9.6S-.6 11 1.2 9.6S4.8 8.2 6.6 9.6S9.4 10.8 10.6 10", solid: "M-7.2-1.4V-4A1.4 1.4 0 0 1-4.4-4V-1.4ZM4.9-1.6A1.3 1.3 0 1 0 7.5-1.6A1.3 1.3 0 1 0 4.9-1.6Z", wide: 1.25 },
  // Steps that go down in the sand, between two old stones.
  stair: { ground: "M-9 6V-5.6L-5.6-6.6V6ZM5.6 6V-6.6L9-5.6V6Z", line: "M-9 6V-5.6L-5.6-6.6V6M5.6 6V-6.6L9-5.6V6M-12.4 6H12.4", solid: "M-4.2-3.2H4.2V-1.4H-4.2ZM-3.4.2H3.4V1.8H-3.4ZM-2.6 3.4H2.6V4.8H-2.6Z", wide: 1.35 },
  // What one sees who flies into the ribs: one arch behind the other, open at the top.
  bones: { line: "M-10.4 5.4C-13-3.4-10-12-2.6-16.2M10.4 5.4C13-3.4 10-12 2.6-16.2M-6.4 5.4C-8.2-1-6.4-7.2-1.9-10.4M6.4 5.4C8.2-1 6.4-7.2 1.9-10.4M-3 5.4C-3.9 1.6-3-2.2-1-4.6M3 5.4C3.9 1.6 3-2.2 1-4.6M-16.4 5.6H16.4", wide: 1.45 },
  // A bird like one's own, one wing torn off.
  courier: { line: "", solid: BROKEN, wide: 0.6 },
  fallen: { line: "M-4 9.4H4V13H-4Z", solid: BROKEN, wide: 1.1 },
};
const BIRD = "M0-10C1.3-7.8 1.7-5.6 1.8-3.8C6.4-6.8 12-6.2 16.5-1C12-2.6 6.6-1 1.8 1.6L1.3 5.2L4.4 9.8L0 8.2L-4.4 9.8L-1.3 5.2L-1.8 1.6C-6.6-1-12-2.6-16.5-1C-12-6.2-6.4-6.8-1.8-3.8C-1.7-5.6-1.3-7.8 0-10Z";
const SIDE = 44;
const printed = new Map<string, HTMLCanvasElement>();
/** A sign, printed once for this screen and then only laid down. */
function sign(kind: MarkKind | "bird", d: number): HTMLCanvasElement {
  const key = kind + d;
  let c = printed.get(key);
  if (c) return c;
  c = document.createElement("canvas"); c.width = c.height = Math.ceil(SIDE * d);
  const g = c.getContext("2d")!; g.translate(c.width / 2, c.height / 2); g.scale(d, d); g.lineCap = g.lineJoin = "round";
  if (kind === "bird") {
    const p = new Path2D(BIRD); g.strokeStyle = CLOTH; g.lineWidth = 4.5; g.globalAlpha = 0.9; g.stroke(p); g.globalAlpha = 1; g.fillStyle = RUST; g.fill(p); g.lineWidth = 0.8; g.strokeStyle = "#4d1a0b"; g.stroke(p);
  } else {
    const s = SIGNS[kind], line = new Path2D(s.line), size = kind === "courier" || kind === "fallen" || kind === "boat" ? 0.86 : kind === "cave" || kind === "giant" || kind === "ship" || kind === "falls" || kind === "observatory" || kind === "village" || kind === "stair" || kind === "bones" ? 1.06 : 1.28;
    g.scale(size, size);
    // (Round it a little bare cloth, or it would be lost among the dunes.)
    g.strokeStyle = CLOTH; g.globalAlpha = 0.86; g.lineWidth = s.wide + 4.2; g.stroke(line); if (s.solid && !s.ground) g.stroke(new Path2D(s.solid)); g.globalAlpha = 1;
    if (s.ground) { g.fillStyle = "#e6dabf"; g.fill(new Path2D(s.ground)); }
    g.strokeStyle = g.fillStyle = kind === "wave" ? "#1d5a86" : INK; g.lineWidth = s.wide; g.stroke(line);
    if (s.solid) g.fill(new Path2D(s.solid), "evenodd");
  }
  printed.set(key, c);
  return c;
}
/** All of them, one after the other, long before the first is needed. */
export function* print(d: number): Generator<undefined, void> { for (const kind of [...Object.keys(SIGNS), "bird"] as (MarkKind | "bird")[]) { sign(kind, d); yield; } }
/** A new screen, or the chart is put away. */
export const unprint = (): void => { for (const c of printed.values()) c.width = c.height = 0; printed.clear(); };

/** Seen from far up the signs are a little smaller, or they would stand on one another; and crashed couriers, of which there are most, step back. */
const sizeAt = (v: View, kind: MarkKind): number => { const near = Math.max(0, Math.min(1, (v.k / v.d - 0.016) / 0.016)); return kind === "courier" || kind === "boat" ? 0.68 + 0.32 * near : 0.8 + 0.2 * near; };
export function mark(g: CanvasRenderingContext2D, v: View, kind: MarkKind, x: number, z: number, shown: number): void {
  const s = sign(kind, v.d), size = sizeAt(v, kind), side = s.width * size, px = v.ox + x * v.k - side / 2, py = v.oz + z * v.k - side / 2;
  if (px < -side || py < -side || px > v.w || py > v.h) return;
  g.globalAlpha = shown; if (size === 1) g.drawImage(s, Math.round(px), Math.round(py)); else g.drawImage(s, px, py, side, side); g.globalAlpha = 1;
}
export function bird(g: CanvasRenderingContext2D, v: View, x: number, y: number, heading: number, size = 1): void {
  const s = sign("bird", v.d);
  g.save(); g.translate(x, y); g.rotate(heading); g.scale(size, size); g.drawImage(s, -s.width / 2, -s.width / 2); g.restore();
}
/** A friend: a wing in their colour with a dark rim, flying where they fly; larger once one has touched it. */
export function friend(g: CanvasRenderingContext2D, v: View, x: number, z: number, heading: number, colour: string, strong: boolean): void {
  const px = v.ox + x * v.k, py = v.oz + z * v.k, s = (strong ? 1.35 : 1) * v.d, k = Math.min(1, Math.max(0, Math.min(px, v.w - px, py, v.h - py) / (12 * v.d) + 1)); if (k <= 0) return;
  g.save(); g.translate(px, py); g.rotate(heading); g.scale(s, s); g.beginPath(); g.moveTo(0, -9); g.lineTo(12, 6); g.lineTo(0, 1.5); g.lineTo(-12, 6); g.closePath();
  g.lineJoin = "round"; g.lineWidth = 4.5; g.strokeStyle = "#f3e6cd"; g.stroke(); g.lineWidth = 2; g.strokeStyle = "#2b1c12"; g.stroke(); g.fillStyle = colour; g.fill(); g.restore();
}
/** Whether a name goes to the left of its sign: where the chart ends on the right, or where it would lie over more of the other signs. (All in pixels of the chart.) */
export function turned(px: number, py: number, off: number, wide: number, end: number, d: number, signs: readonly (readonly [number, number])[]): boolean {
  if (px + off + wide > end - 8 * d) return true;
  if (px - off - wide < 8 * d) return false;
  const under = (from: number): number => signs.filter(([x, y]) => (x !== px || y !== py) && Math.abs(y - py) < 19 * d && x > from - 15 * d && x < from + wide + 15 * d).length;
  return under(px + off) > under(px - off - wide);
}
/** A name beside its sign, on the side where there is room. `others`: all signs of the chart. */
export function name(g: CanvasRenderingContext2D, v: View, text: string, x: number, z: number, shown: number, strong: boolean, others: readonly { goal: { x: number; z: number } }[] = []): void {
  const px = v.ox + x * v.k, py = v.oz + z * v.k, off = (strong ? 20 : 15) * v.d;
  if (px < -6 * v.d || py < -6 * v.d || px > v.w + 6 * v.d || py > v.h + 6 * v.d) return;
  const size = (strong ? 18 : 16.5) * v.d; g.font = `400 ${size}px Federo, serif`; g.textBaseline = "middle"; g.lineJoin = "round";
  const wide = g.measureText(text).width, aside = turned(px, py, off, wide, v.w, v.d, others.map(({ goal }) => [v.ox + goal.x * v.k, v.oz + goal.z * v.k] as const)) ? -off - wide : off;
  g.globalAlpha = shown * 0.9; g.strokeStyle = CLOTH; g.lineWidth = 4.5 * v.d; g.strokeText(text, px + aside, py); g.globalAlpha = shown;
  g.fillStyle = INK; g.fillText(text, px + aside, py); g.globalAlpha = 1;
}

/** The thread from the bird to the goal, sewn through the cloth; `sewn`: how much of it is there. */
export function thread(g: CanvasRenderingContext2D, v: View, ax: number, az: number, bx: number, bz: number, sewn: number): void {
  const { d } = v, x0 = v.ox + ax * v.k, y0 = v.oz + az * v.k, x1 = v.ox + bx * v.k, y1 = v.oz + bz * v.k, l = Math.hypot(x1 - x0, y1 - y0), from = 17 * d, to = l - 15 * d;
  if (to - from < 8 * d) return;
  const ux = (x1 - x0) / l, uy = (y1 - y0) / l, bow = Math.min(18 * d, l * 0.05), at = (s: number): [number, number] => { const b = 4 * bow * (s / l) * (1 - s / l); return [x0 + ux * s - uy * b, y0 + uy * s + ux * b]; };
  // Only as much of it as is on the sheet: seen from close by it may be very long.
  const edge = (p: number, u: number, size: number): [number, number] => Math.abs(u) < 1e-6 ? [-Infinity, Infinity] : u > 0 ? [(-60 * d - p) / u, (size + 60 * d - p) / u] : [(size + 60 * d - p) / u, (-60 * d - p) / u];
  const [a0, a1] = edge(x0, ux, v.w), [b0, b1] = edge(y0, uy, v.h), step = 11 * d, stitch = new Path2D(), low = new Path2D();
  for (let s = Math.max(from, from + Math.ceil((Math.max(a0, b0) - from) / step) * step); s < Math.min(from + (to - from) * sewn, a1, b1); s += step) {
    const [px, py] = at(s), [qx, qy] = at(Math.min(to, s + step * 0.62));
    stitch.moveTo(px, py); stitch.lineTo(qx, qy); low.moveTo(px + d, py + 1.3 * d); low.lineTo(qx + d, qy + 1.3 * d);
  }
  g.lineCap = "round"; g.lineWidth = 2.5 * d; g.strokeStyle = "rgba(70,44,26,.34)"; g.stroke(low); g.lineWidth = 2.1 * d; g.strokeStyle = RUST; g.stroke(stitch);
}
/** Round what is the goal. */
export function chosen(g: CanvasRenderingContext2D, v: View, x: number, z: number, shown: number): void {
  const { d } = v; g.beginPath(); g.arc(v.ox + x * v.k, v.oz + z * v.k, 15 * d, 0, 6.2832); g.lineWidth = 2 * d; g.lineCap = "round"; g.strokeStyle = RUST; g.globalAlpha = shown; g.setLineDash([5.6 * d, 4.87 * d]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
}

/** The storm: the line it has reached, and behind it strokes that thin out, as one draws what one would rather not go near. */
export function front(g: CanvasRenderingContext2D, v: View, s: Storm, t: number): void {
  const { k, d, w, h } = v, far = Math.hypot(w, h) * 0.55 / k, cx = (w / 2 - v.ox) / k, cz = (h / 2 - v.oz) / k, step = Math.max(45, 5 * d / k), { line, first } = frontOf(s, t, cx, cz, far, step), n = line.length / 2;
  // Backwards, away from where it is going.
  const bx = -Math.sin(s.heading), by = Math.cos(s.heading), deep = Math.min(120 * d, Math.max(46 * d, 3400 * k)), px = (i: number): number => v.ox + line[i * 2] * k, py = (i: number): number => v.oz + line[i * 2 + 1] * k;
  const mx = v.ox + (s.x + ((cx - s.x) * Math.cos(s.heading) + (cz - s.z) * Math.sin(s.heading)) * Math.cos(s.heading)) * k, my = v.oz + (s.z + ((cx - s.x) * Math.cos(s.heading) + (cz - s.z) * Math.sin(s.heading)) * Math.sin(s.heading)) * k;
  const shade = g.createLinearGradient(mx, my, mx + bx * deep * 1.6, my + by * deep * 1.6); shade.addColorStop(0, "rgba(104,66,40,.36)"); shade.addColorStop(0.5, "rgba(120,82,54,.22)"); shade.addColorStop(1, "rgba(130,96,66,.17)");
  // Its brow, billow by billow.
  const ends = [0]; for (let j = Math.ceil(first / 3); j * 3 + 1 < first + n; j++) { const i = j * 3 + Math.floor(2 * rand2(j, 3, 981)) - first; if (i > 0) ends.push(i); }
  const brow = (p: Path2D): Path2D => { p.moveTo(px(0), py(0)); for (let q = 1; q < ends.length; q++) { const i = ends[q - 1], to = ends[q], high = Math.hypot(px(to) - px(i), py(to) - py(i)) * 0.62; p.quadraticCurveTo((px(i) + px(to)) / 2 - bx * high, (py(i) + py(to)) / 2 - by * high, px(to), py(to)); } return p; };
  const area = brow(new Path2D()), all = 3 * (w + h), end = ends[ends.length - 1];
  area.lineTo(px(end) + bx * all, py(end) + by * all); area.lineTo(px(0) + bx * all, py(0) + by * all); area.closePath(); g.fillStyle = shade; g.fill(area);
  const strokes = new Path2D(), light = new Path2D(), sx = bx * 0.86 - by * 0.5, sy = by * 0.86 + bx * 0.5, many = Math.max(1, Math.round(step * k / (6.2 * d)));
  for (let i = 0; i + 1 < n; i++) for (let q = 0; q < many; q++) {
    const u = q / many, x = px(i) + (px(i + 1) - px(i)) * u, y = py(i) + (py(i + 1) - py(i)) * u, one = deep * (0.34 + 0.36 * rand2(first + i, q, 981)), on = one + deep * (0.24 + 0.4 * rand2(first + i, q + 40, 981));
    strokes.moveTo(x, y); strokes.lineTo(x + sx * one, y + sy * one);
    light.moveTo(x + sx * (one + 7 * d), y + sy * (one + 7 * d)); light.lineTo(x + sx * on, y + sy * on);
  }
  g.lineCap = "round"; g.lineWidth = 1.15 * d; g.strokeStyle = "rgba(78,36,18,.78)"; g.stroke(strokes); g.lineWidth = 0.8 * d; g.strokeStyle = "rgba(78,36,18,.42)"; g.stroke(light);
  g.lineWidth = 1.7 * d; g.strokeStyle = "#5e2712"; g.stroke(brow(new Path2D()));
}

/** How long a round number of kilometres is, in the lower left corner. */
export function measure(g: CanvasRenderingContext2D, v: View, unit: string): void {
  const { d, k } = v, km = [1, 2, 5, 10].find((n) => n * 1000 * k > 44 * d) ?? 10, l = km * 1000 * k, x = 16 * d, y = v.h - 17 * d, p = new Path2D();
  p.moveTo(x, y - 4 * d); p.lineTo(x, y); p.lineTo(x + l, y); p.lineTo(x + l, y - 4 * d); p.moveTo(x + l / 2, y - 2.5 * d); p.lineTo(x + l / 2, y);
  g.lineCap = "round"; g.lineWidth = 4.5 * d; g.strokeStyle = CLOTH; g.globalAlpha = 0.8; g.stroke(p); g.globalAlpha = 1; g.lineWidth = 1.3 * d; g.strokeStyle = INK; g.stroke(p);
  g.font = `400 ${12 * d}px B612, sans-serif`; g.textBaseline = "alphabetic"; g.lineWidth = 4 * d; g.strokeStyle = CLOTH; g.globalAlpha = 0.85; const text = km + " " + unit; g.strokeText(text, x + 4 * d, y - 7 * d); g.globalAlpha = 1; g.fillStyle = INK; g.fillText(text, x + 4 * d, y - 7 * d);
}
