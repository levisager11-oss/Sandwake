// The second seat, behind the pilot and looking backwards. Folded away it is a flat bundle strapped to the back; somebody lets
// it out, and it stands up on two pairs of legs, its back rises, its rest for the feet swings out along the hull.
//
// Every aircraft builds its own (see pillion.ts in its folder), all as it stands when it is out; here is how it folds. It is
// part of the mesh of everything hard: no draw call, and while it is folded only the bundle is there.
import type { Vector3 } from "three";
import type { Cells } from "./cells";
import { copy, frame, pitch, place, walk, type Frame } from "./frame";
import { SEAT_LEG, SEAT_PAN, SEAT_REST, SEAT_STEP } from "./joints";
import { bar, tubeThrough } from "./parts";
import { CAST, type Solid } from "./solid";

type Point = readonly [number, number, number];
/** A place in the plane of symmetry: height and to the rear. */
type Side = readonly [number, number];

export interface PillionPlan {
  /** Out: the middle of what one sits on; where the right boot stands and where the right hand holds on (the left ones are mirrored). */
  hip: Point; boot: Point; grip: Point;
  /** Its legs, the pair towards the nose and the one towards the tail: where they stand on the hull and where they carry the seat. */
  legs: readonly [{ foot: Side; head: Side }, { foot: Side; head: Side }];
  /** How far the legs lie over when it is folded (radians, towards the tail is positive), and how the seat then tips. */
  lie: number; tip: number;
  /** Where the back is hinged on the seat, and how far it turns when it is folded. */
  rest: { at: Side; lie: number };
  /** The rest for the feet, hinged on the seat: its end slides along the hull, whose height `deck` gives. */
  step?: { at: Side; end: Side; deck(z: number): number };
  /** All of it, in the aircraft's space. `belt`: the strap, across somebody's lap or thrown aside. */
  build(s: Solid, cells: Cells): void;
  belt(s: Solid, cells: Cells, taken: boolean): void;
  /** What is seen of it while it is folded, of few triangles, on the same joints. */
  pack(s: Solid, cells: Cells): void;
}

/** Where somebody on the second seat is, in the space of the aircraft's group: hips, eyes, soles and hands (the right ones first; they
 * look to the rear, so their right hand is on the aircraft's left), and how far the hull holds its nose up under them (radians). */
export interface Berth { hip: Vector3; eye: Vector3; boots: readonly [Vector3, Vector3]; grips: readonly [Vector3, Vector3]; lean: number }

/** From what one sits on up to the eyes (m), and how far these are before the hips. */
export const EYES = 0.76, AHEAD = 0.04;

export function buildPillion(s: Solid, plan: PillionPlan, cells: Cells): void {
  const fresh = (): void => { s.mirror = false; s.bend = null; s.shade = 1; s.home(); };
  s.extra("seat", () => { fresh(); plan.build(s, cells); });
  if (s.detail !== CAST) {
    for (const taken of [false, true]) s.extra(taken ? "belt" : "loose", () => { fresh(); plan.belt(s, cells, taken); });
    s.extra("pack", () => { fresh(); plan.pack(s, cells); });
  }
  fresh(); s.bone = 0;
}

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pan = frame(), f = frame();
/** Turns what is modelled in the aircraft's space about a line across it. */
const about = (g: Frame, [y, z]: Side, angle: number): Frame => { walk(g, 0, y, z); pitch(g, angle); return walk(g, 0, -y, -z); };

/** Puts the parts where they are when it is `out` so far (0 to 1). */
export function foldPillion(plan: PillionPlan, out: number, put: (joint: number, f: Frame) => void): void {
  const [a, b] = plan.legs, shut = 1 - smooth(0, 0.68, out), angle = plan.lie * shut, c = Math.cos(angle), n = Math.sin(angle);
  const ly = a.head[0] - a.foot[0], lz = a.head[1] - a.foot[1], y = a.foot[0] + ly * c - lz * n, z = a.foot[1] + ly * n + lz * c;
  put(SEAT_LEG, about(place(f, 0, 0, 0), a.foot, angle));
  // (Carried by the first pair; the second follows it.)
  place(pan, 0, y - a.head[0], z - a.head[1]); about(pan, a.head, plan.tip * shut);
  const by = pan[10] + pan[4] * b.head[0] + pan[7] * b.head[1] - b.foot[0], bz = pan[11] + pan[5] * b.head[0] + pan[8] * b.head[1] - b.foot[1];
  put(SEAT_LEG + 1, about(place(f, 0, 0, 0), b.foot, Math.atan2(bz, by) - Math.atan2(b.head[1] - b.foot[1], b.head[0] - b.foot[0])));
  put(SEAT_PAN, pan);
  put(SEAT_REST, about(copy(f, pan), plan.rest.at, plan.rest.lie * (1 - smooth(0.32, 1, out))));
  const { step } = plan;
  if (!step) return;
  const [hy, hz] = step.at, ey = step.end[0] - hy, ez = step.end[1] - hz, long = Math.hypot(ey, ez), py = pan[10] + pan[4] * hy + pan[7] * hz, pz = pan[11] + pan[5] * hy + pan[8] * hz;
  let far = ez;
  for (let i = 0; i < 5; i++) far = Math.sqrt(Math.max(1e-4, long * long - Math.min(long * 0.98, Math.abs(step.deck(pz + far) - py)) ** 2));
  const low = step.deck(pz + far) - py;
  place(f, 0, py - hy, pz - hz);
  put(SEAT_STEP, about(f, step.at, Math.atan2(-low, far) - Math.atan2(-ey, ez)));
}

