// The Kestrel's cabin is a basket: split cane woven round upright rods, a thick plait for its rim, and over it three hoops of bent ash
// lashed to a ridge. In front it is open to below, for whoever stands still in the air looks down: a brass ring hangs there, two hairs
// across it, and a small golden falcon that sits on its rim where the haven lies. A spread tail tells the speed, a weight on a cord the
// height, an eye of glass closes its lid as the storm comes. And across it all, on a wire, fourteen beads: each is one second it can still
// hang in the air, and as the wings tire one after the other slides away.
import { SHEET_SIZE, type Cells } from "../craft/cells";
import { copy, frame, place, type Frame } from "../craft/frame";
import { RAMS } from "../craft/kestrel/wings";
import { CAST, type Solid } from "../craft/solid";
import { KESTREL } from "../../flight/spec";
import { draw, FACE, FAN, kmh, lid, metres, OWN, RING } from "./kestrel-faces";
import { rope } from "./lammer-tools";
import { hanging, swing, type CabinPlan, type Put, type Readings } from "./kit";
import { bearings, clock, cut, face, facing, hang, label, on, round, screw, skin, smooth, stern, strut, tube, whip, type Point } from "./parts";

/** The eye in the aircraft's space, and how far out the wings stand. */
const AT: Point = [0, 0.16, 1.5], APART = 0.62;
/** One bead for every second. */
const BEADS = Math.round(KESTREL.hangs!.lasts), RED = 4;
const J = { speed: 1, weight: 2, cord: 3, rider: 4, lid: 5, ball: 6, lever: 7, hood: 9, plume: 10, bell: 11, bead: 13 } as const, JOINTS = J.bead + BEADS;

/** A place seen under the slopes `x` (to the right) and `y` (up), `d` metres ahead. */
const seen = (x: number, y: number, d: number): Point => [x * d, y * d, -d];
const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const other = (way: number, p: Point): Point => [p[0] * way, p[1], p[2]];
const ZERO = place(frame(), 0, 0, 0), h = frame();
const local = (f: Frame, x: number, y: number, z = 0): Point => { on(h, f, x, y, z); return [h[9], h[10], h[11]]; };
/** A place along a line, a share of its points on. */
const along = (line: readonly Point[], t: number): Point => { const x = Math.min(0.99999, Math.max(0, t)) * (line.length - 1), k = Math.floor(x); return mix(line[k], line[k + 1], x - k); };

// --- The basket, right side -------------------------------------------------------------------------
const NOSE: Point = [0, -0.5, -1.98];
const RIM = smooth([[0.27, -0.5, -1.12], [0.36, -0.415, -0.9], [0.44, -0.33, -0.6], [0.49, -0.265, -0.25], [0.505, -0.23, 0.1], [0.49, -0.215, 0.5]], 5);
/** Its wall, `t` along the rim and `w` from there down to the bottom. */
const wall = (t: number, w: number, off = 0): Point => { const p = along(RIM, t), a = w * Math.PI / 2; return [p[0] * (0.42 + 0.58 * Math.cos(a) ** 0.55) + (0.05 * Math.sin(w * Math.PI) - off) * (0.3 + 0.7 * Math.cos(a)), p[1] + (-0.98 - p[1]) * Math.sin(a) ** 1.1 + off * Math.sin(a), p[2]]; };
/** Hoops from the front to behind the head: z, half their width and where they stand, and how high they reach. */
const HOOPS = [[-1.12, 0.28, -0.49, 0.04], [-0.56, 0.45, -0.32, 0.4], [0.08, 0.5, -0.23, 0.5]] as const;
/** `a` from the right foot (0) over the top (0.5) to the left one (1). */
const hoop = (n: number, a: number, more = 0): Point => { const [z, w, low, top] = HOOPS[n], q = a * Math.PI, c = Math.cos(q), y = Math.sin(q); return [Math.sign(c) * Math.abs(c) ** 0.8 * (w + more), low + (top + more - low) * y ** 0.72, z]; };
/** The laths that run together at the nose, as places on the first hoop. */
const LATHS = [0.14, 0.29, 0.44] as const;
const lath = (a: number): Point[] => smooth([hoop(2, a), hoop(1, a), hoop(0, a), mix(mix(hoop(0, a), NOSE, 0.55), [0, 0.1, -1.6], 0.09), NOSE], 5);
/** And those below them, right side: they hold the panes one looks down through. */
const LOWER = [smooth([RIM[0], [0.18, -0.51, -1.5], [0.075, -0.505, -1.83], NOSE], 5), smooth([[0.13, -0.86, -0.92], [0.095, -0.79, -1.4], [0.04, -0.62, -1.82], NOSE], 5)] as const;

// --- What can be read -------------------------------------------------------------------------------
const LOOK = facing(frame(), seen(0, -0.475, 0.62)), R = 0.113;
const TAIL = facing(frame(), seen(-0.385, -0.57, 0.6));
const STAFF = facing(frame(), seen(0.488, -0.42, 0.6)), TALL = 0.225, BROAD = 0.0525;
const EYE = facing(frame(), seen(0.297, -0.52, 0.6)), BALL = 0.035;
/** The wire: from post to post, hanging a little. */
const A = seen(-0.4, -0.222, 0.66), B = seen(0.4, -0.222, 0.66), WIRE = Array.from({ length: 41 }, (_, i): Point => { const t = i / 40, p = mix(A, B, t); return [p[0], p[1] - 0.03 * 4 * t * (1 - t), p[2]]; });
const LONG = B[0] - A[0], BEAD = 0.0096, EACH = 0.0206 / LONG, END = 0.022 / LONG;
/** Where a lever turns, right side. */
const PIVOT: Point = [0.35, -0.62, -0.5];
const NAIL = hoop(1, 0.66);

