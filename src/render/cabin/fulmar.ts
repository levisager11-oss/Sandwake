// The Fulmar's cabin is an open boat: white planks on ribs of cedar that run together at the stem, a hoop with the spray hood
// rolled up under it, and for levers two looms in their rowlocks. What one reads the sea has given: the valves of a scallop
// tell speed and height, a bow of whalebone is drawn up as the wings tire, a painted drum shows the weather to come, and
// above it all a carved bird turns its bill to the haven.
import { SHEET_SIZE, type Cells } from "../craft/cells";
import { aim, back, copy, frame, lift, place, type Frame } from "../craft/frame";
import { RAMS } from "../craft/fulmar/wings";
import { CAST, type Solid } from "../craft/solid";
import { draw, FACE, kmh, metres, OWN, SHELL, SHOWN, weather } from "./fulmar-faces";
import { hanging, swing, type CabinPlan, type Put, type Readings } from "./kit";
import { rope, sheet, timber } from "./lammer-tools";
import { bearings, clock, facing, hang, label, on, round, smooth, stern, strut, tube, whip, type Point, type Rect } from "./parts";

/** The eye in the aircraft's space, behind the shoulders and over the rail; and how far out the wings stand. */
const AT: Point = [0, 0.42, 1.9], APART = 0.8;
const J = { speed: 1, high: 2, drum: 3, bow: 4, cord: 6, bird: 8, loom: 9, line: 11, float: 13 } as const, JOINTS = 14;
const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const other = (way: number, p: Point): Point => [p[0] * way, p[1], p[2]];
const ZERO = place(frame(), 0, 0, 0), h = frame();
const local = (f: Frame, x: number, y: number, z = 0): Point => { on(h, f, x, y, z); return [h[9], h[10], h[11]]; };

// --- The boat, right side ---------------------------------------------------------------------------
const RAIL = smooth([[0.004, -0.6, -2.32], [0.09, -0.585, -2.12], [0.24, -0.545, -1.75], [0.4, -0.5, -1.3], [0.53, -0.45, -0.8], [0.6, -0.41, -0.3], [0.62, -0.395, 0.2], [0.6, -0.39, 0.6]], 5);
const KEEL = smooth([[0, -0.9, -2.1], [0, -0.99, -1.9], [0, -1.05, -1.6], [0, -1.09, -1.2], [0, -1.11, -0.75], [0, -1.12, -0.3], [0, -1.12, 0.2], [0, -1.12, 0.6]], 5);
const along = (line: readonly Point[], t: number): Point => { const x = Math.min(0.9999, Math.max(0, t)) * (line.length - 1), k = Math.floor(x); return mix(line[k], line[k + 1], x - k); };
/** Where on the rail it is so far from the eye (z). */
const railAt = (z: number): Point => { let t = 0; while (t < 1 && along(RAIL, t)[2] < z) t += 0.004; return along(RAIL, t); };
/** A place on the planks: `t` from the stem to the rear, `w` from the rail (0) down to the keel (1), `off` metres into the boat. */
function plank(t: number, w: number, off = 0): Point {
  const a = along(RAIL, t), b = along(KEEL, t), f = w * Math.PI / 2, c = Math.cos(f), s = Math.sin(f);
  return [Math.max(0, a[0] * c ** 0.62 - off * c), a[1] + (b[1] - a[1]) * s ** 1.15 + off * s, a[2] + (b[2] - a[2]) * w];
}
const HOOP = smooth([[0.44, -0.49, -1.22], [0.525, -0.2, -1.19], [0.555, 0.08, -1.16], [0.505, 0.32, -1.14], [0.3, 0.465, -1.12], [0, 0.515, -1.12]], 5);

// --- What can be read -------------------------------------------------------------------------------
/** The hinge of a valve, its plane turned to the eye. */
const HINGE = [-1, 1].map((way) => on(frame(), facing(frame(), [way * 0.232, -0.42, -0.78]), 0, -0.082));
const DRUM = facing(frame(), [0, -0.468, -0.84]), TURNS = 0.07, WIDE = 0.15;
/** The bow: where its middle lies when it is slack, half its span, and how high it is drawn at most. The bands stand behind it. */
const BOW: Point = [0, -0.43, -1.04], HALF = 0.3, SLACK = 0.022, DRAWN = 0.15;
const BIRD: Point = [0, -0.232, -1.085];
/** Where a loom turns, and its two ends, seen from there; and the place on the bearing its line runs to. */
const LOCK: Point = [0.555, -0.392, -0.74], GRIP: Point = [-0.262, 0.052, 0.2], TIP: Point = [0.62, -0.12, -0.47], EYE: Point = [1.24, -0.3, -1.5];
const HOOK: Point = [0.528, 0.24, -1.15];

