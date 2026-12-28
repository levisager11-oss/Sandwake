// The hidden cave, high above the village, behind an old hanging: a hollow that water has made. All round it run its pale lines, one above the other, as high as nobody can reach; shells sit in the cracks, an iron ring is let into the rock as rings are at a quay, and on
// the sand lies what is left of a small boat. Light falls through a crack. On a stone lies a tile of blue glaze.
import { clamp, mix, smooth, TAU, WORN, type Lamp, type Opening, type P3, type Room, type Stuff, type Surface } from "../form";
import { IRON, maker, of } from "../things";
import { noise } from "../../world/noise";
import { kit, ROCK } from "./kit";
import { HATCH, L3 } from "./plan";

/** Where the way in begins and the cave does; the cave: its middle, how wide it is; the stone with the tile: how far behind the middle, how high; the crack: where. */
export const TIDE = { z0: 13.3, half: HATCH.half, tall: HATCH.tall, z: 18.35, r: 3.15, stone: 2.05, high: 0.98, crack: [0.55, 17.75] } as const;
/** So high over its floor the water has stood, for so long that it has left a line (m). (canyon.glsl.ts draws them.) */
export const LINES = [0.42, 0.78, 1.02, 1.55, 1.83, 2.24, 2.83, 3.12] as const;
const SAND: Stuff = of(WORN, [0.60, 0.47, 0.335], 1.0, 0.02), WET: Stuff = { ...ROCK, shine: 0.032 }, OLD: Stuff = { skin: 2, size: 1.1, tint: [0.40, 0.355, 0.305], shine: 0.04, rough: 1.3 }, SHELL = (p: P3): Stuff => of(WORN, p, 0.5, 0.3);
export function tideCave(): Room {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], openings: Opening[] = [], m = maker(surfaces, lamps), k = kit(surfaces, m), F = L3, { z0, half, tall, z, r, stone, high, crack: [cx, cz] } = TIDE;
  /** How far its wall is from the middle, in each direction and height: washed out in slow curves, deeper where the water stood longest. */
  const wide = (a: number, y: number): number => { const h = y - F, s = Math.sin(a), c = Math.cos(a), wash = 0.22 * Math.sin(Math.PI * clamp(h / 1.6, 0, 1)) + 0.16 * Math.sin(Math.PI * clamp((h - 1.7) / 1.3, 0, 1)), roof = clamp((h - 2.2) / 2.75, 0, 1); return (r + wash + 0.34 * noise(s * 2.2 + 5, c * 2.2 + h * 0.35, 431) + 0.13 * noise(s * 5 + 1, c * 5 + h * 0.9, 432)) * Math.sqrt(Math.max(0, 1 - roof ** 2.4)); };
  const on = (a: number, y: number, inn = 0): P3 => { const q = Math.max(0, wide(a, y) - inn); return [Math.sin(a) * q, y, z + Math.cos(a) * q]; };
  // --- The way in: a crack one has to go through sideways, almost -----------------------------------------------------------------
  const z2 = z - wide(Math.PI, F + 1) + 0.25, spring = tall - half, len = z2 - z0;
  m.add("way", WET, 18, 7, (u, v) => { const t = u * (2 * spring + Math.PI * half), a = (t - spring) / half, q: [number, number] = t < spring ? [half, t] : t > spring + Math.PI * half ? [-half, 2 * spring + Math.PI * half - t] : [half * Math.cos(a), spring + half * Math.sin(a)], o = 0.10 * Math.sin(Math.PI * v) * (1 + noise(u * 7, v * 4, 433)); return [q[0] * (1 + o), F + q[1] * (1 + 0.4 * o), mix(z2, z0, v)]; }, (_, u, v) => [v * len, u * (2 * spring + 2)]);
  m.add("way floor", SAND, 3, 5, (u, v) => [mix(-half - 0.12, half + 0.12, u), F, mix(z2 + 0.4, z0, v)], (p) => [p[0], p[2]]);
  // --- The cave ---------------------------------------------------------------------------------------------------------------------
  const gap = 0.24, a0 = Math.PI + gap, a1 = 3 * Math.PI - gap, top = F + 4.95, up = (v: number): number => F - 0.05 + 5.0 * (v < 0.72 ? v / 0.72 * 0.66 : 0.66 + 0.34 * Math.sin((v - 0.72) / 0.28 * Math.PI / 2));
  for (let i = 0; i < 3; i++) m.add("vault wall " + i, WET, 16, 24, (u, v) => on(mix(a1, a0, (i + u) / 3), up(v)), (p, u) => [-mix(a1, a0, (i + u) / 3) * r, p[1]]);
  m.add("vault over the way", WET, 10, 14, (u, v) => { const a = mix(Math.PI + gap, Math.PI - gap, u), px = Math.sin(a) * r, low = Math.abs(px) < half ? spring + Math.sqrt(Math.max(0, half * half - px * px)) : 0, y0 = up(0); return on(a, mix(Math.max(y0, F + low - 0.02), top - 0.0, v ** 0.8 * 0.999)); }, (p) => [p[0], p[1]]);
  m.add("floor", SAND, 32, 12, (u, v) => { const a = TAU * u, q = (wide(a, F) + 0.12) * (1 - v), x = Math.sin(a) * q, zz = Math.cos(a) * q, away = smooth(0.4, 1.4, Math.abs(q - 1.6)); void away; return [x, F + 0.030 * noise(x * 1.3, zz * 1.3, 434) * smooth(r, r - 0.8, q) + 0.10 * smooth(r - 0.75, r + 0.1, q), z + zz]; }, (p) => [p[0], p[2]]);
  // The crack in the roof, and a hole beside it.
  { const y = top - 0.35; openings.push({ kind: "hole", at: [cx, y, cz], n: [0.10, 0.99, -0.08], r: 0.36 }); openings.push({ kind: "hole", at: [cx - 0.52, y + 0.05, cz + 0.42], n: [0.05, 0.998, 0], r: 0.20 }); openings.push({ kind: "hole", at: [cx + 0.40, y - 0.10, cz - 0.50], n: [0.12, 0.99, 0], r: 0.16 }); }
  // --- What the sea has left ----------------------------------------------------------------------------------------------------------
  // The boat: her keel, stem and stern, and what is left of her ribs, half in the sand.
  { const bx = -1.35, bz = z + 0.25, t = 0.42, c = Math.cos(t), s = Math.sin(t), P = (l: number, w: number, y: number): P3 => [bx + s * l + c * w, F + y, bz + c * l - s * w], L = 1.45; k.logs("keel", OLD, [[[P(-L - 0.34, 0.03, 0.74), P(-L - 0.10, 0.02, 0.24), P(-L * 0.5, 0, 0.05), P(0.1, -0.02, 0.02), P(L * 0.6, 0, 0.03), P(L + 0.02, 0.02, 0.16), P(L + 0.30, 0.03, 0.52)], 0.062, 0.050]], { round: 8, step: 0.42 });
    const ribs: [P3[], number, number][] = []; for (let i = 0; i < 9; i++) { const l = -1.15 + i * 0.29, g = 0.50 * Math.sqrt(1 - (l / 1.62) ** 2); for (const e of [-1, 1]) { const left = e < 0 ? [0.95, 0.6, 1, 0.85, 0.35, 0.9, 1, 0.55, 0.8][i] : [0.4, 0.8, 0.3, 0.55, 0.25, 0, 0.45, 0.3, 0][i]; if (!left) continue; const pts: P3[] = []; for (let q = 0; q <= 4; q++) { const f = q / 4 * left; pts.push(P(l + 0.02 * Math.sin(i * 5 + q), e * g * Math.sin(f * 1.45) * 1.02, 0.03 + 0.50 * (1 - Math.cos(f * 1.45)))); } ribs.push([pts, 0.026, 0.018]); } } k.logs("ribs", OLD, ribs, { round: 6, step: 0.3 });
    k.boxes("strakes", OLD, [[-0.95, 0.15, -1, 0.17, 0.9], [-0.55, 0.62, -1, 0.40, 0.75]].map(([a, b, e, y, w]) => { const g = 0.50; return { o: P((a + b) / 2, e * g * w, y), x: [s * (b - a) / 2, 0.01, c * (b - a) / 2] as P3, y: [c * e * 0.030, 0.055, -s * e * 0.030] as P3, z: [c * 0.010, -0.004 * e, -s * 0.010] as P3 }; }), { ends: true, worn: 0.004, nu: 3 }); }
  // The ring at which boats once lay: worn thin where the rope ran, and rust has bled down from it.
  { const a = 1.18, y = F + 1.42, p = on(a, y, -0.02), n: P3 = [-Math.sin(a), 0, -Math.cos(a)], tx: P3 = [Math.cos(a), 0, -Math.sin(a)], R = 0.135, C: P3 = [p[0] + n[0] * 0.13, y - R + 0.01, p[2] + n[2] * 0.13]; m.add("ring", { ...IRON, tint: [0.20, 0.105, 0.065], shine: 0.12, rough: 1.4 }, 34, 9, (u, v) => { const w = TAU * u, b = -TAU * v, thin = mix(0.021, 0.0085, clamp(0.5 - 0.5 * Math.sin(w), 0, 1) ** 3), q = R + thin * Math.cos(b), px = Math.cos(w) * q, py = Math.sin(w) * q, pz = Math.sin(b) * thin + 0.05 * (Math.sin(w) - 1) * -0.6; return [C[0] + tx[0] * px + n[0] * pz, C[1] + py, C[2] + tx[2] * px + n[2] * pz]; }, (_, u, v) => [u * 0.85, v * 0.1]);
    k.logs("ring staple", { ...IRON, tint: [0.18, 0.095, 0.06], shine: 0.10, rough: 1.4 }, [[[[p[0], y + 0.035, p[2]], [p[0] + n[0] * 0.13, y + 0.035, p[2] + n[2] * 0.13], [p[0] + n[0] * 0.16, y + 0.004, p[2] + n[2] * 0.16], [p[0] + n[0] * 0.13, y - 0.027, p[2] + n[2] * 0.13], [p[0], y - 0.03, p[2]]], 0.017, 0.015]], { round: 7, step: 0.06 }); m.add("ring plate", { ...IRON, tint: [0.17, 0.09, 0.058], shine: 0.08, rough: 1.6 }, 14, 2, (u, v) => { const w = TAU * u, q = 0.085 * (1 - v); return [p[0] + n[0] * (0.035 * v ** 0.3) + tx[0] * Math.cos(w) * q, y + Math.sin(w) * q * 1.1, p[2] + n[2] * (0.035 * v ** 0.3) + tx[2] * Math.cos(w) * q]; }); }
  // Barnacles along the lines and in the cracks, and shells where they have fallen.
  { const small: [number, number, number, number, number][] = [], cone: (readonly [P3, P3, number])[] = []; for (let i = 0; i < 74; i++) { const g = Math.floor(i / 7), a = Math.PI + 0.5 + ((g * 0.618) % 1) * 5.2 + 0.055 * Math.sin(i * 7.3) * (1 + (i % 7) * 0.35), y = F + LINES[(g * 3) % LINES.length] - 0.03 - 0.05 * Math.abs(Math.sin(i * 3.1)) * (i % 5), p = on(a, y, 0.0), q = on(a, y + 0.05), q2 = on(a + 0.03, y), u: P3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v: P3 = [q2[0] - p[0], q2[1] - p[1], q2[2] - p[2]], n: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) * (Math.sin(a) * n[0] + Math.cos(a) * n[2] > 0 ? -1 : 1); cone.push([p, [n[0] / l, n[1] / l, n[2] / l], 0.016 + 0.014 * Math.abs(Math.sin(i * 5.7))]); }
    k.logs("barnacles", SHELL([0.80, 0.755, 0.665]), cone.map(([p, n, s]) => [[[p[0] - n[0] * 0.01, p[1] - n[1] * 0.01, p[2] - n[2] * 0.01], [p[0] + n[0] * s * 1.1, p[1] + n[1] * s * 1.1, p[2] + n[2] * s * 1.1]], s * 1.25, s * 0.45] as const), { round: 7, step: 9 });
    for (let i = 0; i < 26; i++) { const a = i * 2.399, q = 1.0 + 1.75 * ((i * 0.618) % 1), x = Math.sin(a) * q, zz = Math.cos(a) * q; if (Math.abs(x) < 0.55 && zz < 0 || Math.hypot(x + 1.35, zz - 0.25) < 0.5) continue; small.push([x, F + 0.030 * noise(x * 1.3, zz * 1.3, 434) * smooth(r, r - 0.8, q) + 0.004, z + zz, 0.8 + 0.7 * ((i * 0.37) % 1), i * 2.1]); }
    k.pots("shells", SHELL([0.84, 0.755, 0.655]), [[0.034, 0], [0.038, 0.012], [0.026, 0.030], [0.010, 0.044], [0, 0.048]], small, { round: 9, squash: 0.68 }); }
  // --- The stone, the tile's rest, lamps that somebody still fills --------------------------------------------------------------------
  const sz = z + stone; m.add("stone", WET, 26, 9, (u, v) => { const a = TAU * u, h = v < 0.86 ? v / 0.86 : 1, q = (v < 0.86 ? mix(0.42, 0.27, Math.sin(h * Math.PI / 2)) * (1 + 0.10 * Math.sin(a * 3 + h * 2) + 0.05 * Math.sin(a * 7 + h * 6)) : 0.29 * (1 - (v - 0.86) / 0.14)); return [Math.sin(a) * q, F + high * (v < 0.86 ? h * 0.995 : 1), sz + Math.cos(a) * q]; }, (_, u, v) => [u * 2, v * 1.2]);
  m.box("tile rest", OLD, 0, F + high, sz + 0.09, 0.075, 0.07, 0.025, 0, { worn: 0.006 });
  k.lamps(lamps, [[[0.46, F + 0.19, sz - 0.12], 0.36], [[-0.50, F + 0.19, sz - 0.02], 0.32]]);
  const B = 0.3, zc = z - Math.sqrt((r - 0.15 - B) ** 2 - (half - B) ** 2);
  return {
    name: "canyon-tide", surfaces, lamps, openings, floor: () => F, gate: { x: 0, z: z0 + 0.6, yaw: Math.PI }, side: 512, eyes: [6.6, 5.6], burn: [0.30, 0.36], white: [0.88, 1.0, 1.30], probes: { from: [-2.6, F + 0.5, z0], to: [2.6, F + 3.2, z + 2.6], step: 0.75, up: 0.9 },
    solid(at) {
      // In the way there, or in the cave: whichever is nearer.
      const hx = half - B, wx = clamp(at.x, -hx, hx), wz = Math.min(at.z, zc), dx = at.x, dz = at.z - z, d = Math.hypot(dx, dz) || 1e-6, q = Math.min(d, r - 0.15 - B), px = dx / d * q, pz = z + dz / d * q;
      if (Math.hypot(wx - at.x, wz - at.z) <= Math.hypot(px - at.x, pz - at.z)) { at.x = wx; at.z = wz; return; } at.x = px; at.z = pz;
      for (const [x, y, w] of [[0, sz, 0.40], [-1.75, z - 0.55, 0.42], [-1.45, z + 0.05, 0.46], [-1.15, z + 0.70, 0.46], [-0.85, z + 1.30, 0.40]] as const) { const ex = at.x - x, ez = at.z - y, f = Math.hypot(ex, ez) || 1e-6; if (f < w + B * 0.8) { at.x = x + ex / f * (w + B * 0.8); at.z = y + ez / f * (w + B * 0.8); } }
    },
  };
}
