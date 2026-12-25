// Chimneys and furnaces: round walls of basalt held together by bands of iron, the gallery from which a furnace is fed, and the
// fire in its mouth.
import type { Furnace, Stack } from "../../world/forge";
import { within } from "./basalt";
import { clamp, DRESSED, HOT, IRON, type Kit, mix, RUNNING, smooth, TAU } from "./kit";
import { perch, type P3 } from "./pieces";

/** A round wall of blocks: its radius at some heights. The courses run round it. */
export function round(k: Kit, x: number, y: number, z: number, rings: readonly (readonly [number, number, number?])[], sides: number, soot: (h: number) => number, ragged = 0): void {
  const n = rings.length - 1, mean = rings.reduce((s, r) => s + r[0], 0) / rings.length;
  k.sheet(sides, n, (u, v, p) => {
    const j = Math.round(v * n), [r, h, light] = rings[j], a = -u * TAU - Math.PI / 2, rough = ragged && h > ragged ? 2.6 * k.uneven(Math.cos(a) * 0.7 + x, Math.sin(a) * 0.7 + z, 1, 65) - 0.8 + 0.5 * k.uneven(Math.cos(a) * 3 + x, Math.sin(a) * 3 + z, 1, 66) : 0;
    p.x = x + Math.cos(a) * r; p.z = z + Math.sin(a) * r; p.y = y + h + rough; p.a = 100 + u * Math.round(TAU * mean / 1.02) * 1.02; p.b = 2; p.c = soot(h); p.open = light ?? 0.95;
  }, true);
}
/** A band of iron round something. */
export function hoop(k: Kit, x: number, y: number, z: number, r: number, sides: number, half = 0.11): void { k.use(IRON, 0); k.turned(x, y - half, z, [[r, 0], [r + 0.07, 0.01], [r + 0.07, half * 2 - 0.01], [r, half * 2]], sides); }

export function* chimney(k: Kit, s: Stack): Generator<void> {
  const tall = s.top - s.y, R = (h: number): number => mix(s.r0, s.r1, clamp(h / tall, 0, 1)), soot = (h: number): number => 0.75 * smooth(tall * 0.62, tall, h) + 0.08;
  if (s.square) {
    // A little one: four sides, a slab on stones over its mouth or a pot of clay.
    k.use(DRESSED, 0, 0.4); const n = Math.max(2, Math.round(tall / 2.4));
    for (let q = 0; q < 4; q++) within(k, { x: s.x, y: s.y, z: s.z, turn: q * Math.PI / 2 }, () => { k.sheet(1, n, (u, v, p) => { const r = R(v * tall); p.x = (u - 0.5) * 2 * r; p.y = v * tall; p.z = r; p.a = 9; p.b = 2; p.c = soot(v * tall); p.open = 0.95; }); });
    k.use(DRESSED, 0, 0.3); if (!s.broken) k.box(s.x, s.top - 0.05, s.z, s.r1 + 0.14, 0.13, s.r1 + 0.14, 0, 0, 0, true);
    k.use(DRESSED, 0, 0.1); { const f = k.points; for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) k.point(s.x + a * s.r1 * 0.72, s.top + (s.broken ? 0 : 0.09), s.z + b * s.r1 * 0.72, 0, 1, 0, 9, 2, 1, 0, 0.1); k.quad(f, f + 1, f + 2, f + 3); }
    if (s.smoke > 0) k.smokes.push({ x: s.x, y: s.top + 0.1, z: s.z, strong: s.smoke, great: s.r1 * 0.75 }); else if (!s.broken) perch(k, s.x, s.top + 0.1, s.z);
    return;
  }
  const sides = s.r0 > 3 ? 18 : 14, rows = Math.max(3, Math.round(tall / 3.4)), body: [number, number, number?][] = [];
  // A square foot first, then the round shaft.
  const foot = Math.min(5.2, tall * 0.13); within(k, { x: s.x, y: s.y, z: s.z, turn: 0 }, () => { for (let q = 0; q < 4; q++) within(k, { x: 0, y: 0, z: 0, turn: q * Math.PI / 2 }, () => { const r = s.r0 + 0.55; k.use(DRESSED, 0, 0.45); k.sheet(3, 2, (u, v, p) => { p.x = (u - 0.5) * 2 * r; p.y = -1 + v * (foot + 1); p.z = r; p.a = 9; p.b = p.y; p.open = 0.9; }); k.use(DRESSED, 0, 0.45); k.box(0, foot + 0.12, r - 0.15, r + 0.12, 0.2, 0.32, 0, 0, 0, true); }); k.use(DRESSED, 0, 0.45); k.sheet(1, 1, (u, v, p) => { const r = s.r0 + 0.5; p.x = (u - 0.5) * 2 * r; p.z = (0.5 - v) * 2 * r; p.y = foot + 0.3; p.a = 9; p.b = 2; }); });
  yield;
  for (let i = 0; i <= rows; i++) { const h = mix(foot * 0.8, s.broken ? tall : tall - 2.6, i / rows); body.push([R(h), h]); }
  if (!s.broken) { const r = s.r1; body.push([r + 0.12, tall - 2.4], [r + 0.42, tall - 1.7], [r + 0.46, tall - 0.75], [r + 0.2, tall - 0.62], [r + 0.2, tall - 0.02], [r + 0.1, tall], [r - 0.3, tall, 0.5], [r - 0.38, tall - 1.6, 0.06]); }
  else body.push([s.r1 - 0.45, tall, 0.8], [s.r1 - 0.5, tall - 3.5, 0.1]);
  k.use(DRESSED, 0, 0.35 + 0.3 * k.shake()); round(k, s.x, s.y, s.z, body, sides, soot, s.broken ? tall - 1 : 0);
  yield;
  const bands = Math.max(2, Math.round(tall / 5.2)); for (let i = 1; i < bands; i++) { const h = foot + (tall - foot - 3) * i / bands; hoop(k, s.x, s.y + h, s.z, R(h) + 0.02, sides); if (i % 4 === 3) yield; }
  // Iron rungs up one side, for whoever has to sweep it.
  const tiny = k.tiny; k.tiny = !s.great; for (const e of [-0.22, 0.22]) { k.use(IRON, 0); k.pole([0.02, 0.33, 0.66, 0.97].map((t): P3 => [s.x + e, s.y + foot + (tall - foot) * t, s.z + R(foot + (tall - foot) * t) + 0.22]), 0.035, 3); } k.tiny = tiny;
  if (s.smoke > 0) { k.smokes.push({ x: s.x, y: s.top - 0.2, z: s.z, strong: s.smoke, great: s.r1 }); if (s.great) k.lamps.push({ x: s.x, y: s.top + 0.6, z: s.z, power: 0, reach: 1, star: 2.4 * s.smoke, dice: k.shake() }); }
  else for (let i = 0; i < 2; i++) perch(k, s.x + (i - 0.5) * s.r1, s.top + 0.05, s.z + s.r1 * 0.8);
}