function* build(s: Solid, c: Cells): Generator<void> {
  s.home(); s.bone = 0; s.shade = 1;
  yield* basket(s, c);
  yield* frameOf(s, c);
  yield* ring(s, c);
  if (s.detail !== CAST) { fan(s, c); yield; staff(s, c); eye(s, c); yield; }
  beads(s, c);
  yield;
  hung(s, c);
  s.bone = 0;
  // Only for the shadow on the sand and in the cabin: what lies before and behind.
  if (s.detail === CAST) { s.cell = c.dark; tube(s, [[0, -0.72, -0.7], [0, -0.68, -1.3], [0, -0.52, -2.1]], (t) => 0.24 * (1 - t) + 0.02, 8); tube(s, [[0, -0.3, 0.4], [0, -0.3, 1.2], [0, -0.2, 2.4]], (t) => 0.42 - 0.3 * t, 8); }
}

function* basket(s: Solid, c: Cells): Generator<void> {
  const q = FACE.weave, nu = 9, nv = 14;
  for (const way of [1, -1]) {
    // The weave, painted twice along each side, the second time as in a mirror so that no seam shows.
    s.cell = c.canvas;
    s.home().sheet(nu, nv, (i, j, out) => { const p = wall(j / nv, i / nu); out[0] = way * p[0]; out[1] = p[1]; out[2] = p[2]; },
      (i, j) => { const t = j / nv * 2, x = t > 1 ? 2 - t : t; return [(q.x + 3 + (q.w - 6) * x) / SHEET_SIZE, (q.y + 3 + (q.h - 6) * i / nu) / SHEET_SIZE]; }, way < 0, (i) => 1 - 0.45 * i / nu);
    if (s.detail === CAST) continue;
    // Its rods stand out a little inside, and above the last row they are bent into the rim.
    s.cell = c.horn;
    for (let k = 0; k < 9; k++) tube(s, [0.02, 0.2, 0.4, 0.6, 0.8].map((w) => other(way, wall((k + 0.5) / 9, w, 0.009))), 0.0062, 6);
    braid(s, RIM.map((p) => other(way, p)), 0.027);
    yield;
  }
  if (s.detail === CAST) return;
  // Behind the seat it is woven round in one piece.
  stern(s, { edge: [wall(1, 0), wall(1, 0.3), wall(1, 0.8), [0, -0.97, 0.5]].map(([x, y, z]): Point => [x, y, z - 0.04]), deep: 0.26, to: [-0.24, 1.0, 0.13], wall: { u: q.x / SHEET_SIZE, v: q.y / SHEET_SIZE, w: q.w / SHEET_SIZE, h: q.h / SHEET_SIZE, metres: 0.6 }, rim: c.horn, deck: c.canvas, r: 0.025, round: 10, down: 2, sides: 5 });
  // Its front edge, and the bottom: boards for the feet, two stirrups of bent ash.
  for (const way of [1, -1]) braid(s, Array.from({ length: 11 }, (_, i): Point => other(way, wall(0, i / 10))), 0.02);
  s.cell = c.horn; s.shade = 0.75;
  for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.115; skin(s, [-1.05, -0.6, -0.1, 0.45].map((z) => [x - 0.054, x - 0.048, x + 0.048, x + 0.054].map((v, i): Point => [v, i % 3 ? -0.955 : -0.965, z])), 1.5, 0.12, true); }
  s.cell = c.dark; skin(s, [-1.1, 0.5].map((z) => [-0.4, 0.4].map((x): Point => [x, -0.975, z])), 1.6, 0.8, true);
  s.shade = 1;
  for (const way of [1, -1]) {
    s.cell = c.horn; tube(s, smooth([[way * 0.075, -0.95, -0.8], [way * 0.07, -0.86, -0.82], [way * 0.13, -0.81, -0.83], [way * 0.19, -0.86, -0.82], [way * 0.185, -0.95, -0.8]], 4), 0.0085, 8);
    s.cell = c.leather; tube(s, smooth([[way * 0.085, -0.83, -0.825], [way * 0.13, -0.812, -0.83], [way * 0.175, -0.83, -0.825]], 3), 0.0135, 8);
  }
  yield;
}
/** A plait: its strands are painted, and begin anew every so often. */
function braid(s: Solid, line: readonly Point[], r: number): void { if (s.detail === CAST) { s.cell = OWN.wool; tube(s, line, r, 6); } else rope(s, line, r, 8, OWN.plait); }

