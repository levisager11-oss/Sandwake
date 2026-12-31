// The Shrike's cabin: the inside of a mask. Black plates lapped over one another leave a slit to look through; under it,
// close together, four armoured dials; on the sill two red levers, one for each dart, and a sight that closes like a claw.
import { frame, lift, pitch, place, walk, type Frame } from "../craft/frame";
import { SHEET_SIZE, type Cells } from "../craft/cells";
import { CAST, type Solid, type Stop } from "../craft/solid";
import { hanging, scale, swing, type CabinPlan, type Put, type Readings } from "./kit";
import { bearings, clock, cut, dial, deepOf, facing, hand, hang, label, on, round, skin, smooth, stern, strut, tube, whip, type Point, type Rect } from "./parts";
import { BONE, draw, HOT, kmh, metres, near, PIECE, slot, tired } from "./shrike-faces";

const DEG = Math.PI / 180, { sin, cos, tan } = Math;
/** The seat in the aircraft's space, and how far out the wings stand. */
const AT: Point = [0, 0.12, 1.45], APART = 0.42;

// --- The mask --------------------------------------------------------------------------------------
/** Metres from the eye to the plates, by how far one looks aside (degrees): it comes to a blunt edge ahead, like the bird's head. */
const reach = (a: number): number => (Math.abs(sin(a * DEG) / 0.58) ** 1.75 + Math.abs(cos(a * DEG) / 0.8) ** 1.75) ** (-1 / 1.75);
/** The slit: its upper and its lower edge (degrees above level). */
const upper = scale([-80, 0.5], [-66, 3], [-54, 8], [-43, 13.4], [-30, 19.8], [-16, 20], [-7, 18.6], [0, 17.6], [7, 18.6], [16, 20], [30, 19.8], [43, 13.4], [54, 8], [66, 3], [80, 0.5]);
const lower = scale([-80, -0.5], [-70, -3], [-58, -8], [-44, -12.5], [-30, -14.2], [-12, -14.2], [0, -15], [12, -14.2], [30, -14.2], [44, -12.5], [58, -8], [70, -3], [80, -0.5]);
/** A place on the mask: `v` runs from the edge of the slit (0) to the crown or to the floor (1), `o` lies farther out. */
const brow = (a: number, v: number, o: number): Point => {
  const r = reach(a), t = v * 1.5, low = r * tan(upper(a) * DEG), q = r * cos(t) + o * cos(t * 0.8);
  return [sin(a * DEG) * q, low + (0.5 - low) * sin(t) + o * sin(t * 0.8), -cos(a * DEG) * q];
};
const cheek = (a: number, v: number, o: number): Point => {
  const r = reach(a), q = r * (1 + 0.05 * sin(v * Math.PI) - 0.3 * v ** 3) + o;
  return [sin(a * DEG) * q, r * tan(lower(a) * DEG) - 0.62 * v, -cos(a * DEG) * q];
};
/** Seen from the eye, on a ball round it. */
const seen = (a: number, e: number, d: number): Point => [sin(a * DEG) * cos(e * DEG) * d, sin(e * DEG) * d, -cos(a * DEG) * cos(e * DEG) * d];

