// The Lammer's cabin: the bridge of an old ship. A bow window of many panes over a ledge of grey planks, a rail that hands
// have polished, a wheel; and glasses, bowls and weights that hang as the world does and not as the ship.
import { Vector3 } from "three";
import { aim, back, copy, frame, lift, pitch, place, walk, type Frame } from "../craft/frame";
import type { Cells } from "../craft/cells";
import { CAST, type Solid } from "../craft/solid";
import { stormGlass } from "./heron";
import { hanging, swing, type CabinPlan, type Put, type Readings } from "./kit";
import { draw, FACE, kmh, metres, OWN, tired } from "./lammer-faces";
import { local, nail, ring, rope, sheet, spun, timber, upright } from "./lammer-tools";
import { bearings, clock, cut, deepOf, dial, face, facing, hand, label, on, round, smooth, stern, strut, tube, type Point } from "./parts";

// --- Where everything is ---------------------------------------------------------------------------
/** The eye in the aircraft's space, high above the shoulders, and how far out the wings stand. */
const AT: Point = [0, 0.8, 3], APART = 1.3;
const WINGS: Point = [0.98 + APART, 0.12 - AT[1], -AT[2]];

/** The bow window from above, right half: the posts it is made of; and the heights of its cross-bars. */
const POSTS = [[0.6, -1.52], [0.96, -1.22], [1.17, -0.6], [1.17, 0.35]] as const;
const SILL = -0.4, LOW = 0.1, HIGH = 0.4, TOP = 0.74;
const ROUND = [...POSTS.map(([x, z]) => [-x, z] as const).reverse(), ...POSTS];
/** Along the inner edge of the ledge. */
const RAIL = smooth([[-0.99, -0.37, 0.2], [-0.97, -0.37, -0.45], [-0.8, -0.37, -0.88], [-0.42, -0.37, -1.09], [0, -0.37, -1.14], [0.42, -0.37, -1.09], [0.8, -0.37, -0.88], [0.97, -0.37, -0.45], [0.99, -0.37, 0.2]], 5);

const GAUGE = facing(frame(), [0, -0.405, -0.91]), SPEEDS = on(frame(), GAUGE, 0, 0, 0.004), R = 0.134;
const COLUMN = on(frame(), facing(frame(), [-0.41, 0, -0.93]), 0, -0.292), TUBE = -0.0425, TALL = 0.6;
const LAMP: Point = [-0.7, TOP - 0.03, -1.26], NET: Point = [1.02, 0.7, -0.98], GLASS: Point = [0.4, -0.175, -0.92], BOWL: Point = [-0.56, -0.36, -0.82], PLUMB: Point = [0.71, 0.72, -1.24], CUP: Point = [0.58, -0.42, -0.98];
/** The wheel leans away from the pilot. */
const WHEEL = pitch(place(frame(), 0, -0.898, -0.52), -0.2), RIM = 0.5;
const BLOCK = (way: number): Point => [way * 0.88, 0.5, -1.08];

const J = { wheel: 1, speed: 2, strain: 3, liquid: 4, glass: 5, sand: 6, bowl: 7, arrow: 8, plumb: 9, cup: 10, line: 11, weight: 13, sheave: 15, lamp: 17, net: 18 } as const, JOINTS = 19;
/** How the card lies in its bowl: turned to the eye, but not all the way. */
const LIES = facing(frame(), BOWL, 0.5); LIES[9] = LIES[10] = LIES[11] = 0;

const h = frame();
/** Light of the lamp on what stands near it. */
const lit = (x: number, y: number, z: number): number => 0.76 / (1 + 3.2 * ((x - LAMP[0]) ** 2 + (y - LAMP[1] + 0.33) ** 2 + (z - LAMP[2]) ** 2));

// --- What it is built of ---------------------------------------------------------------------------
function* build(s: Solid, c: Cells): Generator<void> {
  s.home(); s.bone = 0; s.shade = 1; s.glow = lit;
  bow(s, c);
  yield;
  hull(s, c);
  yield;
  gauge(s, c); column(s, c);
  yield;
  hung(s, c);
  yield;
  wheel(s, c);
  yield;
  rigging(s, c);
  yield;
  comforts(s, c);
  s.bone = 0; s.glow = 0;
  if (s.detail === CAST) { s.cell = c.dark; tube(s, [[0, -1.5, -1.0], [0, -1.35, -2.0], [0, -1.1, -2.9]], (t) => 0.75 - 0.5 * t, 8); tube(s, [[0, -1.0, 0.6], [0, -0.9, 2.0], [0, -0.6, 3.4]], (t) => 0.9 - 0.6 * t, 8); }
}

