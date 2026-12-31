// The Swift's cabin is worn, not entered: one lies forward in a few hair-thin ribs of horn that run together at the nose like
// those of a leaf, dark silk between them low at the sides, and nothing under the breast. What one reads is itself a swift, of
// black metal: its left wing tells the speed and its right one the height, its head points to the haven, and its tail is a harp
// whose strings are pulled apart as the wings tire. An ember climbs a cord as the storm comes nearer.
import { SHEET_SIZE, type Cells } from "../craft/cells";
import { aim, frame, place, type Frame } from "../craft/frame";
import { CAST, type Cell, type Solid } from "../craft/solid";
import { RAMS } from "../craft/swift/wings";
import { hanging, scale, swing, type CabinPlan, type Put, type Readings } from "./kit";
import { bearings, clock, cut, deepOf, dial, face, facing, hang, on, round, smooth, stern, strut, tube, whip, type Point, type Rect } from "./parts";
import { draw, FACE, reach, ROOT, SCALES, SPAN, TAIL, thick, VEINS } from "./swift-faces";

/** A place seen under the slopes `x` (to the right) and `y` (up), `d` metres ahead. */
const seen = (x: number, y: number, d: number): Point => [x * d, y * d, -d];
const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const other = (way: number, p: Point): Point => [p[0] * way, p[1], p[2]];
type Spot = [number, number, number];
const ZERO = place(frame(), 0, 0, 0), spare = frame();

// --- The bird of black metal ------------------------------------------------------------------------
/** A place on a wing: `t` from the breast to the tip, `w` from the front edge to the rear one, lifted towards the eye by `high` metres. Both wings are swept back round the pilot. */
function onWing(way: number, t: number, w: number, high = 0, out: Spot = [0, 0, 0]): Spot {
  const x = way * t * SPAN, y = -0.272 - 0.17 * t ** 2.1 - w * thick(t), d = 0.62 - 0.1 * t * t - 0.012 * w - high / Math.hypot(x, y, 1);
  out[0] = x * d; out[1] = y * d; out[2] = -d;
  return out;
}
const HEAD = facing(frame(), seen(0, -0.3, 0.6)), HEAD_R = 0.036, RUMP = facing(frame(), seen(0, -0.372, 0.615));
/** A place in the plane of the tail, `a` radians from its middle. */
function inTail(a: number, r: number, z = 0, out: Spot = [0, 0, 0]): Spot {
  on(spare, RUMP, Math.sin(a) * r, -Math.cos(a) * r, z);
  out[0] = spare[9]; out[1] = spare[10]; out[2] = spare[11];
  return out;
}
const STRINGS = 7;
/** Plain colours of its own: what must be seen at once. */
const cellOf = (q: Rect): Cell => ({ u: q.x / SHEET_SIZE, v: q.y / SHEET_SIZE, w: q.w / SHEET_SIZE, h: q.h / SHEET_SIZE, metres: 0.03 });
const OWN = { white: cellOf(FACE.white), gilt: cellOf(FACE.gilt), red: cellOf(FACE.red), drop: cellOf(FACE.drop) };

