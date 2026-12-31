// The frightened animal: a calf of the shaggy pack animals that stand about in the havens (render/havens/beasts.ts), in a basket on the back of the aircraft, looking to the rear. It sleeps with its chin on
// the rim, lifts its head, presses itself into a corner, kicks: so one sees how it is with the sound off. At the haven somebody lifts it out, and then it lies in their arms.
//
// It is part of the mesh of everything hard, as the second seat is: no draw call, and only there when it is on board. What moves hangs on six joints.
import type { Cells } from "./cells";
import { back, copy, frame, lift, pitch, place, walk, type Frame } from "./frame";
import { PETS } from "./joints";
import { bar } from "./parts";
import { CAST, type Solid } from "./solid";

/** Where the basket stands on the back of an aircraft: so far to the rear (m), and there while somebody sits behind the pilot; and how large it is beside the Heron's. */
export interface PetPlan { z: number; behind: number; k: number; /** How high the hull is there. */ top(z: number): number }
/** How it is. `mood`: how frightened, 0 to 1; `warns`: it draws itself up and will kick in a moment; `kicks`: how far its legs are out, 0 to 1, to the side `side`. */
export interface PetState {
  mood: number; warns: boolean; kicks: number; side: number;
  /** Whoever comes for it, in the space of the aircraft: it stretches its neck out to them. */
  sees?: { x: number; y: number; z: number } | null;
  /** Lifted out of the basket: where its belly is then in the space of the aircraft, which way it faces (0: to the rear), and how far it is on the way there (0 to 1). */
  held?: { x: number; y: number; z: number; yaw: number; much: number } | null;
  /** It is at home: only the basket is left. */
  gone?: boolean;
}

