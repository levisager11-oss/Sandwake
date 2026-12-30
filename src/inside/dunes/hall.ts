// The inside of a haven in the rock of the dunes: a hall round a deep well. An arcade carries a gallery round most of it, a stair leads up along the wall, and
// over it stands a dome pierced with many small holes, as in old bath houses: discs of sunlight wander over walls and floor all day long.
import { behind, CLOTH, CURTAIN, DOOR } from "./door";
import { POT } from "../things";
import { noise } from "../../world/noise";
import { alongSide, alongWall, arch, ASHLAR, between, clamp, COURSES, holed, LIMED, mix, onFloor, round, smooth, TAU, through, WORN, WOVEN, type Lamp, type Opening, type P3, type Room, type Stuff, type Surface } from "../form";

const D = Math.PI / 180;
/** The hall at its foot; the well with its wall; the arcade and the gallery on it (m). */
export const HALL = { r: 12.6, well: 3.05, rim: 3.55, lip: 0.95, water: -12.2, front: 9.1, back: 9.8, floor: 5.2, under: 4.72, rail: 6.15, inner: 9.38, /** Half the width of the gate, its height, and how deep its passage is. */ gate: 1.15, tall: 3.0, deep: 2.6 } as const;
/** The stair goes up from here to here, the gallery from there on round to here (radians). */
export const STAIR = { from: 15 * D, to: 57 * D, inner: 10.9, steps: 26 } as const, GALLERY = { from: 57 * D, to: 330 * D, bays: 11 } as const;
/** From the end of the gallery a balcony of wood leads on over the gate, to a window through which one sees one's aircraft: up to which angle, and how far out it stands (m from the middle). The window: its middle, its sill, half its width, its height. */
export const BALCONY = { to: 349 * D, inner: 10.85, bars: 1.0 } as const, LOOKOUT = { turn: -20 * D, sill: 6.12, half: 0.66, high: 2.55, /** Where one sits before it. */ seat: 11.28 } as const;
/** A gutter in the floor that goes round the well, from the basin to both sides: how far from the middle, how wide, how deep. In it the water runs past whoever turns the wheel. */
export const RILL = { r: 4.38, wide: 0.20, deep: 0.055 } as const;
/** The bucket wheel over the well: how high its axle lies, how large it is, how far apart its posts stand; and where the wheel is with which one turns it. */
export const WHEEL = { y: 2.42, r: 1.42, posts: 3.92, hand: 4.28 } as const;
/** The dome: half an egg on the wall, from `foot` up, with an eye in its top; and the rings of holes in it: how far from the middle, how many, how large, and by what share of a step each is turned. */
export const DOME = { foot: 8.5, wide: 12.6, high: 9.1, eye: 1.7, rings: [[4.3, 8, 0.24, 0], [7.2, 12, 0.28, 0.5], [9.8, 16, 0.31, 0], [11.45, 20, 0.33, 0.5]] } as const;
export const domeAt = (r: number): number => DOME.foot + DOME.high * Math.sqrt(Math.max(0, 1 - (r / DOME.wide) ** 2));
/** Up there the wall bulges out, and it is hewn by hand: whatever lies against it goes on so far into it (m from the middle), or one could look out behind it. */
const INTO = HALL.r + 0.52;
const VAULT = 10.4, EYE = domeAt(DOME.eye), BAY = (GALLERY.to - GALLERY.from) / GALLERY.bays;

/** `size`: so many metres from one joint to the next where a kind has none of its own (0: none). */
const of = (skin: Stuff["skin"], tint: P3, rough = 1, shine = 0.03, size = 0): Stuff => ({ skin, size, tint, shine, rough });
/** Squared blocks; the courses of dome and arches; plaster; coping and mouldings, which are of one piece. */
const BLOCKS = of(ASHLAR, [0.83, 0.775, 0.68]), VAULTED = of(COURSES, [0.82, 0.765, 0.67], 0.8), PLASTER = of(LIMED, [0.89, 0.85, 0.775]), CARVED = of(WORN, [0.87, 0.82, 0.73], 1.3, 0.06, 1.24), SHAFT = of(COURSES, [0.66, 0.60, 0.51]);
const SLABS = of(WORN, [0.74, 0.685, 0.595], 0.8, 0.24), WOOD: Stuff = { skin: 2, size: 1.7, tint: [0.235, 0.145, 0.085], shine: 0.10, rough: 0.8 }, WATER: Stuff = { skin: 1, size: 5, tint: [0.02, 0.045, 0.05], shine: 1, rough: 0 };
/** A bench along the wall under the gallery, where there is no door: how deep and how high. */
export const BENCH = { deep: 0.46, high: 0.44 } as const;
const cloth = (tint: P3, stripes = 0): Stuff => ({ skin: WOVEN, size: stripes, tint, shine: 0, rough: 1 });