// --- The ribs, right side, from the nose to behind the head -----------------------------------------
const NOSE: Point = [0, -0.43, -1.9];
const RIM = smooth([NOSE, [0.1, -0.392, -1.6], [0.22, -0.34, -1.2], [0.33, -0.285, -0.8], [0.4, -0.24, -0.42], [0.43, -0.2, 0], [0.43, -0.18, 0.4]], 7);
const LOW = smooth([NOSE, [0.06, -0.47, -1.6], [0.16, -0.525, -1.2], [0.27, -0.56, -0.8], [0.36, -0.55, -0.42], [0.4, -0.52, 0], [0.4, -0.5, 0.4]], 7);
/** (Smooth as the eye sees them: slopes and distance.) */
const SIDE = smooth([[0, -0.2263, 1.9], [0.17, -0.172, 1.55], [0.42, -0.04, 1.08], [0.74, 0.17, 0.68], [1.2, 0.52, 0.4], [2.3, 1.3, 0.2]], 9).map(([x, y, d]) => seen(x, y, d));
const HIGH = smooth([[0, -0.2263, 1.9], [0.105, -0.1, 1.5], [0.215, 0.1, 1.06], [0.295, 0.36, 0.72], [0.325, 0.78, 0.48], [0.3, 1.7, 0.26]], 9).map(([x, y, d]) => seen(x, y, d));
const KEEL = smooth([[0, -0.44, -2.02], [0, -0.5, -1.6], [0, -0.6, -1.1], [0, -0.65, -0.6], [0, -0.66, 0.2]], 5);
/** Where a rib is, a share of its points along. */
const along = (rib: readonly Point[], t: number): Point => { const x = t * (rib.length - 1), k = Math.min(rib.length - 2, Math.floor(x)); return mix(rib[k], rib[k + 1], x - k); };
/** The ember's cord on the left and the drop on the right hang from the same place of their ribs. */
const HOLD = along(SIDE, 0.415), TOP = other(-1, HOLD), FOOT = onWing(-1, 0.8, 0.12, 0.004);
/** How far up its cord the ember is. */
const climbs = scale([0, 0.985], [100, 0.89], [300, 0.76], [1000, 0.51], [2500, 0.21], [5000, 0.07]);

/** Where the right lever turns. */
const PIVOT: Point = [0.23, -0.585, -0.5];
const AT: Point = [0, 0.2, 1.6], APART = 0.78;
const SPEED = 1, HEIGHT = 2, WAY = 3, EMBER = 4, THREAD = 5, DROP = 6, LEVER = 7, WINGS = 9, RIBS = 11, STRING = 13, JOINTS = STRING + 2 * STRINGS;

