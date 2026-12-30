// The great bellows of the ironworks: two lungs of hide as tall as a house, a beam over them that rocks, and a wheel with which one drives it. With every breath the fire roars and the river grows white; and at the far wall a gear climbs one tooth
// farther and draws up a slab of iron. How it goes stands here; whoever draws it (render/inside/works/iron.ts) shows it.
import { mix, TAU, type P3, type Surface } from "../form";
import { BAR, BRIGHT, CRACK, glowing, HIDE, kit, PLATES, TIMBER, type Bar, type Kit } from "./kit";
import { LUNGS, SLAB, WHEEL } from "./hall";

/** How tall a lung is at rest, and how long the rod is that carries it from the beam. */
export const LUNG = { high: 3.75, folds: 7, /** Its folds: their middle, and how deep they are at rest. */ mid: 0.79, deep: 0.27 } as const;
const ROD = LUNGS.beam - WHEEL.y;
/** So much higher than it stands is laid out what the shader brings to its place itself (m): there is nothing else there. */
export const GEAR = 100;
export interface Bellows {
  /** How far the wheel has turned (radians), and how fast it does. */
  turn: number; speed: number;
  /** So many breaths since the beginning; how hard they blow just now, 0 to 1. */
  breaths: number; blow: number;
  /** How far the slab is drawn up, 0 to 1. */
  open: number;
}
export const newBellows = (open = 0): Bellows => ({ turn: 0, speed: 0, breaths: 0, blow: 0, open });
/** After so many breaths the slab is up. Half a turn of the wheel is one: one lung empties itself while the other one fills. */
export const BREATHS = 6, FAST = 0.86;
/** How the beam stands for a wheel that has turned so far: it hangs on a rod from a pin on the wheel (radians). */
export function beamAt(turn: number): { beam: number; pin: readonly [number, number]; rod: number } {
  const px = WHEEL.x + WHEEL.crank * Math.sin(turn), py = WHEEL.y + WHEEL.crank * Math.cos(turn); let a = 0; for (let i = 0; i < 3; i++) { const dx = LUNGS.mid + LUNGS.rocker * Math.cos(a) - px; a = Math.asin(Math.max(-0.6, Math.min(0.6, (py + Math.sqrt(ROD * ROD - dx * dx) - LUNGS.beam) / LUNGS.rocker))); }
  return { beam: a, pin: [px, py], rod: Math.atan2(px - (LUNGS.mid + LUNGS.rocker * Math.cos(a)), LUNGS.beam + LUNGS.rocker * Math.sin(a) - py) };
}
/** How tall each lung is. */
export const lungAt = (k: 0 | 1, beam: number): number => LUNG.high + (k ? 1 : -1) * LUNGS.arm * Math.sin(beam);
/** One step: `held`: somebody turns the wheel. It is heavy; and it runs on for a while. Tells what has just happened: a breath has begun, and once that the slab has come up. */
export function turnBellows(b: Bellows, held: boolean, dt: number): "breath" | "opens" | null {
  b.speed += ((held ? FAST : 0) - b.speed) * (1 - Math.exp(-(held ? 0.8 : 0.7) * dt)); if (!held && b.speed < 0.02) b.speed = 0;
  const before = Math.floor(b.turn / Math.PI + 0.5); b.turn += b.speed * dt; const now = Math.floor(b.turn / Math.PI + 0.5); b.blow += (Math.min(1, b.speed / FAST) * Math.abs(Math.sin(b.turn)) ** 1.4 - b.blow) * (1 - Math.exp(-7 * dt));
  // (With each breath it climbs by one tooth, and not all at once.)
  const to = Math.min(1, b.breaths / BREATHS), was = b.open; b.open = Math.max(b.open, Math.min(to, b.open + 0.16 * dt)); if (was < 1 && b.open >= 1) return "opens"; if (now > before) { b.breaths++; return "breath"; } return null;
}

