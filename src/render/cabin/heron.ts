// The Heron's cabin: a courier's place of work. Bronze hoops with cord round their joints, a board of polished horn under a
// roll of oxblood leather, three round dials, a glass in which sand rises as the storm comes nearer, letters under a strap.
import { frame, place, walk, type Frame } from "../craft/frame";
import type { Cells } from "../craft/cells";
import { dice, type Sheets } from "../craft/paint";
import { CAST, type Solid } from "../craft/solid";
import { age, band, blank, degrees, marks, sign, word, type Dress, type Scale } from "./faces";
import { hanging, scale, swing, type CabinPlan, type Put, type Readings } from "./kit";
import { bearings, clock, cut, dial, deepOf, facing, hand, label, on, round, screw, skin, smooth, strut, tube, whip, type Point, type Rect } from "./parts";

// --- What can be read ------------------------------------------------------------------------------
const FACE: Record<"speed" | "high" | "strain" | "way" | "storm" | "letter" | "plate", Rect> = {
  speed: { x: 0, y: 0, w: 384, h: 384 }, high: { x: 384, y: 0, w: 320, h: 320 }, strain: { x: 704, y: 0, w: 320, h: 320 },
  way: { x: 384, y: 320, w: 192, h: 192 }, storm: { x: 576, y: 320, w: 96, h: 192 }, letter: { x: 672, y: 320, w: 224, h: 144 }, plate: { x: 0, y: 384, w: 256, h: 64 },
};
/** Kilometres an hour, hundreds as numbers. */
const kmh = scale([0, degrees(-138)], [500, degrees(138)]);
/** Metres above the sand: the closer to it, the finer. */
const metres = scale([0, degrees(-140)], [10, degrees(-104)], [30, degrees(-66)], [100, degrees(-23)], [300, degrees(42)], [1000, degrees(97)], [2500, degrees(138)]);
const tired = scale([0, degrees(-112)], [1, degrees(112)]);
/** How high the sand stands in the storm glass: 0 is empty, 1 full. */
export const stormGlass = scale([0, 1], [100, 0.86], [300, 0.7], [1000, 0.46], [2500, 0.22], [5000, 0.04]);