/** The window: posts, bars, bronze where they meet. */
function bow(s: Solid, c: Cells): void {
  const towards = (x: number, z: number): Point => { const l = Math.hypot(x, z); return [-x / l, 0, -z / l]; };
  s.cell = OWN.plank;
  for (const [x, z] of ROUND) timber(s, [[x, SILL - 0.05, z], [x, TOP + 0.05, z]], 0.07, Math.abs(x) < 0.7 ? 0.042 : 0.06, towards(x, z));
  for (let b = 0; b < ROUND.length - 1; b++) {
    const [x0, z0] = ROUND[b], [x1, z1] = ROUND[b + 1], mid = b === 3, m = (t: number, y: number): Point => [x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t];
    const at = towards((x0 + x1) / 2, (z0 + z1) / 2);
    timber(s, [m(0, SILL), m(1, SILL)], 0.05, 0.1, [0, 1, 0]); timber(s, [m(0, TOP + 0.04), m(1, TOP + 0.04)], 0.17, 0.09, [0, 1, 0]);
    // Over the wide pane the bar is bent like a bow.
    timber(s, Array.from({ length: mid ? 9 : 2 }, (_, i) => { const t = i / (mid ? 8 : 1); return m(t, HIGH + (mid ? 0.05 * (1 - (2 * t - 1) ** 2) : 0)); }), 0.032, 0.045, [0, 1, 0]);
    if (!mid) timber(s, [m(0, LOW), m(1, LOW)], 0.018, 0.032, [0, 1, 0]);
    for (const t of mid ? [0.25, 0.5, 0.75] : b === 0 || b === 6 ? [0.25, 0.5, 0.75] : [0.5]) timber(s, [m(t, mid ? HIGH + 0.03 : SILL), m(t, TOP)], 0.032, 0.018, at);
  }
  if (s.detail === CAST) return;
  for (const way of [1, -1]) {
    // Brackets in the corners of the wide pane.
    for (const [y, up] of [[SILL + 0.025, 1], [HIGH - 0.016, -1]] as const) {
      const f = place(frame(), way * 0.579, y, -1.484);
      s.cell = c.bronze; cut(s, f, ([[0.012, 0], [-0.085, 0], [-0.085, 0.012], [-0.045, 0.017], [-0.017, 0.045], [-0.012, 0.085], [0.012, 0.085]] as const).map(([x, v]) => [x * way, v * up] as const), 0.007, 0.0025);
      s.cell = c.steel; for (const [x, v] of [[-0.066, 0.006], [0.001, 0.066], [-0.005, 0.01]]) nail(s, on(frame(), f, 0, 0, 0.0034), x * way, v * up, 0.0045);
    }
    // Straps round the posts where the bars meet them.
    for (const [k, y] of [[0, LOW], [1, LOW], [1, HIGH], [1, SILL + 0.06]] as const) {
      const [x, z] = POSTS[k], l = Math.hypot(x, z), f = facing(frame(), [way * x * (1 - 0.037 / l), 0, z * (1 - 0.037 / l)]); f[10] = y;
      s.cell = c.bronze; cut(s, f, [[-0.032, -0.026], [0.032, -0.026], [0.032, 0.026], [-0.032, 0.026]], 0.006, 0.0025);
      s.cell = c.steel; for (const u of [-0.019, 0.019]) nail(s, on(frame(), f, 0, 0, 0.003), u, 0, 0.0045);
    }
  }
}

