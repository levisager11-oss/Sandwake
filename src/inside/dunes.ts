// The inside of a haven in the rock of the dunes: a hall round a deep well. An arcade carries a gallery round most of it, a stair leads up along the wall, and
// over it stands a dome pierced with many small holes, as in old bath houses: discs of sunlight wander over walls and floor all day long.
import { noise } from "../world/noise";
import { alongSide, alongWall, arch, ASHLAR, between, clamp, COURSES, holed, LIMED, mix, onFloor, round, smooth, TAU, through, WORN, type Lamp, type Opening, type P3, type Room, type Stuff, type Surface } from "./form";

const D = Math.PI / 180;
/** The hall at its foot; the well with its wall; the arcade and the gallery on it (m). */
export const HALL = { r: 12.6, well: 3.05, rim: 3.55, lip: 0.95, water: -12.2, front: 9.1, back: 9.8, floor: 5.2, under: 4.72, rail: 6.15, inner: 9.38, /** Half the width of the gate, its height, and how deep its passage is. */ gate: 1.15, tall: 3.0, deep: 2.6 } as const;
/** The stair goes up from here to here, the gallery from there on round to here (radians). */
export const STAIR = { from: 15 * D, to: 57 * D, inner: 10.9, steps: 26 } as const, GALLERY = { from: 57 * D, to: 330 * D, bays: 11 } as const;
/** The dome: half an egg on the wall, from `foot` up, with an eye in its top; and the rings of holes in it: how far from the middle, how many, how large, and by what share of a step each is turned. */
export const DOME = { foot: 8.5, wide: 12.6, high: 9.1, eye: 1.7, rings: [[4.3, 8, 0.24, 0], [7.2, 12, 0.28, 0.5], [9.8, 16, 0.31, 0], [11.45, 20, 0.33, 0.5]] } as const;
export const domeAt = (r: number): number => DOME.foot + DOME.high * Math.sqrt(Math.max(0, 1 - (r / DOME.wide) ** 2));
const VAULT = 10.4, EYE = domeAt(DOME.eye), BAY = (GALLERY.to - GALLERY.from) / GALLERY.bays;

/** `size`: so many metres from one joint to the next where a kind has none of its own (0: none). */
const of = (skin: Stuff["skin"], tint: P3, rough = 1, shine = 0.03, size = 0): Stuff => ({ skin, size, tint, shine, rough });
/** Squared blocks; the courses of dome and arches; plaster; coping and mouldings, which are of one piece. */
const BLOCKS = of(ASHLAR, [0.83, 0.775, 0.68]), VAULTED = of(COURSES, [0.82, 0.765, 0.67], 0.8), PLASTER = of(LIMED, [0.89, 0.85, 0.775]), CARVED = of(WORN, [0.87, 0.82, 0.73], 1.3, 0.06, 1.24), SHAFT = of(COURSES, [0.66, 0.60, 0.51]);
const SLABS = of(WORN, [0.74, 0.685, 0.595], 0.8, 0.24), WOOD: Stuff = { skin: 2, size: 1.7, tint: [0.235, 0.145, 0.085], shine: 0.10, rough: 0.8 }, WATER: Stuff = { skin: 1, size: 5, tint: [0.02, 0.045, 0.05], shine: 1, rough: 0 };
/** A bench along the wall under the gallery, where there is no door: how deep and how high. */
export const BENCH = { deep: 0.46, high: 0.44 } as const;
const cloth = (tint: P3): Stuff => ({ skin: 1, size: 0.9, tint, shine: 0, rough: 0.25 });

/** How far the wall stands from the middle, in each height, before anybody has hewn it. */
const wide = (y: number): number => y < DOME.foot ? 12.6 + 0.22 * Math.sin(Math.PI * clamp(y / DOME.foot, 0, 1)) : DOME.wide * Math.sqrt(Math.max(0, 1 - ((y - DOME.foot) / DOME.high) ** 2));
/** Hewn by hand: nothing is quite round. Less so where one can touch it, and hardly at all in the dome. */
const hewn = (a: number, y: number): number => { const s = Math.sin(a), c = Math.cos(a), much = mix(0.05, 0.20, smooth(4, 7.5, y)) * mix(0.12, 1, smooth(DOME.foot + 2.5, DOME.foot, y)); return much * (noise(s * 5 + 7, y * 0.42 + c * 5, 81) + 0.5 * noise(s * 11 + 3, y * 0.9 + c * 11, 82)); };
const wall = (a: number, y: number): P3 => round(a, wide(y) + hewn(a, y), y);