function* frameOf(s: Solid, c: Cells): Generator<void> {
  // Every hoop is two laths side by side, wound with cord where others cross it.
  HOOPS.forEach(([z], n) => {
    const r = [0.0062, 0.0088, 0.0105][n];
    s.cell = c.horn;
    for (const w of [1, -1]) tube(s, Array.from({ length: 21 }, (_, i): Point => { const p = hoop(n, i / 20); return [p[0], p[1], z + w * r * 1.15]; }), r, 7, 0.7);
    if (s.detail === CAST) return;
    s.cell = c.canvas;
    for (const a of n > 1 ? [] : [...LATHS, 0.56, 0.71, 0.86]) { const d = 0.011; whip(s, hoop(n, a - d), hoop(n, a + d), r * 2.5, n ? 5 : 3); }
  });
  yield;
  for (const way of [1, -1]) {
    s.cell = c.horn;
    for (const a of LATHS) tube(s, lath(a).map((p) => other(way, p)), (t) => 0.0068 - 0.0025 * t, 6, 0.7);
    for (const line of LOWER) tube(s, line.map((p) => other(way, p)), (t) => 0.0075 - 0.003 * t, 6, 0.7);
    // The wings turn in bearings beside the basket; thin stays hold them and the feet of the rams.
    const x = way * (0.47 + APART), y = 0.05 - AT[1], z = -0.1 - AT[2];
    bearings(s, c, [x, y, z], 0.66, 0.32, []);
    s.cell = c.bronze;
    for (const [from, up, back] of [[hoop(1, 0.05), -0.06, 0.24], [hoop(1, 0.17), 0.07, 0.24], [hoop(0, 0.1), -0.05, -0.05]] as const) strut(s, other(way, from), [x - way * 0.06, y + up, z + back], 0.0062, 6);
    for (const { from: [a, b, d] } of RAMS) { const foot: Point = [way * (a + APART), b - AT[1], d - AT[2]]; strut(s, other(way, along(RIM, 0.12)), foot, 0.0055, 6); strut(s, other(way, along(RIM, 0.4)), foot, 0.0055, 6); }
  }
  // Where all the laths meet: a cap of brass, and before it the bill, yellow at its root.
  s.cell = c.bronze; tube(s, [[0, -0.488, -1.9], [0, -0.5, -1.98], [0, -0.505, -2.04]], (t) => 0.034 + 0.012 * t, 14);
  if (s.detail !== CAST) for (const [from, to, cell] of [[0, 2, OWN.gilt], [2, 6, c.dark]] as const) {
    const bill = [[-2.03, 0.07, -0.44, 0.13], [-2.15, 0.062, -0.432, 0.125], [-2.26, 0.053, -0.436, 0.115], [-2.4, 0.04, -0.456, 0.095], [-2.52, 0.026, -0.492, 0.072], [-2.6, 0.012, -0.54, 0.045], [-2.63, 0.002, -0.59, 0.01]].slice(from, to + 1);
    s.cell = cell; skin(s, bill.map(([z, w, y, d]) => Array.from({ length: 11 }, (_, i): Point => { const a = (i / 10 - 0.5) * Math.PI * 1.4; return [Math.sin(a) * w, y - d / 2 + d / 2 * Math.cos(a), z]; })), 0.5, 0.3);
  }
  yield;
}

/** The ring one looks down through. */
function* ring(s: Solid, c: Cells): Generator<void> {
  const torus = (r: number, thick: number, sides: number): void => { round(s, LOOK, Array.from({ length: 7 }, (_, i) => { const a = i / 6 * 2 * Math.PI; return { x: Math.sin(a) * thick, r: r - Math.cos(a) * thick }; }), sides, false); };
  s.cell = c.bronze; torus(R + 0.003, 0.0052, 52);
  if (s.detail === CAST) return;
  torus(R * RING.inner - 0.001, 0.0027, 40);
  s.glow = 0.5; face(s, LOOK, FACE.ring, R, 52, R * RING.inner, 0, Math.PI * 2, 0.002); s.glow = 0;
  // Its back, dark, for whoever leans over.
  s.cell = c.dark; round(s, LOOK, [{ x: -0.003, r: R }, { x: -0.0029, r: R * RING.inner }], 48, false);
  // Two hairs across it, a knot where they meet.
  s.cell = OWN.ink; const e = R * RING.inner; strut(s, local(LOOK, -e, 0, 0), local(LOOK, e, 0, 0), 0.0007, 5); strut(s, local(LOOK, 0, -e, 0.001), local(LOOK, 0, e, 0.001), 0.0007, 5); round(s, LOOK, [{ x: 0, r: 0.002 }, { x: 0.002, r: 0.0012 }], 8);
  // It hangs in three stays of horn from the basket, lashed at both ends.
  for (const [a, to] of [[2.0, along(RIM, 0.02)], [-2.0, other(-1, along(RIM, 0.02))], [Math.PI, [0, -0.83, -1.02]]] as const) {
    const p = local(LOOK, Math.sin(a) * (R + 0.006), Math.cos(a) * (R + 0.006), -0.002);
    s.cell = c.horn; tube(s, smooth([p, mix(mix(p, to, 0.5), [0, 0, 0], 0.03), to], 6), (t) => 0.0052 + 0.002 * t, 7); s.cell = c.canvas; whip(s, mix(p, to, 0.02), mix(p, to, 0.12), 0.0086, 6);
  }
  for (const a of [0.8, 2.3, 3.98, 5.48]) { s.cell = c.steel; screw(s, on(frame(), LOOK, Math.sin(a) * (R + 0.003), Math.cos(a) * (R + 0.003), 0.0045), 0.0034, a); }
  // The golden falcon that goes round on it: seen from above, its head outwards, its wings bent.
  s.bone = J.rider; s.cell = OWN.gilt; s.glow = 0.85;
  const k = 0.031, half = [[0, 0.62], [0.09, 0.56], [0.13, 0.36], [0.4, 0.46], [0.72, 0.3], [1.0, -0.12], [0.62, 0.02], [0.36, 0.0], [0.16, -0.12], [0.13, -0.34], [0.27, -0.78]] as const;
  cut(s, ZERO, [...half.map(([x, y]): [number, number] => [x * k, y * k]), [0, -0.84 * k], ...[...half].slice(1).reverse().map(([x, y]): [number, number] => [-x * k, y * k])], 0.0036, 0.0011, 0.0072);
  s.glow = 0; s.bone = 0;
  yield;
}