/** Ledge, rail, the boards below it, the deck overhead. */
function hull(s: Solid, c: Cells): void {
  s.cell = OWN.plank;
  for (let b = 0; b < ROUND.length - 1; b++) {
    const n = RAIL.length - 1, share = [0, 0.13, 0.27, 0.36, 0.64, 0.73, 0.87, 1], q = (t: number): Point => RAIL[Math.round(t * n)];
    sheet(s, [0, 1].map((j) => [0, 0.5, 1].map((i): Point => { const x = ROUND[b][0] + (ROUND[b + 1][0] - ROUND[b][0]) * i, z = ROUND[b][1] + (ROUND[b + 1][1] - ROUND[b][1]) * i, r = q(share[b] + (share[b + 1] - share[b]) * i); return j ? [r[0], SILL - 0.01, r[2]] : [x, SILL - 0.005, z]; })), 0.9, 0.35);
  }
  // Boards from the rail to the deck, each cut by hand.
  for (let k = 2; k < RAIL.length - 3; k++) {
    const p = RAIL[k], q = RAIL[k + 1], x = (p[0] + q[0]) / 2, z = (p[2] + q[2]) / 2, w = Math.hypot(q[0] - p[0], q[2] - p[2]), l = Math.hypot(x, z);
    s.shade = 0.86 + 0.14 * Math.sin(k * 5.3);
    timber(s, [[x * 1.03, -0.4, z * 1.03], [x * 0.97, -1.3, z * 0.97]], 0.02, w * 1.045, [-x / l, 0, -z / l], 0.0035);
  }
  for (let k = -4; k <= 4; k++) { s.shade = 0.9 + 0.1 * Math.sin(k * 3.7); timber(s, [[k * 0.27, TOP + 0.13, -1.6], [k * 0.27, TOP + 0.13, 0.45]], 0.02, 0.27, [0, 1, 0], 0.005); }
  for (let k = -3; k <= 3; k++) { s.shade = 0.6 + 0.06 * Math.sin(k * 4.1); timber(s, [[k * 0.3, -1.32, -1.2], [k * 0.3, -1.32, 0.5]], 0.03, 0.292, [0, 1, 0], 0.005); }
  s.shade = 1;
  for (const z of [-1.0, -0.4, 0.2]) timber(s, [-1.17, -0.6, 0, 0.6, 1.17].map((x): Point => [x, TOP + 0.075 + 0.02 * (1 - (x / 1.17) ** 2), z]), 0.09, 0.07, [0, 1, 0]);
  // Aft the boards go round behind the helm, the rail over them, and two posts carry the end of the deck overhead.
  stern(s, { edge: [[1.06, -0.4, 0.3], [1.03, -0.7, 0.3], [0.99, -1.0, 0.3], [0.95, -1.31, 0.3], [0, -1.32, 0.3]], deep: 0.72, over: [[0.99, -0.37, 0.2]], to: [-0.95, 2.0, 0.5], wall: OWN.plank, rim: OWN.rail, deck: OWN.plank, r: 0.036, sides: 10 });
  s.cell = OWN.plank; for (const way of [1, -1]) timber(s, [[way * 0.98, -0.42, 0.52], [way * 0.98, TOP + 0.09, 0.42]], 0.07, 0.07, [0, 0, 1]); timber(s, [[-1.17, TOP + 0.09, 0.42], [0, TOP + 0.115, 0.42], [1.17, TOP + 0.09, 0.42]], 0.09, 0.08, [0, 1, 0]);
  // The rail in lengths, with bronze over every joint.
  const cuts = [0, 6, 12, 17, 23, 28, 34, 40];
  for (let k = 0; k < cuts.length - 1; k++) { s.cell = OWN.rail; tube(s, RAIL.slice(cuts[k], cuts[k + 1] + 1), 0.036, 12, 0.5); }
  s.cell = c.bronze;
  for (const k of cuts.slice(1, -1)) { const p = RAIL[k], a = RAIL[k - 1], b = RAIL[k + 1], d = Math.hypot(b[0] - a[0], b[2] - a[2]), m = (t: number): Point => [p[0] + (b[0] - a[0]) / d * t, p[1], p[2] + (b[2] - a[2]) / d * t]; aim(h, ...m(-0.03), ...m(0.03), 0, 1, 0); s.place(h).turned([{ x: 0, r: 0.036 }, { x: 0.005, r: 0.0415 }, { x: 0.055, r: 0.0415 }, { x: 0.06, r: 0.036 }], 12, false); strut(s, [p[0], p[1] - 0.03, p[2]], [p[0] * 1.02, p[1] - 0.13, p[2] * 1.02], 0.011, 5); }
  // What the wings turn in is held by the window's posts; what lifts them pushes against its top.
  for (const way of [1, -1]) {
    bearings(s, c, [way * WINGS[0], WINGS[1], WINGS[2]], 1.62, 0.74, [[1.0, -0.36, -1.24]]);
    const foot: Point = [way * (0.62 + APART), 1.02 - AT[1], 0.18 - AT[2]];
    s.cell = OWN.plank; timber(s, [[way * 0.95, TOP - 0.02, -1.24], foot], 0.11, 0.09, [0, 1, 0]);
    s.cell = c.steel; round(s, place(frame(), ...foot), [{ x: -0.09, r: 0.05 }, { x: -0.07, r: 0.075 }, { x: 0.07, r: 0.075 }, { x: 0.09, r: 0.05 }], 12);
  }
}

/** A drum bound with rope: the speed, and round it the strain. */
function gauge(s: Solid, c: Cells): void {
  s.cell = c.bronze;
  round(s, GAUGE, [{ x: -0.1, r: 0.17 }, { x: -0.03, r: 0.202 }, { x: 0.01, r: 0.202 }, { x: 0.012, r: 0.193 }, { x: 0.001, r: 0.19 }], 40, false);
  if (s.detail === CAST) return;
  const loop: Point[] = Array.from({ length: 41 }, (_, i) => { const a = Math.PI + i / 40 * Math.PI * 2; return local(GAUGE, Math.sin(a) * 0.212, Math.cos(a) * 0.212, -0.004); });
  rope(s, loop, 0.0115, 6);
  s.glow = 0.34; face(s, GAUGE, FACE.gauge, 0.191, 48, 0.13); s.glow = lit;
  dial(s, SPEEDS, R, FACE.speed, { rim: c.bronze, well: c.dark, wide: 0.0125, high: 0.017 });
  for (const a of [2.35, -2.35]) { s.cell = c.steel; nail(s, GAUGE, Math.sin(a) * 0.17, Math.cos(a) * 0.17, 0.0085); }
  s.bone = J.speed; s.cell = c.dark; hand(s, R * 0.8, 0.0145, R * 0.3, 0.0165, 0.005);
  // A beak that travels over the coloured band.
  s.bone = J.strain; s.cell = c.dark;
  cut(s, place(frame(), 0, 0, 0.009), [[-0.017, 0.143], [-0.0135, 0.163], [-0.005, 0.181], [0, 0.189], [0.005, 0.181], [0.0135, 0.163], [0.017, 0.143]], 0.009, 0.003);
  s.cell = OWN.bone; cut(s, place(frame(), 0, 0, 0.0142), [[-0.0022, 0.15], [-0.0022, 0.178], [0.0022, 0.178], [0.0022, 0.15]], 0.002, 0.0006);
  s.bone = 0;
}