function* build(s: Solid, c: Cells): Generator<void> {
  s.home(); s.bone = 0; s.shade = 1;
  for (const way of [1, -1]) { hull(s, way); yield; }
  timbers(s, c); rear(s, c);
  yield;
  rig(s, c);
  yield;
  if (s.detail !== CAST) { for (let k = 0; k < 2; k++) { shell(s, c, k); yield; } weatherDrum(s, c); yield; }
  bowAndBird(s, c);
  yield;
  looms(s, c);
  yield;
  if (s.detail !== CAST) belongings(s, c);
  s.bone = 0;
  if (s.detail === CAST) { s.cell = c.dark; tube(s, [[0, -0.75, -0.9], [0, -0.7, -1.8], [0, -0.62, -2.9]], (t) => 0.4 - 0.33 * t, 8); tube(s, [[0, -0.6, 0.2], [0, -0.5, 1.4], [0, -0.35, 2.9]], (t) => 0.45 - 0.33 * t, 8); }
}

/** The transom behind the seat, and the short deck that runs from it to the tail. */
function rear(s: Solid, c: Cells): void {
  stern(s, { edge: [0, 0.18, 0.36, 0.56, 0.78, 1].map((w): Point => { const p = plank(1, w, -0.006); return [p[0], p[1], p[2] - 0.06]; }), deep: 0.36, to: [-0.52, 1.12, 0.2], wall: OWN.lead, rim: OWN.cedar, deck: OWN.lead, r: 0.027 });
  // (Where the rail of the side ends and that of the transom begins a band of copper holds both.)
  s.cell = c.bronze; if (s.detail !== CAST) { const [x, h0, z] = along(RAIL, 1); for (const way of [1, -1]) s.place(place(frame(), way * x, h0, z)).block(0.076, 0.046, 0.030, 0.004); }
}

/** Six planks a side, each with its upper edge inside the one above it. */
function hull(s: Solid, way: number): void {
  const n = 6, long = 20;
  if (s.detail === CAST) return;
  s.cell = OWN.lead;
  for (let k = 0; k < n; k++) {
    const rows = [0, 0.03, 0.5, 1];
    s.shade = 0.96 + 0.04 * Math.sin(k * 4.7 + way);
    // (Two lengths, with a butt between them that is nowhere above another.)
    const cut = 0.38 + 0.2 * ((k * 0.618 + (way > 0 ? 0 : 0.35)) % 1);
    for (const [from, to] of [[0.012, cut], [cut, 1]] as const) {
      const many = Math.max(3, Math.round(long * (to - from)));
      sheet(s, Array.from({ length: many + 1 }, (_, j) => rows.map((r, i): Point => other(way, plank(from + (to - from) * j / many, (k + r) / n, i === 0 ? -0.004 : 0.016 * (1 - r) + 0.001)))), 2.7 * (to - from), 0.2, (i) => i === 0 ? 0.7 : i === 3 ? 0.72 : 1);
    }
  }
  s.shade = 1;
}

/** Ribs, rail, keelson, the knee at the stem, and the thwart that carries what one reads. */
function timbers(s: Solid, c: Cells): void {
  const { detail } = s;
  for (const way of [1, -1]) {
    s.cell = OWN.cedar;
    timber(s, RAIL.filter((_, i) => i % 2 === 0 || i > 28).map((p) => other(way, p)), 0.034, 0.062, [0, 1, 0]);
    timber(s, RAIL.filter((_, i) => i % 3 === 0).map((p) => other(way, [Math.max(0, p[0] - 0.02), p[1] - 0.055, p[2]])), 0.03, 0.02, [0, 1, 0]);
    if (detail === CAST) continue;
    for (const t of [0.16, 0.25, 0.34, 0.43, 0.52, 0.61, 0.72, 0.84]) timber(s, [0.05, 0.24, 0.42, 0.6, 0.78, 1].map((w) => other(way, plank(t, w, 0.026))), 0.02, 0.034, [-way * 0.75, 0.66, 0], 0.003);
    // Copper rivets where rib and rail meet.
    s.cell = c.bronze;
    for (const t of [0.16, 0.25, 0.34, 0.43, 0.52, 0.61, 0.72]) { const p = along(RAIL, t); round(s, upwards(other(way, [p[0], p[1] + 0.017, p[2]])), [{ x: -0.001, r: 0.0075 }, { x: 0.0025, r: 0.0055 }], 9); }
  }
  s.cell = OWN.cedar;
  timber(s, [[0, -0.885, -2.12], [0, -0.7, -2.27], [0, -0.545, -2.36]], 0.05, 0.06, [0, 0, 1]);
  if (detail === CAST) return;
  timber(s, KEEL.filter((_, i) => i % 5 === 0).map((p): Point => [0, p[1] + 0.045, p[2]]), 0.05, 0.09, [0, 1, 0]);
  s.place(place(frame(), 0, 0, 0)).plate([[0, -2.3], [0.085, -2.1], [0.17, -1.9], [0.12, -1.93], [0.03, -2.02], [0, -2.03], [-0.03, -2.02], [-0.12, -1.93], [-0.17, -1.9], [-0.085, -2.1]], 0.04, 0.005, -0.572);
  const wide = railAt(-0.9)[0] - 0.02;
  s.cell = OWN.lead; s.place(place(frame(), 0, -0.575, -0.9)).block(2 * wide, 0.036, 0.25, 0.006); s.cell = OWN.cedar;
  for (const way of [1, -1]) timber(s, [[way * (wide - 0.01), -0.47, -0.9], [way * (wide - 0.05), -0.52, -0.9], [way * (wide - 0.15), -0.552, -0.9]], 0.032, 0.05, [-way * 0.6, 0.8, 0]);
  // A mast step for the bird: a post that stands on the keelson.
  timber(s, [[0, -1.02, -1.105], [0, -0.262, -1.105]], 0.03, 0.074, [0, 0, 1], 0.006);
}
/** Stands upright: its z axis points up, for whatever is let into a rail from above. */
function upwards(p: Point): Frame { const f = place(frame(), ...p); f[3] = 0; f[4] = 0; f[5] = -1; f[6] = 0; f[7] = 1; f[8] = 0; return f; }