/** Rows of points over a plate: closer at its broken edges, where the paint is rubbed off. Place, how far bent back, how worn. */
function rows(n: number, length: number): [number, number, number][] {
  const b = 0.0045 / length, w = Math.min(0.3, 0.024 / length), out: [number, number, number][] = [[0, 1, 0.5], [0, 0.22, 1], [b, 0, 1], [w, 0, 0]];
  for (let i = 1; i < n; i++) out.push([w + (1 - 2 * w) * i / n, 0, 0]);
  return [...out, [1 - w, 0, 0], [1 - b, 0, 1], [1, 0.22, 1], [1, 1, 0.5]];
}
/** One plate: `at` gives its inner side for u to the right, v upwards, and o farther from the eye. `piece` is painted with the slit above: `over` turns it upside down, `turned` left to right. `under` darkens the ends that lie below a neighbour. */
function plate(s: Solid, at: (u: number, v: number, o: number) => Point, long: number, wide: number, nu: number, nv: number, thick: number, piece: Rect, o: { turned?: boolean; over?: boolean; under?: readonly [number, number] } = {}): void {
  const U = rows(nu, long), V = rows(nv, wide), [l, r] = o.under ?? [0, 0];
  s.home().sheet(U.length - 1, V.length - 1, (i, j, out) => { const p = at(U[i][0], V[j][0], Math.max(U[i][1], V[j][1]) * thick); out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; },
    (i, j) => { const u = U[i][0], v = V[j][0]; return [(piece.x + 2 + (piece.w - 4) * (o.turned ? 1 - u : u)) / SHEET_SIZE, (piece.y + 2 + (piece.h - 4) * (o.over ? v : 1 - v)) / SHEET_SIZE]; }, false,
    (i) => { const u = U[i][0], d = Math.min(l ? u / l : 1, r ? (1 - u) / r : 1); return 0.25 + 0.75 * Math.min(1, d) ** 1.5; }, (i, j) => Math.max(U[i][2], V[j][2]));
}
/** Another stretch of the plain plate each time, so that no scratch is seen twice side by side. */
const stretch = (from: number, share = 0.62): Rect => ({ ...PIECE.plain, x: PIECE.plain.x + PIECE.plain.w * from, w: PIECE.plain.w * share });
const rivet = (s: Solid, p: Point, r = 0.0062): void => { round(s, facing(frame(), p), [{ x: -0.003, r }, { x: r * 0.42, r: r * 0.9 }, { x: r * 0.74, r: 0.0008 }], 7, false); };

// --- Where everything is ---------------------------------------------------------------------------
const DIALS = { speed: { a: -8.9, e: -26, r: 0.074 }, high: { a: 8.9, e: -26, r: 0.074 }, storm: { a: -25, e: -25.2, r: 0.062 }, strain: { a: 25, e: -25.2, r: 0.062 } } as const;
type Name = keyof typeof DIALS;
const FAR = 0.64, spot = (n: Name): Frame => facing(frame(), seen(DIALS[n].a, DIALS[n].e, FAR - 0.008));
const SPOTS: Record<Name, Frame> = { speed: spot("speed"), high: spot("high"), storm: spot("storm"), strain: spot("strain") };
/** The slot in which a thorn shows where the haven lies. */
const WAYS = { at: facing(frame(), seen(0, -16.2, FAR - 0.0125)), w: 0.224, h: 0.032 };
/** The foot of the sight, outside before the sill, and how high it stands on it. Its ring, and the one its claws make. */
const FOOT: Point = [0, -0.19, -0.735], TALL = 0.19, RING = 0.066, TIGHT = 0.0205, CLAWS = 3;
/** The levers of the darts, the right one first. */
const LEVERS = [1, -1].map((way) => facing(frame(), seen(14.6 * way, -16.6, FAR - 0.004)));

const HAND: Record<number, Name> = { 1: "speed", 2: "high", 3: "strain", 4: "storm" };
const WAY = 5, LEVER = 6, GRIP = 8, SIGHT = 10, CLAW = 11, EMBER = CLAW + CLAWS, WIRE = EMBER + CLAWS, SKULL = WIRE + 1, JOINTS = SKULL + 1;

/** A claw of the sight when it is shut, from its hinge on the ring (0, 0): in a bow inwards, then along the tight ring. */
const TALON: readonly Point[] = smooth(Array.from({ length: 11 }, (_, i): Point => {
  const t = i / 10 * 196, k = Math.max(0, 1 - t / 86), r = TIGHT + (RING - TIGHT) * k ** 1.6;
  return [sin(t * DEG) * r, cos(t * DEG) * r - RING, 0];
}), 2);