/** A tail spread like a hand of cards on a horn back. */
function fan(s: Solid, c: Cells): void {
  const { open, r, vanes, from } = FAN;
  // Its feathers end round.
  const edge = Array.from({ length: vanes * 4 + 1 }, (_, i): [number, number] => { const a = -open + i / (vanes * 4) * 2 * open, u = (i % 4) / 4 * 2 - 1, q = r * (1.03 - 0.022 * Math.abs(i % 4 ? u : 1) ** 2); return [Math.sin(a) * q, Math.cos(a) * q]; });
  s.cell = c.horn; cut(s, TAIL, [...edge, [Math.sin(open) * r * from * 0.8, Math.cos(open) * r * from * 0.6], [0, -0.012], [-Math.sin(open) * r * from * 0.8, Math.cos(open) * r * from * 0.6]], 0.006, 0.002, -0.0036);
  s.glow = 0.5; face(s, TAIL, FACE.fan, r, vanes * 5, r * from, -open, open, 0.0006); s.glow = 0;
  s.cell = c.bronze;
  tube(s, Array.from({ length: 25 }, (_, i) => { const a = -open + i / 24 * 2 * open; return local(TAIL, Math.sin(a) * r * 0.27, Math.cos(a) * r * 0.27, 0.003); }), 0.0026, 6);
  round(s, on(frame(), TAIL, 0, 0, 0), [{ x: -0.004, r: 0.021 }, { x: 0.004, r: 0.021 }, { x: 0.007, r: 0.017 }, { x: 0.008, r: 0.006 }, { x: 0.013, r: 0.005 }], 24);
  for (const a of [-0.8, 0.8]) screw(s, on(frame(), TAIL, Math.sin(a) * 0.014, -0.004, 0.0068), 0.0026, a);
  // A foot of ash behind it, down to the rim.
  s.cell = c.horn; tube(s, smooth([local(TAIL, 0, 0.02, -0.012), local(TAIL, -0.03, -0.045, -0.02), other(-1, along(RIM, 0.33))], 5), (t) => 0.0075 + 0.003 * t, 8);
  s.bone = J.speed; s.cell = OWN.ink; cut(s, ZERO, [[-0.0034, 0], [-0.0026, r * 0.62], [-0.0075, r * 0.7], [0, r * 0.94], [0.0075, r * 0.7], [0.0026, r * 0.62], [0.0034, 0], [0.005, -0.02], [0, -0.03], [-0.005, -0.02]], 0.0016, 0.0005, 0.0092);
  s.cell = OWN.white; s.glow = 0.9; cut(s, ZERO, [[-0.0013, 0.012], [-0.0011, r * 0.72], [0, r * 0.92], [0.0011, r * 0.72], [0.0013, 0.012]], 0.0014, 0.0004, 0.0104); s.glow = 0;
  s.cell = c.bronze; round(s, ZERO, [{ x: 0.008, r: 0.0085 }, { x: 0.0125, r: 0.0085 }, { x: 0.0145, r: 0.005 }], 16); s.bone = 0;
}

/** The quill with the height on it, two cheeks of brass, and the weight on its cord. */
function staff(s: Solid, c: Cells): void {
  const { quill } = FACE, w = BROAD / 2, l = TALL / 2;
  s.cell = c.horn; cut(s, STAFF, [[-w - 0.002, -l - 0.004], [w + 0.002, -l - 0.004], [w + 0.002, l], [w * 0.5, l + 0.017], [-w * 0.5, l + 0.017], [-w - 0.002, l]], 0.006, 0.002, -0.0036);
  s.glow = 0.5; label(s, STAFF, quill, BROAD, TALL, 0.0002); s.glow = 0;
  s.cell = c.bronze;
  for (const [y, high] of [[l + 0.006, 0.012], [-l - 0.002, 0.01]] as const) cut(s, STAFF, [[-w - 0.005, y - high / 2], [w + 0.011, y - high / 2], [w + 0.011, y + high / 2], [-w - 0.005, y + high / 2]], 0.0075, 0.0022, 0.0012);
  round(s, on(frame(), STAFF, w + 0.006, l + 0.006, 0.006), [{ x: 0, r: 0.0055 }, { x: 0.002, r: 0.0055 }, { x: 0.003, r: 0.0038 }, { x: 0.0045, r: 0.0055 }, { x: 0.006, r: 0.004 }], 14);
  tube(s, smooth([local(STAFF, 0, -l, -0.01), local(STAFF, 0.02, -l - 0.05, -0.016), along(RIM, 0.36)], 5), (t) => 0.0066 + 0.003 * t, 8);
  // The cord runs up beside the scale and over the pin; what hangs on it is a plummet with a red thread that lies across the numbers.
  s.bone = J.cord; s.cell = c.leather; strut(s, [0, 0, 0], [0, 1, 0], 0.0009, 5);
  s.bone = J.weight; s.cell = c.bronze;
  s.place(standing(ZERO)).turned([[-0.0165, 0.0005], [-0.011, 0.0042], [-0.004, 0.0074], [0.003, 0.0074], [0.0075, 0.005], [0.009, 0.0026], [0.013, 0.0026], [0.014, 0.001]].map(([x, r]) => ({ x, r })), 14);
  s.cell = OWN.red; s.glow = 0.75; cut(s, ZERO, [[-BROAD - 0.009, -0.0013], [0.006, -0.0013], [0.006, 0.0013], [-BROAD - 0.009, 0.0013]], 0.0016, 0.0004, 0.0004);
  cut(s, ZERO, [[-BROAD - 0.0065, 0.0], [-BROAD - 0.017, 0.0068], [-BROAD - 0.017, -0.0068]], 0.003, 0.0008, 0.0004); s.glow = 0; s.bone = 0;
}
/** For `turned`: its axis points up. */
function standing(base: Frame): Frame { const f = frame(); for (let i = 0; i < 3; i++) { f[i] = base[3 + i]; f[3 + i] = base[6 + i]; f[6 + i] = base[i]; f[9 + i] = base[9 + i]; } return f; }