const IVORY: Dress = { ground: "#d9c7a0", ink: "#2a1c12", form: "rgb(128,120,0)", size: 0.3, mark: 0.15, inner: 0.56 };
const EMBER = "#a93414";
function* draw(s: Sheets): Generator<void> {
  const { colour, form } = s, roll = dice(77);
  const speed: Scale = { long: [0, 100, 200, 300, 400, 500], short: [50, 150, 250, 350, 450], at: kmh, text: (v) => String(v / 100) };
  const q = FACE.speed, small = { ...IVORY, size: 0.27, inner: 0.57 };
  blank(s, q, IVORY); band(s, q, kmh(400), kmh(500), 0.9, 0.05, EMBER); marks(s, q, { ...IVORY, size: 0.32 }, speed);
  sign(colour, "wind", q.x + q.w / 2, q.y + q.h * 0.72, 46, IVORY.ink); word(s, q, "×100 km/h", -0.66, 0.115, IVORY.ink); age(s, q, roll);
  yield;
  const h = FACE.high;
  blank(s, h, IVORY); band(s, h, metres(0), metres(10), 0.9, 0.05, EMBER); marks(s, h, small, { long: [0, 10, 30, 100, 300, 1000], short: [5, 20, 50, 200, 500, 2000], at: metres, text: (v) => v === 1000 ? "1k" : String(v) });
  sign(colour, "dune", h.x + h.w / 2, h.y + h.h * 0.74, 44, IVORY.ink); word(s, h, "m", -0.74, 0.17, IVORY.ink); age(s, h, roll);
  const t = FACE.strain;
  blank(s, t, IVORY); band(s, t, tired(0.72), tired(1), 0.84, 0.17, EMBER); band(s, t, tired(0), tired(0.72), 0.9, 0.035, IVORY.ink);
  marks(s, t, { ...small, mark: 0.17 }, { long: [], short: [0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9], at: tired, text: String });
  marks(s, t, { ...small, mark: 0.2 }, { long: [0, 0.5, 1], short: [], at: tired, text: () => "" });
  sign(colour, "wing", t.x + t.w / 2, t.y + t.h * 0.75, 78, IVORY.ink); age(s, t, roll);
  yield;
  // The way: a dark round with a rose of four, and at the top the haven's gate.
  const w = FACE.way, NIGHT: Dress = { ...IVORY, ground: "#20303a", ink: "#dccba6", form: "rgb(128,110,20)" };
  blank(s, w, NIGHT);
  marks(s, w, { ...NIGHT, mark: 0.16, rim: 0.94 }, { long: [0, 90, 180, 270], short: [30, 60, 120, 150, 210, 240, 300, 330], at: degrees, text: () => "" });
  sign(colour, "gate", w.x + w.w / 2, w.y + w.h * 0.78, 34, NIGHT.ink);
  // Behind the storm glass: how many kilometres are left.
  const g = FACE.storm;
  colour.fillStyle = IVORY.ground; colour.fillRect(g.x, g.y, g.w, g.h); form.fillStyle = IVORY.form; form.fillRect(g.x, g.y, g.w, g.h);
  const at = (m: number): number => g.y + g.h * (0.93 - 0.86 * stormGlass(m));
  colour.fillStyle = EMBER; for (const x of [0, g.w - 9]) colour.fillRect(g.x + x, at(0), 9, at(300) - at(0));
  colour.fillStyle = "rgba(40,24,12,0.55)"; colour.fillRect(g.x + g.w * 0.27, g.y, g.w * 0.46, g.h);
  colour.strokeStyle = colour.fillStyle = IVORY.ink; colour.textAlign = "center"; colour.textBaseline = "middle"; colour.font = '25px "B612", sans-serif';
  for (const [m, text] of [[2500, "2"], [1000, "1"], [300, ""]] as const) for (const way of [0, 1]) { const y = at(m); colour.lineWidth = 3; colour.beginPath(); colour.moveTo(g.x + way * g.w, y); colour.lineTo(g.x + (way ? g.w - 12 : 12), y); colour.stroke(); if (text && way) colour.fillText(text, g.x + g.w - 13, y - 15); }
  // A letter, sealed; and the maker's plate.
  const l = FACE.letter;
  colour.fillStyle = "#cdb98f"; colour.fillRect(l.x, l.y, l.w, l.h); form.fillStyle = "rgb(128,215,0)"; form.fillRect(l.x, l.y, l.w, l.h);
  colour.strokeStyle = "rgba(70,44,22,0.75)"; colour.lineWidth = 1.7;
  for (let k = 0; k < 4; k++) { colour.beginPath(); let x = l.x + 26 + (k % 2) * 12; const y = l.y + 40 + k * 21; colour.moveTo(x, y); while (x < l.x + l.w * (0.62 - 0.06 * k)) { const w = 4 + roll() * 4, up = (roll() < 0.22 ? 11 : 4) * (roll() < 0.8 ? 1 : -1); if (roll() < 0.17) { x += 8; colour.moveTo(x, y); } colour.bezierCurveTo(x + w * 0.2, y - up, x + w * 0.9, y - up, x + w, y); x += w; } colour.stroke(); }
  colour.fillStyle = "#7d2416"; colour.beginPath(); colour.arc(l.x + l.w - 44, l.y + l.h - 44, 19, 0, 7); colour.fill(); form.fillStyle = "rgb(190,70,0)"; form.beginPath(); form.arc(l.x + l.w - 44, l.y + l.h - 44, 19, 0, 7); form.fill();
  const m = FACE.plate;
  colour.fillStyle = "#77603e"; colour.fillRect(m.x, m.y, m.w, m.h); form.fillStyle = "rgb(128,80,215)"; form.fillRect(m.x, m.y, m.w, m.h);
  colour.fillStyle = "#1d130b"; colour.font = '38px "Federo", serif'; colour.fillText("HERON", m.x + m.w / 2, m.y + m.h / 2 + 2); form.fillStyle = "rgb(60,190,30)"; form.font = colour.font; form.textAlign = "center"; form.textBaseline = "middle"; form.fillText("HERON", m.x + m.w / 2, m.y + m.h / 2 + 2);
}