/** The height, in a glass as tall as a forearm on a board of its own. */
function column(s: Solid, c: Cells): void {
  s.cell = OWN.plank;
  const edge = [[-0.08, -0.4], [0.08, -0.4], [0.08, 0.31], [0.052, 0.317], [0.042, 0.338], [0, 0.35], [-0.042, 0.338], [-0.052, 0.317], [-0.08, 0.31]] as const;
  cut(s, clock(frame(), on(frame(), COLUMN, 0, 0, -0.013), Math.PI / 2), edge.map(([x, y]) => [-y, x] as const), 0.024, 0.005);
  s.glow = 0.34; label(s, COLUMN, FACE.column, 0.14, TALL, 0.0005); s.glow = lit;
  const f = on(frame(), COLUMN, TUBE, 0, 0.018);
  s.cell = c.bronze;
  spun(s, f, [{ x: -0.36, r: 0.012 }, { x: -0.352, r: 0.03 }, { x: -0.328, r: 0.036 }, { x: -0.308, r: 0.03 }, { x: -0.3, r: 0.021 }, { x: -0.286, r: 0.021 }, { x: -0.282, r: 0.018 }], 20);
  spun(s, f, [{ x: 0.284, r: 0.018 }, { x: 0.288, r: 0.022 }, { x: 0.302, r: 0.022 }, { x: 0.309, r: 0.014 }, { x: 0.316, r: 0.009 }, { x: 0.324, r: 0.0135 }, { x: 0.334, r: 0.009 }, { x: 0.338, r: 0.002 }], 20);
  if (s.detail === CAST) return;
  for (const [x, y] of [[0.064, 0.29], [0.064, -0.292]]) { s.cell = c.steel; nail(s, COLUMN, x, y, 0.0055); }
  s.bone = J.liquid; s.cell = OWN.wine; s.glow = 0.7;
  spun(s, place(frame(), 0, 0, 0), [{ x: 0, r: 0.0145 }, { x: 0.985, r: 0.0145 }, { x: 1, r: 0.011 }], 14); s.glow = lit;
  s.bone = 0;
}