/** A ball of glass in a socket of brass and leather, and the lid that comes down over it. */
function eye(s: Solid, c: Cells): void {
  const dome = (r: number, nu: number, nv: number, a0: number, a1: number, uv: (x: number, y: number) => [number, number], back = false, open = 1.5): void => {
    s.sheet(nu, nv, (i, j, out) => { const a = (i / nu * 2 - 1) * open, b = a0 + (a1 - a0) * j / nv; out[0] = Math.sin(a) * r; out[1] = Math.cos(a) * Math.sin(b) * r; out[2] = Math.cos(a) * Math.cos(b) * r; },
      (i, j) => { const a = (i / nu * 2 - 1) * open, b = a0 + (a1 - a0) * j / nv; return uv(Math.sin(a), Math.cos(a) * Math.sin(b)); }, back);
  };
  // The ball: it looks to where the haven lies.
  const q = FACE.eye;
  s.bone = J.ball; s.home(); s.glow = 0.55; dome(BALL, 16, 12, -1.5, 1.5, (x, y) => [(q.x + q.w * (0.5 + 0.49 * x)) / SHEET_SIZE, (q.y + q.h * (0.5 - 0.49 * y)) / SHEET_SIZE]); s.glow = 0;
  s.bone = 0;
  s.cell = c.leather; round(s, EYE, [{ x: -0.02, r: BALL * 0.9 }, { x: -0.012, r: BALL * 1.22 }, { x: -0.001, r: BALL * 1.3 }, { x: 0.004, r: BALL * 1.22 }, { x: 0.005, r: BALL * 1.03 }], 36, false);
  s.cell = c.bronze; round(s, EYE, [{ x: -0.004, r: BALL * 1.36 }, { x: 0.001, r: BALL * 1.42 }, { x: 0.005, r: BALL * 1.36 }, { x: 0.0055, r: BALL * 1.24 }], 40, false);
  for (const w of [1, -1]) round(s, on(frame(), EYE, w * BALL * 1.32, 0, 0.002), [{ x: 0, r: 0.0062 }, { x: 0.006, r: 0.0062 }, { x: 0.0085, r: 0.004 }], 12);
  // A wire arched before it, with a knob where the lid stands at two kilometres and at one, and a red one at three hundred metres.
  const arch = (b: number, r = BALL * 1.3): Point => local(EYE, BALL * 0.98, Math.sin(b) * r * 0.86, Math.cos(b) * r * 0.62);
  s.cell = c.steel; tube(s, Array.from({ length: 15 }, (_, i) => arch(-1.25 + 2.5 * i / 14)), 0.0013, 5);
  for (const [m, r, cell] of [[2000, 0.0026, OWN.white], [1000, 0.0036, OWN.white], [300, 0.0036, OWN.red]] as const) { s.cell = cell; s.glow = 0.7; round(s, facing(frame(), arch(lid(m))), [{ x: -r, r: r * 0.3 }, { x: -r * 0.5, r: r * 0.86 }, { x: 0, r }, { x: r * 0.6, r: r * 0.8 }, { x: r, r: r * 0.2 }], 10); s.glow = 0; }
  s.cell = c.horn; tube(s, smooth([local(EYE, 0, -BALL * 1.3, -0.01), local(EYE, 0.005, -BALL * 2.1, -0.016), along(RIM, 0.16)], 5), (t) => 0.0062 + 0.003 * t, 8);
  // The lid, of dark leather with a bright edge, folded behind the ball while there is nothing to fear.
  s.bone = J.lid; s.home(); s.cell = c.leather; const l = c.leather;
  dome(BALL * 1.07, 16, 7, 0, 1.75, (x, y) => [l.u + l.w * (0.5 + 0.16 * x), l.v + l.h * (0.5 - 0.16 * y)]);
  s.cell = c.bronze; tube(s, Array.from({ length: 17 }, (_, i): Point => { const a = (i / 8 - 1) * 1.5; return [Math.sin(a) * BALL * 1.075, 0, Math.cos(a) * BALL * 1.075]; }), 0.0017, 6);
  s.bone = 0;
}