// --- What all of them are made of ---

/** A line through corners, each of them rounded. */
export function bent(corners: readonly Point[], round: number, steps = 2): Point[] {
  const out: Point[] = [corners[0]];
  for (let i = 1; i < corners.length - 1; i++) {
    const p = corners[i], way = (q: Point): Point => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(d[0], d[1], d[2]), k = Math.min(round, l * 0.49) / l; return [d[0] * k, d[1] * k, d[2] * k]; };
    const a = way(corners[i - 1]), b = way(corners[i + 1]);
    for (let k = 0; k <= steps; k++) { const t = k / steps, u = (1 - t) ** 2, v = t ** 2; out.push([p[0] + a[0] * u + b[0] * v, p[1] + a[1] * u + b[1] * v, p[2] + a[2] * u + b[2] * v]); }
  }
  out.push(corners[corners.length - 1]);
  return out;
}
/** A steel tube, bent. */
export const tube = (s: Solid, corners: readonly Point[], r: number, round = 0.05, sides = 7): void => { s.shade = 1; tubeThrough(s, corners.length > 2 ? bent(corners, round) : corners, () => r, sides); };
/** A band of leather or cloth through points, its flat side to `up`. */
export function band(s: Solid, points: readonly Point[], wide: number, thick: number, up: Point = [0, 1, 0]): void { for (let i = 1; i < points.length; i++) bar(s, points[i - 1], points[i], wide, thick, up); }

const g = frame();
/** Something stuffed, `wide` by `long` and `high` thick, its middle at `at`, its face turned up by `turn` radians less than to the rear. `seams` run across it. */
export function pad(s: Solid, at: Point, wide: number, long: number, high: number, turn = 0, seams = 0, nu = 8, nv = 8): void {
  const round = (u: number): number => Math.max(0, 1 - Math.abs(u) ** 3.2) ** (1 / 2.4);
  place(g, at[0], at[1], at[2]); pitch(g, turn);
  const edge = (i: number, n: number): number => Math.sin((i / n - 0.5) * Math.PI);
  s.place(g).sheet(nu, nv, (i, j, out) => {
    const u = edge(i, nu), v = edge(j, nv), sunk = seams ? 0.2 * Math.abs(Math.cos(v * Math.PI * 0.5 * (seams + 1))) ** 6 : 0;
    out[0] = u * wide / 2 * (1 - 0.05 * Math.abs(v) ** 3); out[2] = v * long / 2 * (1 - 0.05 * Math.abs(u) ** 3); out[1] = high * round(u) * round(v) * (1 - sunk * (1 - u ** 4)) * (1 - 0.13 * (1 - u * u) * (1 - v * v));
  }, s.spread(nu, nv, long, wide), true, (i, j) => (i && j && i < nu && j < nv ? 1 : 0.55), (i, j) => (i === 1 || j === 1 || i === nu - 1 || j === nv - 1 ? 0.5 : 0));
}
/** A brass buckle that lies in the plane of a strap: its middle, the way of the strap and the way it faces. */
export function buckle(s: Solid, cells: Cells, at: Point, along: Point, up: Point, wide: number): void {
  const l = Math.hypot(...along), [x, y, z] = [along[0] / l * wide * 0.42, along[1] / l * wide * 0.42, along[2] / l * wide * 0.42];
  s.cell = cells.bronze;
  bar(s, [at[0] - x, at[1] - y, at[2] - z], [at[0] + x, at[1] + y, at[2] + z], wide * 1.25, 0.016, up);
}