export function duneHall(): Room {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], openings: Opening[] = [];
  const add = (name: string, stuff: Stuff, nu: number, nv: number, at: Surface["at"], lay?: Surface["lay"]): void => { surfaces.push({ name, stuff, nu, nv, at, lay }); };
  /** The frame of an opening: a band of wedge stones round it, `wide` metres, that stands out by `proud`. `place` puts x (to the right), y (up) and how far it stands out where they belong. */
  const frame = (name: string, place: (x: number, y: number, out: number) => P3, shape: (t: number) => [number, number], wide: number, proud: number, nu = 26, from = 0): void => {
    // (Outwards from the opening: across its outline.)
    const line = (t: number): [number, number, number, number] => { const e = 0.004, t0 = clamp(t, 0, 1), [x, y] = shape(t0), a = shape(Math.max(0, t0 - e)), b = shape(Math.min(1, t0 + e)), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [x, y, -dy / l, dx / l]; };
    const on = (t: number, w: number, out: number): P3 => { const [x, y, nx, ny] = line(mix(from, 1 - from, t)); return place(x + nx * w, y + ny * w, out); }; let long = 0; for (let i = 0; i < 60; i++) { const a = shape(mix(from, 1 - from, i / 60)), b = shape(mix(from, 1 - from, (i + 1) / 60)); long += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    // The stones lie across: their joints point to the middle of the arch.
    add(name + " frame", VAULTED, nu, 1, (u, v) => on(u, wide * v, proud), (_, u, v) => [v * wide + name.length * 0.37, u * long]); add(name + " frame edge", CARVED, nu, 1, (u, v) => on(u, wide, proud * (1 - v))); add(name + " frame lip", CARVED, nu, 1, (u, v) => on(u, 0, proud * v));
  };
  /** A moulding that runs along the wall from the angle `a1` to `a0`: `profile` tells how far it stands out and how high it is, from its lower to its upper edge. */
  const ledge = (name: string, a0: number, a1: number, r: (a: number) => number, profile: readonly (readonly [number, number])[], step = 0.9): void => {
    const n = profile.length - 1, at = (v: number): [number, number] => { const k = clamp(v, 0, 1) * n, i = Math.min(n - 1, Math.floor(k)); return [mix(profile[i][0], profile[i + 1][0], k - i), mix(profile[i][1], profile[i + 1][1], k - i)]; };
    add(name, CARVED, Math.max(2, Math.ceil(Math.abs(a1 - a0) * r(a0) / step)), n, (u, v) => { const a = mix(a1, a0, u), [out, y] = at(v); return round(a, r(a) - out, y); });
  };
  /** A block that goes round a pillar, from r0 to r1 and `half` metres to either side of `am`, its corners taken off. */
  const block = (name: string, stuff: Stuff, am: number, half: number, r0: number, r1: number, y0: number, y1: number, top: boolean, below: boolean): void => {
    const c = 0.025, P: [number, number][] = []; for (const [x, q, dx, dq] of [[-1, r1, 0, -1], [-1, r0, 1, 0], [1, r0, 0, 1], [1, r1, -1, 0]] as const) { const px = -x * half, bx = x < 0 ? -1 : 1, bq = q === r0 ? 1 : -1; void dx; void dq; const A: [number, number] = [px, q + bq * c], B: [number, number] = [px + bx * c, q]; if (x * bq < 0) P.push(A, B); else P.push(B, A); }
    P.push(P[0]); const on = (u: number, y: number): P3 => { const k = clamp(u, 0, 1) * 8, i = Math.min(7, Math.floor(k)), t = k - i, x = mix(P[i][0], P[i + 1][0], t), q = mix(P[i][1], P[i + 1][1], t); return round(am + x / q, q, y); };
    add(name, stuff, 8, 1, (u, v) => on(u, mix(y0, y1, v)));
    if (top) add(name + " top", stuff, 2, 1, (u, v) => { const q = mix(r1, r0, v); return round(am + mix(-half, half, u) / q, q, y1); }, onFloor); if (below) add(name + " below", stuff, 2, 1, (u, v) => { const q = mix(r1, r0, v); return round(am + mix(half, -half, u) / q, q, y0); }, onFloor);
  };
  /** A piece of the wall as one sees it from the middle: from the angle `a1` on its left to `a0` on its right. */
  const face = (name: string, stuff: Stuff, a0: number, a1: number, y0: number, y1: number): void => add(name, stuff, Math.max(2, Math.ceil((a1 - a0) * 12.6 / 0.8)), Math.max(1, Math.ceil((y1 - y0) / 0.7)), (u, v) => wall(mix(a1, a0, u), mix(y0, y1, v)), alongWall(12.6, (a0 + a1) / 2));
  /** The same with an opening that stands on y0; behind it the way through, `deep` metres. */
  const open = (name: string, stuff: Stuff, a0: number, a1: number, y0: number, y1: number, half: number, high: number, tip: number, deep: number, band = 0.30): void => {
    const am = (a0 + a1) / 2, on = (x: number): number => am - x / 12.6, shape = arch(half, high, tip), nu = 24, to = (a1 - a0) / 2 * 12.6;
    add(name, stuff, nu, 4, holed((x, y) => wall(on(x), y0 + y), -to, to, y1 - y0, shape, nu), alongWall(12.6, am));
    // (Its sides are parallel: one goes straight out.)
    const s = Math.sin(am), c = Math.cos(am), straight = (x: number, y: number, d: number): P3 => { const r = 12.6 + 0.3 + d; return [s * r - c * x, y0 + y, c * r + s * x]; };
    add(name + " reveal", VAULTED, nu, 3, through((x, y, d) => d <= 0 ? wall(on(x), y0 + y) : straight(x, y, d), shape, deep), (_, u, v) => [v * deep, u * (2 * high + half)]);
    if (band > 0) frame(name, (x, y, out) => { const [px, py, pz] = wall(on(x), y0 + y), q = 1 - out / Math.hypot(px, pz); return [px * q, py, pz * q]; }, shape, band, 0.055);
  };

  // --- The floor, the well ----------------------------------------------------------------------------------------------
  for (let k = 0; k < 6; k++) { const a0 = TAU * k / 6, a1 = TAU * (k + 1) / 6; add("floor " + k, SLABS, 14, 9, (u, v) => round(mix(a0, a1, u), mix(HALL.r + 0.15, HALL.rim, v), 0), onFloor); }
  add("well outside", BLOCKS, 48, 1, (u, v) => round(TAU * u, HALL.rim, HALL.lip * v), (_, u, v) => [u * 24, 0.02 + HALL.lip * v]); add("well top", CARVED, 48, 1, (u, v) => round(TAU * u, mix(HALL.rim, HALL.well, v), HALL.lip));
  // Its coping stands out and is rounded by the hands and ropes of centuries; at its foot runs a step.
  { const ring = (name: string, n: number, f: (v: number) => [number, number]): void => add(name, CARVED, 48, n, (u, v) => { const [q, y] = f(v); return round(TAU * u, HALL.rim + q, y); }); ring("well coping", 7, (v) => { const w = Math.PI * (v - 0.5); return [0.015 + 0.075 * Math.pow(Math.cos(w), 0.6), HALL.lip - 0.10 + 0.10 * Math.sin(w)]; }); ring("well step", 5, (v) => v < 0.4 ? [0.24, 0.13 * v / 0.4] : v < 0.6 ? [0.24 - 0.04 * (v - 0.4) / 0.2, 0.13 + 0.03 * (v - 0.4) / 0.2] : [mix(0.20, 0, (v - 0.6) / 0.4), 0.16]); }
  add("well inside", SHAFT, 40, 14, (u, v) => round(-TAU * u, HALL.well, mix(HALL.water - 0.3, HALL.lip, v)), (p, u) => [u * 19.2, p[1]]); add("water", WATER, 40, 3, (u, v) => round(TAU * u, HALL.well * (1 - v), HALL.water));

  // --- The walls: the gate, the stair, what lies under the gallery, what lies above ----------------------------------------
  const G0 = -30 * D, G1 = 15 * D;
  face("beside the gate", PLASTER, G0, -12 * D, 0, HALL.floor); open("gate", PLASTER, -12 * D, 12 * D, 0, HALL.floor, HALL.gate, HALL.tall, 1, HALL.deep); face("before the stair", PLASTER, 12 * D, G1, 0, HALL.floor);
  { const r = HALL.r + 0.3 + HALL.deep; add("gate leaf", WOOD, 2, 2, between([1.3, 0, r - 0.02], [-1.3, 0, r - 0.02], [1.3, 3.2, r - 0.02], [-1.3, 3.2, r - 0.02])); add("gate floor", SLABS, 2, 3, between([-1.25, 0, r], [1.25, 0, r], [-1.25, 0, 12.4], [1.25, 0, 12.4]), onFloor); }
  face("stair wall", PLASTER, STAIR.from, STAIR.to, 0, HALL.floor);
  for (let k = 0; k < GALLERY.bays; k++) {
    const a0 = GALLERY.from + BAY * k, a1 = a0 + BAY, door = k === 2 || k === 5 || k === 8, name = "bay " + k;
    if (door) {
      open(name, PLASTER, a0, a1, 0, HALL.under + 0.05, 0.85, 2.55, 1.05, 1.1); const am = (a0 + a1) / 2, s = Math.sin(am), c = Math.cos(am), r = HALL.r + 0.55;
      add(name + " cloth", cloth(([[0.30, 0.045, 0.035], [0.045, 0.075, 0.20], [0.42, 0.21, 0.045]] as P3[])[(k - 2) / 3]), 26, 6, (u, v) => { const x = mix(0.95, -0.95, u), q = r + 0.05 * Math.sin(u * 31) * (1 - 0.4 * v) + 0.03 * Math.sin(u * 13 + 2); return [s * q + c * x, mix(0.04, 2.62, v), c * q - s * x]; });
      add(name + " end", PLASTER, 2, 2, (u, v) => { const x = mix(-1, 1, u), q = HALL.r + 1.38; return [s * q - c * x, 2.7 * v, c * q + s * x]; });
      add(name + " floor", SLABS, 2, 2, (u, v) => { const x = mix(-0.95, 0.95, u), q = mix(HALL.r + 1.4, HALL.r - 0.1, v); return [s * q + c * x, 0, c * q - s * x]; }, onFloor);
    } else { face(name, PLASTER, a0, a1, 0, HALL.under + 0.05); const e = 0.5 / 12.6, rb = HALL.r - BENCH.deep; block("bench " + k, BLOCKS, (a0 + a1) / 2, (a1 - a0) / 2 * 12.3 - 0.5, rb, HALL.r + 0.3, 0, BENCH.high, false, false); add("bench seat " + k, CARVED, 4, 1, (u, v) => round(mix(a0 + e, a1 - e, u), mix(HALL.r + 0.2, rb - 0.04, v), BENCH.high)); add("bench lip " + k, CARVED, 4, 2, (u, v) => round(mix(a1 - e, a0 + e, u), rb - 0.04 + 0.02 * Math.abs(v - 0.5), mix(BENCH.high - 0.07, BENCH.high, v))); }
  }
  // Over the gate three windows look out to the table; elsewhere bare rock, with two doors onto the gallery.
  for (const [k, am] of [-20, 0, 20].entries()) {
    const a0 = (am - 10) * D, a1 = (am + 10) * D, y0 = 6.7, y1 = VAULT; face("sill " + k, BLOCKS, a0, a1, HALL.floor, y0); open("window " + k, BLOCKS, a0, a1, y0, y1, 0.52, 2.5, 1.1, 1.7);
    openings.push({ kind: "window", turn: am * D, near: HALL.r, far: HALL.r + 2.0, wide: 1.04, low: y0, high: y0 + 2.35, aside: 0 });
  }
  { const doors = [118, 243], from = 30, to = 330; let at = from; for (const d of [...doors, to + 9]) { const end = Math.min(d - 9, to); for (let a = at; a < end - 0.01;) { const b = Math.min(end, a + 31); face("upper " + Math.round(a), BLOCKS, a * D, b * D, HALL.floor, VAULT); a = b; } if (d < to) { open("upper door " + d, BLOCKS, (d - 9) * D, (d + 9) * D, HALL.floor, VAULT, 0.8, 2.45, 1.05, 1.0); at = d + 9; const am = d * D, s = Math.sin(am), c = Math.cos(am); add("upper cloth " + d, cloth(d < 200 ? [0.36, 0.30, 0.20] : [0.16, 0.20, 0.13]), 22, 5, (u, v) => { const x = mix(0.9, -0.9, u), q = HALL.r + 0.5 + 0.05 * Math.sin(u * 27 + 1); return [s * q + c * x, HALL.floor + mix(0.04, 2.5, v), c * q - s * x]; }); add("upper sill " + d, SLABS, 2, 2, (u, v) => { const x = mix(-0.9, 0.9, u), q = mix(HALL.r + 1.3, HALL.r - 0.5, v); return [s * q + c * x, HALL.floor, c * q - s * x]; }); } } }
  // (Up the dome in even steps of its slope, or its top would be a handful of slivers.)
  const slope = (v: number): number => { const t = mix(Math.asin((VAULT - DOME.foot) / DOME.high), Math.asin((EYE - DOME.foot) / DOME.high), v); return DOME.foot + DOME.high * Math.sin(t); };
  // In bands, each as high as the courses take to begin anew, and round each go as many stones as fit there: so they are as large at the top as at the foot.
  let arc = 0; { let q = slope(0), w = wide(q); for (let i = 1; i <= 400; i++) { const y = slope(i / 400), x = i === 400 ? DOME.eye : wide(y); arc += Math.hypot(y - q, x - w); q = y; w = x; } }
  const bands = Math.round(arc / 1.6); for (let b = 0; b < bands; b++) {
    const v0 = b / bands, v1 = (b + 1) / bands, round_ = TAU * wide(slope((v0 + v1) / 2)), times = Math.max(3, Math.round(round_ / 3.2)), parts = round_ > 45 ? 6 : round_ > 24 ? 4 : 2;
    for (let k = 0; k < parts; k++) { const a0 = TAU * k / parts, a1 = TAU * (k + 1) / parts; add(`vault ${b} ${k}`, VAULTED, Math.ceil(96 / parts), 2, (u, v) => { const w = mix(v0, v1, v); return wall(mix(a1, a0, u), w >= 1 ? EYE : slope(w)); }, (_, u, v) => [-mix(a1, a0, u) / TAU * times * 3.2 + b * 1.37, (b + v) * 1.6]); }
  }
  add("eye", CARVED, 32, 1, (u, v) => round(-TAU * u, DOME.eye, EYE + 0.55 * v)); add("eye ring", CARVED, 40, 5, (u, v) => { const w = Math.PI * v; return round(TAU * u, DOME.eye + 0.30 * v, mix(EYE, domeAt(DOME.eye + 0.30), v) - 0.13 * Math.pow(Math.sin(w), 0.7)); }); openings.push({ kind: "hole", at: [0, EYE + 0.5, 0], n: [0, 1, 0], r: DOME.eye });
  for (const [r, many, wideR, turn] of DOME.rings) for (let k = 0; k < many; k++) { const a = TAU * (k + turn) / many, y = domeAt(r), nr = r / DOME.wide ** 2, ny = (y - DOME.foot) / DOME.high ** 2, l = Math.hypot(nr, ny); const n: P3 = [Math.sin(a) * nr / l, ny / l, Math.cos(a) * nr / l]; openings.push({ kind: "hole", at: round(a, r, y), n, r: wideR });
    // (A collar of stone round each.)
    const tx: P3 = [Math.cos(a), 0, -Math.sin(a)], ty: P3 = [n[1] * tx[2] - n[2] * tx[1], n[2] * tx[0] - n[0] * tx[2], n[0] * tx[1] - n[1] * tx[0]], c = round(a, r, y);
    add(`collar ${r} ${k}`, CARVED, 16, 3, (u, v) => { const w = TAU * u, q = wideR - 0.005 + 0.115 * v, h = 0.06 * Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * v)), 0.6) - 0.02 - 0.5 * q * q / 11, x = Math.cos(w) * q, z = Math.sin(w) * q; return [0, 1, 2].map((i) => c[i] + tx[i] * x + ty[i] * z - n[i] * h) as unknown as P3; }); }
  // Where the dome begins, and below the windows, a ledge goes round.
  for (let k = 0; k < 6; k++) ledge("dome ledge " + k, TAU * k / 6, TAU * (k + 1) / 6, (a) => Math.hypot(wall(a, 9.75)[0], wall(a, 9.75)[2]), [[-0.05, 9.50], [0.05, 9.52], [0.08, 9.62], [0.17, 9.70], [0.22, 9.80], [0.22, 9.88], [0.16, 9.93], [-0.06, 9.95]]);

  // --- The arcade and the gallery on it -----------------------------------------------------------------------------------
  const { front, back, floor, under, rail, inner } = HALL;
  for (let k = 0; k < GALLERY.bays; k++) {
    const am = GALLERY.from + BAY * (k + 0.5), half = BAY / 2, shape = arch(1.42, 3.75, 1.18), nu = 26, F = (x: number, y: number): P3 => round(am - x / front, front, y), B = (x: number, y: number): P3 => round(am + x / back, back, y);
    add("arch " + k, BLOCKS, nu, 3, holed(F, -half * front, half * front, floor, shape, nu), alongWall(front, am)); frame("arch " + k, (x, y, out) => round(am - x / front, front - out, y), shape, 0.40, 0.06, 30, 0.245); const wideB = arch(1.42 * back / front, 3.75, 1.18); add("arch behind " + k, BLOCKS, nu, 3, holed(B, -half * back, half * back, under + 0.03, wideB, nu), alongWall(back, am));
    add("arch under " + k, VAULTED, nu, 1, (u, v) => { const [x, y] = shape(u); return round(am - x / front, mix(back, front, v), y); }, (_, u, v) => [v * (back - front) + k * 0.7, u * 9.2]);
    // What the arches stand on: a block below their spring, and a broader foot.
    if (k > 0) { const ap = am - half, w = half * front - 1.42; block("impost " + k, CARVED, ap, w + 0.075, front - 0.085, back + 0.075, 1.90, 2.09, true, true); block("foot " + k, CARVED, ap, w + 0.06, front - 0.07, back + 0.06, 0, 0.30, true, false); }
    const a0 = am - half, a1 = am + half;
    add("gallery " + k, SLABS, 5, 4, (u, v) => round(mix(a0, a1, u), mix(HALL.r + 0.15, front, v), floor), onFloor);
    ledge("floor ledge " + k, a0, a1, () => front, [[-0.02, floor - 0.40], [0.055, floor - 0.38], [0.06, floor - 0.27], [0.11, floor - 0.21], [0.155, floor - 0.13], [0.16, floor - 0.04], [0.12, floor + 0.01], [-0.02, floor + 0.03]]); ledge("rail ledge " + k, a0, a1, () => front, [[-0.01, rail - 0.16], [0.05, rail - 0.14], [0.085, rail - 0.08], [0.085, rail - 0.02], [0.05, rail + 0.015], [-0.03, rail + 0.02]]); { const logs = 9; add("under " + k, WOOD, logs * 6, 2, (u, v) => { const t = ((u * logs) % 1) * 2 - 1, thick = 0.88 + 0.24 * ((Math.floor(clamp(u, 0, 0.9999) * logs) * 0.618 + k * 0.37) % 1); return round(mix(a1, a0, u), mix(HALL.r + 0.15, back - 0.05, v), under - 0.15 * thick * Math.sqrt(Math.max(0, 1 - t * t)) + 0.05); }, (_, u, v) => [v * 2.7 + Math.floor(u * logs) * 0.43, u * 4.6]); } // (trunks of palms, side by side)
    add("rail " + k, BLOCKS, 5, 1, (u, v) => round(mix(a1, a0, u), front, mix(floor, rail, v)), alongWall(front, am)); add("rail top " + k, CARVED, 5, 1, (u, v) => round(mix(a0, a1, u), mix(inner, front, v), rail)); add("rail behind " + k, PLASTER, 5, 1, (u, v) => round(mix(a0, a1, u), inner, mix(floor, rail, v)));
  }
  // Its two ends: the first where the stair comes up, the other high over the way in.
  for (const [a, e] of [[GALLERY.from, -1], [GALLERY.to, 1]] as const) {
    const P = (r: number, y: number): P3 => round(a, r, y), STONE = CARVED, name = e < 0 ? "end by the stair" : "end by the gate", side = (what: string, stuff: Stuff, r0: number, r1: number, y0: number, y1: number): void => add(name + what, stuff, 2, 2, e < 0 ? between(P(r0, y0), P(r1, y0), P(r0, y1), P(r1, y1)) : between(P(r1, y0), P(r0, y0), P(r1, y1), P(r0, y1)), stuff === WOOD ? undefined : alongSide);
    side(" pillar", BLOCKS, front, back, 0, floor); side(" rail", PLASTER, front, inner, floor, rail); if (e > 0) { side(" floor", STONE, back, HALL.r + 0.1, under, floor); side(" bar", WOOD, inner, HALL.r + 0.1, floor + 0.9, floor + 1.0); } else side(" floor", STONE, back, STAIR.inner, under, floor);
  }

  // --- The stair ---------------------------------------------------------------------------------------------------------
  const { steps, inner: r0 } = STAIR, rise = floor / steps, run = (STAIR.to - STAIR.from) / steps, r1 = HALL.r + 0.15;
  for (let k = 0; k < steps; k++) {
    const a = STAIR.from + run * k, y = rise * (k + 1); add("riser " + k, CARVED, 2, 1, between(round(a, r0, y - rise), round(a, r1, y - rise), round(a, r0, y), round(a, r1, y)));
    add("tread " + k, SLABS, 2, 1, (u, v) => round(mix(a, a + run, u), mix(r1, r0 - 0.03, v), y), onFloor); add("stair side " + k, BLOCKS, 1, 1, (u, v) => round(mix(a + run, a, u), r0, y * v), alongWall(r0, a));
  }

  // --- Cloths over the rail, and lamps -----------------------------------------------------------------------------------
  for (const [k, tint, long] of [[1, [0.33, 0.05, 0.035], 2.7], [4, [0.05, 0.085, 0.22], 3.2], [6, [0.44, 0.23, 0.05], 2.4], [9, [0.30, 0.055, 0.06], 3.0]] as const) {
    const am = GALLERY.from + BAY * k; add("banner " + k, cloth(tint), 14, 10, (u, v) => { const y = mix(rail - long, rail + 0.04, v); /* (It hangs over the ledges, and lies on the upper one.) */ return round(am + mix(0.72, -0.72, u) / front, front - mix(0.20, 0.10, smooth(floor + 0.1, rail, y)) - 0.03 * Math.sin(u * 17 + v * 2) * (1.2 - v), y); });
  }
  const lamp = (a: number, r: number, y: number, hangs: number, bright = 1): void => {
    const at = round(a, r, y), k = lamps.length, warm = 0.92 + 0.16 * ((k * 0.618) % 1); lamps.push({ at, size: 0.085, light: [1.0 * bright * warm, 0.63 * bright * warm, 0.32 * bright * warm] });
    // (A pot of brass, open below its rim where the light comes out, and what it hangs on.)
    add("lamp " + k, { skin: 1, size: 0.4, tint: [0.42, 0.25, 0.10], shine: 0.5, rough: 0.2 }, 10, 3, (u, v) => { const w = TAU * u, q = [0.02, 0.13, 0.155, 0.10][Math.round(v * 3)] ?? 0.1, h = [-0.20, -0.15, -0.06, 0.02][Math.round(v * 3)] ?? 0; return [at[0] + Math.sin(w) * q, at[1] + h - 0.09, at[2] + Math.cos(w) * q]; });
    if (hangs > 0) for (const e of [0, 1]) add("chain " + k + e, { skin: 3, size: 0.5, tint: [0.09, 0.07, 0.055], shine: 0.2, rough: 0.3 }, 1, Math.max(1, Math.round(hangs / 2)), (u, v) => { const w = (u - 0.5) * 0.02; return [at[0] + (e ? 0 : w), at[1] - 0.05 + hangs * v, at[2] + (e ? w : 0)]; });
  };
  // Nine on long chains over the well, one a little higher than the other; one in every second bay; two by the gate; some up on the gallery.
  for (let k = 0; k < 9; k++) { const a = (k * 143 + 20) * D, r = 4.4 + 1.7 * ((k * 0.618) % 1), y = 3.7 + k * 0.82; let top = y; while (top < EYE && wide(top) + hewn(a, top) > r) top += 0.05; lamp(a, r, y, top - y, 1.25); }
  for (const k of [0, 3, 4, 6, 7, 10]) { const a = GALLERY.from + BAY * (k + 0.5); lamp(a, 11.4, 2.95, under - 2.95, 0.8); }
  for (const e of [-1, 1]) lamp(e * 8.5 * D, 12.05, 2.6, 0, 0.75);
  for (const d of [80, 150, 200, 275, 312]) lamp(d * D, 12.05, 7.7, 0, 0.8);

  // --- For whoever walks ---------------------------------------------------------------------------------------------------
  const angle = (x: number, z: number): number => { const a = Math.atan2(x, z); return a < G0 ? a + TAU : a; };
  const steep = (a: number): number => clamp((a - STAIR.from) / (STAIR.to - STAIR.from), 0, 1) * floor;
  return {
    name: "dunes", surfaces, lamps, openings,
    gate: { x: 0, z: HALL.r + 1.2, yaw: 0 },
    floor(x, z, y) {
      const r = Math.hypot(x, z), a = angle(x, z); if (r < HALL.rim - 0.1) return -Infinity;
      if (a > GALLERY.from && a < GALLERY.to && r > inner - 0.2 && y > 3.4) return floor;
      if (a >= STAIR.from && a <= GALLERY.from && r > r0 - 0.15) { const h = steep(a); if (y > h - 1.3) return h; }
      return 0;
    },
    solid(at, y) {
      const B = 0.34; let r = Math.hypot(at.x, at.z) || 1e-6, a = angle(at.x, at.z); const to = (a2: number, r2: number): void => { a = a2; r = r2; at.x = Math.sin(a) * r; at.z = Math.cos(a) * r; };
      const high = a > GALLERY.from - 0.02 && y > 3.4, onStair = !high && a >= STAIR.from - 0.02 && a <= GALLERY.from + 0.02 && r > r0 - 0.2 && y > steep(a) - 1.3 && steep(a) > 0.45;
      if (high) {
        // Along the gallery, and down again where the stair comes up.
        const e = 0.35 / r; if (a > GALLERY.to - e) to(GALLERY.to - e, r); if (a < GALLERY.from + e && r < r0 + B) { if (a < GALLERY.from) to(a, r0 + B); else to(GALLERY.from + e, r); }
        to(a, clamp(r, inner + B, HALL.r - B)); return;
      }
      if (onStair) { to(a, clamp(r, r0 + B * 0.8, HALL.r - B)); return; }
      if (r < HALL.rim + B) to(a, HALL.rim + B);
      // Through the gate one goes straight.
      if (Math.abs(at.x) < HALL.gate + 0.3 && at.z > HALL.r - 1.2) { const deep = at.z > HALL.r - B; if (deep) at.x = clamp(at.x, -(HALL.gate - B), HALL.gate - B); at.z = Math.min(at.z, HALL.r + HALL.deep - 0.2); return; }
      { const k = Math.floor((a - GALLERY.from) / BAY), t = (a - GALLERY.from) / BAY - k, bench = k >= 0 && k < GALLERY.bays && k !== 2 && k !== 5 && k !== 8 && Math.min(t, 1 - t) * BAY * r > 0.5 - B, most = HALL.r - B - (bench ? BENCH.deep : 0); if (r > most) to(a, most); }
      // The stair from below, and from beside it.
      if (a > STAIR.from + 0.06 && a < GALLERY.from + 0.03 && r > r0 - B && y < steep(a) - 0.4) to(a, r0 - B);
      // Pillars: broad along the arcade, and as deep as it is.
      if (a > GALLERY.from - 0.1) for (let k = Math.round((a - GALLERY.from) / BAY), n = 0; n < 1; n++) {
        const ak = GALLERY.from + BAY * clamp(k, 0, GALLERY.bays), mid = (front + back) / 2, x = (a - ak) * r, hx = BAY * front / 2 - 1.42 + B * 0.7, q = r - mid, hq = (back - front) / 2 + B * 0.7;
        if (Math.abs(x) < hx && Math.abs(q) < hq) { if (hx - Math.abs(x) < hq - Math.abs(q)) to(ak + Math.sign(x || 1) * hx / r, r); else to(a, mid + Math.sign(q || 1) * hq); }
      }
    },
  };
}