/** Whatever hangs in rings: the storm glass, the bowl with the way; and the weight, the cup. */
function hung(s: Solid, c: Cells): void {
  const still = place(frame(), 0, 0, 0), flat = pitch(place(frame(), 0, 0, 0), -Math.PI / 2);
  // The storm glass hangs by its neck in two rings, on an arm that comes out of the boards.
  const fork = place(frame(), ...GLASS), level = copy(frame(), flat); level[9] = GLASS[0]; level[10] = GLASS[1]; level[11] = GLASS[2];
  s.cell = c.bronze; ring(s, level, 0.073, 0.0055, 28, 5);
  tube(s, smooth([local(fork, 0, 0, -0.075), local(fork, 0, -0.03, -0.13), local(fork, 0, -0.13, -0.17), local(fork, 0, -0.3, -0.18)], 3), 0.011, 7);
  for (const x of [-0.064, 0.064]) strut(s, local(fork, x - 0.011, 0), local(fork, x + 0.011, 0), 0.0045, 6);
  s.bone = J.glass; ring(s, flat, 0.052, 0.0065, 24, 5);
  spun(s, still, [{ x: -0.052, r: 0.04 }, { x: -0.046, r: 0.049 }, { x: -0.034, r: 0.049 }, { x: -0.022, r: 0.036 }, { x: 0.004, r: 0.03 }, { x: 0.012, r: 0.012 }, { x: 0.02, r: 0.009 }, { x: 0.03, r: 0.0145 }, { x: 0.042, r: 0.004 }], 16);
  spun(s, still, [{ x: -0.42, r: 0.01 }, { x: -0.412, r: 0.03 }, { x: -0.39, r: 0.047 }, { x: -0.36, r: 0.053 }, { x: -0.342, r: 0.049 }, { x: -0.334, r: 0.04 }], 16);
  s.glow = 0.34; label(s, place(frame(), 0, -0.193, -0.004), FACE.storm, 0.146, 0.284); s.glow = lit;
  if (s.detail !== CAST) for (const x of [0.0355, -0.0355]) strut(s, [x, -0.34, 0.012], [x, -0.046, 0.012], 0.0024, 5);
  // (A glint is all there is of its glass: it swings, and the panes do not.)
  s.cell = OWN.bone; if (s.detail !== CAST) strut(s, [-0.021, -0.33, 0.0275], [-0.021, -0.052, 0.0275], 0.0012, 4);
  s.bone = J.sand; s.cell = OWN.sand; s.glow = 0.4; spun(s, still, [{ x: 0, r: 0.0315 }, { x: 0.93, r: 0.0315 }, { x: 0.975, r: 0.02 }, { x: 1, r: 0.003 }], 16); s.glow = lit;
  // The bowl on its foot.
  s.bone = 0;
  const b = place(frame(), ...BOWL), tilt = copy(frame(), LIES); tilt[9] = BOWL[0]; tilt[10] = BOWL[1]; tilt[11] = BOWL[2];
  s.cell = c.bronze; ring(s, tilt, 0.108, 0.006, 30, 5);
  for (const x of [-0.1, 0.1]) strut(s, local(tilt, x - 0.012, 0), local(tilt, x + 0.012, 0), 0.005, 8);
  for (const way of [1, -1]) tube(s, smooth([local(tilt, way * 0.11, 0), local(b, way * 0.1, -0.09, -0.02), local(b, way * 0.045, -0.15, -0.03), local(b, 0, -0.17, -0.03)], 3), 0.008, 6);
  s.cell = OWN.rail; spun(s, on(frame(), b, 0, 0, -0.03), [{ x: -0.95, r: 0.05 }, { x: -0.32, r: 0.028 }, { x: -0.3, r: 0.042 }, { x: -0.27, r: 0.046 }, { x: -0.24, r: 0.03 }, { x: -0.19, r: 0.024 }, { x: -0.175, r: 0.036 }, { x: -0.16, r: 0.036 }], 14);
  s.bone = J.bowl; s.cell = c.bronze;
  round(s, LIES, [{ x: -0.09, r: 0.03 }, { x: -0.055, r: 0.082 }, { x: -0.02, r: 0.096 }, { x: 0.004, r: 0.099 }, { x: 0.01, r: 0.096 }, { x: 0.01, r: 0.089 }, { x: -0.004, r: 0.086 }], 30, false);
  s.glow = 0.34; face(s, LIES, FACE.way, 0.087, 36, 0, 0, Math.PI * 2, -0.003); s.glow = lit;
  s.bone = J.arrow; s.cell = OWN.bone; s.glow = 0.34;
  for (const part of [[[0, 0.083], [0.026, 0.034], [-0.026, 0.034]], [[0.0065, 0.036], [0.0065, -0.05], [-0.0065, -0.05], [-0.0065, 0.036]], ...[1, -1].map((way) => [[0, -0.036], [0.02 * way, -0.058], [0.02 * way, -0.077], [0, -0.057]])]) cut(s, place(frame(), 0, 0, 0.006), part.map(([x, y]) => [x, y] as const), 0.003, 0.001);
  s.glow = lit; s.cell = c.bronze; round(s, still, [{ x: 0, r: 0.0075 }, { x: 0.011, r: 0.0075 }], 10);
  // The weight on its chain.
  s.bone = J.plumb; s.cell = c.steel;
  if (s.detail !== CAST) for (let k = 0; k < 17; k++) { const f = back(place(frame(), 0, -0.012 - k * 0.0326, 0), k % 2 ? 1.2 : -0.4); for (let i = 3; i < 6; i++) f[i] *= 1.85; ring(s, f, 0.0105, 0.0027, 7, 3); }
  s.cell = c.bronze;
  spun(s, place(frame(), 0, -0.56, 0), [{ x: -0.16, r: 0.001 }, { x: -0.12, r: 0.016 }, { x: -0.07, r: 0.037 }, { x: -0.045, r: 0.0425 }, { x: -0.03, r: 0.0425 }, { x: -0.027, r: 0.038 }, { x: -0.02, r: 0.038 }, { x: -0.017, r: 0.0425 }, { x: -0.006, r: 0.038 }, { x: 0.002, r: 0.013 }, { x: 0.02, r: 0.004 }], 18);
  // The tin cup.
  s.bone = J.cup; s.cell = c.enamel;
  const mug = frame(), axis: Point = [-0.93, -0.22, -0.28], m = (u: number, v: number): Point => [axis[0] * u, axis[1] * u - 0.066 + v, axis[2] * u];
  aim(mug, ...m(0, 0), ...m(1, 0), 0, 1, 0);
  s.place(mug).turned([{ x: -0.04, r: 0.037 }, { x: -0.036, r: 0.0405 }, { x: 0.038, r: 0.0435 }, { x: 0.042, r: 0.0455 }, { x: 0.045, r: 0.0435 }], 16); tube(s, smooth([m(-0.022, 0.036), m(-0.018, 0.06), m(0, 0.068), m(0.018, 0.06), m(0.024, 0.038)], 3), 0.0042, 6);
  s.cell = OWN.bone; s.shade = 0.3; s.place(mug).turned([{ x: 0.0452, r: 0.0425 }, { x: -0.03, r: 0.036 }, { x: -0.0302, r: 0.001 }], 14, false); s.shade = 1;
  s.bone = 0; s.cell = c.steel; tube(s, smooth([[CUP[0], CUP[1] + 0.05, CUP[2] - 0.02], [CUP[0], CUP[1] + 0.02, CUP[2]], [CUP[0], CUP[1] - 0.012, CUP[2] + 0.012], [CUP[0], CUP[1] - 0.004, CUP[2] + 0.03], [CUP[0], CUP[1] + 0.012, CUP[2] + 0.032]], 3), 0.0035, 7);
}

/** A metre across, and in no hurry. */
function wheel(s: Solid, c: Cells): void {
  const still = place(frame(), 0, 0, 0), rim = (a: number, r = RIM): Point => [Math.sin(a) * r, Math.cos(a) * r, 0];
  s.bone = J.wheel;
  // Ten pieces of a rim, and bronze over every joint: the topmost one shows when the wheel stands amidships.
  for (let k = 0; k < 10; k++) {
    const a = k * Math.PI / 5;
    s.cell = OWN.rail; timber(s, Array.from({ length: 6 }, (_, i) => rim(a - 0.02 + i * (Math.PI / 25 + 0.008))), 0.052, 0.05, rim(a + Math.PI / 10), 0.011);
    if (s.detail === CAST) continue;
    const f = clock(frame(), still, a);
    s.cell = c.bronze; cut(s, on(frame(), f, 0, RIM, 0.025), [[-0.036, -0.019], [0.036, -0.019], [0.036, 0.019], [-0.036, 0.019]], 0.005, 0.002);
    s.cell = c.steel; for (const x of [-0.025, 0.025]) nail(s, on(frame(), f, 0, 0, 0.0274), x, RIM, 0.005);
  }
  s.cell = c.bronze;
  round(s, still, [{ x: -0.07, r: 0.05 }, { x: -0.06, r: 0.09 }, { x: 0.03, r: 0.09 }, { x: 0.04, r: 0.075 }, { x: 0.05, r: 0.04 }, { x: 0.065, r: 0.025 }], 16);
  for (let k = 0; k < 10; k++) {
    const f = upright(frame(), clock(frame(), still, (k + 0.5) * Math.PI / 5));
    s.cell = OWN.rail;
    s.place(f).turned([{ x: 0.08, r: 0.02 }, { x: 0.13, r: 0.014 }, { x: 0.24, r: 0.0215 }, { x: 0.37, r: 0.013 }, { x: 0.475, r: 0.018 }], 6, false);
    s.place(f).turned([{ x: RIM + 0.024, r: 0.013 }, { x: RIM + 0.034, r: 0.0175 }, { x: RIM + 0.041, r: 0.011 }, { x: RIM + 0.068, r: 0.0168 }, { x: RIM + 0.086, r: 0.0145 }, { x: RIM + 0.094, r: 0.006 }], 11);
  }
  s.bone = 0; s.cell = c.bronze;
  round(s, WHEEL, [{ x: -0.3, r: 0.06 }, { x: -0.07, r: 0.06 }], 10);
}