/** The hoop, the hood under it, and what holds the wings. */
function rig(s: Solid, c: Cells): void {
  const arc = [...HOOP, ...HOOP.slice(0, -1).reverse().map((p) => other(-1, p))];
  s.cell = c.horn; tube(s, arc, 0.0115, 8, 0.7);
  for (const way of [1, -1]) {
    s.cell = c.canvas; if (s.detail !== CAST) for (const k of [1, 11]) whip(s, other(way, mix(HOOP[k], HOOP[k - 1], 0.3)), other(way, mix(HOOP[k], HOOP[k + 1], 0.3)), 0.0155, 6);
    s.cell = c.horn;
    bearings(s, c, [way * (0.56 + APART), 0.16 - AT[1], -AT[2]], 0.82, 0.44, [[0.548, 0.02, -1.165], [railAt(-1.02)[0], railAt(-1.02)[1], -1.02]]);
    s.cell = c.bronze;
    RAMS.slice(0, 2).forEach(({ from: [a, b, d] }, i) => { const foot: Point = [way * (a + APART), b - AT[1], d - AT[2]]; for (const p of i ? [HOOP[12], HOOP[16]] : [railAt(-1.3), railAt(-0.95)]) strut(s, other(way, p), foot, 0.0075, 7); });
  }
  if (s.detail === CAST) return;
  // The spray hood, rolled up and tied with five ends of line.
  const roll = smooth([[0.47, 0.335, -1.11], [0.3, 0.424, -1.085], [0.12, 0.462, -1.075], [-0.12, 0.462, -1.075], [-0.3, 0.424, -1.085], [-0.47, 0.335, -1.11]], 5);
  s.cell = OWN.canvas; tube(s, roll, (t) => 0.036 + 0.005 * Math.sin(t * 27) - 0.016 * Math.abs(2 * t - 1) ** 6, 11, 0.9);
  for (const t of [0.06, 0.27, 0.5, 0.73, 0.94]) {
    const p = along(roll, t), q = along(roll, t + 0.02), a = 0.043, d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, up: Point = [-(q[1] - p[1]) / d, (q[0] - p[0]) / d, 0], sign = up[1] < 0 ? -1 : 1;
    rope(s, Array.from({ length: 9 }, (_, i): Point => { const w = i / 8 * 2 * Math.PI, u = Math.cos(w) * a * sign, v = Math.sin(w) * a; return [p[0] + up[0] * u, p[1] + up[1] * u + (Math.cos(w) > 0 ? 0.012 : 0), p[2] + v]; }), 0.0042, 5, OWN.rope);
    rope(s, smooth([[p[0], p[1] - a, p[2] + 0.012], [p[0] + 0.012, p[1] - a - 0.03, p[2] + 0.02], [p[0] + 0.006, p[1] - a - 0.062, p[2] + 0.016]], 3), 0.0034, 5, OWN.rope);
  }
}