/** Fourteen beads of amber on a wire, the last four red, between two posts lashed to the hoop's feet. */
function beads(s: Solid, c: Cells): void {
  s.cell = c.steel; tube(s, WIRE, 0.0012, 5);
  if (s.detail === CAST) return;
  for (const way of [1, -1]) {
    const p = way > 0 ? B : A, foot = other(way, along(RIM, 0.3));
    s.cell = c.horn; tube(s, smooth([foot, [p[0] + way * 0.045, p[1] - 0.05, p[2]], [p[0] + way * 0.012, p[1] + 0.004, p[2]], [p[0] - way * 0.004, p[1] + 0.022, p[2]]], 5), (t) => 0.009 - 0.0045 * t, 8);
    s.cell = c.canvas; whip(s, mix(p, [p[0] + way * 0.03, p[1] - 0.02, p[2]], -0.1), mix(p, [p[0] + way * 0.03, p[1] - 0.02, p[2]], 0.5), 0.0088, 5);
    s.cell = c.bronze; round(s, facing(frame(), [p[0] - way * 0.004, p[1], p[2] + 0.002]), [{ x: -0.004, r: 0.006 }, { x: 0.003, r: 0.006 }, { x: 0.005, r: 0.003 }], 10);
  }
  for (let k = 0; k < BEADS; k++) {
    s.bone = J.bead + k; s.cell = k < RED ? OWN.red : OWN.amber; s.glow = 0.75;
    s.place(ZERO).turned([[-1, 0.28], [-0.85, 0.66], [-0.4, 0.96], [0, 1.02], [0.4, 0.96], [0.85, 0.66], [1, 0.28]].map(([x, r]) => ({ x: x * BEAD * 0.92, r: r * BEAD })), 11); s.glow = 0;
  }
  s.bone = 0;
}

/** What hangs and what is held: two levers, each with a falcon's bell; a hood with its plume, as one puts it over a bird's eyes; a cord with five knots; a bottle for whoever is thirsty. */
function hung(s: Solid, c: Cells): void {
  for (let k = 0; k < 2; k++) {
    const way = k ? -1 : 1;
    s.bone = J.lever + k; s.cell = c.horn;
    tube(s, smooth([[0, 0, 0], [way * 0.012, 0.09, 0], [-way * 0.006, 0.2, 0], [-way * 0.035, 0.275, 0.006]], 6), (t) => 0.0092 - 0.002 * t, 8);
    if (s.detail === CAST) continue;
    s.cell = c.leather; tube(s, smooth([[-way * 0.004, 0.196, 0], [-way * 0.022, 0.245, 0.003], [-way * 0.044, 0.292, 0.008]], 4), (t) => 0.0135 + 0.0035 * Math.sin(t * Math.PI) - 0.006 * Math.max(0, t - 0.8) * 5, 10);
    s.cell = c.canvas; whip(s, [-way * 0.0035, 0.186, 0], [-way * 0.007, 0.204, 0], 0.0125, 4);
    // Two halves with a slit, round a grain of iron.
    s.bone = J.bell + k; s.cell = c.leather; strut(s, [0, 0, 0], [0, -0.03, 0], 0.0016, 5);
    s.cell = c.bronze; s.place(standing(place(frame(), 0, -0.042, 0))).turned([[-0.0115, 0.001], [-0.0095, 0.0062], [-0.004, 0.0108], [-0.0012, 0.0114], [-0.0008, 0.0098], [0.0008, 0.0098], [0.0012, 0.0114], [0.004, 0.0108], [0.0095, 0.0062], [0.0125, 0.0025]].map(([x, r]) => ({ x, r })), 14);
  }
  s.bone = 0;
  if (s.detail === CAST) return;
  for (const way of [1, -1]) { s.cell = c.bronze; round(s, place(frame(), way * PIVOT[0], PIVOT[1], PIVOT[2] + 0.012), [{ x: -0.03, r: 0.012 }, { x: -0.026, r: 0.017 }, { x: 0, r: 0.017 }, { x: 0.004, r: 0.012 }], 14); strut(s, [way * PIVOT[0], PIVOT[1], PIVOT[2]], other(way, wall(0.42, 0.36)), 0.0075, 8); }
  // The hood: a small cap of red leather, sewn of three pieces, open where the bill comes through.
  s.bone = J.hood; s.cell = c.canvas; strut(s, [0, 0, 0], [0, -0.06, 0], 0.0011, 5);
  s.cell = OWN.wool; s.place(standing(place(frame(), 0, -0.096, 0))).turned([[-0.026, 0.0165], [-0.0245, 0.0195], [-0.012, 0.0235], [0.004, 0.0238], [0.016, 0.0195], [0.0245, 0.011], [0.028, 0.004]].map(([x, r]) => ({ x, r })), 16);
  s.cell = OWN.gilt; for (const a of [0.4, 2.5, 4.6]) tube(s, Array.from({ length: 7 }, (_, i): Point => { const t = i / 6, r = [0.0205, 0.0232, 0.0245, 0.0242, 0.0212, 0.014, 0.0045][i], y = -0.12 + 0.052 * t; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), 0.0011, 5);
  s.bone = J.plume;
  for (let k = 0; k < 7; k++) { const a = k * 2.4, far = 0.007 + 0.003 * (k % 3); s.cell = k % 2 ? c.canvas : c.dark; tube(s, smooth([[0, 0, 0], [Math.cos(a) * far * 0.5, 0.02, Math.sin(a) * far * 0.5], [Math.cos(a) * far * 1.6, 0.037 + 0.003 * (k % 2), Math.sin(a) * far * 1.6]], 3), (t) => 0.0012 + 0.0028 * Math.sin(Math.min(1, t * 1.15) * Math.PI), 4); }
  s.bone = 0;
  // Five knots, and into each one something is tied that somebody had on them: a button, a shell, a coin with a hole, a thimble, a key.
  const from = hoop(1, 0.3), cord = smooth([from, [from[0] + 0.012, from[1] - 0.09, from[2] + 0.02], [from[0] + 0.004, from[1] - 0.19, from[2] + 0.024], [from[0] + 0.012, from[1] - 0.285, from[2] + 0.026]], 5);
  s.cell = OWN.wool; tube(s, cord, 0.0017, 5);
  for (let k = 0; k < 5; k++) {
    const p = along(cord, 0.2 + 0.19 * k), f = facing(frame(), [p[0], p[1], p[2] + 0.002]);
    s.cell = OWN.wool; round(s, f, [{ x: -0.0035, r: 0.0022 }, { x: 0, r: 0.0044 }, { x: 0.0035, r: 0.0022 }], 9);
    const g = on(frame(), f, 0, -0.0125, 0.002);
    s.cell = [c.horn, OWN.white, OWN.gilt, c.steel, c.bronze][k];
    if (k === 3) s.place(standing(g)).turned([[-0.008, 0.0068], [0.004, 0.0056], [0.008, 0.002]].map(([x, r]) => ({ x, r })), 12);
    else if (k === 4) { round(s, g, Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 2 * Math.PI; return { x: Math.sin(a) * 0.0013, r: 0.0052 - Math.cos(a) * 0.0013 }; }), 14, false); strut(s, local(g, 0, -0.006), local(g, 0, -0.024), 0.0013, 6); for (const y of [-0.0205, -0.0235]) strut(s, local(g, 0, y), local(g, 0.005, y), 0.0011, 5); }
    else if (k === 1) cut(s, g, Array.from({ length: 14 }, (_, i): [number, number] => { const a = i / 13 * Math.PI * 1.25 - Math.PI * 0.625, r = i % 2 ? 0.0098 : 0.0088; return [Math.sin(a) * r, Math.cos(a) * r]; }).concat([[0, -0.006]]), 0.003, 0.0011);
    else round(s, g, [{ x: -0.0012, r: 0.0082 }, { x: 0.0008, r: 0.0082 }, { x: 0.0016, r: 0.007 }, { x: 0.0009, r: 0.0055 }, { x: 0.0009, r: 0.0018 }], 16, false);
  }
  // The bottle on the left, felt round it, under a strap; and on the rim the tag of whoever built this.
  const p = other(-1, wall(0.36, 0.16, 0.055)), b = place(frame(), p[0], p[1] - 0.03, p[2]);
  s.cell = OWN.wool; s.place(standing(b)).turned([[-0.085, 0.03], [-0.08, 0.036], [0.03, 0.037], [0.052, 0.03], [0.062, 0.016]].map(([x, r]) => ({ x, r })), 16);
  s.cell = c.bronze; s.place(standing(b)).turned([[0.06, 0.0125], [0.078, 0.0125], [0.079, 0.0165], [0.094, 0.0165], [0.097, 0.011]].map(([x, r]) => ({ x, r })), 14);
  s.cell = c.leather; for (const y of [-0.055, 0.012]) s.place(standing(b)).turned([[y - 0.008, 0.0365], [y - 0.007, 0.0395], [y + 0.007, 0.0395], [y + 0.008, 0.0365]].map(([x, r]) => ({ x, r })), 16, false);
  const t = along(RIM, 0.52), tag = facing(frame(), [-t[0] + 0.036, t[1] + 0.03, t[2] + 0.02], 0.15);
  s.cell = c.horn; cut(s, tag, [[-0.041, -0.017], [0.041, -0.017], [0.041, 0.017], [-0.041, 0.017]], 0.004, 0.0015, 0); label(s, tag, FACE.tag, 0.074, 0.028, 0.0023); for (const w of [1, -1]) { s.cell = c.bronze; round(s, on(frame(), tag, w * 0.0365, 0, 0.0018), [{ x: 0, r: 0.0024 }, { x: 0.0012, r: 0.0016 }], 7); }
}