/** What runs to the wings, what is made fast, and what somebody has hung up. */
function rigging(s: Solid, c: Cells): void {
  for (const [k, way] of [[0, 1], [1, -1]] as const) {
    const p = BLOCK(way), f = facing(frame(), [p[0], 0, p[2]], 0, 0.35 * way); f[10] = p[1];
    s.bone = 0;
    rope(s, [[way * 0.98, TOP + 0.06, -1.06], local(f, 0, 0.045)], 0.009);
    rope(s, smooth([local(f, 0.043, 0), local(f, 0.034, 0.03), [way * 1.16, 0.64, -1.24], [way * 1.7, 0.66, -1.95]], 4), 0.0105);
    s.cell = c.steel; for (const z of [0.02, -0.02]) cut(s, on(frame(), f, 0, 0, z), [[-0.013, -0.052], [0.013, -0.052], [0.018, 0], [0.013, 0.058], [-0.013, 0.058], [-0.018, 0]], 0.005, 0.0015);
    round(s, f, [{ x: -0.026, r: 0.009 }, { x: 0.026, r: 0.009 }, { x: 0.029, r: 0.006 }], 10);
    s.bone = J.sheave + k; s.cell = c.bronze;
    const o = place(frame(), 0, 0, 0);
    round(s, o, [{ x: -0.014, r: 0.02 }, { x: -0.012, r: 0.047 }, { x: -0.004, r: 0.04 }, { x: 0.004, r: 0.04 }, { x: 0.012, r: 0.047 }, { x: 0.014, r: 0.02 }], 16);
    s.cell = c.dark; for (let i = 0; i < 4; i++) nail(s, on(frame(), o, 0, 0, 0.013), Math.sin(i * Math.PI / 2) * 0.03, Math.cos(i * Math.PI / 2) * 0.03, 0.0065);
    // The line itself is one metre long and drawn out to what is needed.
    s.bone = J.line + k; rope(s, [[0, 0, 0], [0, -1, 0]], 0.0105);
    s.bone = J.weight + k; s.cell = c.leather;
    spun(s, o, [{ x: -0.19, r: 0.02 }, { x: -0.185, r: 0.038 }, { x: -0.14, r: 0.046 }, { x: -0.08, r: 0.043 }, { x: -0.04, r: 0.026 }, { x: -0.028, r: 0.017 }, { x: -0.01, r: 0.025 }, { x: 0, r: 0.012 }], 14);
    s.bone = 0;
  }
}