// --- Where everything is ---------------------------------------------------------------------------
const BOARD = facing(frame(), [0, -0.278, -0.6]);
const DIALS = { speed: { u: 0, v: 0, r: 0.098 }, high: { u: -0.202, v: -0.016, r: 0.082 }, strain: { u: 0.202, v: -0.016, r: 0.082 }, way: { u: 0.333, v: -0.03, r: 0.042 } } as const;
type Name = keyof typeof DIALS;
const spot = (n: Name): Frame => on(frame(), BOARD, DIALS[n].u, DIALS[n].v, 0.004);
const SPOTS: Record<Name, Frame> = { speed: spot("speed"), high: spot("high"), strain: spot("strain"), way: spot("way") };
/** The storm glass stands left of the board. */
const GLASS = { u: -0.333, v: -0.03, r: 0.0125, high: 0.15 };
const FOOT = on(frame(), BOARD, GLASS.u, GLASS.v - GLASS.high * 0.43, 0.022);

/** The seat in the aircraft's space, and how far out the wings stand. */
const AT: Point = [0, 0.02, 1.4], APART = 0.5;

const SPEED = 1, HIGH = 2, STRAIN = 3, WAY = 4, SAND = 5, LEVER = 6, CHARM = 8, FEATHER = 9, JOINTS = 10;
const HAND: Record<number, Name> = { [SPEED]: "speed", [HIGH]: "high", [STRAIN]: "strain", [WAY]: "way" };

/** Hoops of the canopy from the front to behind the head: z, half width, height of the sill, height of the top. */
const HOOPS = [[-1.78, 0.115, -0.5, -0.4], [-1.24, 0.25, -0.42, -0.215], [-0.63, 0.41, -0.25, 0.31], [0.04, 0.46, -0.2, 0.42]] as const;
const BEND = [[1, 0], [0.97, 0.5], [0.52, 0.96], [-0.52, 0.96], [-0.97, 0.5], [-1, 0]] as const;
const corner = (h: number, k: number): Point => { const [z, w, sill, top] = HOOPS[h], [a, b] = BEND[k]; return [a * w, sill + b * (top - sill), z]; };
/** The upper edge of the board, from the right to the left. */
const ARCH: readonly (readonly [number, number])[] = Array.from({ length: 33 }, (_, i) => {
  const t = i / 16 - 1, u = -0.392 * t;
  return [u, 0.139 - 0.028 * (1 - Math.cos(Math.min(1, Math.abs(t) * 1.9) * Math.PI)) / 2 - 0.115 * Math.max(0, Math.abs(t) - 0.62) ** 2 * 6.9];
});
const inBoard = ([u, v]: readonly [number, number], z: number): Point => { const f = on(frame(), BOARD, u, v, z); return [f[9], f[10], f[11]]; };

