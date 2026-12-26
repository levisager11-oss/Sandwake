// The inside of a haven in the rock of the dunes: a hall round a deep well. An arcade carries a gallery round most of it, a stair leads up along the wall, and
// over it stands a dome pierced with many small holes, as in old bath houses: discs of sunlight wander over walls and floor all day long.
import { noise } from "../world/noise";
import { arch, between, clamp, holed, mix, round, smooth, TAU, through, type Lamp, type Opening, type P3, type Room, type Stuff, type Surface } from "./form";

const D = Math.PI / 180;
/** The hall at its foot; the well with its wall; the arcade and the gallery on it (m). */
export const HALL = { r: 12.6, well: 3.05, rim: 3.55, lip: 0.95, water: -12.2, front: 9.1, back: 9.8, floor: 5.2, under: 4.72, rail: 6.15, inner: 9.38, /** Half the width of the gate, its height, and how deep its passage is. */ gate: 1.15, tall: 3.0, deep: 2.6 } as const;
/** The stair goes up from here to here, the gallery from there on round to here (radians). */
export const STAIR = { from: 15 * D, to: 57 * D, inner: 10.9, steps: 26 } as const, GALLERY = { from: 57 * D, to: 330 * D, bays: 11 } as const;
/** The dome: half an egg on the wall, from `foot` up, with an eye in its top; and the rings of holes in it: how far from the middle, how many, how large, and by what share of a step each is turned. */
export const DOME = { foot: 8.5, wide: 12.6, high: 9.1, eye: 1.7, rings: [[4.3, 8, 0.24, 0], [7.2, 12, 0.28, 0.5], [9.8, 16, 0.31, 0], [11.45, 20, 0.33, 0.5]] } as const;
export const domeAt = (r: number): number => DOME.foot + DOME.high * Math.sqrt(Math.max(0, 1 - (r / DOME.wide) ** 2));
const VAULT = 10.4, EYE = domeAt(DOME.eye), BAY = (GALLERY.to - GALLERY.from) / GALLERY.bays;

const STONE: Stuff = { skin: 1, size: 3.1, tint: [0.70, 0.63, 0.525], shine: 0.04, rough: 1.0 }, HEWN: Stuff = { ...STONE, size: 4.3, tint: [0.74, 0.665, 0.555], rough: 1.0 }, PLASTER: Stuff = { skin: 1, size: 2.6, tint: [0.83, 0.775, 0.68], shine: 0.03, rough: 0.5 };
const SLABS: Stuff = { skin: 1, size: 2.3, tint: [0.62, 0.555, 0.46], shine: 0.24, rough: 0.55 }, WOOD: Stuff = { skin: 2, size: 1.7, tint: [0.235, 0.145, 0.085], shine: 0.10, rough: 0.8 }, WATER: Stuff = { skin: 1, size: 5, tint: [0.02, 0.045, 0.05], shine: 1, rough: 0 };
const cloth = (tint: P3): Stuff => ({ skin: 1, size: 0.9, tint, shine: 0, rough: 0.25 });

/** How far the wall stands from the middle, in each height, before anybody has hewn it. */
const wide = (y: number): number => y < DOME.foot ? 12.6 + 0.22 * Math.sin(Math.PI * clamp(y / DOME.foot, 0, 1)) : DOME.wide * Math.sqrt(Math.max(0, 1 - ((y - DOME.foot) / DOME.high) ** 2));
/** Hewn by hand: nothing is quite round. Less so where one can touch it, and hardly at all in the dome. */
const hewn = (a: number, y: number): number => { const s = Math.sin(a), c = Math.cos(a), much = mix(0.05, 0.20, smooth(4, 7.5, y)) * mix(0.12, 1, smooth(DOME.foot + 2.5, DOME.foot, y)); return much * (noise(s * 5 + 7, y * 0.42 + c * 5, 81) + 0.5 * noise(s * 11 + 3, y * 0.9 + c * 11, 82)); };
const wall = (a: number, y: number): P3 => round(a, wide(y) + hewn(a, y), y);