function* build(s: Solid, c: Cells): Generator<void> {
  // At night the dials light up what is near them: edges and scars of bare metal catch it first.
  const lit = (x: number, y: number, z: number): number => 0.75 * Math.exp(-6 * Math.max(0, Math.hypot(0.7 * x, y + 0.27, z + 0.58) - 0.12));
  s.home(); s.bone = 0; s.shade = 1; s.glow = lit;
  // The brow. The middle plate lies nearest, the next ones under it, and so on round the head.
  for (const [k, a0, a1, layer] of [[0, -15, 15, 0], [1, 11, 38, 1], [-1, -38, -11, 1], [2, 34, 62, 2], [-2, -62, -34, 2], [3, 58, 92, 3], [-3, -92, -58, 3]] as const) {
    const out = layer * 0.009, long = (a1 - a0) * DEG * 0.62;
    s.cell = c.steel;
    plate(s, (u, v, o) => brow(a0 + (a1 - a0) * u, v * 0.42, o + out), long, 0.3, 5, 5, 0.02, stretch([0.38, 0, 0.3, 0.12, 0.2, 0.05, 0.36][k + 3]), { over: true, turned: k > 0, under: [k > 0 ? 0.24 : 0, k < 0 ? 0.24 : 0] });
    plate(s, (u, v, o) => brow(a0 + (a1 - a0) * u, 0.39 + v * 0.61, o + out + 0.012), long, 0.4, 2, 2, 0.01, PIECE.plain, { turned: k > 0 });
    if (layer < 3) for (let i = 0; i < 5; i++) rivet(s, brow(a0 + (a1 - a0) * (0.08 + 0.21 * i), 0.055, out));
    if (k && layer < 3) for (let i = 1; i < 4; i++) rivet(s, brow(k > 0 ? a1 - 1.9 : a0 + 1.9, 0.055 + 0.085 * i, out));
  }
  yield;
  // The cheeks below, down to the floor.
  for (const [k, a0, a1, layer] of [[1, 25, 52, 1], [-1, -52, -25, 1], [2, 48, 76, 2], [-2, -76, -48, 2], [3, 72, 100, 3], [-3, -100, -72, 3]] as const) {
    const out = layer * 0.009, long = (a1 - a0) * DEG * 0.6;
    s.cell = c.steel;
    // The upper plate on the left keeps count, the one on the right has met something with claws.
    plate(s, (u, v, o) => cheek(a0 + (a1 - a0) * u, 0.28 * (1 - v), o + out), long, 0.17, 4, 3, 0.02, k === -1 ? PIECE.kills : k === 1 ? PIECE.scars : PIECE.plain, { under: [k > 1 ? 0.24 : 0, k < -1 ? 0.24 : 0] });
    plate(s, (u, v, o) => cheek(a0 + (a1 - a0) * u, 1 - 0.75 * v, o + out + 0.009), long, 0.46, 3, 4, 0.02, PIECE.plain, { turned: k > 0, under: [k > 1 ? 0.24 : 0, k < -1 ? 0.24 : 0] });
    if (layer > 2) continue;
    for (let i = 0; i < 5; i++) for (const v of [0.034, 0.255]) rivet(s, cheek(a0 + (a1 - a0) * (0.08 + 0.21 * i), v, out));
    for (let i = 1; i < 4; i++) rivet(s, cheek(k > 0 ? a1 - 1.9 : a0 + 1.9, 0.3 + 0.13 * i, out + 0.009));
  }
  // Behind the seat a last row of plates, cut lower, for the back has to see as well.
  { const q = PIECE.plain, plain = { u: q.x / SHEET_SIZE, v: q.y / SHEET_SIZE, w: q.w / SHEET_SIZE, h: q.h / SHEET_SIZE, metres: 0.6 }; stern(s, { edge: [...[0, 0.2, 0.45, 0.7, 1].map((v) => cheek(99, v, 0.02)), [0, -0.79, 0.07]], deep: 0.50, dips: 0.24, to: [-0.18, 1.0, 0.2], wall: plain, rim: c.steel, deck: plain, r: 0.013 }); }
  s.cell = c.dark; s.shade = 0.5; s.glow = 0;
  skin(s, [0.5, -0.8].map((z) => [-0.5, 0, 0.5].map((x): Point => [x, -0.8, z])), 1.2, 0.8);
  s.shade = 1;
  // The wings turn in bearings outside; a strut holds the foot of each upper ram.
  for (const way of [1, -1]) {
    bearings(s, c, [way * (0.7 + APART), 0.1 - AT[1], -0.05 - AT[2]], 1.08, 0.46, [[0.46, 0.235, -0.53], [0.45, -0.24, -0.52]]);
    s.cell = c.bronze; strut(s, [way * 0.4, 0.34, -0.56], [way * (0.34 + APART), 0.72 - AT[1], 0.08 - AT[2]], 0.014, 10);
  }
  yield;
  // Outside, below the slit: the hooked beak, black, of three plates whose lips are rubbed bright. (z, half width, height, depth.)
  const beak = [[-0.84, 0.19, -0.268, 0.14], [-1.05, 0.128, -0.281, 0.13], [-1.18, 0.103, -0.288, 0.12], [-1.18, 0.112, -0.279, 0.12], [-1.4, 0.082, -0.3, 0.1], [-1.62, 0.065, -0.321, 0.09], [-1.62, 0.073, -0.312, 0.09], [-1.95, 0.054, -0.343, 0.08], [-2.16, 0.055, -0.366, 0.08], [-2.24, 0.038, -0.38, 0.075], [-2.46, 0.024, -0.44, 0.07], [-2.58, 0.013, -0.55, 0.05], [-2.62, 0.004, -0.7, 0.02]] as const;
  s.cell = c.dark;
  s.home().sheet(12, beak.length - 1, (i, j, out) => { const [z, w, y, d] = beak[j], a = (i / 12 - 0.5) * Math.PI * 1.1; out[0] = sin(a) * w; out[1] = y - d + d * cos(a) + 0.2 * w * Math.max(0, 1 - Math.abs(i - 6) * 0.6); out[2] = z; }, s.spread(12, beak.length - 1, 1.6, 0.5), false, undefined, (i, j) => j === 3 || j === 6 ? 1 : i === 6 ? 0.8 : 0);
  // The sill, rounded over, between the lips of the mask and the dials; it runs out into the cheeks.
  s.cell = c.leather;
  const sill = Array.from({ length: 23 }, (_, i) => (i / 11 - 1) * 33);
  skin(s, ([[-0.105, -0.075], [-0.07, -0.022], [-0.03, -0.004], [0, 0], [0.012, -0.012], [0.012, -0.2]] as const).map(([o, y]) => sill.map((a): Point => { const r = reach(a), k = o < 0 ? Math.min(1, (33.5 - Math.abs(a)) / 8) : 1, q = r + o * k; return [sin(a * DEG) * q, r * tan(lower(a) * DEG) + y * k, -cos(a * DEG) * q]; })), 0.3, 0.8);

  s.glow = lit;
  // The block the dials are bolted into: three plates again, and one more below for the knees.
  s.cell = c.steel;
  const block = (a0: number, a1: number, top: (u: number) => number, low: number, d: number) => (u: number, v: number, o: number): Point => seen(a0 + (a1 - a0) * u, low + (top(u) - low) * v, d + o);
  plate(s, block(-16.5, 16.5, (u) => -14.3 - 2.6 * Math.max(0, Math.abs(u * 2 - 1) - 0.72) / 0.28, -35, FAR), 0.36, 0.23, 8, 4, 0.03, stretch(0, 1));
  plate(s, block(15, 34, (u) => -15.8 - 1.8 * u, -34.5, FAR + 0.008), 0.21, 0.21, 4, 4, 0.03, stretch(0.3), { turned: true, under: [0.2, 0] });
  plate(s, block(-34, -15, (u) => -17.6 + 1.8 * u, -34.5, FAR + 0.008), 0.21, 0.21, 4, 4, 0.03, stretch(0.1), { under: [0, 0.2] });
  plate(s, (u, v, o) => { const a = (u - 0.5) * 70, p = seen(a, -34, FAR + 0.02); return [p[0] * (0.7 + 0.3 * v), p[1] - 0.42 * (1 - v), p[2] - 0.1 * (1 - v) - o]; }, 0.7, 0.42, 6, 4, 0.02, PIECE.plain, { turned: true });
  yield;
  for (const n of Object.keys(DIALS) as Name[]) {
    const { r } = DIALS[n], at = SPOTS[n];
    // A flange with six bolts, as on a boiler.
    s.cell = c.bronze;
    round(s, at, [{ x: -0.012, r: r * 1.27 }, { x: -0.003, r: r * 1.27 }, { x: 0, r: r * 1.24 }, { x: 0, r: r * 1.1 }], 40, false);
    dial(s, at, r, PIECE[n], { rim: c.steel, well: c.dark, wide: r * 0.1, high: r * 0.13, glow: 0.7 });
    s.cell = c.rod; s.glow = lit;
    for (let k = 0; k < 6; k++) { const a = (k + 0.5) * Math.PI / 3, b = r * 0.052; round(s, on(frame(), at, sin(a) * r * 1.19, cos(a) * r * 1.19), [{ x: -0.002, r: b }, { x: b * 1.1, r: b }, { x: b * 1.4, r: b * 0.7 }], 6); }
  }
  for (const [a, e] of [[-14.6, -34], [14.6, -34], [0, -20.2], [0, -33.6], [32, -18.8], [-32, -18.8], [32.4, -33], [-32.4, -33]] as const) { s.cell = c.steel; rivet(s, seen(a, e, FAR - 0.001), 0.0052); }
  yield;

  // The slot for the haven, under a visor of its own.
  const { at, w, h } = WAYS;
  if (s.detail !== CAST) { s.glow = 0.7; label(s, at, PIECE.way, w, h, 0.0005); s.glow = lit; }
  s.cell = c.bronze;
  cut(s, at, [[-w / 2 - 0.012, h / 2 - 0.004], [w / 2 + 0.012, h / 2 - 0.004], [w / 2 + 0.002, h / 2 + 0.007], [-w / 2 - 0.002, h / 2 + 0.007]], 0.022, 0.002, 0.006);
  cut(s, at, [[-w / 2 - 0.012, -h / 2 - 0.004], [w / 2 + 0.012, -h / 2 - 0.004], [w / 2 + 0.012, -h / 2 + 0.002], [-w / 2 - 0.012, -h / 2 + 0.002]], 0.012, 0.002, 0.004);
  for (const way of [1, -1]) cut(s, at, [[way * w / 2, -h / 2], [way * (w / 2 + 0.012), -h / 2], [way * (w / 2 + 0.012), h / 2], [way * w / 2, h / 2]], 0.012, 0.002, 0.004);
  s.bone = WAY; s.cell = BONE; s.glow = 0.6;
  cut(s, place(frame(), 0, 0, 0), [[-0.0075, -0.0145], [0.0075, -0.0145], [0.0042, 0.001], [0, 0.0135], [-0.0042, 0.001]], 0.003, 0.0008, 0.003);
  // Hands of bone.
  for (let j = 1; j < 5; j++) { const { r } = DIALS[HAND[j]]; s.bone = j; hand(s, r * 0.8, r * 0.105, r * 0.24, r * 0.12, 0.0035); }
  yield;
  // A lever for each dart: red as long as it is there.
  for (let k = 0; k < 2; k++) {
    s.bone = 0; s.cell = c.bronze; s.glow = lit;
    const f = LEVERS[k];
    round(s, f, [{ x: -0.01, r: 0.0165 }, { x: 0.001, r: 0.0165 }, { x: 0.004, r: 0.0135 }], 6);
    for (const way of [1, -1]) cut(s, on(frame(), f, way * 0.0078, 0), [[-0.002, -0.009], [0.002, -0.009], [0.002, 0.008], [-0.002, 0.008]], 0.018, 0.001, 0.008);
    s.bone = LEVER + k; s.cell = c.rod; s.glow = 0.3;
    const o = place(frame(), 0, 0, 0), stem: Point[] = [[0, 0, 0], [0, 0.01, 0], [0, 0.02, 0]];
    tube(s, stem, 0.0036, 8); tube(s, [[-0.011, 0, 0], [0, 0, 0], [0.011, 0, 0]], 0.0034, 8);
    // Its cap has the shape of a dart's head; the back is bare and dark.
    const fin = [[-0.0042, 0.012], [0.0042, 0.012], [0.0042, 0.022], [0.0125, 0.0165], [0.0075, 0.036], [0, 0.055], [-0.0075, 0.036], [-0.0125, 0.0165], [-0.0042, 0.022]] as const;
    s.cell = c.enamel; s.glow = 0.75; cut(s, o, fin.map(([x, y]) => [x * 0.86, 0.0045 + y * 0.89] as const), 0.005, 0.0016, 0.0032); s.glow = 0.3;
    s.cell = c.steel; cut(s, o, fin, 0.0062, 0.0014, -0.0025);
  }
  // Grips bound with red cord, a bow of iron over the knuckles and a thorn on top.
  for (let k = 0; k < 2; k++) {
    const way = k ? -1 : 1;
    s.bone = GRIP + k; s.cell = c.steel; s.glow = 0.3;
    tube(s, [[0, 0, 0], [0, 0.09, 0], [0, 0.18, 0]], (t) => 0.012 - 0.002 * t, 10);
    s.cell = c.canvas; whip(s, [0, 0.172, 0], [0, 0.292, 0], 0.0185, 13);
    s.cell = c.bronze;
    for (const y of [0.166, 0.296]) tube(s, [[0, y - 0.006, 0], [0, y, 0], [0, y + 0.006, 0]], (t) => 0.0225 - 0.005 * Math.abs(t - 0.5), 14);
    tube(s, smooth([[0, 0.3, 0], [0, 0.309, 0], [way * -0.002, 0.322, 0], [way * -0.009, 0.335, 0], [way * -0.021, 0.343, 0]], 2), (t) => [0.0185, 0.017, 0.0145, 0.0115, 0.009, 0.0075, 0.006, 0.0035, 0.0005][Math.round(t * 8)], 10);
    s.cell = c.steel; tube(s, smooth([[0, 0.166, 0], [way * 0.03, 0.17, -0.02], [way * 0.046, 0.205, -0.03], [way * 0.046, 0.255, -0.03], [way * 0.03, 0.29, -0.02], [0, 0.296, 0]], 4), 0.0058, 8);
  }
  yield;

  // The sight: two ears on the sill, a stalk between them, an iron ring; and on the ring three claws.
  s.bone = 0; s.cell = c.bronze; s.glow = 0;
  for (const way of [1, -1]) cut(s, place(frame(), ...FOOT), [[way * 0.009, -0.03], [way * 0.013, -0.03], [way * 0.013, 0.012], [way * 0.009, 0.012]], 0.022, 0.001);
  s.bone = SIGHT; s.cell = c.rod;
  tube(s, [[-0.016, 0, 0], [0, 0, 0], [0.016, 0, 0]], 0.005, 8);
  s.cell = c.steel;
  const top = TALL - RING, ring = Array.from({ length: 41 }, (_, i): Point => [sin(i / 20 * Math.PI) * RING, TALL + cos(i / 20 * Math.PI) * RING, 0]);
  tube(s, [[0, 0, 0], [0, top * 0.5, 0], [0, top, 0]], (t) => 0.0042 - 0.0018 * t, 8);
  tube(s, ring, 0.0015, 6);
  for (let k = 0; k < CLAWS; k++) {
    const a = (k + 0.5) / CLAWS * Math.PI * 2, x = sin(a) * RING, y = TALL + cos(a) * RING;
    s.bone = SIGHT; s.cell = c.rod; round(s, place(frame(), x, y, 0), [{ x: -0.003, r: 0.0036 }, { x: 0.003, r: 0.0036 }, { x: 0.0042, r: 0.002 }], 8);
    s.bone = CLAW + k; s.cell = c.steel; tube(s, TALON, (t) => t > 0.97 ? 0.0004 : 0.0023 - 0.0007 * t, 5);
    // The glow lies inside the iron and comes out of it.
    s.bone = EMBER + k; s.cell = HOT; s.glow = 1; tube(s, TALON.slice(4), (t) => t > 0.95 ? 0.0002 : 0.00155, 6); s.glow = 0;
  }

  // On a wire from the brow: what a shrike leaves on a thorn.
  s.bone = WIRE; s.cell = c.rod; s.glow = 0.12; tube(s, [[0, 0, 0], [0, -0.03, 0], [0, -0.062, 0]], 0.0009, 5);
  s.cell = c.canvas; whip(s, [0, -0.047, 0], [0, -0.06, 0], 0.0024, 4);
  s.bone = SKULL; s.cell = BONE;
  const bend = (y: number, r: number, q: number, z = 0): Stop => ({ x: -y, r, q, y: 0, z });
  const down = frame(); down[0] = down[4] = 0; down[1] = -1; down[3] = 1; // (its axis points down)
  s.place(down).turned([bend(0.001, 0.002, 0.002), bend(-0.002, 0.008, 0.0075), bend(-0.008, 0.0122, 0.0115), bend(-0.015, 0.0125, 0.012), bend(-0.021, 0.0095, 0.0095), bend(-0.026, 0.0055, 0.0065, 0.001), bend(-0.037, 0.0034, 0.004, 0.002), bend(-0.047, 0.0018, 0.0022, 0.001), bend(-0.055, 0.0004, 0.0004, -0.003)], 14);
  s.cell = c.dark; s.shade = 0.4;
  for (const way of [1, -1]) { const f = facing(frame(), [-0.52 * way, 0, -0.85]); f[9] = way * 0.0072; f[10] = -0.0135; f[11] = 0.0082; round(s, f, [{ x: 0, r: 0.0042 }, { x: 0.0009, r: 0.0036 }], 10); }
  s.shade = 1; s.bone = 0; s.glow = 0;
  // Only for the shadow on the sand and in the cabin: what lies before and behind.
  if (s.detail === CAST) { s.cell = c.dark; tube(s, [[0, -0.75, -0.7], [0, -0.7, -1.7], [0, -0.55, -2.6]], (t) => 0.4 * (1 - t) + 0.04, 8); tube(s, [[0, -0.25, 0.4], [0, -0.25, 1.2], [0, -0.15, 2.4]], (t) => 0.62 - 0.48 * t, 8); }
}

