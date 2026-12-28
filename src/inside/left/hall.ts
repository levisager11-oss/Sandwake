// The hall of an abandoned haven. One has been here before: it is the hall of the dunes, piece by piece, without whatever people have taken with them and time has eaten; and over all of it lies the sand that has come in since. The holes of its dome are choked, and only where
// a piece of it has broken in does any light fall. Where the bucket wheel stood hangs a bell.
import { duneHall } from "../dunes/hall";
import { ASHLAR, clamp, COURSES, mix, onFloor, round, smooth, TAU, WORN, WOVEN, type P3, type Room, type Stuff, type Surface } from "../form";
import { of } from "../things";
import { BALCONY, DOME, domeAt, LOOKOUT } from "../dunes/hall";
import { aloft, BAY, BELL, D, DOORS, GALLERY, HALL, HEAP, onStair, sand, SHAFT, STAIR } from "./shape";
import { DULL, GREY, SEES, made, moved, rag, SAND, strewn, tipped, upright } from "./kit";

/** What is not there any more. */
const GONE = /^(lamp|chain|banner|collar|water|basin water|wheel|trough (floor|left|right|prop)|bench by|bench leg|first bar 0|bar 3 0|bay 5 pole|bay 5 knob)|cloth/;
const VAULTED = of(COURSES, [0.82, 0.765, 0.67], 1.0), CARVED = of(WORN, [0.80, 0.745, 0.655], 1.3, 0.04, 1.24), BLOCKS = of(ASHLAR, [0.80, 0.745, 0.65], 1.2);
/** The broken wheel, that leans on the edge of the well: round which angle, and where nobody can walk because of it. */
const WHEEL = { a: -24 * D, r: 4.72, wide: 1.02 } as const;
/** So many texels has the light map; so high one may climb the heap before the arch is over one's head. */
const CLIMB = 8.62;