/** A valve of a scallop: a fan of ribs, hollow side down, with its two ears; and the hand that turns in its hinge. */
function shell(s: Solid, c: Cells, k: number): void {
  const q: Rect = k ? FACE.high : FACE.speed, f = HINGE[k], { open, r: R, ribs } = SHELL, nu = ribs * 4, nv = 7, tall = SHOWN.high - SHOWN.low;
  const at = (i: number, j: number): [number, number, number] => {
    const u = i / nu * 2 - 1, v = 0.05 + 0.95 * j / nv, wave = Math.cos(i / nu * ribs * 2 * Math.PI), a = u * open;
    // Round like a cup, highest a third of the way out; the ribs grow towards the rim, which follows them.
    const r = R * v * (1 + (0.014 * wave - 0.075 * u ** 4) * v), high = 0.03 * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.1)) * (1 - 0.5 * u * u) + 0.0023 * wave * v;
    return [Math.sin(a) * r, Math.cos(a) * r, high];
  };
  s.bone = 0; s.glow = 0.46; s.place(f);
  s.sheet(nu, nv, (i, j, out) => { const p = at(i, j); out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; },
    (i, j) => { const [x, y] = at(i, j); return [(q.x + q.w * (0.5 + 0.5 * x / (R * SHOWN.side))) / SHEET_SIZE, (q.y + q.h * (SHOWN.high - y / R) / tall) / SHEET_SIZE]; }, false,
    (i, j) => 0.9 + 0.1 * Math.cos(i / nu * ribs * 2 * Math.PI) - (j === 0 ? 0.3 : 0), (_, j) => j === nv ? 0.25 : 0);
  s.glow = 0; s.cell = OWN.nacre;
  // Its edge, a finger's nail thick.
  s.sheet(nu, 1, (i, j, out) => { const p = at(i, nv); out[0] = p[0]; out[1] = p[1] + (j ? -0.002 : 0); out[2] = p[2] - (j ? 0.005 : 0); }, s.spread(nu, 1, 0.3, 0.01));
  // Its two ears are ribbed as well, and brown with age.
  for (const way of [1, -1]) s.sheet(6, 2, (i, j, out) => { const u = i / 6, v = j / 2; out[0] = way * (0.004 + 0.036 * u); out[1] = -0.01 + v * (0.03 + 0.004 * u) - 0.004 * u; out[2] = 0.008 - 0.006 * u + 0.0014 * Math.cos(i * Math.PI); },
    (i, j) => [(q.x + q.w * (0.5 + way * 0.02 * i / 6)) / SHEET_SIZE, (q.y + q.h * (SHOWN.high - 0.05 - 0.08 * j) / tall) / SHEET_SIZE], way < 0, () => 0.85);
  // It is held by two copper claws on a foot let into the thwart.
  s.cell = c.bronze;
  for (const a of [-0.62, 0.62]) tube(s, smooth([local(f, Math.sin(a) * 0.03, -0.03, -0.012), local(f, Math.sin(a) * 0.09, 0.05, -0.006), local(f, Math.sin(a) * R * 1.0, Math.cos(a) * R * 1.02, 0.002), local(f, Math.sin(a) * R * 0.94, Math.cos(a) * R * 0.96, 0.02)], 4), (t) => 0.0042 - 0.0014 * t, 6);
  const [x, y, z] = local(f, 0, -0.02, -0.012); strut(s, [x, y, z], [x, -0.56, z - 0.02], 0.011, 10); round(s, upwards([x, -0.557, z - 0.02]), [{ x: 0, r: 0.034 }, { x: 0.004, r: 0.034 }, { x: 0.012, r: 0.016 }], 18);
  round(s, on(frame(), f, 0, 0, 0.02), [{ x: -0.02, r: 0.017 }, { x: 0.008, r: 0.017 }, { x: 0.011, r: 0.013 }, { x: 0.012, r: 0.006 }, { x: 0.019, r: 0.006 }], 18);
  // A quill for a hand: dark and slender, bent a little over the ribs.
  s.bone = k ? J.high : J.speed; s.cell = OWN.ink;
  const p = [[0, -0.03, 0.036], [0, 0.03, 0.041], [0, 0.085, 0.043], [0, 0.146, 0.026]] as const;
  tube(s, smooth(p, 3), (t) => t < 0.12 ? 0.0052 : 0.0043 - 0.0031 * t, 6);
  s.cell = OWN.red; round(s, place(frame(), 0, 0, 0.038), [{ x: 0, r: 0.0085 }, { x: 0.008, r: 0.0085 }, { x: 0.011, r: 0.005 }], 14);
  s.bone = 0;
}

