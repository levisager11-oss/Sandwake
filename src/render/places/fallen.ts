// An aircraft that came down today: whole but for what broke when it hit, its paint still bright, one wing up against the
// sky, and a plate with its pilot's name. (Where it is solid and what can be taken stands in world/fallen.ts; furrow and smoke
// in scraped.ts, the smoke that stands over a friend's in signal.ts.)
import type { Craft } from "../../flight/spec";
import { height } from "../../world/dunes";
import type { FallenPlace, Way } from "../../world/fallen";
import { drifted } from "../../world/rocks";
import { frame, type Frame } from "../craft/frame";
import { PLANKED, STRAKES } from "../craft/fulmar/hull";
import { LAPS as HERON } from "../craft/heron/hull";
import { LAPS as KESTREL } from "../craft/kestrel/hull";
import { LAPS as LAMMER } from "../craft/lammer/hull";
import { LAPS as SHRIKE } from "../craft/shrike/hull";
import { AFAR, FULL } from "../craft/solid";
import { LAPS as SWIFT } from "../craft/swift/hull";
import { litter } from "./litter";
import { carry, NAMED, WHOLE, type Mould, type Parts, type Point } from "./mould";
import { ends } from "./poses";
import { BODIES, readied, type Hold } from "./puppet";
import { sheetOf } from "./sheets";
import { lay, lieFrame, planks, plates, tatters, type Piece } from "./wreck";

interface Build {
  /** Its seams along the hull; the Fulmar has planks instead. */
  laps?: readonly number[];
  /** Where the tail breaks off when it rolls (m behind the shoulders), and where its middle comes to lie: aside, behind, over the sand. */
  breaks: number; tail: readonly [number, number, number];
  /** Half as long and half as high as a plate with the name is (m); and two of them for each way to lie, one for either side from which one may come. */
  long: number; high: number; names: Readonly<Record<Way["name"], readonly [Spot, Spot]>>;
  /** How high its middle lies and how far its nose has dug itself in, on its belly and on its side (m, radians). */
  up: readonly [number, number]; dug: readonly [number, number];
  /** Where it holds itself otherwise than most: in either way to lie. */
  hold?: { slid?: Hold; rolled?: Hold };
}
/** So far a plate with a name stands off the hull, for its dents (m). */
const OFF = 0.055;
/** Which side of the hull (1 the right one), along it, and round it (0 its back). */
type Spot = readonly [number, number, number];
const BUILD: Record<Craft, Build> = {
  heron: { laps: HERON, breaks: 2.7, tail: [-0.6, 2.4, 0.16], long: 0.50, high: 0.125, names: { slid: [[1, 2.75, 1.47], [-1, -1.5, 1.0]], rolled: [[1, 1.8, 2.15], [-1, 1.8, 0.3]] }, up: [0.74, 0.66], dug: [0.20, 0.17] },
  swift: { laps: SWIFT, breaks: 2.1, tail: [-0.5, 1.9, 0.12], long: 0.42, high: 0.105, names: { slid: [[1, 0.25, 1.6], [-1, -1.0, 0.87]], rolled: [[1, 1.2, 2.15], [-1, 1.2, 0.3]] }, up: [0.62, 0.55], dug: [0.25, 0.22] },
  lammer: { laps: LAMMER, breaks: 3.5, tail: [-0.8, 3.2, 0.22], long: 0.56, high: 0.14, names: { slid: [[1, 4.3, 1.47], [-1, -2.7, 1.05]], rolled: [[1, 2.4, 2.1], [-1, 2.4, 0.35]] }, up: [0.98, 0.90], dug: [0.13, 0.11] },
  shrike: { laps: SHRIKE, breaks: 2.3, tail: [-0.5, 2.3, 0.14], long: 0.48, high: 0.12, names: { slid: [[1, 1.5, 1.75], [-1, -1.6, 1.15]], rolled: [[1, 1.4, 2.15], [-1, 1.4, 0.3]] }, up: [0.76, 0.66], dug: [0.20, 0.18] },
  // (Its arms are as long as a mast. The one that stands up has snapped at the wrist, and its long hand hangs down from there.)
  fulmar: { breaks: 2.35, tail: [-0.7, 2.7, 0.14], long: 0.46, high: 0.115, names: { slid: [[1, 2.45, 1.5], [-1, -1.7, 1.0]], rolled: [[1, 1.5, 2.15], [-1, 1.5, 0.3]] }, up: [0.84, 0.72], dug: [0.16, 0.14],
    hold: {
      slid: { right: { fold: 0.04, flap: 0.96, sweep: 0.08, hand: 0.10, billow: 0.7 }, left: { fold: 0.16, flap: -0.13, sweep: -0.12, billow: 0.1 }, legs: 0.3, head: [0.10, -0.10, 0.06], tail: [0.55, 0.16, 0.12], snapped: 1 },
      rolled: { right: { fold: 0.05, flap: 0.40, sweep: 0.06, hand: 0.10, billow: 0.8 }, left: { fold: 0.55, flap: -0.20, sweep: 0.2 }, legs: 0.45, head: [0.18, -0.12, 0] },
    } },
  kestrel: { laps: KESTREL, breaks: 1.5, tail: [-0.5, 1.9, 0.12], long: 0.42, high: 0.105, names: { slid: [[1, 0.35, 1.6], [-1, -1.1, 0.95]], rolled: [[1, 0.9, 2.15], [-1, 0.9, 0.3]] }, up: [0.72, 0.62], dug: [0.22, 0.2] },
};