export function leftHall(): Room {
  const was = duneHall(), surfaces: Surface[] = was.surfaces.filter((s) => !GONE.test(s.name)), put = (...s: Surface[]): void => { surfaces.push(...s); }, add = (name: string, stuff: Stuff, nu: number, nv: number, at: Surface["at"], lay?: Surface["lay"], hangs?: number): void => { surfaces.push({ name, stuff, nu, nv, at, lay, hangs }); };
  const polar = (a: number, r: number, y = 0): P3 => round(a, r, y), lies = (x: number, z: number): number => Math.max(0, sand(x, z));

  // --- Sand: over the floor, down the stair, on the gallery, in at the gate, in every window ---------------------------------------------
  for (let k = 0; k < 8; k++) { const a0 = TAU * k / 8, a1 = TAU * (k + 1) / 8; add("sand " + k, SAND, 12, 21, (u, v) => { const a = mix(a0, a1, u), r = mix(HALL.r + 0.12, HALL.rim, v), x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, sand(x, z), z]; }, onFloor); }
  put(strewn("sand in the gate", -1.24, 1.24, 12.5, HALL.r + 0.3 + HALL.deep - 0.02, sand, 5, 7));
  add("sand on the stair", SAND, 52, 11, (u, v) => { const a = mix(STAIR.from - 0.004, STAIR.to + 0.03, u), r = mix(HALL.r + 0.12, STAIR.inner - 0.02, v); return polar(a, r, clamp((a - STAIR.from) / (STAIR.to - STAIR.from), 0, 1) * HALL.floor + onStair(a, r)); }, onFloor);
  for (const [k, a0, a1, nu] of [[0, GALLERY.from, GALLERY.from + 26 * D, 12], [1, HEAP.a - 17 * D, HEAP.a + 17 * D, 18]] as const) { add("sand above " + k, SAND, nu, 8, (u, v) => { const a = mix(a0, a1, u), r = mix(HALL.r + 0.12, HALL.inner - 0.01, v); return polar(a, r, HALL.floor + aloft(a, r)); }, onFloor); }
  add("sand in the well", SAND, 24, 3, (u, v) => { const r = HALL.well * (1 - v), a = TAU * u; return polar(a, r, HALL.water + 0.7 * (1 - r / 3.2) + 0.1 * Math.sin(a * 2 + 1)); }, onFloor);
  // (In the windows it stands as steep as it can.)
  for (const [k, am] of [-20, 0, 20].entries()) { const out = k === 0, y0 = out ? LOOKOUT.sill : 6.7, half = out ? LOOKOUT.half : 0.52, high = out ? LOOKOUT.high : 2.5, a = am * D, s = Math.sin(a), c = Math.cos(a); add("window sand " + k, SAND, 5, 7, (u, v) => { const x = mix(half + 0.03, -half - 0.03, u), t = v ** 0.8, q = HALL.r - 0.10 + 1.62 * t + 0.10 * Math.sin(x * 4 + k * 2) * (1 - v), y = y0 - 0.02 + (high + 0.06) * t; return [s * q + c * x, y, c * q - s * x]; }, (_, u, v) => [u * 2 * half + k * 3, v * 2.9]); }

  // --- The dome: its holes are choked, boards lie over its eye, and one piece of it has fallen in ----------------------------------------
  for (const [r, many, wide, turn] of DOME.rings) for (let k = 0; k < many; k++) {
    const a = TAU * (k + turn) / many, y = domeAt(r), c = round(a, r, y); if (Math.hypot(c[0] - SHAFT.top[0], c[1] - SHAFT.top[1], c[2] - SHAFT.top[2]) < 1.5) continue; const nr = r / DOME.wide ** 2, ny = (y - DOME.foot) / DOME.high ** 2, l = Math.hypot(nr, ny), n: P3 = [Math.sin(a) * nr / l, ny / l, Math.cos(a) * nr / l], tx: P3 = [Math.cos(a), 0, -Math.sin(a)], ty: P3 = [n[1] * tx[2] - n[2] * tx[1], n[2] * tx[0] - n[0] * tx[2], n[0] * tx[1] - n[1] * tx[0]];
    add(`choked ${r} ${k}`, CARVED, 12, 2, (u, v) => { const w = TAU * u, q = wide - 0.005 + 0.115 * v, h = 0.06 * Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * v)), 0.6) - 0.02 - 0.5 * q * q / 11, x = Math.cos(w) * q, z = Math.sin(w) * q; return [0, 1, 2].map((i) => c[i] + tx[i] * x + ty[i] * z - n[i] * h) as unknown as P3; });
  }
  { const y = domeAt(DOME.eye) + 0.40, N = 9, w = 2 * (DOME.eye + 0.06) / N; for (let k = 0; k < N; k++) { const x0 = -DOME.eye - 0.06 + w * k, t = 0.75 + 0.5 * ((k * 0.618) % 1), sag = 0.05 * Math.sin(k * 3.1); add("eye board " + k, { ...GREY, tint: [GREY.tint[0] * t, GREY.tint[1] * t, GREY.tint[2] * t] }, 1, 3, (u, v) => { const z = mix(-1.76, 1.76, v); return [mix(x0 + 0.012, x0 + w - 0.012, u), y + sag * Math.sin(Math.PI * v) - 0.03 * (k % 2), z]; }, (_, u, v) => [v * 3.5 + k * 0.7, u * w]); } add("eye dark", of(WORN, [0.05, 0.04, 0.03]), 1, 1, (u, v) => [mix(-1.8, 1.8, u), y + 0.12, mix(-1.8, 1.8, v)]); }
  // Its stones: some still hang round the break, the others lie on the heap or have rolled down it.
  { const { top, up } = SHAFT, e: P3 = [up[1], -up[0], 0], l = Math.hypot(...e), x: P3 = [e[0] / l, e[1] / l, 0], z: P3 = [x[1] * up[2] - x[2] * up[1], x[2] * up[0] - x[0] * up[2], x[0] * up[1] - x[1] * up[0]], normal: P3 = ((): P3 => { const r = Math.hypot(top[0], top[2]), nr = r / DOME.wide ** 2, ny = (top[1] - DOME.foot) / DOME.high ** 2, q = Math.hypot(nr, ny); return [top[0] / r * nr / q, ny / q, top[2] / r * nr / q]; })();
    for (let k = 0; k < 9; k++) { const a = TAU * k / 9 + 0.35 * Math.sin(k * 4.7), q = 1.03 + 0.14 * Math.sin(k * 2.9), p: P3 = [0, 1, 2].map((i) => top[i] + (x[i] * Math.cos(a) + z[i] * Math.sin(a)) * q) as unknown as P3, r = Math.hypot(p[0], p[2]), y = domeAt(r); put(...moved(made((m) => m.box("stone", VAULTED, 0, -0.16, 0, 0.24 + 0.07 * Math.sin(k * 7), 0.30, 0.17 + 0.05 * Math.sin(k * 5), 0, { below: true, worn: 0.045, top: null })), [p[0] - normal[0] * 0.02, y - normal[1] * 0.02, p[2] - normal[2] * 0.02], ...((): [P3, P3, P3] => { const t: P3 = [x[0] * -Math.sin(a) + z[0] * Math.cos(a), x[1] * -Math.sin(a) + z[1] * Math.cos(a), x[2] * -Math.sin(a) + z[2] * Math.cos(a)], g = 0.22 * Math.sin(k * 3.3), n0: P3 = [normal[0] + t[0] * g, normal[1] + t[1] * g, normal[2] + t[2] * g], ln = Math.hypot(...n0), Y: P3 = [n0[0] / ln, n0[1] / ln, n0[2] / ln], d = t[0] * Y[0] + t[1] * Y[1] + t[2] * Y[2], X0: P3 = [t[0] - Y[0] * d, t[1] - Y[1] * d, t[2] - Y[2] * d], lx = Math.hypot(...X0), X: P3 = [X0[0] / lx, X0[1] / lx, X0[2] / lx]; return [X, Y, [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]]]; })(), `hanging ${k} `)); }
  }
  for (const [k, [x, z, hx, h, hz, turn, tip, to, deep]] of ([[-5.05, -5.75, 0.44, 0.36, 0.30, 0.5, 0.55, 0.9, 0.12], [-6.35, -4.05, 0.36, 0.32, 0.27, 1.9, 0.75, 1.2, 0.10], [-4.35, -4.45, 0.30, 0.30, 0.24, 2.6, 0.35, 0.4, 0.10], [-3.35, -3.10, 0.40, 0.34, 0.28, 0.9, 0.20, 2.2, 0.07], [-5.15, -2.15, 0.26, 0.26, 0.22, 2.2, 0.30, 5.1, 0.06], [-2.55, -5.75, 0.33, 0.30, 0.26, 1.3, 0.25, 0.2, 0.08]] as const).entries()) put(...tipped(made((m) => m.box("fallen", VAULTED, 0, -h / 2, 0, hx, h, hz, 0, { below: true, worn: 0.05 })), [x, lies(x, z) + h / 2 - deep, z], turn, tip, to, `${k} `));

  // --- What the bell hangs in: the posts of the wheel, made longer, a beam over them ------------------------------------------------------------
  { const { posts: px, y } = BELL, top = y + 0.62; put(...upright(made((m) => { for (const e of [-1, 1]) m.box("bell post " + e, GREY, e * px, 0, 0, 0.13, top, 0.15, 0, { worn: 0.03, top: null }); })), ...made((m) => {
    for (const e of [-1, 1]) { m.box("bell foot " + e, CARVED, e * px, 0, 0, 0.27, 0.16, 0.29, 0, { worn: 0.05 }); for (const f of [-1, 1]) m.log(`bell brace ${e} ${f}`, GREY, [e * px, 0, f * 1.0], [e * px, y - 0.75, f * 0.10], 0.075, 0.065, 8); m.log("bell knee " + e, GREY, [e * (px - 0.10), y - 0.55, 0], [e * (px - 1.05), top - 0.06, 0], 0.06, 0.06, 7);
      for (const h of [1.1, 2.9]) m.box(`bell band ${e} ${h}`, { skin: 3, size: 0.6, tint: [0.12, 0.085, 0.06], shine: 0.12, rough: 0.9 }, e * px, h, 0, 0.138, 0.07, 0.158, 0, { worn: 0.03, top: null }); }
    m.box("bell beam", GREY, 0, top - 0.02, 0, px + 0.42, 0.24, 0.13, 0, { worn: 0.03, below: true });
  })); }

  // --- The broken wheel --------------------------------------------------------------------------------------------------------------------
  { const s = Math.sin(WHEEL.a), c = Math.cos(WHEEL.a), Y: P3 = [-0.857 * s, 0.515, -0.857 * c], Z: P3 = [c, 0, -s], X: P3 = [Y[1] * Z[2] - Y[2] * Z[1], Y[2] * Z[0] - Y[0] * Z[2], Y[0] * Z[1] - Y[1] * Z[0]], R = 1.42; put(...moved(made((m) => {
    for (const e of [-1, 1]) { const a0 = e < 0 ? -1.9 : -1.2, a1 = e < 0 ? 2.5 : 1.7, x = e * 0.27, long = R * (a1 - a0); for (const [n, k] of [["out", 0], ["side", 1], ["in", 2], ["back", 3]] as const) m.add(`rim ${e} ${n}`, GREY, 24, 1, (u, v) => { const a = mix(a0, a1, u) - Math.PI / 2, corner = (j: number): [number, number] => ([[-0.03, R], [0.03, R], [0.03, R - 0.10], [-0.03, R - 0.10]] as const)[j % 4] as [number, number], [x0, q0] = corner(k), [x1, q1] = corner(k + 1), q = mix(q1, q0, v); return [x + mix(x1, x0, v), Math.sin(a) * q, Math.cos(a) * q]; }, (_, u, v) => [u * long, v * 0.1]); }
    for (const [k, a, e, l] of [[0, -1.35, -1, 1], [1, -0.55, -1, 1], [2, 0.25, -1, 1], [3, 1.05, -1, 0.62], [4, -0.55, 1, 1], [5, 0.25, 1, 0.45]] as const) { const b = a - Math.PI / 2; m.log("spoke " + k, GREY, [e * 0.27, Math.sin(b) * 0.10, Math.cos(b) * 0.10], [e * 0.27, Math.sin(b) * (R - 0.05) * l, Math.cos(b) * (R - 0.05) * l], 0.036, 0.028, 6); }
    m.log("hub", GREY, [-0.40, 0, 0], [0.34, 0, 0], 0.17, 0.17, 12); for (const e of [-1, 1]) m.add("hub end " + e, GREY, 12, 2, (u, v) => { const a = -e * TAU * u, q = 0.17 * (1 - v); return [e < 0 ? -0.40 : 0.34, Math.cos(a) * q * -1, Math.sin(a) * q]; }, (_, u, v) => [u * 0.5, v * 0.17]); for (const [k, a, l] of [[0, -1.1, 1], [1, -0.85, 1], [2, -0.3, 1], [3, 0.05, 0.5], [4, 0.6, 1], [5, 1.25, 1]] as const) { const b = a - Math.PI / 2; m.log("board " + k, GREY, [-0.29, Math.sin(b) * (R - 0.03), Math.cos(b) * (R - 0.03)], [mix(-0.29, 0.29, l), Math.sin(b) * (R - 0.03), Math.cos(b) * (R - 0.03)], 0.027, 0.024, 6); }
  }), [4.08 * s, 0.74, 4.08 * c], X, Y, Z, "broken ")); }
  // The trough of the wheel lies where it fell, one end still on its basin.
  { const TROUGH = made((m) => { m.box("trough floor", GREY, 0, 0, 0, 0.18, 0.02, 1.15, 0, { below: true, worn: 0.004 }); for (const e of [-1, 1]) m.box("trough side " + e, GREY, e * 0.17, 0.02, 0, 0.012, 0.16, 1.15 - (e > 0 ? 0.3 : 0), 0, { worn: 0.004 }); }), a: P3 = [0.25, 0.46, -4.75], b: P3 = [1.35, 0.06, -6.85], d: P3 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], l = Math.hypot(...d), Z: P3 = [d[0] / l, d[1] / l, d[2] / l], x0 = Math.hypot(Z[2], Z[0]), X: P3 = [Z[2] / x0, 0, -Z[0] / x0], Y: P3 = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]]; put(...moved(TROUGH, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.05, (a[2] + b[2]) / 2], X, Y, Z, "fallen ")); }

  // --- What people have left: whoever went out into the light put down the lamp there, and needed it no more -----------------------------------------------
  { const POT = [[0.030, 0], [0.085, 0.022], [0.145, 0.085], [0.148, 0.165], [0.108, 0.225], [0.120, 0.250]] as const; let k = 0;
    // (One is missing in the row: that is the one the guest carries.)
    for (const [e, list] of [[1, [[7.4, 12.22], [9.0, 12.25], [10.5, 12.18], [12.1, 12.24], [8.3, 11.86], [9.9, 11.88]]], [-1, [[7.3, 12.20], [8.9, 12.26], [10.4, 12.20], [12.0, 12.25], [13.5, 12.18], [15.0, 12.25], [8.1, 11.85], [11.3, 11.86]]]] as const) for (const [d, r] of list) { const [x, , z] = polar(e * d * D, r), s = 0.92 + 0.14 * ((k * 0.618) % 1), y = lies(x, z) - 0.03 - 0.05 * ((k * 0.37) % 1), t = 0.8 + 0.5 * ((k * 0.73) % 1), stuff: Stuff = { ...DULL, tint: k % 4 === 2 ? [0.15, 0.17, 0.115] : [DULL.tint[0] * t, DULL.tint[1] * t, DULL.tint[2] * t] };
      put(...tipped(made((m) => { m.turned("old lamp", stuff, 0, 0, 0, POT.map(([q, h]) => [q * s, h * s] as const), { round: 12, fine: 2 }); m.turned("old lamp inside", of(WORN, [0.05, 0.045, 0.04]), 0, 0.185 * s, 0, [[0.001, 0], [0.103 * s, 0.040 * s]], { round: 12, fine: 1, inner: true }); }), [x, y, z], k * 1.7, k % 5 === 3 ? 0.55 : 0.10, k * 2.1, `${k} `)); k++; } }
  // On the bench beside the gate stands a boat as long as a hand, that a child has forgotten.
  { const a = GALLERY.from + BAY * 10.62; put(...tipped(made((m) => { const L = 0.15; for (const e of [1, -1]) m.add("small hull " + e, GREY, 12, 5, (u, v) => { const t = (e > 0 ? u : 1 - u) * 2 - 1, w = 0.048 * Math.pow(Math.max(0, 1 - t * t), 0.6), b = v * Math.PI / 2; return [t * L, 0.052 - 0.048 * Math.cos(b) * Math.pow(Math.max(0, 1 - t * t * 0.55), 0.8) + 0.03 * t * t * v, e * w * Math.sin(b)]; }, (_, u, v) => [u * 0.6, v * 0.2]); m.add("small deck", GREY, 12, 1, (u, v) => { const t = u * 2 - 1, w = 0.044 * Math.pow(Math.max(0, 1 - t * t), 0.6); return [t * L * 0.98, 0.046 + 0.028 * t * t, mix(w, -w, v)]; }, (_, u, v) => [u * 0.4, v * 0.1]); m.log("small mast", GREY, [0.02, 0.045, 0], [0.028, 0.235, 0.004], 0.004, 0.0025, 5); m.add("small sail", { skin: WOVEN, size: 0, tint: [0.46, 0.38, 0.27], shine: 0, rough: 1 }, 4, 4, (u, v) => [mix(0.026, 0.115 - 0.055 * v, u), mix(0.075, 0.215, v) + 0.01 * u, 0.018 * Math.sin(Math.PI * u) * (1 - 0.4 * v)]); }), polar(a, 12.28, 0.455), a + 0.7, 0.16, 1.2)); }
  // Rests of cloth: on the poles over two of the doors, and where a banner hung.
  for (const [j, dye] of [[0, [0.16, 0.055, 0.040]], [2, [0.24, 0.155, 0.065]]] as const) { const a = DOORS[j], s = Math.sin(a), c = Math.cos(a), at = (x: number, y: number, q: number): P3 => [s * q + c * x, y, c * q - s * x]; put(rag("rag cloth " + j, { skin: WOVEN, size: 0.42, tint: dye as unknown as P3, shine: 0, rough: 1 }, at(j ? 1.95 : 1.70, 2.72, 12.33), at(j ? 1.30 : 0.62, 2.72, 12.33), (u) => (j ? 1.75 : 1.15) - 0.75 * u + 0.30 * Math.sin(u * 9 + j) + 0.16 * Math.sin(u * 27))); }
  { const am = GALLERY.from + BAY * 4, fr = HALL.front; add("banner rag", { skin: WOVEN, size: 0, tint: [0.062, 0.068, 0.092], shine: 0, rough: 1 }, 16, 7, (u, v) => { const long = 2.5 - 1.5 * smooth(0.2, 1, u) + 0.35 * Math.sin(u * 11) + 0.15 * Math.sin(u * 31), y = mix(HALL.rail - long, HALL.rail + 0.04, v); return round(am + mix(0.72, -0.72, u) / fr, fr - mix(0.20, 0.10, smooth(HALL.floor + 0.1, HALL.rail, y)) - 0.03 * Math.sin(u * 17 + v * 2) * (1.2 - v), y); }, undefined, 5); }

  // --- The light: whatever there is comes back from the spot on the sand. (A sheet that gives it off, for whoever works it out; nobody sees it: left.glsl.ts puts it away.)
  surfaces.push({ name: "spot of light", stuff: SAND, nu: 16, nv: 2, hangs: 8, lets: [0.80, 0.80, 0.80], at: (u, v) => { const a = TAU * u, r = 1.12 * (1 - v); return [SHAFT.spot[0] + Math.sin(a) * r, SHAFT.spot[1] + 0.42, SHAFT.spot[2] + Math.cos(a) * r]; } });
  // What one's own lamp throws back from walls and vaults: worked out for lamps that stand everywhere, and turned up only round the guest (left.glsl.ts).
  const glows: P3[] = []; for (let k = 0; k < 9; k++) glows.push(polar(TAU * (k + 0.5) / 9, 6.6, 1.7)); for (let k = 0; k < 11; k++) { const a = GALLERY.from + BAY * (k + 0.5); glows.push(polar(a, 11.1, Math.max(1.6, lies(Math.sin(a) * 11.1, Math.cos(a) * 11.1) + 1.0))); if (k % 2 === 0) glows.push(polar(a, 10.9, HALL.floor + 1.9)); } glows.push([0, 1.7, 13.4], polar(36 * D, 11.8, 4.3), [0, 6.5, 0], [0, -2.5, 0], [0, -7, 0]);
  const over = (x: number, z: number): number => { const a = Math.atan2(x, z); return a < 0 ? a + TAU : a; }, { floor } = was;
  return {
    ...was, name: "left-hall", surfaces, lamps: [], openings: [], beyond: [...was.beyond!.map((b) => ({ ...b, glow: { ...b.glow, light: [0.5, 0.5, 0.5] as const } })), ...glows.map((at) => ({ sheet: [[0, -20, 0], [0.01, -20, 0], [0, -20, 0.01], [0.01, -20, 0.01]] as const, glow: { at, size: 0.35, light: [1, 1, 1] as const } }))],
    gate: { x: 0, z: HALL.r + 1.2, yaw: -0.10 }, side: 768, ...SEES,
    floor(x, z, y) {
      const h = floor(x, z, y); if (h === -Infinity) return h; const a = over(x, z), r = Math.hypot(x, z);
      // (Where the gallery goes over into the balcony it is as wide as one can walk there.)
      if (y > 3.4 && h < 3 && a >= GALLERY.to - 0.01 && a < GALLERY.to + 0.05 && r > HALL.inner - 0.2) return HALL.floor;
      if (y > 3.4 && h >= HALL.floor - 1e-6) return a >= GALLERY.from && a <= GALLERY.to ? h + Math.max(0, aloft(a, r)) : h;
      if (a >= STAIR.from && a <= STAIR.to && r > STAIR.inner - 0.15 && (h > 0 || a < STAIR.from + 0.1)) return Math.max(h + Math.max(0, onStair(a, r)) * smooth(STAIR.from, STAIR.from + 0.05, a), y < 1.5 ? sand(x, z) : 0, h); return Math.max(h, sand(x, z));
    },
    solid(at, y) {
      was.solid(at, y);
      // (Beside the balcony there is nothing under one's feet: from the gallery onto it one goes along the wall.)
      if (y > 3.4) { const r = Math.hypot(at.x, at.z), a = over(at.x, at.z), least = BALCONY.inner + 0.40, end = GALLERY.to - 0.02; if (a > end && a < GALLERY.to + 0.2 && r < least) { if ((a - end) * r < least - r) { at.x = Math.sin(end) * r; at.z = Math.cos(end) * r; } else { at.x *= least / r; at.z *= least / r; } } return; }
      // Round the broken wheel; and on the heap one comes no farther than to the arch, which is over one's head there.
      { const x = Math.sin(WHEEL.a) * WHEEL.r, z = Math.cos(WHEEL.a) * WHEEL.r, dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz) || 1e-6, w = WHEEL.wide + 0.34; if (d < w) { at.x = x + dx / d * w; at.z = z + dz / d * w; } }
      { const r = Math.hypot(at.x, at.z), h = sand(at.x, at.z); if (h > 1.05 && Math.hypot(at.x - HEAP.x, at.z - HEAP.z) < HEAP.r) { /* (The higher one stands, the farther off one stays.) */ const k = clamp((h - 1.05) / 0.65, 0, 1), near = mix(9.45, CLIMB, k), far = mix(9.45, 10.15, k); if (r > near && r < far) { const to = r < 9.45 ? near : far; at.x *= to / r; at.z *= to / r; } } }
    },
  };
}