function* build(s: Solid, c: Cells): Generator<void> {
  s.home(); s.bone = 0; s.shade = 1;
  const { red } = OWN;
  for (const way of [1, -1]) {
    const rib = (line: readonly Point[], r: number, sides = 8): void => tube(s, line.map((p) => other(way, p)), (t) => r * (0.4 + 0.6 * Math.min(1, t * 2.2)), sides, 0.6);
    s.cell = c.enamel; rib(RIM, 0.0072); rib(LOW, 0.0055);
    // The two upper ones give way a little with every beat.
    s.bend = (_, z) => { const t = Math.min(1, Math.max(0, (z + 1.9) / 1.7)); return { bone: RIBS, next: 4 * t * (1 - t) }; };
    rib(SIDE, 0.0046, 7); rib(HIGH, 0.0042, 7);
    s.bend = null;
    // The bow over the shoulders that holds them all.
    tube(s, smooth([along(RIM, 0.79), [0.49, 0, -0.2], SIDE[45], HIGH[45], [0, 0.45, -0.26]], 7).map((p) => other(way, p)), 0.005, 8, 0.6);
    s.cell = c.canvas;
    for (const [line, t] of [[RIM, 0.5], [RIM, 0.79], [SIDE, 0.415]] as const) whip(s, other(way, along(line, t - 0.013)), other(way, along(line, t + 0.013)), 0.0085, 7);
    if (s.detail !== CAST) silk(s, way);
    s.cell = c.enamel;
    for (const t of VEINS) tube(s, Array.from({ length: 9 }, (_, i) => { const p = sail(t, i / 8, 0); return other(way, [p[0] - 0.004, p[1], p[2]]); }), 0.0027, 6);
    yield;
  }
  // Behind the seat the silk goes round over the last rib.
  if (s.detail !== CAST) stern(s, { edge: [[0.43, -0.18, 0.39], [0.425, -0.34, 0.39], [0.4, -0.5, 0.39], [0.25, -0.61, 0.39], [0.02, -0.655, 0.39]], deep: 0.24, to: [-0.27, 0.98, 0.1], wall: { ...cellOf(FACE.silk), metres: 0.5 }, rim: c.enamel, deck: { ...cellOf(FACE.silk), metres: 0.5 }, r: 0.0072, sides: 7 });
  s.cell = c.enamel; tube(s, KEEL, (t) => 0.004 + 0.008 * Math.min(1, t * 2), 8, 0.6);
  s.cell = c.bronze; tube(s, [[0, -0.427, -1.8], [0, -0.43, -1.9], [0, -0.436, -2.02], [0, -0.45, -2.2]], (t) => [0.011, 0.012, 0.008, 0.0006][Math.round(t * 3)], 10);
  s.cell = c.canvas; whip(s, [0, -0.424, -1.72], [0, -0.427, -1.8], 0.0145, 7);
  yield;
  // The wings turn in bearings beside the ribs, each held by three thin stays.
  for (const way of [1, -1]) {
    const x = 0.37 + APART, y = 0.02 - AT[1], z = -0.08 - AT[2];
    bearings(s, c, [way * x, y, z], 0.56, 0.26, []);
    s.cell = c.bronze;
    for (const [from, up, back] of [[along(RIM, 0.5), -0.07, 0.2], [along(SIDE, 0.415), 0.07, 0.2], [along(RIM, 0.33), -0.06, -0.12]] as const) strut(s, other(way, from), [way * (x - 0.05), y + up, z + back], 0.005, 8);
    // The feet of the rams stand on two more.
    for (const { from: [a, b, d] } of RAMS) { const foot: Point = [way * (a + APART), b - AT[1], d - AT[2]]; for (const t of [0.33, 0.5]) strut(s, other(way, along(RIM, t)), foot, 0.005, 8); }
  }
  yield;
  yield* bird(s, c);
  // The ember's cord, wound with red where it is high time; two tags of horn count the kilometres.
  const cord = (t: number): Point => mix(FOOT, TOP, t);
  s.cell = c.leather; strut(s, cord(0), cord(1), 0.0014, 6);
  s.cell = red; whip(s, cord(climbs(300)), cord(0.985), 0.0028, 13);
  for (const [m, piece] of [[1000, FACE.one], [2000, FACE.two]] as const) {
    const p = cord(climbs(m)), f = on(frame(), facing(frame(), p), 0.029, 0, 0.001);
    s.cell = c.enamel; cut(s, f, Array.from({ length: 24 }, (_, i): [number, number] => { const a = i * Math.PI / 12; return [Math.sin(a) * 0.0178, Math.cos(a) * 0.0178]; }), 0.003, 0.001);
    s.glow = 0.4; face(s, f, piece, 0.0165, 28, 0, 0, Math.PI * 2, 0.0017); s.glow = 0;
    s.cell = c.leather; strut(s, [f[9] - 0.016, f[10], f[11]], p, 0.0011, 5); round(s, facing(frame(), p), [{ x: -0.002, r: 0.0022 }, { x: 0.001, r: 0.003 }, { x: 0.004, r: 0.0016 }], 8);
  }
  s.bone = EMBER; s.cell = red; s.glow = 0.78; s.place(ZERO).turned(bead(0.0132, 9), 16, false); s.glow = 0;
  s.cell = c.bronze; for (const w of [1, -1]) tube(s, [[0, w * 0.0105, 0], [0, w * 0.014, 0], [0, w * 0.017, 0]], (t) => 0.0062 - 0.004 * t, 10);
  yield;
  // The drop of glass on an elastic thread, one metre long here and drawn to what is needed.
  s.bone = THREAD; s.cell = c.leather; strut(s, [0, 0, 0], [0, -1, 0], 0.0011, 5);
  s.bone = DROP; s.cell = c.bronze; strut(s, [0, 0.004, 0], [0, -0.005, 0], 0.0036, 9);
  s.cell = OWN.drop; s.glow = 0.4;
  s.place(aimed([0, -0.003, 0], [0, -1, 0])).turned([[0, 0.0018], [0.007, 0.0036], [0.015, 0.0068], [0.022, 0.0092], [0.027, 0.0092], [0.0315, 0.007], [0.0345, 0.0035], [0.0352, 0.0004]].map(([x, r]) => ({ x, r })), 14, false); s.glow = 0;
  // Two slim levers with loops for the fingers, on a bar across the keel.
  s.bone = 0; s.cell = c.enamel;
  const hold = along(LOW, 0.63), bar = smooth([other(-1, hold), [PIVOT[0] * -1, PIVOT[1], PIVOT[2]], [0, -0.645, PIVOT[2]], PIVOT, hold], 5);
  tube(s, bar, 0.0055, 6);
  for (let k = 0; k < 2; k++) {
    const way = k ? -1 : 1;
    s.bone = 0; s.cell = c.canvas; whip(s, [way * (PIVOT[0] - 0.014), PIVOT[1] - 0.003, PIVOT[2]], [way * (PIVOT[0] + 0.014), PIVOT[1] + 0.003, PIVOT[2]], 0.0095, 6);
    s.bone = LEVER + k; s.cell = c.enamel;
    tube(s, smooth([[0, 0, 0], [way * 0.03, 0.09, 0], [way * 0.024, 0.19, 0], [way * 0.002, 0.255, 0], [-way * 0.028, 0.293, 0]], 6), (t) => 0.0056 - 0.0034 * t, 6);
    s.cell = c.bronze;
    round(s, place(frame(), -way * 0.04, 0.308, 0), Array.from({ length: 12 }, (_, i) => { const a = i / 11 * Math.PI * 2; return { x: Math.sin(a) * 0.0024, r: 0.0175 - Math.cos(a) * 0.0024 }; }), 18, false);
  }
  s.bone = 0;
  // Only for the shadow on the sand: the breast, and what lies behind.
  if (s.detail === CAST) { s.cell = c.dark; tube(s, [[0, -0.76, -0.5], [0, -0.7, -1.1], [0, -0.52, -1.8]], (t) => 0.17 * (1 - t) + 0.02, 8); tube(s, [[0, -0.25, 0.35], [0, -0.22, 1.2], [0, -0.12, 2.2]], (t) => 0.33 - 0.25 * t, 8); }
}
/** The outline of a ball along x. */
const bead = (r: number, n: number, long = r): { x: number; r: number }[] => Array.from({ length: n }, (_, i) => { const a = i / (n - 1) * Math.PI; return { x: -Math.cos(a) * long, r: Math.max(0.0003, Math.sin(a) * r) }; });
const aimed = (a: Point, b: Point): Frame => { const f = frame(); aim(f, a[0], a[1], a[2], b[0], b[1], b[2], 0, 0, 1); return f; };