/** The basket: half as wide and as long as it is at its foot, how high, and how much wider at its rim (m). */
const WIDE = 0.4, LONG = 0.5, HIGH = 0.4, FLARE = 1.16;
/** Where the calf lies in it: the middle of its belly; and from there where its neck begins, and how long that is. */
const LIES = [0, 0.35, -0.08] as const, ROOT = [0, 0.1, 0.27] as const, NECK = 0.46;
/** In somebody's arms it is as large as arms can hold, whatever aircraft has brought it. */
const ARMFUL = 0.82;
/** Its joints, counted from the first of them (joints.ts). */
const BASKET = 0, BELLY = 1, THROAT = 2, HEAD = 3, EARS = 4, HEELS = 5;

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** `first`: the number of its first joint. */
export function buildPet(s: Solid, cells: Cells, first: number): void {
  if (s.detail === CAST) return;
  s.extra("pet", () => { s.mirror = false; s.bend = null; s.shade = 1; s.glow = 0; s.home(); basket(s, cells, first); calf(s, cells, first); s.bend = null; s.shade = 1; });
}
/** Woven: every second rod before the next one. */
function basket(s: Solid, cells: Cells, first: number): void {
  s.bone = first + BASKET; s.cell = cells.horn; const nu = 18, nv = 4, TAU = 2 * Math.PI;
  const wall = (inner: number) => (i: number, j: number, out: number[]): void => { const a = i / nu * TAU, t = j / nv, r = (1 + (FLARE - 1) * t) * (1 + ((i + j) % 2 ? 0.022 : -0.012)) - inner; out[0] = Math.cos(a) * WIDE * r; out[1] = HIGH * t; out[2] = Math.sin(a) * LONG * r; };
  s.sheet(nu, nv, wall(0), s.spread(nu, nv, 1.5, 1.4), true, (i, j) => ((i + j) % 2 ? 1 : 0.5) * (0.7 + 0.3 * j / nv), (i, j) => ((i + j) % 2 ? 0.5 : 0));
  s.sheet(nu, nv, wall(0.07), s.spread(nu, nv, 1.5, 1.4), false, (i, j) => ((i + j) % 2 ? 0.8 : 0.4) * (0.35 + 0.65 * j / nv));
  // Its rim, a thick plait of leather; straw in it; and four straps to the hull.
  s.cell = cells.leather; s.sheet(5, nu, (i, j, out) => { const a = j / nu * TAU, b = i / 5 * TAU, q = 0.034 * (1 + 0.16 * Math.cos(j * Math.PI)), r = FLARE - 0.03; out[0] = Math.cos(a) * (WIDE * r + Math.cos(b) * q); out[1] = HIGH + Math.sin(b) * q; out[2] = Math.sin(a) * (LONG * r + Math.cos(b) * q); }, s.spread(5, nu, 1.5, 0.3), true, (_, j) => (j % 2 ? 1 : 0.7));
  s.cell = cells.canvas; s.sheet(10, 2, (i, j, out) => { const a = i / 10 * TAU, r = 0.02 + 0.49 * j; out[0] = Math.cos(a) * WIDE * r * 1.02; out[1] = HIGH * 0.46 + 0.03 * Math.sin(i * 4 + j) * r; out[2] = Math.sin(a) * LONG * r * 1.02; }, s.spread(10, 2, 0.8, 0.8), false, (i, j) => (j ? 0.4 + 0.2 * (i % 2) : 0.4));
  s.cell = cells.leather; for (const x of [-1, 1]) for (const z of [-1, 1]) bar(s, [x * WIDE * 0.92, HIGH, z * LONG * 0.6], [x * WIDE * 0.72, -0.1, z * LONG * 0.95], 0.05, 0.014, [x, 0, 0]);
}
/** A round body through rings: along z, from its middle line `y` so far up, down and to the sides. */
function hide(s: Solid, rings: readonly (readonly [number, number, number, number, number])[], sides: number, rough: number, dark = 0.45): void {
  const n = rings.length - 1;
  s.home().sheet(sides, n, (i, j, out) => { const [z, y, wide, up, down] = rings[j], a = i / sides * 2 * Math.PI, c = Math.cos(a), h = Math.sin(a), q = 1 + (h < 0.2 ? rough * ((i + j) % 2 ? 1 : -0.6) : rough * 0.25 * Math.sin(i * 5 + j * 3)); out[0] = c * wide * q; out[1] = y + h * (h > 0 ? up : down) * q; out[2] = z; }, s.spread(sides, n, 1, 0.9), false, (i, j) => { const h = Math.sin(i / sides * 2 * Math.PI); return (h > -0.2 ? 1 : dark + 0.2) * ((i + j) % 2 ? 1 : 0.86); });
}
function calf(s: Solid, cells: Cells, first: number): void {
  // Its coat hangs down in tufts; over its back lies the cloth that somebody has given it to take along.
  s.home(); s.bone = first + BELLY; s.cell = cells.canvas; hide(s, [[-0.44, 0.02, 0.02, 0.03, 0.03], [-0.36, 0.02, 0.17, 0.13, 0.17], [-0.14, 0.03, 0.24, 0.18, 0.22], [0.12, 0.05, 0.23, 0.22, 0.22], [0.30, 0.07, 0.15, 0.19, 0.18], [0.40, 0.08, 0.03, 0.05, 0.06]], 10, 0.07);
  s.cell = cells.enamel; s.sheet(6, 2, (i, j, out) => { const a = Math.PI * (0.06 + 0.88 * i / 6), z = -0.2 + 0.3 * j / 2; out[0] = Math.cos(a) * 0.265; out[1] = 0.04 + Math.sin(a) * (0.205 + 0.03 * j / 2); out[2] = z; }, s.spread(6, 2, 0.4, 0.6), false, (i) => (i % 2 ? 1 : 0.8), () => 0.3);
  // Its forelegs lie before it, folded, with small dark hooves.
  for (const x of [-1, 1]) { s.cell = cells.canvas; bar(s, [x * 0.13, -0.05, 0.28], [x * 0.1, -0.1, 0.46], 0.07); s.cell = cells.dark; bar(s, [x * 0.1, -0.1, 0.45], [x * 0.095, -0.115, 0.52], 0.066); }
  // The neck, up from its root; the head bends with it.
  s.home(); s.cell = cells.canvas; s.bend = (_x, _z, y) => ({ bone: first + THROAT, next: 0.5 * smooth(0.55, 1, y / NECK) });
  s.sheet(8, 5, (i, j, out) => { const a = i / 8 * 2 * Math.PI, t = j / 5, r = (0.135 - 0.062 * t ** 0.7 + ((i + j) % 2 ? 0.008 : -0.004) * (1 - t)) * (j === 5 ? 0.3 : 1); out[0] = Math.cos(a) * r * 0.86; out[1] = -0.05 + (NECK + 0.05) * t; out[2] = Math.sin(a) * r * 1.15; }, s.spread(8, 5, 0.6, 0.6), true, (i, j) => ((i + j) % 2 ? 1 : 0.82)); s.bend = null;
  // The head: a high brow, a long soft nose, and eyes that are too large, as with everything young.
  s.bone = first + HEAD; hide(s, [[-0.085, 0.03, 0.02, 0.03, 0.03], [-0.05, 0.035, 0.078, 0.078, 0.07], [0.05, 0.03, 0.082, 0.07, 0.075], [0.15, 0.0, 0.05, 0.05, 0.055], [0.22, -0.02, 0.046, 0.043, 0.045]], 8, 0.02, 0.6);
  s.cell = cells.dark; hide(s, [[0.215, -0.02, 0.047, 0.044, 0.046], [0.25, -0.025, 0.036, 0.034, 0.034], [0.262, -0.025, 0.004, 0.004, 0.004]], 8, 0, 1);
  const g = frame(); for (const x of [-1, 1]) { place(g, x * 0.07, 0.052, 0.062); if (x < 0) back(g, Math.PI); s.place(g).turned([{ x: 0, r: 0.025 }, { x: 0.012, r: 0.019 }, { x: 0.017, r: 0.004 }], 7, false); }
  s.cell = cells.horn; for (const x of [-1, 1]) bar(s, [x * 0.035, 0.1, -0.02], [x * 0.047, 0.15, -0.035], 0.022);
  // Long ears, both sides of them: how they stand tells most of all.
  s.bone = first + EARS; s.home(); for (const x of [-1, 1]) for (const way of [1, -1]) { s.cell = way > 0 ? cells.canvas : cells.leather; s.sheet(2, 3, (i, j, out) => { const t = j / 3, u = i - 1, w = 0.045 * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t)) + 0.006; out[0] = x * (0.045 + 0.15 * t) + u * w * 0.8; out[1] = 0.17 * t - 0.03 * t * t + x * u * w * -0.6; out[2] = (way > 0 ? -0.006 : 0.006) + 0.02 * (1 - u * u) * (1 - t) - 0.03 * t; }, s.spread(2, 3, 0.2, 0.1), way > 0, () => (way > 0 ? 1 : 0.7)); }
  // The hind legs: only there while it kicks.
  s.bone = first + HEELS; for (const x of [-1, 1]) { s.cell = cells.canvas; bar(s, [x * 0.09, 0, 0], [x * 0.11, 0.3, -0.05], 0.085); bar(s, [x * 0.11, 0.29, -0.05], [x * 0.085, 0.6, 0.02], 0.052); s.cell = cells.dark; bar(s, [x * 0.085, 0.59, 0.02], [x * 0.085, 0.68, 0.035], 0.066); }
  s.home();
}