/** The painted drum in its case: one sees as much of it as a hand is wide. */
function weatherDrum(s: Solid, c: Cells): void {
  const q = FACE.drum, n = 44, x = WIDE / 2;
  s.bone = J.drum; s.glow = 0.5; s.place(ZERO);
  const rows = Array.from({ length: n + 1 }, (_, i) => { const a = -i / n * 2 * Math.PI, y = Math.sin(a), z = Math.cos(a); return [-1, 1].map((w) => s.point(w * x, y * TURNS, z * TURNS, 0, y, z, (q.x + q.w * (w > 0 ? 1 : 0)) / SHEET_SIZE, (q.y + q.h * i / n) / SHEET_SIZE)); });
  for (let i = 0; i < n; i++) s.quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]);
  s.glow = 0; s.bone = 0; s.cell = OWN.cedar;
  // The case: four boards round the window, and cheeks of copper with the ends of its axle.
  const f = on(frame(), DRUM, 0, 0, TURNS + 0.006), high = 0.05;
  for (const w of [1, -1]) {
    timber(s, [local(f, -x - 0.018, w * (high + 0.013)), local(f, x + 0.018, w * (high + 0.013))], 0.026, 0.02, [f[3], f[4], f[5]], 0.004);
    timber(s, [local(f, w * (x + 0.012), -high - 0.026), local(f, w * (x + 0.012), high + 0.026)], 0.024, 0.024, [f[0], f[1], f[2]], 0.004);
    timber(s, [local(f, -x - 0.018, w * (high + 0.026), -0.03), local(f, x + 0.018, w * (high + 0.026), -0.03)], 0.012, 0.09, [f[3], f[4], f[5]], 0.003);
    s.cell = c.bronze; const side = on(frame(), DRUM, w * (x + 0.024), 0); aim(h, side[9], side[10], side[11], side[9] + w * f[0], side[10] + w * f[1], side[11] + w * f[2], 0, 1, 0); s.place(h).turned([{ x: 0, r: 0.05 }, { x: 0.004, r: 0.05 }, { x: 0.007, r: 0.044 }, { x: 0.008, r: 0.016 }, { x: 0.02, r: 0.014 }, { x: 0.023, r: 0.009 }], 20); s.cell = OWN.cedar;
    for (const v of [1, -1]) { s.cell = c.steel; round(s, on(frame(), f, w * (x + 0.012), v * (high + 0.014), 0.011), [{ x: 0, r: 0.0052 }, { x: 0.002, r: 0.0036 }], 9); s.cell = OWN.cedar; }
  }
  // A red thread across the window: there one reads.
  s.cell = OWN.red; s.glow = 0.6; strut(s, local(f, -x, 0, 0.004), local(f, x, 0, 0.004), 0.0011, 5); s.glow = 0;
}

/** Whalebone, bent by two cords that come from the wings; behind it the bands, and on the post the bird. */
function bowAndBird(s: Solid, c: Cells): void {
  const still = ZERO;
  if (s.detail !== CAST) {
    s.bone = J.bow; s.cell = OWN.black;
    s.bend = (x) => ({ bone: J.bow, next: Math.max(0, 1 - (x / HALF) ** 2) });
    s.place(still).turned(Array.from({ length: 25 }, (_, i) => { const u = i / 12 - 1; return { x: u * HALF, r: 0.0062 - 0.0028 * u * u, q: 0.013 - 0.006 * u * u }; }), 8);
    s.bend = null;
    s.cell = c.canvas; for (const w of [1, -1]) whip(s, [w * (HALF - 0.018), 0, 0], [w * (HALF + 0.004), 0, 0], 0.0072, 7);
    // Its crown wears a ring of horn with a nib that runs along the bands.
    s.bone = J.bow + 1; s.cell = OWN.pale; s.glow = 0.8;
    s.place(still).turned([{ x: -0.012, r: 0.008, q: 0.015 }, { x: -0.01, r: 0.0098, q: 0.0165 }, { x: 0.01, r: 0.0098, q: 0.0165 }, { x: 0.012, r: 0.008, q: 0.015 }], 10);
    s.glow = 0;
    for (let k = 0; k < 2; k++) { s.bone = J.cord + k; rope(s, [[0, 0, 0], [0.5, 0, 0], [1, 0, 0]], 0.0034, 5, OWN.rope); }
    s.bone = 0; s.cell = c.bronze;
    // Blocks at the rail, through which the cords come in.
    for (const w of [1, -1]) { const p = CORD(w); round(s, place(frame(), p[0], p[1], p[2]), [{ x: -0.01, r: 0.012 }, { x: -0.006, r: 0.019 }, { x: 0.006, r: 0.019 }, { x: 0.01, r: 0.012 }], 14); strut(s, p, [p[0] + w * 0.03, p[1] - 0.05, p[2]], 0.005, 6); }
    s.glow = 0.45; label(s, facing(frame(), [0, BOW[1] + (SLACK + DRAWN) / 2, BOW[2] - 0.022]), FACE.bands, 0.062, DRAWN - SLACK + 0.012, 0.002); s.glow = 0;
  }
  s.cell = c.bronze; strut(s, [0, -0.27, -1.1], [0, BIRD[1] + 0.004, BIRD[2]], 0.0042, 8); s.cell = OWN.cedar; s.place(place(frame(), 0, -0.263, -1.105)).block(0.088, 0.01, 0.046, 0.003); s.cell = c.bronze; round(s, upwards([0, -0.258, -1.1]), [{ x: 0, r: 0.022 }, { x: 0.004, r: 0.022 }, { x: 0.01, r: 0.008 }], 14);
  // Carved from driftwood on some long night: white, grey-winged, the bill of horn.
  s.bone = J.bird; s.glow = 0.34;
  s.cell = OWN.white; aim(h, 0, 0.012, 0.075, 0, 0.012, -1, 0, 1, 0);
  s.place(h).turned([{ x: -0.004, r: 0.002, q: 0.006 }, { x: 0.02, r: 0.007, q: 0.011 }, { x: 0.05, r: 0.0145, q: 0.0155 }, { x: 0.08, r: 0.0165, q: 0.0165, y: 0.001 }, { x: 0.106, r: 0.013, q: 0.0125, y: 0.004 }, { x: 0.122, r: 0.0105, q: 0.01, y: 0.007 }, { x: 0.136, r: 0.0108, q: 0.0098, y: 0.008 }, { x: 0.147, r: 0.006, q: 0.0055, y: 0.0065 }], 12);
  s.cell = OWN.horn; s.place(h).turned([{ x: 0.145, r: 0.0052, q: 0.0045, y: 0.006 }, { x: 0.16, r: 0.0038, q: 0.0032, y: 0.004 }, { x: 0.168, r: 0.0008, y: 0 }], 8);
  for (const way of [1, -1]) {
    const wing = lift(place(frame(), way * 0.01, 0.019, -0.012), way * 0.13), outline = (pts: readonly (readonly [number, number])[]): (readonly [number, number])[] => way > 0 ? [...pts] : pts.map(([x, z]) => [-x, z] as const).reverse();
    s.cell = OWN.grey; s.place(wing).plate(outline([[0, -0.012], [0.06, -0.02], [0.092, -0.012], [0.088, 0.008], [0.05, 0.017], [0, 0.022]]), 0.005, 0.0018);
    s.cell = OWN.black; s.place(wing).plate(outline([[0.09, -0.013], [0.118, 0], [0.138, 0.016], [0.112, 0.0135], [0.086, 0.0085]]), 0.0042, 0.0014);
  }
  s.cell = OWN.grey; s.place(place(frame(), 0, 0.012, 0.07)).plate([[0.008, -0.012], [0.015, 0.018], [0, 0.023], [-0.015, 0.018], [-0.008, -0.012]], 0.004, 0.001);
  s.glow = 0; s.bone = 0;
}
/** Where a cord of the bow comes in at the side. */
const CORD = (way: number): Point => [way * 0.42, -0.455, -1.09];