/** The silk of the right side: `t` from the nose backwards, `w` from the rim to the lower rib. The air fills it by `full`. */
function sail(t: number, w: number, full: number): Point {
  const a = along(RIM, t), b = along(LOW, Math.min(1, t + 0.045 * w)), p = mix(a, b, w), far = Math.sin(w * Math.PI);
  return [p[0] + (0.014 * full - 0.025 * p[2]) * far * Math.min(1, 4 * t), p[1], p[2]];
}
function silk(s: Solid, way: number): void {
  const nu = 6, per = 8, q = FACE.silk, edges = [0, ...VEINS, 1], nv = per * (edges.length - 1);
  // Between two side ribs its hem draws in like that of a bat's wing.
  const at = (j: number): number => { const k = Math.min(edges.length - 2, Math.floor(j / per)); return edges[k] + (edges[k + 1] - edges[k]) * (j / per - k); };
  s.home().sheet(nu, nv, (i, j, out) => {
    const x = (j % per) / per, slack = 4 * x * (1 - x), p = sail(at(j), i / nu * (1 - 0.2 * slack ** 0.8 * (i / nu)), slack);
    out[0] = way * p[0]; out[1] = p[1]; out[2] = p[2];
  }, (i, j) => [(q.x + 2 + (q.w - 4) * at(j)) / SHEET_SIZE, (q.y + 2 + (q.h - 4) * i / nu) / SHEET_SIZE], way < 0);
}