function mechanism(): (r: Readings, put: Put, dt: number) => void {
  const f = frame(), g = frame(), h = frame(), hands = [swing(10), swing(9, 0.7), swing(9), swing(6, 0.7)], way = swing(8, 0.6), darts = [swing(13, 0.35), swing(13, 0.35)], grips = [swing(18, 0.75), swing(18, 0.75)];
  const up = swing(11, 0.6), shut = swing(24, 0.6), wire = hanging(9.5), skull = hanging(7.5, 0.15);
  const nail = brow(25.5, 0.06, 0).map((v) => v * 0.8) as unknown as Point;
  let side = 0, calm = 9;
  return (r, put, dt) => {
    const shake = (n: number): number => 0.02 * r.tremble * sin(r.t * (31 + 7 * n) + n * 2.1) * sin(r.t * (17 + 3 * n));
    const turn = (j: number, a: number): void => { const n = HAND[j]; on(g, SPOTS[n], 0, 0, -deepOf(DIALS[n].r) + 0.0008); put(j, clock(f, g, hands[j - 1].to(a, dt) + shake(j))); };
    turn(1, kmh(r.speed * 3.6)); turn(2, metres(r.high)); turn(3, tired(r.strain) + (r.seized ? 0.05 * sin(r.t * 40) : 0)); turn(4, near(r.ahead));
    // Right behind one the thorn stays at the end where it was.
    const goal = Math.atan2(sin(r.goal), cos(r.goal));
    if (Math.abs(goal) < 2.8 || !side) side = goal < 0 ? -1 : 1;
    put(WAY, on(f, WAYS.at, 0.46 * WAYS.w * (way.to(Math.abs(goal) < 2.8 ? slot(goal) : side * slot(Math.abs(goal)), dt) + 0.2 * shake(5)), 0.001, 0.0016));
    // The right dart goes first.
    for (let k = 0; k < 2; k++) {
      const there = r.darts > (k ? 0 : 1);
      put(LEVER + k, pitch(on(f, LEVERS[k], 0, 0, 0.009), darts[k].to(there ? 0.1 : 2.95, dt) + 0.6 * shake(6 + k)));
    }
    const beat = sin(r.phase * 2 * Math.PI) * r.power * 0.17;
    for (let k = 0; k < 2; k++) { place(f, k ? -0.385 : 0.385, -0.535, -0.43); lift(f, k ? 0.07 : -0.07); pitch(f, grips[k].to(-0.1 + beat + (k ? -0.2 : 0.2) * r.x + 0.13 * r.y + 0.45 * r.fold, dt)); put(GRIP + k, f); }
    // The sight rises when there is something to aim at, and lies down on the beak again a while after.
    calm = r.lock > 0 ? 0 : calm + dt;
    const lock = shut.to(r.lock, dt), a = up.to(calm < 1.6 ? 0 : 1, dt);
    pitch(place(f, FOOT[0], FOOT[1], FOOT[2]), -1.78 * a + 0.3 * shake(8)); put(SIGHT, f);
    const pulse = r.lock >= 1 ? 0.0003 * sin(r.t * 19) : 0;
    for (let k = 0; k < CLAWS; k++) {
      const q = (k + 0.5) / CLAWS * Math.PI * 2;
      clock(g, on(h, f, sin(q) * RING, TALL + cos(q) * RING), q - 0.92 * (1 - lock));
      put(CLAW + k, g);
      put(EMBER + k, walk(g, 0, 0, -0.0006 + 0.0021 * Math.min(1, Math.max(0, lock)) + pulse));
    }
    const d = wire.step(r.pull, dt); put(WIRE, hang(f, nail[0], nail[1], nail[2], d));
    put(SKULL, hang(f, nail[0] + d.x * 0.061, nail[1] + d.y * 0.061, nail[2] + d.z * 0.061, skull.step(d, dt)));
  };
}