/** What moves it. `frames` stand in the space in which `base` is given: the foot of the basket, y up, z to the rear, as long as it is large. */
export function createPet(): { readonly frames: readonly Frame[]; move(q: PetState, base: Frame, t: number, dt: number): void } {
  const frames = Array.from({ length: PETS }, () => frame()), from = frame(); let fear = 0, wakes = 0, hides = 0, up = 0, leaps = 0, side = 1, turned = 0, bowed = 0, leans = 0, reach = 0;
  return {
    frames,
    move(q, base, t, dt) {
      const to = (now: number, want: number, rate: number): number => now + (want - now) * (1 - Math.exp(-rate * dt));
      fear = to(fear, q.mood, 4); const held = q.held?.much ?? 0, near = q.sees && !held ? 1 : 0; reach = to(reach, near, 2.6);
      // Asleep, until something frightens it; awake at once, and slowly asleep again. From here on it presses itself into the corner.
      const wants = Math.max(smooth(0.05, 0.16, fear), near, held > 0 ? 0.55 : 0); wakes = to(wakes, wants, wants > wakes ? 5 : 0.5); hides = to(hides, held ? 0 : smooth(0.34, 0.58, fear) * (1 - 0.7 * reach), 4); up = to(up, q.warns ? 1 : 0, 9);
      if (q.kicks > leaps) { leaps = q.kicks; side = q.side < 0 ? -1 : 1; } else leaps = to(leaps, q.kicks, 9);
      const shivers = (0.35 * hides + 0.65 * up) * (0.6 + 0.4 * fear), shake = (n: number): number => shivers * Math.sin(t * (47 + 7 * n) + n * 2.1), breath = Math.sin(t * (1.7 + 7 * fear)) * (0.010 + 0.006 * fear), awake = wakes * (1 - hides);
      const [b, belly, neck, head, ears, heels] = frames;
      copy(b, base); lift(b, leaps * 0.2 * side + 0.012 * shake(1)); walk(b, 0.015 * shake(2), leaps * 0.04, 0.012 * shake(3));
      // The belly: breathes; into the corner before the pilot's back; and it is thrown up when it kicks.
      copy(belly, b); walk(belly, LIES[0] + 0.12 * hides + 0.012 * shake(4), LIES[1] + breath - 0.05 * hides + 0.05 * up + 0.22 * leaps, LIES[2] - 0.12 * hides); back(belly, 0.34 * (1 - wakes) - 0.55 * hides); lift(belly, -0.35 * side * leaps + 0.16 * hides); pitch(belly, 0.10 * awake - 0.22 * leaps);
      if (q.held) {
        // Out of the basket and into somebody's arms, over its rim.
        const { x, y, z, yaw, much } = q.held, u = smooth(0, 1, much), size = Math.hypot(base[0], base[1], base[2]); copy(from, belly); place(belly, from[9] + (x - from[9]) * u, from[10] + (y - from[10]) * u + 0.55 * size * Math.sin(Math.PI * u), from[11] + (z - from[11]) * u);
        back(belly, yaw * u + 0.34 * (1 - wakes) * (1 - u)); pitch(belly, 0.16 * u); for (let i = 0; i < 9; i++) belly[i] *= size + (ARMFUL - size) * u;
      }
      // The neck: along the rim while it sleeps, up when it looks about, drawn in and low when it hides.
      const glance = 0.75 * Math.sin(t * 0.83) * smooth(-0.2, 0.5, Math.sin(t * 0.31)) + 0.25 * Math.sin(t * 2.3) * smooth(0.12, 0.3, fear); let yaw = 0.3 * (1 - wakes) + glance * awake * (1 - reach) + 0.75 * hides, bow = 1.52 * (1 - wakes) + (0.22 - 0.1 * smooth(0.1, 0.3, fear)) * awake + 1.28 * hides * wakes;
      if (q.sees && reach > 0) { const x = q.sees.x - belly[9], z = q.sees.z - belly[11]; turned = to(turned, Math.max(-1.5, Math.min(1.5, Math.atan2(-x, z))), 5); yaw += turned * reach; bow += 0.55 * reach; }
      // (In somebody's arms it lays its head on their shoulder.)
      if (held) { yaw = yaw * (1 - held) + 0.5 * held; bow = bow * (1 - held) + 0.42 * held; } bowed = to(bowed, bow, 7); leans = to(leans, yaw, 7);
      copy(neck, belly); walk(neck, ROOT[0], ROOT[1] - 0.02 * (1 - wakes), ROOT[2] - 0.17 * (1 - wakes)); back(neck, leans); pitch(neck, bowed - 0.5 * leaps + 0.03 * shake(5));
      copy(head, neck); walk(head, 0, NECK, 0.02); pitch(head, -bowed * (0.86 + 0.1 * hides) + 0.12 * Math.sin(t * 0.7) * awake + 0.45 * hides * wakes + 0.3 * held); back(head, 0.35 * glance * awake + 0.05 * shake(6)); lift(head, 0.22 * (1 - wakes) + 0.25 * held);
      // The ears: hanging, pricked, and laid right back.
      copy(ears, head); walk(ears, 0, 0.09, -0.02); pitch(ears, -0.55 * (1 - wakes) - 1.35 * hides - 0.5 * leaps + 0.12 * Math.sin(t * 9) * smooth(0.96, 1, Math.sin(t * 1.3)) * awake + 0.3 * awake * smooth(0.1, 0.3, fear));
      copy(heels, belly); walk(heels, 0, 0, -0.26); lift(heels, -side * 1.05); pitch(heels, -0.5); const long = Math.max(0.01, leaps); for (let i = 0; i < 9; i++) heels[i] *= i > 2 && i < 6 ? long : Math.min(1, long * 3);
    },
  };
}