/** The upper part of a furnace: iron bands on a round wall, a gallery from which it is fed, and the fire in its mouth. */
export function* furnace(k: Kit, f: Furnace, dead: boolean): Generator<void> {
  const tall = f.top - f.y, R = (h: number): number => mix(f.r0, f.r1, smooth(0, 1, h / tall) * 0.5 + h / tall * 0.5), sides = 18, gallery = tall - 2.3, rows = 5, body: [number, number, number?][] = [];
  for (let i = 0; i <= rows; i++) { const h = mix(-0.6, tall - 0.5, i / rows); body.push([R(Math.max(0, h)), h]); }
  body.push([f.r1 + 0.28, tall - 0.42], [f.r1 + 0.28, tall], [f.r1 - 0.55, tall, 0.6], [f.r1 - 0.75, tall - 1.7, 0.15]);
  k.use(DRESSED, 0, 0.3 + 0.3 * k.shake()); round(k, f.x, f.y, f.z, body, sides, (h) => 0.2 + 0.6 * smooth(tall * 0.55, tall, h), dead ? tall - 0.6 : 0);
  yield;
  for (let h = 0.7; h < tall - 0.5; h += 1.25) if (Math.abs(h - gallery) > 0.5) hoop(k, f.x, f.y + h, f.z, R(h) + 0.02, sides, 0.13);
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, at = (h: number, o: number): P3 => [f.x + Math.cos(a) * (R(h) + o), f.y + h, f.z + Math.sin(a) * (R(h) + o)]; k.use(IRON, 0); k.pole([at(0, 0.12), at(tall * 0.5, 0.12), at(tall - 0.6, 0.12)], 0.085, 4); }
  yield;
  // The gallery.
  const g = f.y + gallery, r0 = R(gallery) - 0.1, r1 = R(gallery) + 1.35;
  k.use(IRON, 0); k.sheet(sides, 1, (u, v, p) => { const a = -u * TAU, r = mix(r1, r0, v); p.x = f.x + Math.cos(a) * r; p.z = f.z + Math.sin(a) * r; p.y = g; p.open = 0.95; }, true); k.use(IRON, 0); k.sheet(sides, 2, (u, v, p) => { const a = -u * TAU, i = Math.round(v * 2), r = [r0, r1, r1][i]; p.x = f.x + Math.cos(a) * r; p.z = f.z + Math.sin(a) * r; p.y = g - [0.75, 0.16, 0][i]; p.open = 0.5; }, true);
  const ring = (u: number, i: number): P3 => { const a = i / sides * TAU; return [f.x + Math.cos(a) * (r1 - 0.08), g + u, f.z + Math.sin(a) * (r1 - 0.08)]; }; for (const u of [1.05, 0.55]) { k.use(IRON, 0); k.pole(Array.from({ length: sides + 1 }, (_, i) => ring(u, i)), u > 1 ? 0.045 : 0.025, 3); } for (let i = 0; i < sides; i += 2) { k.use(IRON, 0); k.pole([ring(-0.1, i), ring(1.05, i)], 0.035, 3); }
  // Its mouth.
  k.use(f.fire > 0 ? HOT : DRESSED, f.fire > 0 ? RUNNING : 0, 0.4); { const c = k.point(f.x, f.y + tall - 1.0, f.z, 0, 1, 0, 0, 0, f.fire > 0 ? 0.95 * f.fire : 0.9, 1, 0.2), n = 12, r = f.r1 - 0.6; for (let i = 0; i <= n; i++) { const a = -i / n * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; k.point(f.x + x, f.y + tall - 1.25, f.z + z, 0, 1, 0, x, z, f.fire > 0 ? 0.55 * f.fire : 0.9, 1, 0.15); if (i) k.corner(c, c + i, c + i + 1); } }
  if (f.fire > 0) { const y = f.top; k.lamp(f.x, y + 1.4, f.z, 3.4 * f.fire, 11, 2.6); k.flames.push({ x: f.x, y: y - 0.9, z: f.z, high: 5.2 * f.fire }, { x: f.x + 0.5, y: y - 0.9, z: f.z - 0.4, high: 3.6 * f.fire }); k.sparks.push({ x: f.x, y, z: f.z, far: 5.5, many: 14 }); k.smokes.push({ x: f.x, y: y + 1.2, z: f.z, strong: 0.55 * f.fire, great: f.r1 * 0.45 }); }
  else perch(k, f.x + f.r1, f.top + 0.05, f.z);
}