/** Its pieces. A plate of the hull that carries a name is never gone. */
function piecesOf(craft: Craft, way: Way, seed: number): Piece[] {
  const b = BUILD[craft], own = b.laps ? plates(seed, b.laps, 0.07) : planks(seed, STRAKES, PLANKED.from, PLANKED.to, 0.10), cloth = tatters(seed, 0.26), vanes = tatters(seed + 0.3, 0.3, 1.2);
  const hull = (z: number, a: number): number => b.names[way.name].some(([side, nz, na]) => Math.abs(z - nz) < b.long + 0.15 && Math.abs(Math.atan2(Math.sin(a - side * na), Math.cos(a - side * na))) < 0.65) ? WHOLE : own(z, a);
  if (way.name === "slid") return [{
    groups: ["hull", "head", "right", "left", "tail", "legs"], lie: { x: 0, z: 0, up: b.up[0], heading: 0, pitch: -b.dug[0], roll: 0.10 }, hull, glass: 0.6, sag: 0.10, cloth,
    hold: b.hold?.slid ?? { right: { fold: 0.06, flap: 1.02, sweep: 0.10, hand: 0.12, billow: 0.7 }, left: { fold: 0.20, flap: -0.26, sweep: -0.10, billow: 0.1 }, legs: 0.3, head: [0.10, -0.10, 0.06], tail: [0.55, 0.16, 0.12], snapped: -1 },
    frames: { from: -1.2, to: 1.4, step: 0.42 },
  }];
  return [{
    groups: ["hull", "head", "right", "left", "legs"], lie: { x: 0, z: 0, up: b.up[1], heading: 0, pitch: -b.dug[1], roll: -0.92 }, hull, ends: ends(-99, b.breaks, seed), glass: 0.45, sag: 0.12, cloth,
    hold: b.hold?.rolled ?? { right: { fold: 0.05, flap: 0.52, sweep: 0.06, hand: 0.10, billow: 0.8 }, left: { fold: 0.55, flap: -0.35, sweep: 0.2 }, legs: 0.45, head: [0.18, -0.12, 0] },
    frames: { from: -1.2, to: b.breaks, step: 0.42 },
  }, {
    groups: ["tail", "hull"], trunk: true, lie: { x: b.tail[0], z: b.tail[1], up: b.tail[2], heading: 0.6, pitch: 0.10, roll: 0.55 }, ends: ends(b.breaks + 0.1, 99, seed + 2), hold: { tail: [0.7, 0.1, 0] }, /* (Its ribbons hung where it has broken.) */ cloth: (s) => s.part === "ribbon" ? -1 : vanes(s), frames: { from: b.breaks + 0.15, to: b.breaks + 1.0, step: 0.42 },
  }];
}