const made = (f: (k: Kit) => void): Surface[] => { const k = kit(); f(k); return k.surfaces; };
/** One lung, standing on its plinth at the origin, with its rod: what lies over `LUNG.high` moves up and down as one, what lies below folds. */
export const lung = (): Surface[] => made((k) => {
  const { high, folds, mid: r, deep } = LUNG, rod = LUNGS.beam - LUNGS.plinth - high; const rows: [number, number][] = []; for (let i = 0; i <= folds * 2; i++) { const y = 0.10 + (high - 0.20) * i / (folds * 2), out = i % 2; rows.push([r + (out ? 0.5 : -0.5) * deep, y]); if (out) rows.push([r + 0.5 * deep, y + 0.03]); }
  // (Sewn of many hides, no fold like the next: here it sags, there it has been drawn in by a cord.)
  const N = 32; k.net("lung", { ...HIDE, tint: [0.115, 0.066, 0.041], shine: 0.20, rough: 1.5 }, rows.map(([q, y], j) => Array.from({ length: N + 1 }, (_, i): P3 => { const a = TAU * i / N, out = q > r ? 1 : 0.35, b = q + out * (0.020 * Math.sin(a * 5 + j * 2.1) + 0.016 * Math.sin(a * 13 + j * 1.3) + 0.012 * Math.sin(a * 21 + j)); return [Math.sin(a) * b, y + (j % 2 ? 0.030 * Math.sin(a * 3 + j * 1.7) + 0.012 * Math.sin(a * 9 + j) : 0), Math.cos(a) * b]; })), (p, u) => [u * 5.2, p[1] * 1.35]);
  k.bars("lung cords", { ...BAR, tint: [0.33, 0.25, 0.155], shine: 0.03 }, Array.from({ length: folds - 1 }, (_, i): Bar => { const y = 0.10 + (high - 0.20) * (i + 1) / folds, q = r - 0.5 * deep + 0.018; return { at: Array.from({ length: 17 }, (_, n): P3 => { const a = TAU * n / 16; return [Math.sin(a) * q, y, Math.cos(a) * q]; }), r: 0.022, shut: true }; }), 4);
  for (const [n, y] of [["foot", 0], ["head", high - 0.12]] as const) { k.turned("lung " + n, TIMBER, 0, y, 0, [[0.86, 0], [0.90, 0.02], [0.90, 0.11], [0.86, 0.13], [0.02, 0.135]], { round: 24, fine: 1 }); k.turned(`lung ${n} hoop`, PLATES, 0, y + 0.03, 0, [[0.90, 0], [0.915, 0.005], [0.915, 0.055], [0.90, 0.06]], { round: 24, fine: 1 }); }
  k.bars("lung iron", BAR, [{ at: [[0, high, 0], [0, high + rod, 0]], r: 0.045 }, { at: [[0, high + 0.01, 0], [0, high + 0.12, 0], [0, high + 0.30, 0]], r: [0.20, 0.16, 0.05] }, { at: [[-0.85, high + 0.05, 0], [0.85, high + 0.05, 0]], r: 0.04, flat: 0.06 }, { at: [[0, high + 0.05, -0.85], [0, high + 0.05, 0.85]], r: 0.04, flat: 0.06 }, { at: [[0, high + rod, -0.16], [0, high + rod, 0.16]], r: 0.10 }], 8);
});
/** The shaft (along z, its middle over the lungs), the beam across it, the shorter arm at its front end that the wheel moves; and at its far end, on the wall over the slab, a gear. */
const beam = (): Surface[] => made((k) => {
  const { arm, rocker, z, front } = LUNGS, f = front - z, up: P3 = [0, 1, 0]; k.bars("beam", TIMBER, [{ at: [[-arm - 0.32, 0, 0], [-arm * 0.5, 0.06, 0], [0, 0.11, 0], [arm * 0.5, 0.06, 0], [arm + 0.32, 0, 0]], r: 0.15, flat: 0.19, up }, { at: [[0, 0, -5.25], [0, 0, f + 0.25]], r: 0.115 }, { at: [[-0.25, 0.02, f], [rocker * 0.5, 0.02, f], [rocker + 0.16, 0, f]], r: [0.09, 0.09, 0.07], flat: 0.13, up }], 8);
  const straps: Bar[] = []; for (const x of [-arm - 0.18, -arm + 0.20, -0.36, 0.36, arm - 0.20, arm + 0.18]) straps.push({ at: [[x - 0.035, 0.035 * (1 - Math.abs(x) / arm) + 0.02, 0], [x + 0.035, 0.035 * (1 - Math.abs(x) / arm) + 0.02, 0]], r: 0.172, flat: 0.235 }); for (const q of [-0.32, 0.32, f - 0.16, f + 0.16, -1.6, 1.75]) straps.push({ at: [[0, 0, q - 0.04], [0, 0, q + 0.04]], r: 0.135 }); straps.push({ at: [[rocker, 0, f - 0.12], [rocker, 0, f + 0.12]], r: 0.11 });
  // (Struts keep the beam from bending.)
  for (const e of [-1, 1]) straps.push({ at: [[e * arm, 0.18, 0], [0, 0.72, 0]], r: 0.022 }); straps.push({ at: [[0, 0.05, 0], [0, 0.75, 0]], r: 0.05 }); k.bars("beam iron", BAR, straps, 8);
});
/** The rod from the pin on the wheel up to the beam: its foot is the origin. */
const crankRod = (): Surface[] => made((k) => { k.bars("crank rod", BAR, [{ at: [[0, 0.08, 0], [0, ROD * 0.5, 0], [0, ROD - 0.08, 0]], r: [0.035, 0.055, 0.035], flat: 0.03, up: [0, 0, 1] }, { at: [[0, 0, -0.05], [0, 0, 0.05]], r: 0.095 }, { at: [[0, ROD, -0.05], [0, ROD, 0.05]], r: 0.095 }], 8); });
/** The wheel, its axle along z: a heavy rim, eight spokes a little bent, and pegs on its rim to turn it by. */
const driveWheel = (): Surface[] => made((k) => {
  const { r, crank } = WHEEL, back = LUNGS.front - WHEEL.z, on = (a: number, q: number, z = 0): P3 => [Math.sin(a) * q, Math.cos(a) * q, z], rim: P3[][] = [[r - 0.13, -0.05], [r - 0.10, -0.075], [r - 0.02, -0.08], [r, -0.06], [r, 0.06], [r - 0.02, 0.08], [r - 0.10, 0.075], [r - 0.13, 0.05], [r - 0.13, -0.05]].map(([q, z]) => Array.from({ length: 49 }, (_, i) => on(-TAU * i / 48, q, z)));
  k.net("wheel rim", PLATES, rim, (_, u, v) => [u * TAU * r, v * 0.5]); k.bars("wheel spokes", BAR, [...Array.from({ length: 8 }, (_, i): Bar => { const a = TAU * i / 8; return { at: [on(a, 0.10), on(a + 0.10, r * 0.45), on(a + 0.06, r - 0.11)], r: [0.055, 0.040, 0.048], flat: 0.035, up: [0, 0, 1] }; }), { at: [[0, 0, -0.75], [0, 0, 0.14]], r: 0.085 }, { at: [[0, 0, -0.12], [0, 0, 0.12]], r: 0.17 }, { at: [on(0, 0, back + 0.06), on(0, crank + 0.08, back + 0.06)], r: [0.11, 0.08], flat: 0.04, up: [0, 0, 1] }, { at: [on(0, crank, back - 0.09), on(0, crank, -0.02)], r: 0.045 }], 8);
  k.bars("wheel pegs", { ...BRIGHT, tint: [0.30, 0.22, 0.15], shine: 0.4 }, Array.from({ length: 8 }, (_, i): Bar => { const a = TAU * (i + 0.5) / 8, q = r - 0.065; return { at: [on(a, q, 0.05), on(a, q, 0.11), on(a, q, 0.20), on(a, q, 0.29), on(a, q, 0.33)], r: [0.020, 0.024, 0.030, 0.027, 0.004] }; }), 6);
});
/** Beam, rod and wheel in one, to be drawn at once: the rod is laid out `GEAR` metres higher than it stands, the wheel twice as high; whoever draws them brings each to its place. */
export const engine = (): Surface[] => [beam(), crankRod(), driveWheel()].flatMap((all, i) => all.map((s): Surface => { const h = i * GEAR, { at, lay } = s; return i ? { ...s, at: (u, v) => { const p = at(u, v); return [p[0], p[1] + h, p[2]]; }, lay: lay && ((p, u, v) => lay([p[0], p[1] - h, p[2]], u, v)) } : s; }));
/** The slab before the way behind the bellows, standing on the floor at the origin, its face along +z; a chain leads up from it to the gear (whatever of it is higher than that has been wound up). The gear itself belongs to it too: it is laid out `GEAR` metres higher, where nothing else is, and brought to its place by whoever draws it. */
export const slab = (): Surface[] => made((k) => {
  const w = SLAB.half + 0.16, h = SLAB.high + 0.14; k.add("slab", PLATES, 4, 5, (u, v) => [mix(-w, w, u), mix(0.035, h, v), 0.09], (p) => [p[0] + 0.35, p[1] + 0.03]); k.add("slab back", PLATES, 1, 1, (u, v) => [mix(w, -w, u), mix(0.02, h, v), -0.02]); k.bars("slab frame", BAR, [{ at: [[-w, 0.02, 0.05], [-w, h, 0.05]], r: 0.05, flat: 0.075, up: [0, 0, 1] }, { at: [[w, 0.02, 0.05], [w, h, 0.05]], r: 0.05, flat: 0.075, up: [0, 0, 1] }, { at: [[-w, h, 0.05], [w, h, 0.05]], r: 0.06, flat: 0.08, up: [0, 0, 1] }, { at: [[-w, 0.095, 0.05], [w, 0.095, 0.05]], r: 0.06, flat: 0.08, up: [0, 0, 1] }, { at: [[-w, h * 0.52, 0.06], [w, h * 0.52, 0.06]], r: 0.045, flat: 0.06, up: [0, 0, 1] }, { at: [[-0.42, h + 0.02, 0.05], [0, h + 0.42, 0.05], [0.42, h + 0.02, 0.05]], r: 0.030 }], 8);
  // (It does not quite reach the floor: whoever looks closely sees that a light burns behind it. This one stays on the floor when it goes up.)
  k.add("light under it", { ...glowing(CRACK), tint: [0.20, 0.18, 0.16] }, 6, 3, (u, v) => [mix(-SLAB.half - 0.05, SLAB.half + 0.05, u), 0.006, mix(0.42, 0.04, v)], (_, u, v) => [u * 2 - 1, v]); k.surfaces[k.surfaces.length - 1].gives = [1.05, 0.56, 0.23];
  k.gear("climber", PLATES, [0, GEAR, 0.18], [0, 0, 1], 0.44, 14, 0.12, 0.10);
  k.chains("chain", Array.from({ length: 16 }, (_, i): [P3, P3] => [[0, h + 0.40 + i * 0.4, 0.05], [0, h + 0.80 + i * 0.4, 0.05]]), 0.10);
});