function mechanism(): (r: Readings, put: Put, dt: number) => void {
  const f = frame(), g = frame(), speed = swing(9), high = swing(9, 0.6), way = swing(6, 0.35), shut = swing(4, 0.85), left = swing(13, 0.75), look = swing(5, 0.8), levers = [swing(16, 0.75), swing(16, 0.75)], hood = hanging(7.5), plume = hanging(5, 0.2), bells = [hanging(13, 0.09), hanging(12, 0.09)], tip = frame();
  let bearing = 0, last = 0;
  const l = TALL / 2;
  return (r, put, dt) => {
    const shake = (n: number): number => r.tremble * Math.sin(r.t * (31 + 7 * n) + n * 2.1) * Math.sin(r.t * (17 + 3 * n));
    put(J.speed, clock(f, TAIL, speed.to(kmh(r.speed * 3.6), dt) + 0.018 * shake(1)));
    // The weight goes down with one: when it stands on the lowest mark one stands on the sand.
    const y = -l + TALL * high.to(metres(r.high), dt) + 0.0008 * shake(2), x = BROAD / 2 + 0.006;
    on(f, STAFF, x, y, 0.0075); put(J.weight, f); on(f, STAFF, x, y + 0.013, 0.0075); const up = l + 0.006 - y - 0.013; for (let i = 3; i < 6; i++) f[i] *= Math.max(0.001, up); put(J.cord, f);
    // (The shorter way round, however often one has turned.)
    bearing += Math.atan2(Math.sin(r.goal - last), Math.cos(r.goal - last)); last = r.goal;
    const a = way.to(bearing, dt) + 0.02 * shake(4); clock(g, LOOK, a); put(J.rider, on(f, g, 0, R * 0.92, 0));
    // The eye turns there as well, as far as an eye can; every few seconds it looks about.
    const n = Math.floor(r.t / 2.3), about = Math.sin(n * 12.9898) * 43758.5453, glance = (about - Math.floor(about) - 0.5) * 0.35, aside = look.to(Math.max(-0.75, Math.min(0.75, Math.atan2(Math.sin(bearing), Math.cos(bearing)))) + glance, dt), c0 = Math.cos(aside), s0 = Math.sin(aside);
    copy(f, EYE); for (let i = 0; i < 3; i++) { f[i] = EYE[i] * c0 - EYE[6 + i] * s0; f[6 + i] = EYE[6 + i] * c0 + EYE[i] * s0; } put(J.ball, f);
    const b = shut.to(lid(r.ahead), dt) + (r.ahead < 300 ? 0.03 * shake(5) : 0), cb = Math.cos(b), sb = Math.sin(b);
    copy(f, EYE); for (let i = 0; i < 3; i++) { f[3 + i] = EYE[3 + i] * cb - EYE[6 + i] * sb; f[6 + i] = EYE[6 + i] * cb + EYE[3 + i] * sb; } put(J.lid, f);
    // So many seconds are left. A bead that is used up slides over to the other post; with wings that have seized all of them rattle there.
    const now = left.to((1 - r.strain) * BEADS, dt);
    for (let k = 0; k < BEADS; k++) {
      const here = Math.min(1, Math.max(0, (now - k - 0.3) * 3)), s = here * here * (3 - 2 * here), t0 = END + EACH * (k + 0.5), t1 = 1 - END - EACH * (BEADS - k - 0.5), t = t1 + (t0 - t1) * s + (r.seized ? 0.004 * Math.sin(r.t * 47 + k) : 0) + 0.0006 * shake(k % 5);
      const p = along(WIRE, t), q = along(WIRE, Math.min(1, t + 0.01)), d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      place(f, p[0], p[1], p[2]); f[0] = (q[0] - p[0]) / d; f[1] = (q[1] - p[1]) / d; f[3] = -f[1]; f[4] = f[0]; put(J.bead + k, f);
    }
    const beat = Math.sin(r.phase * 2 * Math.PI) * r.power * 0.15;
    for (let k = 0; k < 2; k++) {
      const w = k ? -1 : 1, lean = levers[k].to(-0.1 + beat - w * -0.2 * r.x + 0.15 * r.y + 0.48 * r.fold, dt), c = Math.cos(lean), q = Math.sin(lean);
      place(f, w * PIVOT[0], PIVOT[1], PIVOT[2]); f[4] = c; f[5] = q; f[7] = -q; f[8] = c; put(J.lever + k, f);
      on(tip, f, -w * 0.018, 0.186, 0.012); const d = bells[k].step(r.pull, dt); put(J.bell + k, hang(g, tip[9], tip[10], tip[11], d));
    }
    const [hx, hy, hz] = NAIL, d = hood.step(r.pull, dt); put(J.hood, hang(f, hx, hy - 0.012, hz, d));
    const e = plume.step(d, dt); put(J.plume, hang(g, hx + d.x * 0.068, hy - 0.012 + d.y * 0.068, hz + d.z * 0.068, e));
  };
}