/** What makes it a place to live in: a lamp, a mended curtain, something to eat. */
function comforts(s: Solid, c: Cells): void {
  const still = place(frame(), 0, 0, 0);
  s.bone = J.lamp; s.cell = c.bronze;
  if (s.detail !== CAST) tube(s, [[0, 0.02, 0], [0, -0.2, 0]], 0.0028, 5);
  tube(s, Array.from({ length: 9 }, (_, i): Point => { const a = (i / 8 - 0.5) * Math.PI; return [Math.sin(a) * 0.05, -0.27 + Math.cos(a) * 0.07, 0]; }), 0.003, 5);
  spun(s, still, [{ x: -0.29, r: 0.052 }, { x: -0.282, r: 0.054 }, { x: -0.258, r: 0.034 }, { x: -0.25, r: 0.026 }, { x: -0.232, r: 0.024 }, { x: -0.226, r: 0.03 }, { x: -0.22, r: 0.012 }], 14);
  spun(s, still, [{ x: -0.432, r: 0.034 }, { x: -0.426, r: 0.052 }, { x: -0.404, r: 0.055 }, { x: -0.392, r: 0.05 }, { x: -0.384, r: 0.038 }], 14);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3, x = Math.sin(a) * 0.05, z = Math.cos(a) * 0.05; strut(s, [x, -0.4, z], [x, -0.284, z], 0.0028, 5); }
  // Milky glass with the flame behind it.
  s.cell = OWN.bone; s.glow = (_, y) => 1 - Math.min(0.55, Math.abs(y + 0.345) * 8);
  spun(s, still, [{ x: -0.386, r: 0.034 }, { x: -0.366, r: 0.0415 }, { x: -0.34, r: 0.043 }, { x: -0.312, r: 0.039 }, { x: -0.286, r: 0.03 }], 16, false);
  s.glow = lit; s.bone = 0;
  // The curtain hangs over the left side window and is tied back to the post.
  s.cell = OWN.cloth;
  const from = POSTS[1], way = [POSTS[2][0] - from[0], POSTS[2][1] - from[1]], rows = [[0.72, 0.03, 0.62], [0.6, 0.04, 0.58], [0.45, 0.05, 0.47], [0.3, 0.05, 0.33], [0.17, 0.05, 0.2], [0.1, 0.055, 0.155], [0.02, 0.05, 0.2], [-0.08, 0.04, 0.25], [-0.17, 0.03, 0.27]];
  sheet(s, rows.map(([y, a, b], j) => Array.from({ length: 21 }, (_, i): Point => {
    const t = a + (b - a) * i / 20, deep = 0.045 + 0.02 * Math.sin(i * 1.55 + 0.25 * Math.sin(j)) * (0.6 + 0.4 * (b - a) / 0.6);
    return [-(from[0] + way[0] * t) + deep * 0.947, y + 0.012 * Math.sin(i * 0.7), from[1] + way[1] * t + deep * 0.32];
  })), 0.9, 0.7, (i) => 0.72 + 0.28 * Math.sin(i * 1.55));
  rope(s, Array.from({ length: 11 }, (_, i): Point => { const a = i / 10 * Math.PI * 2, t = 0.105 + 0.075 * Math.sin(a), deep = 0.045 + 0.034 * Math.cos(a); return [-(from[0] + way[0] * t) + deep * 0.947, 0.1 + 0.008 * Math.sin(a), from[1] + way[1] * t + deep * 0.32]; }), 0.008, 6);
  // A net of dried fruit from the last haven.
  s.bone = J.net;
  rope(s, [[0, 0.04, 0], [0, -0.17, 0]], 0.006, 6);
  s.cell = c.canvas;
  const at = (i: number, k: number): Point => { const t = k / 5, a = (i + k * 0.5) / 8 * Math.PI * 2, r = 0.012 + 0.083 * Math.sin(Math.PI * Math.min(1, 0.03 + t * 0.9)) ** 0.8; return [Math.cos(a) * r, -0.16 - 0.3 * t, Math.sin(a) * r]; };
  if (s.detail !== CAST) for (let k = 0; k < 5; k++) for (let i = 0; i < 8; i++) for (const to of [i, i - 1]) tube(s, [at(i, k), at(to, k + 1)], 0.0027, 3);
  s.cell = OWN.fruit;
  for (const [x, y, z, r0] of [[0.035, -0.395, 0.022, 0.047], [-0.042, -0.39, 0.014, 0.044], [0.004, -0.325, 0.03, 0.044], [-0.004, -0.27, -0.02, 0.038]]) s.place(lift(place(frame(), x, y, z), 1.2 + x * 20)).turned([0.06, 0.2, 0.36, 0.52, 0.68, 0.84, 0.97].map((k) => ({ x: -r0 * 0.92 * Math.cos(k * Math.PI), r: r0 * Math.sin(k * Math.PI) })), 9);
  s.bone = 0;
}

const pane = (b: number, t0: number, t1: number, y0: number, y1: number): readonly [Point, Point, Point, Point] => {
  const [x0, z0] = ROUND[b], [x1, z1] = ROUND[b + 1], m = (t: number, y: number): Point => [x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t];
  return [m(t0, y0), m(t1, y0), m(t1, y1), m(t0, y1)];
};