function* bird(s: Solid, c: Cells): Generator<void> {
  if (s.detail === CAST) { s.cell = c.dark; for (const way of [1, -1]) tube(s, Array.from({ length: 9 }, (_, i) => onWing(way, i / 8, 0.5)), (t) => 0.026 * (1 - t) + 0.003, 5); return; }
  // Its wings bend at their tips with every beat, as the real ones do.
  const limp = (x: number): { bone: number; next: number } => ({ bone: WINGS, next: bends(x) }), n = 44, at = (j: number): number => ROOT + (1 - ROOT) * j / n;
  for (const way of [1, -1]) {
    const q = way < 0 ? FACE.speed : FACE.high;
    s.bend = limp; s.home(); s.glow = 0.5;
    s.sheet(5, n, (i, j, out) => { const p = onWing(way, at(j), i / 5, 0.0022 + 0.0035 * Math.sin(i / 5 * Math.PI) * (1 - at(j))); out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; },
      (i, j) => [(q.x + (way < 0 ? 1 - j / n : j / n) * q.w) / SHEET_SIZE, (q.y + 2 + (q.h - 4) * i / 5) / SHEET_SIZE], way < 0);
    // Both edges are ground sharp and shine.
    s.glow = 0; s.cell = c.rod;
    for (const side of [-1, 1]) s.sheet(1, n, (i, j, out) => { const t = at(j), p = onWing(way, t, (side > 0 ? 1 : 0) + (i ? 0 : side * 0.0046 / (thick(t) * 0.6 + 0.012) * (1 - 0.65 * t)), i ? 0.0022 : -0.0015); out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; }, s.spread(1, n, 0.4, 0.02), (way < 0) !== (side > 0), undefined, () => 0.9);
    // The front edge runs on as a wire to the rim.
    s.bend = null; s.bone = 0;
    tube(s, smooth([onWing(way, 0.94, 0.3, -0.002), onWing(way, 1, 0.5), other(way, along(RIM, 0.625))], 5), 0.002, 6);
    s.cell = c.canvas; whip(s, other(way, along(RIM, 0.612)), other(way, along(RIM, 0.638)), 0.0095, 6);
    yield;
  }
  // Breast and head.
  s.cell = c.dark;
  cut(s, on(frame(), RUMP, 0, 0.012, 0.001), [[-0.052, 0.03], [0.052, 0.03], [0.034, -0.004], [0.012, -0.024], [0, -0.03], [-0.012, -0.024], [-0.034, -0.004]], 0.007, 0.0022);
  dial(s, HEAD, HEAD_R, FACE.way, { rim: c.bronze, well: c.dark, wide: 0.0042, high: 0.008, glow: 0.5 });
  s.cell = c.enamel; tube(s, smooth([[0, -0.2, -0.64], [0, -0.32, -0.72], [0, -0.63, -0.8]], 5), 0.0075, 8);
  yield;
  // The tail: silk between two quills, red threads, and the bow over which the strings slide.
  const q = FACE.tail, wide = 24, deep = 6, angle = (i: number): number => (i / wide * 2 - 1) * TAIL.most, r = (i: number, j: number): number => 0.018 + (reach(angle(i)) - 0.018) * j / deep;
  s.home(); s.glow = 0.4;
  s.sheet(wide, deep, (i, j, out) => { const p = inTail(angle(i), r(i, j), -0.006); out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; },
    (i, j) => [(q.x + q.w * (0.5 + Math.sin(angle(i)) * r(i, j) / TAIL.wide)) / SHEET_SIZE, (q.y + q.h * Math.cos(angle(i)) * r(i, j) / TAIL.high) / SHEET_SIZE], true);
  s.glow = 0; s.cell = c.enamel;
  tube(s, Array.from({ length: 33 }, (_, i) => { const a = (i / 16 - 1) * TAIL.most * 1.02; return inTail(a, reach(a) + 0.002, -0.003); }), (t) => 0.0046 - 0.0026 * (t * 2 - 1) ** 2, 8);
  for (const way of [1, -1]) {
    const a = way * TAIL.most * 1.02, l = reach(TAIL.most) + 0.006;
    s.cell = c.enamel; tube(s, [inTail(a, 0.012, -0.004), inTail(a, l * 0.5, -0.002), inTail(a, l, -0.003)], (t) => 0.0034 - 0.0016 * t, 7);
    s.cell = OWN.red; s.glow = 0.6; strut(s, inTail(way * TAIL.red, 0.014, 0.001), inTail(way * TAIL.red, reach(TAIL.red) + 0.003, 0.001), 0.002, 6); s.glow = 0;
  }
  s.glow = 0.7;
  for (let k = 0; k < STRINGS; k++) {
    const outer = k === 0 || k === STRINGS - 1, knob = outer ? 0.0042 : 0.003;
    // (One metre long; what trembles hangs on a second joint, in the middle most of all.)
    s.bend = (x) => ({ bone: STRING + 2 * k, next: Math.sin(Math.min(1, Math.max(0, x)) * Math.PI) });
    s.cell = OWN.white; s.place(ZERO).turned(Array.from({ length: 11 }, (_, i) => ({ x: i / 10, r: outer ? 0.0017 : 0.0011 })), 5, false);
    s.turned(bead(knob, 7, knob / 0.15).map((p) => ({ x: 1 + p.x, r: p.r })), 9, false);
  }
  s.glow = 0; s.bend = null;
  yield;
  // Pointers: a bright blade over the scale, its shadow behind it, a small sail of gold above the edge.
  for (const j of [SPEED, HEIGHT]) {
    s.bone = j; s.cell = c.dark; cut(s, ZERO, [[-0.003, -0.07], [0.003, -0.07], [0.0043, 0.006], [-0.0043, 0.006]], 0.0012, 0.0004, 0.0008);
    s.cell = OWN.white; s.glow = 0.9; cut(s, ZERO, [[-0.0016, -0.074], [0.0016, -0.074], [0.0028, 0.004], [-0.0028, 0.004]], 0.0018, 0.0006, 0.0016);
    s.cell = OWN.gilt; cut(s, ZERO, [[0, -0.003], [0.0088, 0.0165], [0, 0.0125], [-0.0088, 0.0165]], 0.0028, 0.0008, 0.002); s.glow = 0;
  }
  const l = HEAD_R;
  s.bone = WAY; s.cell = OWN.gilt; s.glow = 0.9;
  cut(s, ZERO, [[0, l * 0.84], [l * 0.24, l * 0.3], [l * 0.06, l * 0.38], [l * 0.05, -l * 0.42], [l * 0.22, -l * 0.72], [0, -l * 0.58], [-l * 0.22, -l * 0.72], [-l * 0.05, -l * 0.42], [-l * 0.06, l * 0.38], [-l * 0.24, l * 0.3]], 0.002, 0.0006, 0.004);
  round(s, ZERO, [{ x: 0, r: l * 0.13 }, { x: 0.0055, r: l * 0.13 }, { x: 0.007, r: l * 0.07 }], 12);
  s.glow = 0; s.bone = 0;
}
/** How much of its bending a place on the bird's wings shows. */
const bends = (x: number): number => Math.min(1, (x / 0.32) ** 2);