function* build(s: Solid, c: Cells): Generator<void> {
  s.home(); s.bone = 0; s.shade = 1;
  // The cage: slim tubes, a cast knot where they meet, some of them wound with cord.
  for (let h = 0; h < HOOPS.length; h++) {
    const r = [0.008, 0.0095, 0.0135, 0.015][h];
    s.cell = c.bronze;
    for (let k = 0; k < 5; k++) tube(s, [corner(h, k), corner(h, k + 1)], r, 10);
    if (h) for (let k = 0; k < 6; k++) tube(s, [corner(h - 1, k), corner(h, k)], k === 0 || k === 5 ? 0.013 : 0.0085, 10);
    for (let k = 0; k < 6; k++) {
      const p = corner(h, k); s.cell = c.bronze;
      s.place(place(frame(), p[0], p[1] - r * 1.4, p[2])); const f = place(frame(), p[0], p[1], p[2]);
      round(s, f, [{ x: -r * 1.7, r: r * 0.9 }, { x: -r * 1.1, r: r * 1.55 }, { x: r * 1.1, r: r * 1.55 }, { x: r * 1.7, r: r * 0.9 }], 12);
      if (h === 2 && k > 0 && k < 5) { s.cell = c.canvas; const q = corner(1, k), d = 0.09; whip(s, [p[0] + (q[0] - p[0]) * 0.035, p[1] + (q[1] - p[1]) * 0.035, p[2] + (q[2] - p[2]) * 0.035], [p[0] + (q[0] - p[0]) * d, p[1] + (q[1] - p[1]) * d, p[2] + (q[2] - p[2]) * d], 0.0125, 6); }
    }
  }
  yield;
  // Leather over the sills, where one gets in and leans out; stitched below.
  for (const way of [1, -1]) {
    s.cell = c.leather;
    const line = smooth([[way * 0.405, -0.235, -0.66], [way * 0.425, -0.218, -0.45], [way * 0.45, -0.2, -0.15], [way * 0.46, -0.185, 0.2]], 5);
    tube(s, line, (t) => 0.024 + 0.003 * Math.sin(t * 40), 12, 0.6);
    s.cell = c.canvas;
    for (let k = 0; k < 18; k++) { const p = line[Math.min(line.length - 1, Math.floor(k * line.length / 18))], q = line[Math.min(line.length - 1, Math.floor(k * line.length / 18) + 1)], m = (k * line.length / 18) % 1, x = p[0] + (q[0] - p[0]) * m - way * 0.0235, y = p[1] + (q[1] - p[1]) * m - 0.004, z = p[2] + (q[2] - p[2]) * m; tube(s, [[x, y, z - 0.007], [x - way * 0.002, y, z], [x, y, z + 0.007]], 0.0016, 5); }
    // The wall below: canvas over ribs, darker and darker to the floor.
    s.cell = c.canvas;
    skin(s, Array.from({ length: 9 }, (_, j) => { const z = -0.72 + 0.14 * j, w = 0.4 + 0.05 * Math.min(1, j / 5); return Array.from({ length: 9 }, (_, i): Point => { const t = i / 8; return [way * (w + 0.035 * Math.sin(t * Math.PI) - 0.24 * t ** 4), -0.24 + 0.04 * j / 8 - 0.62 * t, z]; }); }), 1.1, 0.7, way < 0);
    s.cell = c.bronze;
    for (const j of [1.2, 4, 6.8]) { const z = -0.72 + 0.14 * j, w = 0.4 + 0.05 * Math.min(1, j / 5); tube(s, Array.from({ length: 9 }, (_, i): Point => { const t = i / 8; return [way * (w - 0.008 + 0.035 * Math.sin(t * Math.PI) - 0.24 * t ** 4), -0.24 + 0.04 * j / 8 - 0.62 * t, z]; }), 0.0085, 8); }
  }
  // The wings turn in bearings beside the cage.
  for (const way of [1, -1]) bearings(s, c, [way * (0.6 + APART), 0 - AT[1], 0 - AT[2]], 1, 0.44, [[0.4, 0.045, -0.63], [0.4, -0.235, -0.64]]);
  // Held upright, a phone shows what is below as well: boards to stand on, a wall behind the instruments, two stirrups for the feet.
  s.cell = c.horn; s.shade = 0.8;
  for (let k = 0; k < 5; k++) { const x = (k - 2) * 0.168; skin(s, [-1.12, -0.7, -0.2, 0.4].map((z) => [x - 0.082, x - 0.074, x + 0.074, x + 0.082].map((q, i): Point => [q, i % 3 ? -0.84 : -0.848, z])), 1.5, 0.16, true); }
  s.cell = c.dark; skin(s, [-1.2, 0.4].map((z) => [-0.5, 0.5].map((x): Point => [x, -0.85, z])), 1.6, 0.8, true);
  s.cell = c.leather; s.shade = 0.7;
  skin(s, Array.from({ length: 6 }, (_, j) => Array.from({ length: 9 }, (_, i): Point => { const t = j / 5, x = (i / 4 - 1) * (0.42 - 0.02 * t); return [x, -0.4 - 0.46 * t, -0.62 - 0.36 * Math.sin(t * Math.PI / 2) + 0.012 * Math.cos(i * Math.PI / 2)]; })), 0.9, 0.9);
  s.shade = 1;
  for (const way of [1, -1]) {
    s.cell = c.steel; tube(s, smooth([[way * 0.11, -0.84, -0.86], [way * 0.11, -0.74, -0.8], [way * 0.11, -0.66, -0.77]], 4), 0.008, 8);
    s.cell = c.bronze; tube(s, smooth([[way * 0.06, -0.62, -0.76], [way * 0.055, -0.67, -0.755], [way * 0.11, -0.69, -0.75], [way * 0.165, -0.67, -0.755], [way * 0.16, -0.62, -0.76]], 4), 0.0075, 8);
    s.cell = c.leather; tube(s, [[way * 0.07, -0.682, -0.752], [way * 0.11, -0.69, -0.75], [way * 0.15, -0.682, -0.752]], 0.013, 10);
  }
  // Deck and beak ahead.
  s.shade = 1; s.cell = c.leather;
  const deck = [[-0.66, 0.4, -0.3], [-1.0, 0.31, -0.37], [-1.3, 0.24, -0.415], [-1.8, 0.125, -0.475]] as const;
  skin(s, deck.map(([z, w, y]) => Array.from({ length: 9 }, (_, i): Point => { const a = (i / 8 - 0.5) * Math.PI; return [Math.sin(a) * w, y - 0.16 + 0.16 * Math.cos(a) - (Math.abs(i - 4) === 4 ? 0.25 : 0), z]; })), 1.2, 0.8, true);
  s.cell = c.enamel;
  const beak = [[-1.76, 0.12, -0.468, 0.12], [-2.1, 0.078, -0.488, 0.1], [-2.5, 0.042, -0.522, 0.075], [-2.85, 0.018, -0.572, 0.045], [-3.05, 0.003, -0.625, 0.01]] as const;
  skin(s, beak.map(([z, w, y, d]) => Array.from({ length: 11 }, (_, i): Point => { const a = (i / 10 - 0.5) * Math.PI * 1.3; return [Math.sin(a) * w, y - d + d * Math.cos(a), z]; })), 1.3, 0.3, true);
  yield;

  // The board, and the roll of leather over it that keeps the sun off the dials.
  s.cell = c.horn;
  cut(s, BOARD, [...ARCH, [-0.392, -0.17], [0.392, -0.17]], 0.012, 0.003, -0.008);
  s.cell = c.leather;
  const roll = ARCH.map((p) => inBoard([p[0], p[1] + 0.008], 0.052));
  skin(s, [0.056, 0.02, -0.03, -0.12].map((z, j) => ARCH.map((p) => inBoard([p[0], p[1] + 0.02 - 0.02 * (j === 3 ? 1 : 0)], z))), 0.8, 0.2, true);
  s.shade = 0.45; skin(s, [0.052, -0.004].map((z) => ARCH.map((p) => inBoard([p[0], p[1] - 0.004], z))), 0.8, 0.1, false); s.shade = 1;
  tube(s, roll, (t) => 0.0155 + 0.0012 * Math.sin(t * 110), 12, 0.8);
  s.cell = c.canvas;
  for (let k = 1; k < 32; k += 1) { const p = roll[k], q = roll[Math.min(32, k + 1)], d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1; const m = (e: number): Point => [p[0] + (q[0] - p[0]) / d * e, p[1] + (q[1] - p[1]) / d * e - 0.0062, p[2] + 0.0143]; tube(s, [m(-0.0055), m(0.0055)], 0.0014, 5); }
  yield;
  const rim = { rim: c.bronze, well: c.dark, screws: c.steel, glow: 0.5 };
  dial(s, SPOTS.speed, DIALS.speed.r, FACE.speed, { ...rim, wide: 0.0125, high: 0.018 });
  dial(s, SPOTS.high, DIALS.high.r, FACE.high, rim); dial(s, SPOTS.strain, DIALS.strain.r, FACE.strain, rim);
  dial(s, SPOTS.way, DIALS.way.r, FACE.way, { ...rim, wide: 0.007 });
  s.cell = c.bronze;
  if (s.detail !== CAST) { label(s, on(frame(), BOARD, 0, -0.139, 0.0002), FACE.plate, 0.085, 0.021, 0.001); }
  for (const way of [1, -1]) { s.cell = c.steel; screw(s, on(frame(), BOARD, way * 0.115, 0.093, -0.002), 0.0055, way); screw(s, on(frame(), BOARD, way * 0.112, -0.11, -0.002), 0.0055, way * 2); screw(s, on(frame(), BOARD, way * 0.3, 0.06, -0.002), 0.005, way * 3); }
  yield;
  // The storm glass: its plate, two caps, two guards, and in it the sand.
  if (s.detail !== CAST) { s.glow = 0.5; label(s, on(frame(), BOARD, GLASS.u, GLASS.v, 0.003), FACE.storm, 0.062, 0.164); s.glow = 0; }
  const above = (v: number): Point => inBoard([GLASS.u, GLASS.v + v], 0.022);
  s.cell = c.bronze;
  for (const [v, w] of [[-0.087, -1], [0.087, 1]] as const) { const a = above(v - 0.01), b = above(v + 0.01); tube(s, [a, above(v - 0.006 * w), b], (t) => 0.019 - 0.004 * (w > 0 ? t : 1 - t), 16); }
  for (const way of [1, -1]) { const f = (v: number): Point => inBoard([GLASS.u + way * 0.021, GLASS.v + v], 0.018); tube(s, [f(-0.085), f(0.085)], 0.0022, 7); }
  // The bellows push against the cage.
  for (const way of [1, -1]) { s.cell = c.bronze; const a: Point = [way * 0.215, 0.292, -0.63], b: Point = [way * (0.24 + APART), 0.6 - AT[1], 0.12 - AT[2]]; strut(s, a, b, 0.012); s.cell = c.steel; round(s, place(frame(), b[0], b[1], b[2]), [{ x: -0.05, r: 0.028 }, { x: -0.04, r: 0.036 }, { x: 0.04, r: 0.036 }, { x: 0.05, r: 0.028 }], 16); }
  s.bone = SAND; s.cell = c.enamel;
  s.place(place(frame(), 0, 0, 0)); tube(s, [[0, 0, 0], [0, 0.5, 0], [0, 1, 0]], GLASS.r, 14, 0.3);
  round(s, walk(place(frame(), 0, 0, 0), 0, 0.995, 0), [{ x: -0.001, r: 0.001 }], 4);
  // Hands.
  for (const j of [SPEED, HIGH, STRAIN]) { const { r } = DIALS[HAND[j]]; s.bone = j; s.cell = c.dark; hand(s, r * 0.8, r * 0.085, r * 0.26, r * 0.1, 0.0035); }
  s.bone = WAY; s.cell = c.rod; hand(s, DIALS.way.r * 0.78, DIALS.way.r * 0.36, DIALS.way.r * 0.5, DIALS.way.r * 0.13, 0.003);
  yield;
  // Levers of horn on steel, one for each wing.
  for (let k = 0; k < 2; k++) {
    s.bone = LEVER + k; s.cell = c.steel;
    tube(s, [[0, 0, 0], [0, 0.1, 0], [0, 0.2, 0]], (t) => 0.008 - 0.002 * t, 10);
    s.cell = c.bronze; tube(s, [[0, 0.178, 0], [0, 0.186, 0], [0, 0.194, 0]], (t) => 0.0125 - 0.003 * Math.abs(t - 0.5), 14);
    s.cell = c.horn; tube(s, [[0, 0.19, 0], [0, 0.2, 0], [0, 0.225, 0], [0, 0.255, 0], [0, 0.28, 0], [0, 0.29, 0], [0, 0.293, 0]], (t) => [0.0125, 0.0155, 0.0165, 0.0185, 0.017, 0.011, 0.001][Math.round(t * 6)], 16, 0.3);
  }
  // Letters under a strap on the left sill.
  s.bone = 0;
  const pile = facing(frame(), [-0.365, -0.225, -0.42], 0.5, 0.15);
  for (let k = 0; k < 4; k++) {
    const f = clock(frame(), on(frame(), pile, 0.004 * k - 0.006, 0.012 * k, -0.012 + 0.005 * k), [0.12, -0.16, 0.05, -0.06][k]);
    s.cell = c.canvas; cut(s, f, [[-0.058, -0.037], [0.058, -0.037], [0.058, 0.037], [-0.058, 0.037]], 0.0035, 0.001); label(s, f, FACE.letter, 0.115, 0.073, 0.0019);
  }
  s.cell = c.leather;
  cut(s, on(frame(), pile, 0, -0.012, 0.0085), [[-0.075, -0.013], [0.075, -0.013], [0.075, 0.013], [-0.075, 0.013]], 0.003, 0.001);
  s.cell = c.bronze; cut(s, on(frame(), pile, 0.03, -0.012, 0.011), [[-0.012, -0.017], [0.012, -0.017], [0.012, 0.017], [-0.012, 0.017]], 0.003, 0.001);
  // What somebody has given the pilot: a bead and two feathers on a cord.
  s.bone = CHARM; s.cell = c.canvas; tube(s, [[0, 0, 0], [0, -0.05, 0], [0, -0.1, 0]], 0.0013, 5);
  s.cell = c.enamel; tube(s, [[0, -0.094, 0], [0, -0.1, 0], [0, -0.108, 0], [0, -0.116, 0], [0, -0.12, 0]], (t) => [0.002, 0.0075, 0.0092, 0.007, 0.002][Math.round(t * 4)], 12);
  s.bone = FEATHER;
  for (const [way, long] of [[1, 0.075], [-1, 0.058]] as const) {
    const f = clock(frame(), place(frame(), 0, 0, 0.002 * way), Math.PI + 0.16 * way), edge = [0, 0.3, 0.6, 0.85, 1], half = [0.002, 0.0085, 0.0095, 0.006, 0];
    s.cell = way > 0 ? c.canvas : c.dark; cut(s, f, [...edge.map((t, i): [number, number] => [half[i], t * long]), ...edge.slice(0, 4).reverse().map((t, i): [number, number] => [-half[3 - i] * 0.7, t * long])], 0.0008, 0.0003);
  }
  s.bone = 0;
  // Only for the shadow on the sand and in the cabin: what lies before and behind.
  if (s.detail === CAST) { s.cell = c.dark; tube(s, [[0, -0.6, -0.8], [0, -0.62, -1.8], [0, -0.6, -2.9]], (t) => 0.32 * (1 - t) + 0.02, 8); tube(s, [[0, -0.2, 0.42], [0, -0.2, 1.2], [0, -0.1, 2.6]], (t) => 0.5 - 0.35 * t, 8); }
}