/** A flat plate riveted onto the hull: its middle, and half of it to the right, upwards and outwards as one reads it. (Flat, and as far off as the hull under it asks for: none of that may come through.) */
function plateAt(craft: Craft, [side, z, a]: Spot): { mid: number[]; right: number[]; up: number[]; out: number[] } {
  const { long, high } = BUILD[craft], hull = (dz: number, da: number, off: number): number[] => BODIES[craft].onHull(z + dz, side * (a + da), off, [0, 0, 0]), less = (p: number[], q: number[]): number[] => p.map((v, k) => v - q[k]), dot = (p: number[], q: number[]): number => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const mid = hull(0, 0, 0), out = less(hull(0, 0, 1), mid), one = 1 / Math.hypot(...out); for (let k = 0; k < 3; k++) out[k] *= one;
  // (Read from outside it runs towards the nose on the right side and away from it on the left.)
  const along = less(hull(-side * long, 0, 0), hull(side * long, 0, 0)), off = dot(along, out), right = along.map((v, k) => v - out[k] * off), l = long / Math.hypot(...right); for (let k = 0; k < 3; k++) right[k] *= l;
  const up = [out[1] * right[2] - out[2] * right[1], out[2] * right[0] - out[0] * right[2], out[0] * right[1] - out[1] * right[0]].map((v) => v * high / long);
  const round = high / Math.hypot(...less(hull(0, 0.5, 0), hull(0, -0.5, 0)));
  let most = 0; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) most = Math.max(most, dot(less(hull(i / 2 * long, j * round, 0), mid), out));
  return { mid: mid.map((v, k) => v + out[k] * (most + OFF)), right, up, out };
}
function plaque(m: Mould, craft: Craft, spot: Spot, mirror: boolean, seat: Frame): void {
  const { mid, right, up, out } = plateAt(craft, spot), sheet = m.sheet, first = m.points, N = 4, on = (k: number, s: number, t: number): number => mid[k] + right[k] * s + up[k] * t;
  m.sheet = m.tile;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const s = i / N * 2 - 1, t = j / N * 2 - 1, p: Point = { x: on(0, s, t), y: on(1, s, t), z: on(2, s, t), nx: out[0], ny: out[1], nz: out[2], u: (mirror ? 1 - s : 1 + s) / 2, v: (1 + t) / 2, left: WHOLE, sway: 0, shade: 1, worn: 0 };
    carry(p, seat); m.put(p, NAMED);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = first + j * (N + 1) + i; m.face(o, o + 1, o + N + 1); m.face(o + 1, o + N + 2, o + N + 1); }
  m.sheet = sheet;
}

/** In small steps. `zero`: height in the world of the mesh's own zero. */
export function* raiseDown(m: Mould, p: FallenPlace, zero: number): Generator<void, Parts> {
  const { way, craft, seed } = p, pieces = piecesOf(craft, way, seed), seat = frame(), doll = yield* readied(craft), c = Math.cos(p.turn), s = Math.sin(p.turn), side = p.mirror ? -1 : 1;
  // The sand as it was, a point to a metre, and on it exactly what has been scraped up: that is finer than any net.
  const X0 = -9, Z0 = -9, NX = 18, NZ = 38, net = new Float32Array((NX + 1) * (NZ + 1));
  for (let j = 0; j <= NZ; j++) { for (let i = 0; i <= NX; i++) { const a = (X0 + i) * side, b = Z0 + j, wx = p.x + c * a - s * b, wz = p.z + s * a + c * b; net[j * (NX + 1) + i] = drifted(wx, wz, height(wx, wz)) - zero; } if (j % 2) yield; }
  const open = (x: number, z: number): number => { const u = Math.min(NX - 0.001, Math.max(0, x - X0)), v = Math.min(NZ - 0.001, Math.max(0, z - Z0)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = j * (NX + 1) + i; return (net[o] * (1 - f) + net[o + 1] * f) * (1 - g) + (net[o + NX + 1] * (1 - f) + net[o + NX + 2] * f) * g; };
  m.ground = (x, z) => open(x, z) + p.mound(p.x + c * x * side - s * z, p.z + s * x * side + c * z);
  let plain = 0;
  for (const detail of [AFAR, FULL]) {
    m.sheet = sheetOf(craft); m.age = p.age; m.fine = detail === FULL;
    for (const [n, piece] of pieces.entries()) {
      lieFrame(piece.lie, m, seat);
      if (!n) for (const spot of BUILD[craft].names[way.name]) plaque(m, craft, spot, p.mirror, seat);
      yield* lay(m, doll, craft, piece, detail, seed, seat);
    }
    m.sheet = 0; yield* litter(m, way.name, seed);
    if (detail === AFAR) { plain = m.corners; m.body = m.points; if (p.fell !== undefined) m.first = { points: m.points, corners: m.corners }; } // (whoever has just come down is not kept waiting for the last rivet)
  }
  return { near: [plain, m.corners], far: [0, plain], birds: [plain, plain], cast: [0, plain] };
}