function mechanism(): (r: Readings, put: Put, dt: number) => void {
  const f = frame(), g = frame(), a: Spot = [0, 0, 0], b: Spot = [0, 0, 0];
  const speed = swing(11, 0.5), high = swing(10, 0.6), strain = swing(9, 0.5), way = swing(7, 0.3), ember = swing(3.5, 0.8), levers = [swing(18, 0.7), swing(18, 0.7)], thread = hanging(9.5, 0.1), long = swing(16, 0.28);
  let bearing = 0, last = 0, now = 0;
  const shiver = (n: number): number => Math.sin(now * (47 + 5 * n) + n * 2.1) * Math.sin(now * (19 + 3 * n) + n);
  /** Stands a pointer across its wing: its y axis from the rear edge to the front one, its z axis to the eye. Near the tip it is shorter. */
  const ride = (side: number, t: number, bent: number): Frame => {
    onWing(side, t, 0, 0.003, a); onWing(side, t, 0.7, 0.006, b);
    const size = Math.min(1, aim(g, a[0], a[1], a[2], b[0], b[1], b[2], -a[0], -a[1], -a[2]) * 21 + 0.08);
    for (let i = 0; i < 3; i++) { f[i] = -g[6 + i]; f[3 + i] = -g[i] * size; f[6 + i] = g[3 + i]; f[9 + i] = a[i]; }
    f[10] += bent * bends(a[0]);
    return f;
  };
  return (r, put, dt) => {
    now = r.t;
    const beat = Math.sin(r.phase * 2 * Math.PI) * r.power, nervous = r.tremble * (0.35 + 0.65 * r.strain), shake = 0.004 * nervous;
    const bent = 0.008 * beat + 0.0022 * nervous * shiver(1), give = 0.013 * beat + 0.005 * nervous * shiver(2);
    put(WINGS, ZERO); put(RIBS, ZERO); put(WINGS + 1, place(f, 0, bent, 0)); put(RIBS + 1, place(f, 0.003 * nervous * shiver(3), -give, 0));
    put(SPEED, ride(-1, speed.to(SCALES.speed(r.speed * 3.6), dt) + shake * shiver(4), bent));
    put(HEIGHT, ride(1, high.to(SCALES.high(r.high), dt) + shake * shiver(5), bent));
    // (The shorter way round, however often one has turned.)
    bearing += Math.atan2(Math.sin(r.goal - last), Math.cos(r.goal - last)); last = r.goal;
    on(g, HEAD, 0, 0, -deepOf(HEAD_R) + 0.0008); put(WAY, clock(f, g, way.to(bearing, dt) + 0.05 * nervous * shiver(6)));
    // The strings: together at rest, then farther and farther apart; the more they carry, the more they tremble. Seized, they hang loose.
    const open = strain.to(TAIL.rest + (TAIL.full - TAIL.rest) * r.strain, dt), rouse = (0.0006 + 0.0042 * r.strain * r.strain) * Math.min(1, 0.35 + r.tremble + r.power * 0.5) + (r.seized ? 0.007 : 0);
    for (let k = 0; k < STRINGS; k++) {
      const u = k / (STRINGS - 1) * 2 - 1, to = u * open + 0.01 * r.strain * shiver(7 + k);
      inTail(u * 0.05, 0.008, 0.004, a); inTail(to, reach(to), 0.004, b);
      const d = aim(f, a[0], a[1], a[2], b[0], b[1], b[2], RUMP[6], RUMP[7], RUMP[8]), out = rouse * Math.sin(now * (r.seized ? 23 : 61 + 4 * k) + k * 1.9);
      for (let i = 0; i < 3; i++) f[i] *= d;
      put(STRING + 2 * k, f);
      for (let i = 0; i < 3; i++) f[9 + i] += f[6 + i] * out;
      put(STRING + 2 * k + 1, f);
    }
    const up = ember.to(climbs(r.ahead), dt) + (r.ahead < 300 ? 0.006 * shiver(14) : 0);
    put(EMBER, place(f, FOOT[0] + (TOP[0] - FOOT[0]) * up, FOOT[1] + (TOP[1] - FOOT[1]) * up, FOOT[2] + (TOP[2] - FOOT[2]) * up));
    // The heavier one gets, the longer the thread of the drop.
    const d = thread.step(r.pull, dt), l = Math.min(0.2, Math.max(0.045, long.to(0.052 + 0.034 * r.pull.length(), dt)));
    hang(f, HOLD[0], HOLD[1], HOLD[2], d); for (let i = 3; i < 6; i++) f[i] *= l; put(THREAD, f);
    put(DROP, hang(f, HOLD[0] + d.x * l, HOLD[1] + d.y * l, HOLD[2] + d.z * l, d));
    for (let k = 0; k < 2; k++) {
      const lean = levers[k].to(-0.1 + 0.16 * beat + (k ? -0.24 : 0.24) * r.x + 0.16 * r.y + 0.45 * r.fold, dt), c = Math.cos(lean), q = Math.sin(lean);
      place(f, k ? -PIVOT[0] : PIVOT[0], PIVOT[1], PIVOT[2]); f[4] = c; f[5] = q; f[7] = -q; f[8] = c; put(LEVER + k, f);
    }
  };
}

export const SWIFT_CABIN: CabinPlan = {
  at: AT, look: -0.1, apart: APART, joints: JOINTS,
  sheet: { ground: "#1c1613", form: "rgb(128,150,0)", draw, tones: { horn: "#d6c8a4", bronze: "#77643f", canvas: "#d8c493", leather: "#2b1710", enamel: ["#e4d9bd", "rgb(128,92,0)"], dark: ["#14161a", "rgb(128,90,60)"] } },
  build, mechanism,
  boxes: [[[0.37, -0.6, -1.0], [0.6, -0.26, 0.4]], [[-0.6, -0.6, -1.0], [-0.37, -0.26, 0.4]]],
  panes: [], glasses: [{ at: HEAD, r: HEAD_R }],
  glow: [1, 0.62, 0.3], bright: 0.72,
};