function mechanism(): (r: Readings, put: Put, dt: number) => void {
  const f = frame(), g = frame(), speed = swing(9), high = swing(8, 0.7), strain = swing(8), way = swing(6, 0.35), sand = swing(3, 0.9), levers = [swing(16, 0.8), swing(16, 0.8)], charm = hanging(8.5), feather = hanging(6.5, 0.16);
  let bearing = 0, last = 0;
  return (r, put, dt) => {
    const shake = (n: number): number => 0.02 * r.tremble * Math.sin(r.t * (31 + 7 * n) + n * 2.1) * Math.sin(r.t * (17 + 3 * n));
    const turn = (j: number, a: number): void => { const n = HAND[j]; on(g, SPOTS[n], 0, 0, -deepOf(DIALS[n].r) + 0.0008); put(j, clock(f, g, a)); };
    turn(SPEED, speed.to(kmh(r.speed * 3.6), dt) + shake(1)); turn(HIGH, high.to(metres(r.high), dt) + shake(2)); turn(STRAIN, strain.to(tired(r.strain), dt) + shake(3) + (r.seized ? 0.05 * Math.sin(r.t * 40) : 0));
    // (The shorter way round, however often one has turned.)
    bearing += Math.atan2(Math.sin(r.goal - last), Math.cos(r.goal - last)); last = r.goal;
    turn(WAY, way.to(bearing, dt) + shake(4));
    // The sand boils a little when the storm is close.
    const level = sand.to(stormGlass(r.ahead), dt), boil = level > 0.6 ? (level - 0.6) * 0.05 * Math.sin(r.t * 9) * Math.sin(r.t * 5.3) : 0, tall = GLASS.high * Math.min(1, Math.max(0.012, level + boil));
    f.set(FOOT); for (let i = 3; i < 6; i++) f[i] *= tall; put(SAND, f);
    const beat = Math.sin(r.phase * 2 * Math.PI) * r.power * 0.17;
    for (let k = 0; k < 2; k++) { place(f, k ? -0.37 : 0.37, -0.52, -0.44); const a = levers[k].to(-0.12 + beat + (k ? -0.22 : 0.22) * r.x + 0.14 * r.y + 0.5 * r.fold, dt), c = Math.cos(a), s = Math.sin(a); f[4] = c; f[5] = s; f[7] = -s; f[8] = c; put(LEVER + k, f); }
    const p = corner(2, 1), at: Point = [p[0] * 0.62 + corner(2, 2)[0] * 0.38, p[1] * 0.1 + corner(2, 2)[1] * 0.9 - 0.012, p[2]];
    const d = charm.step(r.pull, dt); hang(f, at, d); put(CHARM, f);
    hang(f, [at[0] + d.x * 0.118, at[1] + d.y * 0.118, at[2] + d.z * 0.118], feather.step(d, dt)); clock(g, f, 0); put(FEATHER, f);
  };
}
/** A frame at a point whose y axis points away from where something hangs. */
export function hang(f: Frame, at: Point, d: { x: number; y: number; z: number }): Frame {
  const y = [-d.x, -d.y, -d.z], z = [0, -y[2], y[1]], l = Math.hypot(z[1], z[2]) || 1;
  z[1] /= l; z[2] /= l;
  // x = y cross z.
  const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
  for (let i = 0; i < 3; i++) { f[i] = x[i]; f[3 + i] = y[i]; f[6 + i] = z[i]; f[9 + i] = at[i]; }
  return f;
}