const panes: readonly (readonly [Point, Point, Point, Point])[] = (() => {
  const front = (n: number, a0: number, a1: number): readonly [Point, Point, Point, Point] => [hoop(n, a0), hoop(n, a1), hoop(n - 1, a1), hoop(n - 1, a0)];
  const all: (readonly [Point, Point, Point, Point])[] = [];
  for (const [a0, a1] of [[0.02, 0.14], [0.14, 0.29], [0.29, 0.44]] as const) for (const flip of [false, true]) {
    const q = front(1, flip ? 1 - a0 : a0, flip ? 1 - a1 : a1); all.push(flip ? [q[1], q[0], q[3], q[2]] : q);
    const t = (a: number, k: number): Point => { const p = lath(a)[k]; return flip ? other(-1, p) : p; }, b = a0 === 0.02 ? 0.02 : a0;
    all.push(b === 0.02 ? [other(flip ? -1 : 1, LOWER[0][0]), t(a1, 10), t(a1, 17), other(flip ? -1 : 1, LOWER[0][10])] : [t(b, 10), t(a1, 10), t(a1, 17), t(b, 17)]);
  }
  for (const w of [1, -1]) all.push([other(w, LOWER[0][0]), other(w, LOWER[1][0]), other(w, LOWER[1][10]), other(w, LOWER[0][10])]);
  all.push([hoop(1, 0.44), hoop(1, 0.56), hoop(0, 0.56), hoop(0, 0.44)], [LOWER[1][0], other(-1, LOWER[1][0]), other(-1, LOWER[1][10]), LOWER[1][10]]);
  return all;
})();

export const KESTREL_CABIN: CabinPlan = {
  at: AT, look: -0.12, apart: APART, joints: JOINTS,
  sheet: { ground: "#2a1c12", form: "rgb(128,150,0)", draw, tones: { horn: "#a98a58", bronze: "#83683a", leather: "#4e2a1b", canvas: "#cbb68a", dark: "#1b1d21", enamel: "#46606e" } },
  build, mechanism,
  boxes: [
    [[0.47, -0.98, -0.95], [0.6, -0.3, 0.5]], [[-0.6, -0.98, -0.95], [-0.47, -0.3, 0.5]], [[-0.5, -1.1, -1.05], [0.5, -0.975, 0.5]], // walls and bottom
    [[-0.24, -0.98, -0.05], [0.24, 0.1, 0.35]], // the pilot
  ],
  panes, glasses: [],
  glow: [1, 0.62, 0.3], bright: 0.6,
};