/** How far the wall stands from the middle, in each height, before anybody has hewn it. */
const wide = (y: number): number => y < DOME.foot ? 12.6 + 0.22 * Math.sin(Math.PI * clamp(y / DOME.foot, 0, 1)) : DOME.wide * Math.sqrt(Math.max(0, 1 - ((y - DOME.foot) / DOME.high) ** 2));
/** Hewn by hand: nothing is quite round. Less so where one can touch it, and hardly at all in the dome. */
const hewn = (a: number, y: number): number => { const s = Math.sin(a), c = Math.cos(a), much = mix(0.05, 0.20, smooth(4, 7.5, y)) * mix(0.12, 1, smooth(DOME.foot + 2.5, DOME.foot, y)); return much * (noise(s * 5 + 7, y * 0.42 + c * 5, 81) + 0.5 * noise(s * 11 + 3, y * 0.9 + c * 11, 82)); };
const wall = (a: number, y: number): P3 => round(a, wide(y) + hewn(a, y), y);

/** A way through the wall of the hall that runs along +z, `half` as wide: true if `at` is in it (or was led into it, or back before it, by the shorter way); `end`: so far one gets. */
export function doorway(at: { x: number; z: number }, half: number, end: number, B = 0.34): boolean {
  const most = HALL.r - B, r = Math.hypot(at.x, at.z), lim = half - B * 0.85; if (r <= most || at.z < 0 || Math.abs(at.x) > half + B) return false;
  if (Math.abs(at.x) > lim) { const dx = Math.abs(at.x) - lim, dr = r - most; if (dr <= dx) { at.x *= most / r; at.z *= most / r; return false; } at.x = Math.sign(at.x) * lim; } at.z = Math.min(at.z, end); return true;
}
export function duneHall(): Room {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], openings: Opening[] = [];
  const add = (name: string, stuff: Stuff, nu: number, nv: number, at: Surface["at"], lay?: Surface["lay"], hangs?: number): void => { surfaces.push({ name, stuff, nu, nv, at, lay, hangs }); };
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
  for (let k = 0; k < 6; k++) { const a0 = TAU * k / 6, a1 = TAU * (k + 1) / 6; /* (Hardly farther than the wall: behind a bench it would lie in the sun, and that would shine out under it.) */ add("floor " + k, SLABS, 14, 8, (u, v) => round(mix(a0, a1, u), mix(HALL.r + 0.06, RILL.r + RILL.wide / 2, v), 0), onFloor); }
  { const { r, wide, deep } = RILL, h = wide / 2; add("floor within", SLABS, 84, 1, (u, v) => round(TAU * u, mix(r - h, HALL.rim, v), 0), onFloor); add("rill", CARVED, 84, 3, (u, v) => { const [q, y] = ([[h, 0], [h - 0.016, -deep], [-h + 0.016, -deep], [-h, 0]] as const)[Math.round(v * 3)]; return round(TAU * u, r + q, y); }, (_, u, v) => [u * TAU * r, v * 0.3]); }
  add("well outside", BLOCKS, 48, 1, (u, v) => round(TAU * u, HALL.rim, HALL.lip * v), (_, u, v) => [u * 24, 0.02 + HALL.lip * v]); add("well top", CARVED, 48, 1, (u, v) => round(TAU * u, mix(HALL.rim, HALL.well, v), HALL.lip));
  // Its coping stands out and is rounded by the hands and ropes of centuries; at its foot runs a step.
  { const ring = (name: string, n: number, f: (v: number) => [number, number]): void => add(name, CARVED, 48, n, (u, v) => { const [q, y] = f(v); return round(TAU * u, HALL.rim + q, y); }); ring("well coping", 7, (v) => { const w = Math.PI * (v - 0.5); return [0.015 + 0.075 * Math.pow(Math.cos(w), 0.6), HALL.lip - 0.10 + 0.10 * Math.sin(w)]; }); ring("well step", 5, (v) => v < 0.4 ? [0.24, 0.13 * v / 0.4] : v < 0.6 ? [0.24 - 0.04 * (v - 0.4) / 0.2, 0.13 + 0.03 * (v - 0.4) / 0.2] : [mix(0.20, 0, (v - 0.6) / 0.4), 0.16]); }
  add("well inside", SHAFT, 40, 9, (u, v) => round(-TAU * u, HALL.well, mix(HALL.water - 0.3, HALL.lip, v)), (p, u) => [u * 19.2, p[1]]); add("water", WATER, 40, 3, (u, v) => round(TAU * u, HALL.well * (1 - v), HALL.water));

  // --- The walls: the gate, the stair, what lies under the gallery, what lies above ----------------------------------------
  const SPAR: Stuff = { skin: 2, size: 1.5, tint: [0.33, 0.245, 0.165], shine: 0.08, rough: 0.8 };
  const spar = (name: string, a: P3, b: P3, r0: number, r1 = r0): void => { const d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), w: P3 = [d[0] / l, d[1] / l, d[2] / l], k: P3 = Math.abs(w[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0], e0: P3 = [k[1] * w[2] - k[2] * w[1], k[2] * w[0] - k[0] * w[2], k[0] * w[1] - k[1] * w[0]], q = Math.hypot(...e0), e: P3 = [e0[0] / q, e0[1] / q, e0[2] / q], f: P3 = [w[1] * e[2] - w[2] * e[1], w[2] * e[0] - w[0] * e[2], w[0] * e[1] - w[1] * e[0]]; add(name, SPAR, 8, Math.max(1, Math.ceil(l / 0.8)), (u, v) => { const t = TAU * u, rr = mix(r0, r1, v), p = Math.cos(t) * rr, o = Math.sin(t) * rr; return [a[0] + d[0] * v + e[0] * p + f[0] * o, a[1] + d[1] * v + e[1] * p + f[1] * o, a[2] + d[2] * v + e[2] * p + f[2] * o]; }, (_, u, v) => [v * l, u * TAU * r0 + name.length * 0.31]); };
  const beyond: NonNullable<Room["beyond"]> = [];
  const G0 = -30 * D, G1 = 15 * D;
  face("beside the gate", PLASTER, G0, -12 * D, 0, HALL.floor); open("gate", PLASTER, -12 * D, 12 * D, 0, HALL.floor, HALL.gate, HALL.tall, 1, HALL.deep); face("before the stair", PLASTER, 12 * D, G1, 0, HALL.floor);
  { const r = HALL.r + 0.3 + HALL.deep; add("gate leaf", WOOD, 2, 2, between([1.3, 0, r - 0.02], [-1.3, 0, r - 0.02], [1.3, 3.2, r - 0.02], [-1.3, 3.2, r - 0.02])); add("gate floor", SLABS, 2, 3, between([-1.25, 0, r], [1.25, 0, r], [-1.25, 0, 12.4], [1.25, 0, 12.4]), onFloor); }
  face("stair wall", PLASTER, STAIR.from, STAIR.to, 0, HALL.floor);
  for (let k = 0; k < GALLERY.bays; k++) {
    const a0 = GALLERY.from + BAY * k, a1 = a0 + BAY, door = k === 2 || k === 5 || k === 8, name = "bay " + k;
    if (door) {
      open(name, PLASTER, a0, a1, 0, HALL.under + 0.05, DOOR.half + 0.005, DOOR.high + 0.008, DOOR.tip, 0.36); const am = (a0 + a1) / 2, s = Math.sin(am), c = Math.cos(am), at = (x: number, y: number, q: number): P3 => [s * q + c * x, y, c * q - s * x], { x: cx, half: ch, z: cz } = CURTAIN, top = 2.74;
      // (Its curtain is drawn aside and hangs beside it in deep folds, on a pole over the door. Until the room behind is there it covers the door: room.glsl.ts.)
      add(name + " cloth", { ...cloth(([[0.235, 0.062, 0.045], [0.050, 0.078, 0.165], [0.36, 0.215, 0.075]] as P3[])[(k - 2) / 3], 0.42), skin: WOVEN }, 42, 6, (u, v) => { const w = u * TAU * 5.5, x = mix(cx + ch, cx - ch, u) + 0.05 * (1 - v) * (0.5 - u) + 0.012 * Math.sin(u * 23 + v * 3), q = cz + (0.074 * Math.sin(w) + 0.018 * Math.sin(w * 0.37 + v * 2.5)) * (0.72 + 0.36 * (1 - v)); return at(x, mix(0.05, top - 0.035, v), q); }, (_, u, v) => [u * CLOTH, v * 2.7], 2 + (k - 2) / 3);
      beyond.push(behind(at, HALL.r + 0.70, -1, 0.42));
      spar(name + " pole", at(cx + ch + 0.16, top, cz), at(-1.30, top, cz), 0.022, 0.022); for (const x of [cx + ch + 0.08, -1.22]) spar(name + " pole rest " + x, at(x, top - 0.03, cz - 0.02), at(x, top - 0.03, HALL.r + 0.32), 0.016); for (const x of [cx + ch + 0.17, -1.31]) add(name + " knob " + x, WOOD, 6, 4, (u, v) => { const w = -TAU * u, p = Math.PI * v, d = 0.038; return at(x + Math.cos(p) * d * (x > 0 ? -1 : 1) * -1, top + Math.sin(p) * Math.cos(w) * d, cz + Math.sin(p) * Math.sin(w) * d * (x > 0 ? 1 : -1)); });
      add(name + " floor", SLABS, 2, 2, (u, v) => { const x = mix(-0.95, 0.95, u), q = mix(13.2, HALL.r - 0.1, v); return [s * q + c * x, 0, c * q - s * x]; }, onFloor);
    } else { face(name, PLASTER, a0, a1, 0, HALL.under + 0.05); const e = 0.5 / 12.6, rb = HALL.r - BENCH.deep; block("bench " + k, BLOCKS, (a0 + a1) / 2, (a1 - a0) / 2 * 12.3 - 0.5, rb, HALL.r + 0.5, 0, BENCH.high, false, false); add("bench seat " + k, CARVED, 4, 1, (u, v) => round(mix(a0 + e, a1 - e, u), mix(HALL.r + 0.2, rb - 0.04, v), BENCH.high)); add("bench lip " + k, CARVED, 4, 2, (u, v) => round(mix(a1 - e, a0 + e, u), rb - 0.04 + 0.02 * Math.abs(v - 0.5), mix(BENCH.high - 0.07, BENCH.high, v))); }
  }
  // Over the gate three windows look out to the table; elsewhere bare rock, with two doors onto the gallery.
  for (const [k, am] of [-20, 0, 20].entries()) {
    const a0 = (am - 10) * D, a1 = (am + 10) * D, out = k === 0, y0 = out ? LOOKOUT.sill : 6.7, y1 = VAULT, half = out ? LOOKOUT.half : 0.52, high = out ? LOOKOUT.high : 2.5; face("sill " + k, BLOCKS, a0, a1, HALL.floor, y0); open("window " + k, BLOCKS, a0, a1, y0, y1, half, high, 1.1, 1.7);
    openings.push({ kind: "window", turn: am * D, near: HALL.r, far: HALL.r + 2.0, wide: 2 * half, low: y0, high: y0 + high - 0.15, aside: 0 });
  }
  { const doors = [118, 243], from = 30, to = 330; let at = from; for (const d of [...doors, to + 9]) { const end = Math.min(d - 9, to); for (let a = at; a < end - 0.01;) { const b = Math.min(end, a + 31); face("upper " + Math.round(a), BLOCKS, a * D, b * D, HALL.floor, VAULT); a = b; } if (d < to) { open("upper door " + d, BLOCKS, (d - 9) * D, (d + 9) * D, HALL.floor, VAULT, 0.8, 2.45, 1.05, 1.0); at = d + 9; const am = d * D, s = Math.sin(am), c = Math.cos(am); add("upper leaf " + d, { ...WOOD, tint: [0.29, 0.185, 0.11] }, 2, 4, (u, v) => { const x = mix(0.95, -0.95, u), q = HALL.r + 0.42; return [s * q + c * x, HALL.floor + 2.6 * v, c * q - s * x]; }, (_, u, v) => [v * 2.6, u * 1.9]); for (const h of [0.45, 1.75]) add(`upper leaf ${d} band ${h}`, { skin: 3, size: 0.6, tint: [0.10, 0.085, 0.075], shine: 0.25, rough: 0.6 }, 1, 2, (u, v) => { const x = mix(0.78, -0.78, u), q = HALL.r + 0.40 - 0.012 * Math.sin(Math.PI * v); return [s * q + c * x, HALL.floor + h + 0.10 * v, c * q - s * x]; }, (_, u, v) => [u * 1.5, v * 0.1]); add("upper sill " + d, SLABS, 2, 2, (u, v) => { const x = mix(-0.9, 0.9, u), q = mix(HALL.r + 1.3, HALL.r - 0.5, v); return [s * q + c * x, HALL.floor, c * q - s * x]; }); } } }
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
    add("gallery " + k, SLABS, 5, 5, (u, v) => round(mix(a0, a1, u), v < 0.21 ? mix(INTO, HALL.r - 0.05, v * 5) : mix(HALL.r - 0.05, front, (v - 0.2) / 0.8), floor), onFloor);
    ledge("floor ledge " + k, a0, a1, () => front, [[-0.02, floor - 0.40], [0.055, floor - 0.38], [0.06, floor - 0.27], [0.11, floor - 0.21], [0.155, floor - 0.13], [0.16, floor - 0.04], [0.12, floor + 0.01], [-0.02, floor + 0.03]]); ledge("rail ledge " + k, a0, a1, () => front, [[-0.01, rail - 0.16], [0.05, rail - 0.14], [0.085, rail - 0.08], [0.085, rail - 0.02], [0.05, rail + 0.015], [-0.03, rail + 0.02]]); { const logs = 9; add("under " + k, WOOD, logs * 6, 2, (u, v) => { const t = ((u * logs) % 1) * 2 - 1, thick = 0.88 + 0.24 * ((Math.floor(clamp(u, 0, 0.9999) * logs) * 0.618 + k * 0.37) % 1); return round(mix(a1, a0, u), mix(INTO, back - 0.05, v), under - 0.15 * thick * Math.sqrt(Math.max(0, 1 - t * t)) + 0.05); }, (_, u, v) => [v * 2.7 + Math.floor(u * logs) * 0.43, u * 4.6]); } // (trunks of palms, side by side)
    add("rail " + k, BLOCKS, 5, 1, (u, v) => round(mix(a1, a0, u), front, mix(floor, rail, v)), alongWall(front, am)); add("rail top " + k, CARVED, 5, 1, (u, v) => round(mix(a0, a1, u), mix(inner, front, v), rail)); add("rail behind " + k, PLASTER, 5, 1, (u, v) => round(mix(a0, a1, u), inner, mix(floor, rail, v)));
  }
  // Its two ends: the first where the stair comes up, the other high over the way in.
  for (const [a, e] of [[GALLERY.from, -1], [GALLERY.to, 1]] as const) {
    const P = (r: number, y: number): P3 => round(a, r, y), STONE = CARVED, name = e < 0 ? "end by the stair" : "end by the gate", side = (what: string, stuff: Stuff, r0: number, r1: number, y0: number, y1: number): void => add(name + what, stuff, 2, 2, e < 0 ? between(P(r0, y0), P(r1, y0), P(r0, y1), P(r1, y1)) : between(P(r1, y0), P(r0, y0), P(r1, y1), P(r0, y1)), stuff === WOOD ? undefined : alongSide);
    side(" pillar", BLOCKS, front, back, 0, floor); side(" rail", PLASTER, front, inner, floor, rail); if (e > 0) { side(" floor", STONE, back, INTO, under, floor); } else side(" floor", STONE, back, STAIR.inner, under, floor);
  }

  // The end of the stair under the gallery: without it one would look into it from below.
  { const P = (r: number, y: number): P3 => round(GALLERY.from + 0.001, r, y); add("stair end", BLOCKS, 4, 6, between(P(INTO, 0), P(STAIR.inner - 0.01, 0), P(INTO, under + 0.06), P(STAIR.inner - 0.01, under + 0.06)), alongSide); }

  // --- The balcony: planks on beams that stand out of the wall, a railing of old spars, a bench before the window ------------------------
  {
    const { to, inner: ri, bars } = BALCONY, from = GALLERY.to, wide_ = to - from;
const planks = 13, deep = INTO - 0.02 - ri; for (let k = 0; k < planks; k++) { const q0 = ri + deep * k / planks + 0.006, q1 = ri + deep * (k + 1) / planks - 0.006, t = 0.80 + 0.36 * ((k * 0.618) % 1), y = floor + 0.004 * Math.sin(k * 5); add("plank " + k, { ...SPAR, tint: [SPAR.tint[0] * t, SPAR.tint[1] * t, SPAR.tint[2] * t * 0.98] }, 10, 1, (u, v) => round(mix(from, to, u), mix(q1, q0, v), y), (_, u, v) => [u * wide_ * 12 + k * 0.77, v * 0.16 + k * 0.31]); }
    add("balcony below", WOOD, 10, 3, (u, v) => round(mix(to, from, u), mix(INTO - 0.02, ri, v), floor - 0.07), (p, u, v) => [u * wide_ * 12, v * 1.9]);
    add("balcony edge", WOOD, 10, 2, (u, v) => round(mix(to, from, u), ri - 0.01 * Math.sin(Math.PI * v), mix(floor - 0.12, floor + 0.02, v)), (_, u, v) => [u * wide_ * 11, v * 0.14]);
    const posts = 6; for (let k = 0; k < posts; k++) { const a = mix(from + 0.5 / ri, to - 0.06 / ri, k / (posts - 1)); spar("post " + k, round(a, ri + 0.06, floor), round(a, ri + 0.06, floor + bars + 0.06), 0.034, 0.028); if (k < posts - 1) { const b = mix(from + 0.5 / ri, to - 0.06 / ri, (k + 1) / (posts - 1)); for (const [n, h] of [[0, 0.42], [1, bars]] as const) spar(`bar ${k} ${n}`, round(a, ri + 0.06, floor + h), round(b, ri + 0.06, floor + h), n ? 0.03 : 0.02); } }
    for (const [n, h] of [[0, 0.42], [1, bars]] as const) { spar("last bar " + n, round(to - 0.06 / ri, ri + 0.06, floor + h), round(to - 0.06 / HALL.r, HALL.r + 0.05, floor + h), n ? 0.03 : 0.02); spar("first bar " + n, round(from + 0.02, front, floor + h), round(from + 0.5 / ri, ri + 0.06, floor + h), n ? 0.03 : 0.02); }
    for (const [k, t] of [0.12, 0.5, 0.9].entries()) { const a = mix(from, to, t); spar("console " + k, round(a, HALL.r + 0.12, floor - 1.35), round(a, ri + 0.22, floor - 0.12), 0.075, 0.06); spar("joist " + k, round(a, HALL.r + 0.12, floor - 0.14), round(a, ri + 0.02, floor - 0.14), 0.065); }
    // (It stands with its back to the railing, and whoever sits on it looks out.)
    const am = LOOKOUT.turn + TAU, rs = LOOKOUT.seat; add("bench by the window", SPAR, 4, 2, (u, v) => round(mix(am - 0.075, am + 0.075, u), mix(rs + 0.19, rs - 0.19, v), floor + 0.45), (_, u, v) => [u * 1.7, v * 0.4]); add("bench by the window edge", SPAR, 4, 1, (u, v) => round(mix(am - 0.075, am + 0.075, u), rs + 0.19, floor + 0.40 + 0.05 * v), (_, u, v) => [u * 1.7, v * 0.05]); add("bench by the window back", SPAR, 4, 1, (u, v) => round(mix(am + 0.075, am - 0.075, u), rs - 0.19, floor + 0.40 + 0.05 * v), (_, u, v) => [u * 1.7, v * 0.05]);
    for (const e of [-1, 1]) for (const q of [-1, 1]) spar(`bench leg ${e} ${q}`, round(am + e * 0.066, rs + q * 0.14, floor), round(am + e * 0.066, rs + q * 0.14, floor + 0.41), 0.022);
    // --- What the bucket wheel stands in: a post on either side of the well, braced; and a trough that leads its water into a basin on the floor
    const { y, posts: px } = WHEEL; for (const e of [-1, 1]) { spar("wheel post " + e, [e * px, 0, 0], [e * px, y + 0.34, 0], 0.13, 0.115); for (const f of [-1, 1]) spar(`wheel brace ${e} ${f}`, [e * px, 0, f * 0.95], [e * px, y - 0.55, f * 0.07], 0.06, 0.05); add("wheel foot " + e, CARVED, 20, 2, (u, v) => { const a = TAU * u, q = 0.27 - 0.03 * v; return [e * px + Math.sin(a) * q, 0.12 * v, Math.cos(a) * q]; }); }
    const T0: P3 = [0, 1.92, -1.62], T1: P3 = [0, 1.30, -4.05]; for (const [n, x0, x1, h] of [["floor", -0.17, 0.17, 0], ["left", -0.17, -0.17, 1], ["right", 0.17, 0.17, -1]] as const) for (const w of [1, -1]) add(`trough ${n} ${w}`, SPAR, 2, 5, (u, v) => { const t = w > 0 ? u : 1 - u, at = h === 0 ? [mix(x0, x1, t), 0] : [x0 - h * 0.012 * (w > 0 ? 0 : 1), 0.17 * (h > 0 ? t : 1 - t)]; return [at[0], mix(T0[1], T1[1], v) + at[1] - (h === 0 && w < 0 ? 0.02 : 0), mix(T0[2], T1[2], v)]; }, (_, u, v) => [v * 2.5, u * 0.34]);
    spar("trough prop", [0, 0, -3.72], [0, 1.36, -3.72], 0.045); add("trough basin", CARVED, 28, 7, (u, v) => { const a = TAU * u, w = Math.PI * v; return [Math.sin(a) * (v <= 0 ? 0.58 : 0.44 + 0.14 * Math.cos(w)), v <= 0 ? 0 : 0.46 * Math.min(1, Math.sin(w) ** 0.35) * (v >= 1 ? 0.7 : 1), -4.42 + Math.cos(a) * (v <= 0 ? 0.58 : 0.44 + 0.14 * Math.cos(w))]; }); add("basin water", WATER, 24, 2, (u, v) => { const a = TAU * u, q = 0.34 * (1 - v); return [Math.sin(a) * q, 0.36, -4.42 + Math.cos(a) * q]; });
  }

  // --- The stair ---------------------------------------------------------------------------------------------------------
  const { steps, inner: r0 } = STAIR, rise = floor / steps, run = (STAIR.to - STAIR.from) / steps, r1 = INTO;
  for (let k = 0; k < steps; k++) {
    const a = STAIR.from + run * k, y = rise * (k + 1); add("riser " + k, CARVED, 2, 1, between(round(a, r0, y - rise), round(a, r1, y - rise), round(a, r0, y), round(a, r1, y)));
    add("tread " + k, SLABS, 2, 1, (u, v) => round(mix(a, a + run, u), mix(r1, r0 - 0.03, v), y), onFloor); add("stair side " + k, BLOCKS, 1, 1, (u, v) => round(mix(a + run, a, u), r0, y * v), alongWall(r0, a));
  }

  // --- Cloths over the rail, and lamps -----------------------------------------------------------------------------------
  for (const [k, tint, long] of [[1, [0.245, 0.060, 0.045], 2.7], [4, [0.050, 0.080, 0.175], 3.2], [6, [0.37, 0.215, 0.075], 2.4], [9, [0.225, 0.060, 0.060], 3.0]] as const) {
    const am = GALLERY.from + BAY * k; add("banner " + k, cloth(tint), 14, 10, (u, v) => { const y = mix(rail - long, rail + 0.04, v); /* (It hangs over the ledges, and lies on the upper one.) */ return round(am + mix(0.72, -0.72, u) / front, front - mix(0.20, 0.10, smooth(floor + 0.1, rail, y)) - 0.03 * Math.sin(u * 17 + v * 2) * (1.2 - v), y); });
  }
  const POTS = [[0.006, -0.225], [0.026, -0.212], [0.020, -0.195], [0.078, -0.172], [0.130, -0.132], [0.154, -0.085], [0.148, -0.040], [0.116, -0.008], [0.104, 0.004], [0.118, 0.020]] as const;
  const lamp = (a: number, r: number, y: number, hangs: number, bright = 1): void => {
    const at = round(a, r, y), k = lamps.length, warm = 0.92 + 0.16 * ((k * 0.618) % 1); lamps.push({ at, size: 0.085, light: [1.0 * bright * warm, 0.63 * bright * warm, 0.32 * bright * warm] });
    // (A pot of brass, open below its rim where the light comes out, and what it hangs on.)
    add("lamp " + k, POT, 16, POTS.length - 1, (u, v) => { const w = TAU * u, i = Math.min(POTS.length - 2, Math.floor(v * (POTS.length - 1))), f = v * (POTS.length - 1) - i, q = mix(POTS[i][0], POTS[i + 1][0], f), h = mix(POTS[i][1], POTS[i + 1][1], f); return [at[0] + Math.sin(w) * q, at[1] + h - 0.09, at[2] + Math.cos(w) * q]; });
    if (hangs > 0) for (const e of [0, 1]) add("chain " + k + e, { skin: 3, size: 0.5, tint: [0.09, 0.07, 0.055], shine: 0.2, rough: 0.3 }, 1, Math.max(1, Math.round(hangs / 2)), (u, v) => { const w = (u - 0.5) * 0.02; return [at[0] + (e ? 0 : w), at[1] - 0.05 + hangs * v, at[2] + (e ? w : 0)]; });
  };
  // Nine on long chains over the well, one a little higher than the other; one in every second bay; two by the gate; some up on the gallery.
  for (let k = 0; k < 9; k++) { const a = (k * 143 + 20) * D, r = 4.4 + 1.7 * ((k * 0.618) % 1), y = 3.7 + k * 0.82; let top = y; while (top < EYE && wide(top) + hewn(a, top) > r) top += 0.05; lamp(a, r, y, top - y, 1.25); }
  for (const k of [0, 3, 4, 6, 7, 10]) { const a = GALLERY.from + BAY * (k + 0.5); lamp(a, 11.4, 2.95, under - 2.95, 0.8); }
  for (const e of [-1, 1]) lamp(e * 8.5 * D, 12.05, 2.6, 0, 0.75);
  for (const d of [80, 150, 200, 275, 312]) lamp(d * D, 12.05, 7.7, 0, 0.8);

  // --- For whoever walks ---------------------------------------------------------------------------------------------------
  const over = (a: number): number => a < STAIR.from ? a + TAU : a; // (up on the gallery one goes on past the gate)
  const angle = (x: number, z: number): number => { const a = Math.atan2(x, z); return a < G0 ? a + TAU : a; };
  const steep = (a: number): number => clamp((a - STAIR.from) / (STAIR.to - STAIR.from), 0, 1) * floor;
  return {
    name: "dunes", beyond, surfaces, lamps, openings,
    gate: { x: 0, z: HALL.r + 1.2, yaw: 0 }, side: 1024, eyes: [10, 5.4], burn: [0.108, 0.36], probes: { from: [-12.5, 0.6, -12.5], to: [12.5, 9.6, 15], step: 1.25, up: 1.5 },
    floor(x, z, y) {
      const r = Math.hypot(x, z), a = angle(x, z); if (r < HALL.rim - 0.1) return -Infinity;
      if (a > GALLERY.from && a < GALLERY.to && r > inner - 0.2 && y > 3.4) return floor;
      if (y > 3.4 && over(a) >= GALLERY.to && over(a) < BALCONY.to + 0.02 && r > BALCONY.inner - 0.2) return floor;
      if (a >= STAIR.from && a <= GALLERY.from && r > r0 - 0.15) { const h = steep(a); if (y > h - 1.3) return h; }
      return 0;
    },
    solid(at, y) {
      const B = 0.34; let r = Math.hypot(at.x, at.z) || 1e-6, a = angle(at.x, at.z); const to = (a2: number, r2: number): void => { a = a2; r = r2; at.x = Math.sin(a) * r; at.z = Math.cos(a) * r; };
      if (y > 3.4 && over(a) > GALLERY.to - 0.03) {
        // On the balcony: between its railing and the wall, round the bench, up to the window.
        const o = Math.min(over(a), BALCONY.to - 0.38 / r), end = GALLERY.to - 0.03, wide = BALCONY.inner + 0.06 + B; let q = clamp(r, inner + B, HALL.r - 0.30), t = o; /* (Beside it there is nothing under one's feet: from the gallery onto it one goes along the wall.) */ if (q < wide) { if ((o - end) * q < wide - q) t = end; else q = wide; } const am = LOOKOUT.turn + TAU, da = (t - am) * q, dr = q - LOOKOUT.seat; if (Math.abs(da) < 0.86 + 0.26 && Math.abs(dr) < 0.19 + 0.26) { if (0.45 - Math.abs(dr) < 1.12 - Math.abs(da)) q = LOOKOUT.seat + 0.45; else t = am + Math.sign(da || 1) * 1.12 / q; } to(t, q); return;
      }
      const high = a > GALLERY.from - 0.02 && y > 3.4, onStair = !high && a >= STAIR.from - 0.02 && a <= GALLERY.from + 0.02 && r > r0 - 0.2 && y > steep(a) - 1.3 && steep(a) > 0.45;
      if (high) {
        // Along the gallery, and down again where the stair comes up.
        const e = 0.35 / r; if (a < GALLERY.from + e && r < r0 + B) { if (a < GALLERY.from) to(a, r0 + B); else to(GALLERY.from + e, r); }
        to(a, clamp(r, inner + B, HALL.r - B)); return;
      }
      if (onStair) { to(a, clamp(r, r0 + B * 0.8, HALL.r - B)); return; }
      // Each obstacle pushes one out by the shortest way, and that three times over: so no corner throws anybody to the side. `ring`: something that stands between two angles and two distances from the middle.
      const ring = (a0: number, a1: number, q0: number, q1: number): void => { const x0 = (a - a0) * r + B, x1 = (a1 - a) * r + B, y0 = r - q0 + B, y1 = q1 - r + B, least = Math.min(x0, x1, y0, y1); if (least <= 0) return; if (least === y0) to(a, q0 - B); else if (least === y1) to(a, q1 + B); else if (least === x0) to(a0 - B / r, r); else to(a1 + B / r, r); };
      for (let n = 0; n < 3; n++) {
        if (r < HALL.rim + B) to(a, HALL.rim + B);
        // The posts of the wheel with their braces, the trough and its basin.
        for (const [px, pz, hx, hz] of [[WHEEL.posts - 0.52, 0, 0.66, 0.95], [-WHEEL.posts + 0.52, 0, 0.66, 0.95], [0, -4.2, 0.54, 0.80]] as const) { const dx = at.x - px, dz = at.z - pz, w = hx + B, d = hz + B; if (Math.abs(dx) < w && Math.abs(dz) < d) { if (w - Math.abs(dx) < d - Math.abs(dz)) at.x = px + Math.sign(dx || px || 1) * w; else at.z = pz + Math.sign(dz || -1) * d; r = Math.hypot(at.x, at.z); a = angle(at.x, at.z); } }
        // The stair, as far as it is higher than one could step; its other end stands under the gallery.
        { const low = STAIR.from + clamp((y + 0.4) / floor, 0, 1) * (STAIR.to - STAIR.from); if (a > low && a < GALLERY.from + B / r && r > r0 - B) { const x = (GALLERY.from - a) * r + B, q = r - r0 + B; if (q < x) to(a, r0 - B); else to(GALLERY.from + B / r, r); } }
        // Benches under the arches, and pillars: broad along the arcade, and as deep as it is.
        const k = Math.floor((a - GALLERY.from) / BAY), e = 0.5 / 12.3; if (k >= 0 && k < GALLERY.bays && k !== 2 && k !== 5 && k !== 8) ring(GALLERY.from + BAY * k + e, GALLERY.from + BAY * (k + 1) - e, HALL.r - BENCH.deep, 99);
        { /* (The last one stands where the angles begin anew.) */ const turn = a < STAIR.from && over(a) < GALLERY.to + 0.3 ? TAU : 0; a += turn; if (a > GALLERY.from - 0.2) { const ak = GALLERY.from + BAY * clamp(Math.round((a - GALLERY.from) / BAY), 0, GALLERY.bays), half = (BAY * front / 2 - 1.42) / front; ring(ak - half, ak + half, front + 0.08, back - 0.08); } a -= turn; }
        // Out through the gate one goes straight; else the wall is the end.
        if (doorway(at, HALL.gate, HALL.r + HALL.deep - 0.2, B)) return; r = Math.hypot(at.x, at.z); a = angle(at.x, at.z); if (r > HALL.r - B) to(a, HALL.r - B);
      }
    },
  };
}