const pane = (h: number, k: number): readonly [Point, Point, Point, Point] => [corner(h - 1, k), corner(h - 1, k + 1), corner(h, k + 1), corner(h, k)];
export const HERON_CABIN: CabinPlan = {
  at: AT, look: -0.075, apart: APART, joints: JOINTS,
  sheet: { ground: "#2a1c12", form: "rgb(128,150,0)", draw, tones: { enamel: "#b5602c", horn: "#7a5a3a", leather: "#571f18", canvas: "#a08c68", bronze: "#77603f" } },
  build, mechanism,
  boxes: [
    [[-0.38, -0.46, -0.74], [0.38, -0.17, -0.64]], [[-0.39, -0.19, -0.7], [0.39, -0.165, -0.6]], // the board, and what hangs over it
    [[0.42, -0.9, -0.8], [0.6, -0.2, 0.5]], [[-0.6, -0.9, -0.8], [-0.42, -0.2, 0.5]], [[-0.6, -1.0, -1.4], [0.6, -0.84, 0.5]], // walls and floor
    [[-0.25, -0.9, -0.1], [0.25, 0.1, 0.3]], // the pilot
  ],
  panes: [1, 2, 3].flatMap((h) => [0, 1, 2, 3, 4].map((k) => pane(h, k))),
  glasses: (Object.keys(DIALS) as Name[]).map((n) => ({ at: SPOTS[n], r: DIALS[n].r })),
  pipes: [{ from: inBoard([GLASS.u, GLASS.v - 0.08], 0.022), to: inBoard([GLASS.u, GLASS.v + 0.08], 0.022), r: 0.0155 }],
  glow: [1, 0.62, 0.3], bright: 0.5,
};