function mechanism(): (r: Readings, put: Put, dt: number) => void {
  const f = frame(), q = frame(), w = frame(), helm = swing(5, 0.8), speed = swing(5, 0.7), strain = swing(5, 0.6), high = swing(4, 0.9), sand = swing(2.5, 0.9), way = swing(3.5, 0.3), beat = swing(12, 0.7);
  const glass = hanging(4.5, 0.32), bowl = hanging(5, 0.35), plumb = hanging(3.7, 0.1), cup = hanging(9, 0.1), lamp = hanging(5.5, 0.08), net = hanging(4.6, 0.12);
  /** What is to be read swings a little and no more; the rest may fly about, but not up to the deck. */
  const calm = new Vector3(), free = new Vector3(), some = (v: number): number => 0.27 * Math.max(-1, Math.min(1, v));
  let bearing = 0, last = 0;
  return (r, put, dt) => {
    const shake = (n: number): number => 0.012 * r.tremble * Math.sin(r.t * (23 + 5 * n) + n * 2.1) * Math.sin(r.t * (13 + 3 * n));
    put(J.wheel, clock(f, WHEEL, 0.75 * helm.to(r.x, dt)));
    put(J.speed, clock(f, on(q, SPEEDS, 0, 0, 0.0008 - deepOf(R)), speed.to(kmh(r.speed * 3.6), dt) + shake(1)));
    put(J.strain, clock(f, GAUGE, strain.to(tired(r.strain), dt) + shake(2) + (r.seized ? 0.03 * Math.sin(r.t * 37) : 0)));
    on(f, COLUMN, TUBE, -TALL / 2, 0.018); stretch(f, TALL * Math.max(0.01, high.to(metres(r.high), dt) + 0.1 * shake(3))); put(J.liquid, f);
    calm.set(some(r.pull.x), -1, some(r.pull.z)); free.set(0.7 * r.pull.x, Math.min(-0.6, r.pull.y), 0.7 * r.pull.z);
    droop(f, GLASS, glass.step(calm, dt)); put(J.glass, f);
    // The sand boils a little when the storm is close.
    const level = sand.to(stormGlass(r.ahead), dt), boil = level > 0.6 ? (level - 0.6) * 0.05 * Math.sin(r.t * 7) * Math.sin(r.t * 4.3) : 0;
    walk(f, 0, -0.3237); stretch(f, 0.2613 * Math.min(1, Math.max(0.012, level + boil))); put(J.sand, f);
    droop(f, BOWL, bowl.step(calm, dt)); put(J.bowl, f);
    // (The shorter way round, however often one has turned.)
    bearing += Math.atan2(Math.sin(r.goal - last), Math.cos(r.goal - last)); last = r.goal;
    put(J.arrow, clock(q, into(w, f, LIES), way.to(bearing, dt)));
    droop(f, PLUMB, plumb.step(free, dt)); put(J.plumb, f);
    droop(f, CUP, cup.step(free, dt)); put(J.cup, f);
    droop(f, LAMP, lamp.step(free, dt)); put(J.lamp, f);
    droop(f, NET, net.step(free, dt)); put(J.net, f);
    const pull = beat.to(Math.sin(r.phase * 2 * Math.PI) * r.power * 0.12 + 0.12 * r.fold, dt);
    for (let k = 0; k < 2; k++) {
      const a = k ? -1 : 1, x = pull + a * 0.03 * r.x, p = BLOCKS[k], long = 0.55 + x;
      place(f, p[0] - a * 0.043, p[1], p[2]); stretch(f, long); put(J.line + k, f);
      place(f, p[0] - a * 0.043, p[1] - long, p[2]); put(J.weight + k, f);
      put(J.sheave + k, clock(q, SHEAVES[k], a * x / 0.042));
    }
  };
}
const BLOCKS = [BLOCK(1), BLOCK(-1)], SHEAVES = BLOCKS.map((p, k) => { const f = facing(frame(), [p[0], 0, p[2]], 0, k ? -0.35 : 0.35); f[10] = p[1]; return f; });
/** Drawn out along its own y. */
function stretch(f: Frame, long: number): Frame { for (let i = 3; i < 6; i++) f[i] *= long; return f; }
/** Hangs at a point in the direction `d`. */
function droop(f: Frame, at: Point, d: { x: number; y: number; z: number }): Frame {
  const l = Math.hypot(d.y, d.z) || 1;
  f[3] = -d.x; f[4] = -d.y; f[5] = -d.z; f[6] = 0; f[7] = d.z / l; f[8] = -d.y / l;
  f[0] = f[4] * f[8] - f[5] * f[7]; f[1] = f[5] * f[6] - f[3] * f[8]; f[2] = f[3] * f[7] - f[4] * f[6];
  f[9] = at[0]; f[10] = at[1]; f[11] = at[2];
  return f;
}
/** `own`, a place in the space of `base`, in the cabin's. */
function into(out: Frame, base: Frame, own: Frame): Frame {
  for (let k = 0; k < 12; k += 3) for (let i = 0; i < 3; i++) out[k + i] = base[i] * own[k] + base[3 + i] * own[k + 1] + base[6 + i] * own[k + 2] + (k === 9 ? base[9 + i] : 0);
  return out;
}

export const LAMMER_CABIN: CabinPlan = {
  at: AT, look: -0.075, apart: APART, joints: JOINTS,
  sheet: { ground: "#4a3826", form: "rgb(128,150,0)", draw, tones: { bronze: "#7d6238", steel: ["#54524c", "rgb(128,120,190)"], leather: "#5f3b24", enamel: ["#4d6872", "rgb(128,70,0)"], horn: "#8f4324", canvas: "#a8956c", rod: "#d2c6a4", dark: "#1b1510" } },
  build, mechanism,
  boxes: [
    [[-1.1, -1.35, -1.25], [1.1, -0.42, -1.12]], [[-0.45, -0.4, -1.18], [0.45, -0.335, -1.08]], // the boards and the rail before one
    [[1.0, -1.35, -1.1], [1.2, -0.4, 0.5]], [[-1.2, -1.35, -1.1], [-1.0, -0.4, 0.5]], [[-1.2, -1.45, -1.6], [1.2, -1.3, 0.5]], // walls and deck
    [[-0.3, -1.3, -0.1], [0.3, 0.1, 0.4]], // the pilot
  ],
  panes: [0, 1, 2, 3, 4, 5, 6].flatMap((b) => {
    const mid = b === 3, across = mid || b === 0 || b === 6 ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1], rows = mid ? [[HIGH + 0.03, TOP]] : [[SILL, LOW], [LOW, HIGH], [HIGH, TOP]];
    return [...(mid ? [pane(b, 0, 1, SILL, HIGH + 0.03)] : []), ...rows.flatMap(([y0, y1]) => across.slice(1).map((t, i) => pane(b, across[i], t, y0, y1)))];
  }),
  glasses: [{ at: SPEEDS, r: R }],
  pipes: [{ from: local(COLUMN, TUBE, -0.284, 0.018), to: local(COLUMN, TUBE, 0.286, 0.018), r: 0.0142 }],
  glow: [1, 0.6, 0.28], bright: 0.8,
};