export function duneHall(): Room {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], openings: Opening[] = [];
  const add = (name: string, stuff: Stuff, nu: number, nv: number, at: Surface["at"]): void => { surfaces.push({ name, stuff, nu, nv, at }); };
  /** A piece of the wall as one sees it from the middle: from the angle `a1` on its left to `a0` on its right. */
  const face = (name: string, stuff: Stuff, a0: number, a1: number, y0: number, y1: number): void => add(name, stuff, Math.max(2, Math.ceil((a1 - a0) * 12.6 / 0.8)), Math.max(1, Math.ceil((y1 - y0) / 0.7)), (u, v) => wall(mix(a1, a0, u), mix(y0, y1, v)));
  /** The same with an opening that stands on y0; behind it the way through, `deep` metres. */
  const open = (name: string, stuff: Stuff, a0: number, a1: number, y0: number, y1: number, half: number, high: number, tip: number, deep: number): void => {
    const am = (a0 + a1) / 2, on = (x: number): number => am - x / 12.6, shape = arch(half, high, tip), nu = 24, to = (a1 - a0) / 2 * 12.6;
    add(name, stuff, nu, 4, holed((x, y) => wall(on(x), y0 + y), -to, to, y1 - y0, shape, nu));
    // (Its sides are parallel: one goes straight out.)
    const s = Math.sin(am), c = Math.cos(am), straight = (x: number, y: number, d: number): P3 => { const r = 12.6 + 0.3 + d; return [s * r - c * x, y0 + y, c * r + s * x]; };
    add(name + " reveal", stuff, nu, 3, through((x, y, d) => d <= 0 ? wall(on(x), y0 + y) : straight(x, y, d), shape, deep));
  };

  // --- The floor, the well ----------------------------------------------------------------------------------------------
  for (let k = 0; k < 6; k++) { const a0 = TAU * k / 6, a1 = TAU * (k + 1) / 6; add("floor " + k, SLABS, 14, 9, (u, v) => round(mix(a0, a1, u), mix(HALL.r + 0.15, HALL.rim, v), 0)); }
  add("well outside", STONE, 40, 1, (u, v) => round(TAU * u, HALL.rim, HALL.lip * v)); add("well top", STONE, 40, 1, (u, v) => round(TAU * u, mix(HALL.rim, HALL.well, v), HALL.lip));
  add("well inside", HEWN, 40, 14, (u, v) => round(-TAU * u, HALL.well, mix(HALL.water - 0.3, HALL.lip, v))); add("water", WATER, 40, 3, (u, v) => round(TAU * u, HALL.well * (1 - v), HALL.water));

  // --- The walls: the gate, the stair, what lies under the gallery, what lies above ----------------------------------------
  const G0 = -30 * D, G1 = 15 * D;
  face("beside the gate", PLASTER, G0, -12 * D, 0, HALL.floor); open("gate", PLASTER, -12 * D, 12 * D, 0, HALL.floor, HALL.gate, HALL.tall, 1, HALL.deep); face("before the stair", PLASTER, 12 * D, G1, 0, HALL.floor);
  { const r = HALL.r + 0.3 + HALL.deep; add("gate leaf", WOOD, 2, 2, between([1.3, 0, r - 0.02], [-1.3, 0, r - 0.02], [1.3, 3.2, r - 0.02], [-1.3, 3.2, r - 0.02])); add("gate floor", SLABS, 2, 3, between([-1.25, 0, r], [1.25, 0, r], [-1.25, 0, 12.4], [1.25, 0, 12.4])); }
  face("stair wall", PLASTER, STAIR.from, STAIR.to, 0, HALL.floor);
  for (let k = 0; k < GALLERY.bays; k++) {
    const a0 = GALLERY.from + BAY * k, a1 = a0 + BAY, door = k === 2 || k === 5 || k === 8, name = "bay " + k;
    if (door) {
      open(name, PLASTER, a0, a1, 0, HALL.under + 0.05, 0.85, 2.55, 1.05, 1.1); const am = (a0 + a1) / 2, s = Math.sin(am), c = Math.cos(am), r = HALL.r + 0.55;
      add(name + " cloth", cloth(([[0.30, 0.045, 0.035], [0.045, 0.075, 0.20], [0.42, 0.21, 0.045]] as P3[])[(k - 2) / 3]), 26, 6, (u, v) => { const x = mix(0.95, -0.95, u), q = r + 0.05 * Math.sin(u * 31) * (1 - 0.4 * v) + 0.03 * Math.sin(u * 13 + 2); return [s * q + c * x, mix(0.04, 2.62, v), c * q - s * x]; });
      add(name + " floor", SLABS, 2, 2, (u, v) => { const x = mix(-0.95, 0.95, u), q = mix(HALL.r + 1.4, HALL.r - 0.1, v); return [s * q + c * x, 0, c * q - s * x]; });
    } else face(name, PLASTER, a0, a1, 0, HALL.under + 0.05);
  }
  // Over the gate three windows look out to the table; elsewhere bare rock, with two doors onto the gallery.
  for (const [k, am] of [-20, 0, 20].entries()) {
    const a0 = (am - 10) * D, a1 = (am + 10) * D, y0 = 6.7, y1 = VAULT; face("sill " + k, HEWN, a0, a1, HALL.floor, y0); open("window " + k, HEWN, a0, a1, y0, y1, 0.52, 2.5, 1.1, 1.7);
    openings.push({ kind: "window", turn: am * D, near: HALL.r, far: HALL.r + 2.0, wide: 1.04, low: y0, high: y0 + 2.35, aside: 0 });
  }
  { const doors = [118, 243], from = 30, to = 330; let at = from; for (const d of [...doors, to + 9]) { const end = Math.min(d - 9, to); for (let a = at; a < end - 0.01;) { const b = Math.min(end, a + 31); face("upper " + Math.round(a), HEWN, a * D, b * D, HALL.floor, VAULT); a = b; } if (d < to) { open("upper door " + d, HEWN, (d - 9) * D, (d + 9) * D, HALL.floor, VAULT, 0.8, 2.45, 1.05, 1.0); at = d + 9; const am = d * D, s = Math.sin(am), c = Math.cos(am); add("upper cloth " + d, cloth(d < 200 ? [0.36, 0.30, 0.20] : [0.16, 0.20, 0.13]), 22, 5, (u, v) => { const x = mix(0.9, -0.9, u), q = HALL.r + 0.5 + 0.05 * Math.sin(u * 27 + 1); return [s * q + c * x, HALL.floor + mix(0.04, 2.5, v), c * q - s * x]; }); add("upper sill " + d, SLABS, 2, 2, (u, v) => { const x = mix(-0.9, 0.9, u), q = mix(HALL.r + 1.3, HALL.r - 0.5, v); return [s * q + c * x, HALL.floor, c * q - s * x]; }); } } }
  // (Up the dome in even steps of its slope, or its top would be a handful of slivers.)
  const slope = (v: number): number => { const t = mix(Math.asin((VAULT - DOME.foot) / DOME.high), Math.asin((EYE - DOME.foot) / DOME.high), v); return DOME.foot + DOME.high * Math.sin(t); };
  for (let k = 0; k < 6; k++) { const a0 = TAU * k / 6, a1 = TAU * (k + 1) / 6; add("vault " + k, HEWN, 16, 18, (u, v) => wall(mix(a1, a0, u), v >= 1 ? EYE : slope(v))); }
  add("eye", STONE, 32, 1, (u, v) => round(-TAU * u, DOME.eye, EYE + 0.55 * v)); openings.push({ kind: "hole", at: [0, EYE + 0.5, 0], n: [0, 1, 0], r: DOME.eye });
  for (const [r, many, wideR, turn] of DOME.rings) for (let k = 0; k < many; k++) { const a = TAU * (k + turn) / many, y = domeAt(r), nr = r / DOME.wide ** 2, ny = (y - DOME.foot) / DOME.high ** 2, l = Math.hypot(nr, ny); openings.push({ kind: "hole", at: round(a, r, y), n: [Math.sin(a) * nr / l, ny / l, Math.cos(a) * nr / l], r: wideR }); }

  // --- The arcade and the gallery on it -----------------------------------------------------------------------------------
  const { front, back, floor, under, rail, inner } = HALL;
  for (let k = 0; k < GALLERY.bays; k++) {
    const am = GALLERY.from + BAY * (k + 0.5), half = BAY / 2, shape = arch(1.42, 3.75, 1.18), nu = 26, F = (x: number, y: number): P3 => round(am - x / front, front, y), B = (x: number, y: number): P3 => round(am + x / back, back, y);
    add("arch " + k, PLASTER, nu, 3, holed(F, -half * front, half * front, floor, shape, nu)); const wideB = arch(1.42 * back / front, 3.75, 1.18); add("arch behind " + k, PLASTER, nu, 3, holed(B, -half * back, half * back, under + 0.03, wideB, nu));
    add("arch under " + k, STONE, nu, 1, (u, v) => { const [x, y] = shape(u); return round(am - x / front, mix(back, front, v), y); });
    const a0 = am - half, a1 = am + half;
    add("gallery " + k, SLABS, 5, 4, (u, v) => round(mix(a0, a1, u), mix(HALL.r + 0.15, front, v), floor)); add("under " + k, WOOD, 5, 3, (u, v) => round(mix(a1, a0, u), mix(HALL.r + 0.15, back - 0.05, v), under));
    add("rail " + k, PLASTER, 5, 1, (u, v) => round(mix(a1, a0, u), front, mix(floor, rail, v))); add("rail top " + k, STONE, 5, 1, (u, v) => round(mix(a0, a1, u), mix(inner, front, v), rail)); add("rail behind " + k, PLASTER, 5, 1, (u, v) => round(mix(a0, a1, u), inner, mix(floor, rail, v)));
  }
  // Its two ends: the first where the stair comes up, the other high over the way in.
  for (const [a, e] of [[GALLERY.from, -1], [GALLERY.to, 1]] as const) {
    const P = (r: number, y: number): P3 => round(a, r, y), name = e < 0 ? "end by the stair" : "end by the gate", side = (what: string, stuff: Stuff, r0: number, r1: number, y0: number, y1: number): void => add(name + what, stuff, 2, 2, e < 0 ? between(P(r0, y0), P(r1, y0), P(r0, y1), P(r1, y1)) : between(P(r1, y0), P(r0, y0), P(r1, y1), P(r0, y1)));
    side(" pillar", PLASTER, front, back, 0, floor); side(" rail", PLASTER, front, inner, floor, rail); if (e > 0) { side(" floor", STONE, back, HALL.r + 0.1, under, floor); side(" bar", WOOD, inner, HALL.r + 0.1, floor + 0.9, floor + 1.0); } else side(" floor", STONE, back, STAIR.inner, under, floor);
  }

  // --- The stair ---------------------------------------------------------------------------------------------------------
  const { steps, inner: r0 } = STAIR, rise = floor / steps, run = (STAIR.to - STAIR.from) / steps, r1 = HALL.r + 0.15;
  for (let k = 0; k < steps; k++) {
    const a = STAIR.from + run * k, y = rise * (k + 1); add("riser " + k, STONE, 2, 1, between(round(a, r0, y - rise), round(a, r1, y - rise), round(a, r0, y), round(a, r1, y)));
    add("tread " + k, SLABS, 2, 1, (u, v) => round(mix(a, a + run, u), mix(r1, r0, v), y)); add("stair side " + k, PLASTER, 1, 1, (u, v) => round(mix(a + run, a, u), r0, y * v));
  }

  // --- Cloths over the rail, and lamps -----------------------------------------------------------------------------------
  for (const [k, tint, long] of [[1, [0.33, 0.05, 0.035], 2.7], [4, [0.05, 0.085, 0.22], 3.2], [6, [0.44, 0.23, 0.05], 2.4], [9, [0.30, 0.055, 0.06], 3.0]] as const) {
    const am = GALLERY.from + BAY * k; add("banner " + k, cloth(tint), 14, 10, (u, v) => round(am + mix(0.72, -0.72, u) / front, front - 0.05 - 0.035 * Math.sin(u * 17 + v * 2) * (1.2 - v), mix(rail - long, rail + 0.03, v)));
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
      if (r > HALL.r - B) to(a, HALL.r - B);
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