export const SHRIKE_CABIN: CabinPlan = {
  at: AT, look: -0.095, apart: APART, joints: JOINTS,
  sheet: { ground: "#26211d", form: "rgb(128,112,200)", draw, tones: { steel: ["#26221f", "rgb(128,112,205)"], bronze: ["#474039", "rgb(128,118,215)"], leather: "#2b1a15", canvas: "#8e2416", horn: "#d6c7a6", rod: "#a58c70", enamel: "#c22c14", dark: ["#14110f", "rgb(128,170,20)"] } },
  build, mechanism,
  boxes: [
    [[-0.36, -0.5, -0.74], [0.36, -0.18, -0.61]], // the block
    [[-0.5, 0.36, -0.6], [0.5, 0.6, 0.5]], [[-0.5, 0.27, -0.85], [0.5, 0.6, -0.62]], // the crown and the brow
    [[0.52, -0.9, -0.5], [0.7, -0.08, 0.5]], [[-0.7, -0.9, -0.5], [-0.52, -0.08, 0.5]], [[-0.6, -1.0, -0.9], [0.6, -0.8, 0.5]], // cheeks and floor
    [[-0.25, -0.9, -0.1], [0.25, 0.1, 0.3]], // the pilot
  ],
  panes: [],
  glasses: (Object.keys(DIALS) as Name[]).map((n) => ({ at: SPOTS[n], r: DIALS[n].r })),
  glow: [1, 0.5, 0.2], bright: 0.7,
};