/** Two looms of ash in copper crutches: what one steers with. Their far ends pull at the wings. */
function looms(s: Solid, c: Cells): void {
  for (let k = 0; k < 2; k++) {
    const way = k ? -1 : 1, grip = other(way, GRIP), tip = other(way, TIP), m = (t: number): Point => t < 0 ? mix([0, 0, 0], grip, -t) : mix([0, 0, 0], tip, t);
    s.bone = 0; s.cell = c.bronze;
    const lock = other(way, LOCK), dir = Math.atan2(grip[0], grip[2]);
    tube(s, Array.from({ length: 11 }, (_, i): Point => { const a = (i / 10 - 0.5) * 3.7 - Math.PI / 2, u = Math.cos(a) * 0.036; return [lock[0] + u * Math.cos(dir), lock[1] + Math.sin(a) * 0.036, lock[2] - u * Math.sin(dir)]; }), 0.0062, 7);
    strut(s, [lock[0], lock[1] - 0.034, lock[2]], [lock[0], lock[1] - 0.1, lock[2]], 0.0095, 9);
    s.bone = J.loom + k;
    s.cell = OWN.lead; tube(s, [m(-0.62), m(-0.3), m(0), m(0.4), m(1)], (t) => [0.0185, 0.021, 0.0215, 0.02, 0.0165][Math.round(t * 4)], 11, 0.9);
    s.cell = OWN.cedar; tube(s, [m(-1), m(-0.97), m(-0.8), m(-0.64), m(-0.62)], (t) => [0.0125, 0.0175, 0.0165, 0.0178, 0.0125][Math.round(t * 4)], 11, 0.4);
    s.cell = c.leather; tube(s, [m(-0.16), m(-0.13), m(0), m(0.055), m(0.065)], (t) => [0.0215, 0.0262, 0.027, 0.0262, 0.0215][Math.round(t * 4)], 11, 0.2);
    s.cell = c.canvas; whip(s, m(-0.6), m(-0.5), 0.022, 6);
    s.cell = c.bronze; strut(s, m(0.96), m(1.02), 0.02, 9);
    s.bone = J.line + k; rope(s, [[0, 0, 0], [0.5, 0, 0], [1, 0, 0]], 0.007, 6, OWN.rope);
    s.bone = 0;
  }
}

/** What lies about in a boat: an oilskin over the rail, a coil on its pin, a scoop to bail with, and a float of green glass. */
function belongings(s: Solid, c: Cells): void {
  s.cell = OWN.oilskin;
  // Over the left rail, half outside, still in the folds of the last rain.
  sheet(s, Array.from({ length: 17 }, (_, j) => Array.from({ length: 12 }, (_, i): Point => {
    const t = 0.305 + 0.155 * j / 16, p = along(RAIL, t), u = i / 11, fold = 0.012 * Math.sin(j * 1.25 + 2.2 * u) * Math.min(1, 3 * u), hem = 0.018 * Math.sin(j * 0.7 + 1);
    const over = u < 0.18 ? u / 0.18 : 1, down = Math.max(0, u - 0.18) / 0.82 * (0.19 + hem);
    const x = p[0] + 0.04 - 0.085 * over - down * 0.16 - fold, y = p[1] + 0.021 + 0.008 * Math.sin(over * Math.PI) - down + 0.004 * Math.sin(j * 1.25);
    return [-x, y, p[2]];
  })), 0.45, 0.3, (i, j) => 0.82 + 0.18 * Math.sin(j * 1.25 + 0.2 * i));
  // Right: a belaying pin through the rail with its coil.
  const p = railAt(-1.12), x = p[0] - 0.035;
  s.cell = c.horn; s.place(aimed([p[0], p[1] - 0.09, p[2]], [p[0], p[1] + 1, p[2]])).turned([{ x: 0, r: 0.006 }, { x: 0.07, r: 0.0085 }, { x: 0.105, r: 0.0085 }, { x: 0.112, r: 0.015 }, { x: 0.13, r: 0.0165 }, { x: 0.165, r: 0.013 }, { x: 0.18, r: 0.016 }, { x: 0.19, r: 0.008 }], 11);
  for (let k = 0; k < 4; k++) rope(s, Array.from({ length: 16 }, (_, i): Point => { const a = i / 15 * 2 * Math.PI, w = 0.052 + 0.007 * k + 0.004 * Math.sin(k * 5), l = 0.1 + 0.01 * ((k * 3) % 5); return [x - 0.007 * k + 0.012 * Math.cos(a), p[1] - 0.045 - l + Math.cos(a) * l, p[2] + 0.004 * k + Math.sin(a) * w * (1 - 0.35 * Math.cos(a))]; }), 0.0066, 5, OWN.rope);
  rope(s, smooth([[x + 0.03, p[1] + 0.03, p[2] - 0.02], [x - 0.035, p[1] - 0.05, p[2] + 0.012], [x - 0.034, p[1] - 0.09, p[2] - 0.02], [x + 0.03, p[1] + 0.03, p[2] + 0.02]], 4), 0.0062, 6, OWN.rope);
  // The scoop, stuck between two ribs by its handle.
  const q = plank(0.56, 0.62, 0.05);
  s.cell = OWN.cedar; s.place(aimed([q[0] - 0.02, q[1] + 0.02, q[2] - 0.1], [q[0] - 0.08, q[1] + 0.12, q[2] + 0.5])).turned([{ x: 0, r: 0.05, q: 0.06 }, { x: 0.09, r: 0.046, q: 0.052 }, { x: 0.1, r: 0.012 }, { x: 0.2, r: 0.0125 }, { x: 0.205, r: 0.008 }], 12);
  // Green glass in a net, tied to the hoop.
  s.bone = J.float; const y0 = -0.155, R = 0.052;
  s.cell = OWN.green; s.place(aimed([0, y0 - R, 0], [0, 1, 0])).turned(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * Math.PI; return { x: R - Math.cos(a) * R, r: Math.max(0.0004, Math.sin(a) * R) }; }), 22, false);
  const net = (i: number, k: number): Point => { const a = (i + k * 0.5) / 8 * 2 * Math.PI, b = 0.16 + (Math.PI - 0.3) * k / 6; return [Math.sin(a) * Math.sin(b) * R * 1.06, y0 + Math.cos(b) * R * 1.06, Math.cos(a) * Math.sin(b) * R * 1.06]; };
  s.cell = c.canvas;
  for (let k = 0; k < 6; k++) for (let i = 0; i < 8; i++) for (const to of [i, i - 1]) tube(s, [net(i, k), net(to, k + 1)], 0.0024, 4);
  rope(s, [[0, 0.01, 0], [0, y0 / 2, 0], [0, y0 + R, 0]], 0.0042, 5, OWN.rope); whip(s, [0, y0 + R - 0.002, 0], [0, y0 + R + 0.022, 0], 0.008, 6);
  s.bone = 0; whip(s, mix(HOOK, HOOP[15], 0.06), mix(HOOK, HOOP[13], 0.2), 0.0155, 6);
}
const aimed = (a: Point, b: Point): Frame => { const f = frame(); aim(f, a[0], a[1], a[2], b[0], b[1], b[2], 0, 0, 1); return f; };

function mechanism(): (r: Readings, put: Put, dt: number) => void {
  const f = frame(), g = frame(), speed = swing(7, 0.6), high = swing(6, 0.75), drum = swing(2.6, 0.95), bow = swing(8, 0.45), bird = swing(5, 0.28), float = hanging(6.4, 0.09), pulls = [swing(11, 0.7), swing(11, 0.7)], draws = swing(5, 0.8);
  let bearing = 0, last = 0;
  /** A line one metre long, drawn from one place to another. */
  const taut = (joint: number, put: Put, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void => { const d = aim(f, ax, ay, az, bx, by, bz, 0, 1, 0.1); f[0] *= d; f[1] *= d; f[2] *= d; put(joint, f); };
  return (r, put, dt) => {
    const shiver = (n: number): number => Math.sin(r.t * (27 + 5 * n) + n * 2.1) * Math.sin(r.t * (13 + 3 * n) + n), shake = 0.012 * r.tremble;
    put(J.speed, clock(f, HINGE[0], speed.to(kmh(r.speed * 3.6), dt) + shake * shiver(1)));
    put(J.high, clock(f, HINGE[1], high.to(metres(r.high), dt) + shake * shiver(2)));
    // The drum turns away upwards: whatever comes climbs into the window from below.
    const a = drum.to(weather(r.ahead), dt) + (r.ahead < 400 ? 0.012 * shiver(3) : 0), cs = Math.cos(a), sn = Math.sin(a);
    copy(f, DRUM); for (let i = 0; i < 3; i++) { f[3 + i] = DRUM[3 + i] * cs - DRUM[6 + i] * sn; f[6 + i] = DRUM[6 + i] * cs + DRUM[3 + i] * sn; } put(J.drum, f);
    // The bow: its ends come together as it rises. It hums when the wings beat, and shakes when they have seized.
    const beat = Math.sin(r.phase * 2 * Math.PI) * r.power, up = SLACK + (DRAWN - SLACK) * Math.max(0, bow.to(r.strain, dt)) + 0.002 * beat + (r.seized ? 0.006 : 0.0016 * r.strain) * shiver(4), near = 1 - 0.13 * r.strain;
    place(f, BOW[0], BOW[1], BOW[2]); f[0] = near; put(J.bow, f); f[10] += up; put(J.bow + 1, f);
    for (let k = 0; k < 2; k++) { const w = k ? -1 : 1, p = CORDS[k]; taut(J.cord + k, put, p[0], p[1], p[2], w * HALF * near, BOW[1], BOW[2]); }
    // (The shorter way round, however often one has turned.)
    bearing += Math.atan2(Math.sin(r.goal - last), Math.cos(r.goal - last)); last = r.goal;
    back(place(f, BIRD[0], BIRD[1], BIRD[2]), bird.to(bearing, dt) + 0.4 * shake * shiver(5)); put(J.bird, f);
    const home = draws.to(r.fold, dt);
    for (let k = 0; k < 2; k++) {
      const w = k ? -1 : 1, row = pulls[k].to(0.12 * beat - 0.1 * w * r.x + 0.08 * r.y, dt);
      place(g, w * LOCK[0], LOCK[1], LOCK[2]); back(g, w * (0.34 * home - 0.5 * row)); lift(g, w * (row + 0.1 * home));
      put(J.loom + k, g);
      const x = w * TIP[0];
      taut(J.line + k, put, g[9] + g[0] * x + g[3] * TIP[1] + g[6] * TIP[2], g[10] + g[1] * x + g[4] * TIP[1] + g[7] * TIP[2], g[11] + g[2] * x + g[5] * TIP[1] + g[8] * TIP[2], w * EYE[0], EYE[1], EYE[2]);
    }
    put(J.float, hang(f, HOOK[0], HOOK[1], HOOK[2], float.step(r.pull, dt)));
  };
}
const CORDS = [CORD(1), CORD(-1)];

export const FULMAR_CABIN: CabinPlan = {
  at: AT, look: -0.1, apart: APART, joints: JOINTS,
  sheet: { ground: "#8d6a48", form: "rgb(128,140,0)", draw, tones: { bronze: ["#7a6f55", "rgb(128,128,200)"], steel: ["#5c6263", "rgb(128,120,190)"], leather: "#3b2d25", horn: "#ab9572", enamel: "#e2ded2", canvas: "#b3a78c", rod: "#c4bfb0", dark: "#17191a" } },
  build, mechanism,
  boxes: [
    [[-0.5, -0.6, -1.02], [0.5, -0.56, -0.78]], [[-0.12, -0.57, -0.92], [0.12, -0.39, -0.78]], // the thwart, and the drum on it
    [[0.5, -1.15, -1.2], [0.66, -0.44, 0.6]], [[-0.66, -1.15, -1.2], [-0.5, -0.44, 0.6]], [[-0.6, -1.25, -2.2], [0.6, -1.1, 0.6]], // sides and floor
    [[-0.26, -1.1, -0.25], [0.26, -0.1, 0.3]], // the pilot
  ],
  panes: [], glasses: [],
  glow: [1, 0.68, 0.36], bright: 0.78,
};
