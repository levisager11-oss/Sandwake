// The great room of the hanging village: a cleft in the wall of the canyon, three floors high, closed off towards the air by a front of timber, wicker and mud. A loom stands in it as high as it is, and on that hangs one single cloth, whose threads run up into the light of a
// crack in the rock, and whose finished end goes down through the floor into the blue. Where everything stands in it: plan.ts.
import { behind, CLOTH, CURTAIN, DOOR } from "../dunes/door";
import { between, clamp, mix, onFloor, smooth, TAU, WORN, WOVEN, type Lamp, type Opening, type P3, type Room, type Stuff, type Surface } from "../form";
import { CHAR, CLAY, GLAZED, IRON, maker, of, picture } from "../things";
import { noise } from "../../world/noise";
import { BOARDS, CREAM, DARK, DARK_BOARDS, DYES, HEWN, kit, MUD, POLE, ROCK, ROPE, ROSE, RUST, SAFFRON, tapestry, TERRA, tiny, TRUNK, upright, beam, wicker, WOAD, wool, wound, type Box, type Place, type Way } from "./kit";
import { BANNER, BAYS, BENCH, CLEFT, climb1, climb2, CRACK, DOORS, fenced, floorAt, FRONT, front, GALLERY, GATE, HATCH, HOLE, KITCHEN, L1, L2, L3, LOOKOUT, LOOM, STAIR1, STAIR2, VEILS, WINCH, woven } from "./plan";
import { bedTop, bedAt } from "./rock";
import { pulley, STONES, WHEEL } from "./winch";

const { east: E, north: N, south: S } = CLEFT;
/** Where the walls lie: x to the right as one looks at them, y up, and how far it stands out into the room. */
const EAST: Place = (x, y, o) => [E - o, y, x], NORTH: Place = (x, y, o) => [x, y, N + o], SOUTH: Place = (x, y, o) => [-x, y, S - o], FACE: Place = (x, y, o) => front(x, y, o);
/** High up the cleft draws together. */
const leans = (y: number): number => 2.3 * smooth(9.5, 17.5, y) ** 1.6;
/** And there it has no corners: they are filled up, the more the nearer one comes to them (`d`: how far it still is). */
const round_ = (d: number, y: number): number => 1.9 * smooth(6.9, 9.6, y) * smooth(2.4, -0.2, d) ** 2;
/** Behind the loom the rock lies farther back. */
const niche = (x: number): number => -CLEFT.niche * smooth(-4.20, -3.70, x) * smooth(4.0, 3.5, x);

export function canyonHall(): Room {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], openings: Opening[] = [], m = maker(surfaces, lamps), k = kit(surfaces, m), beyond: NonNullable<Room["beyond"]> = [], since = (n: number, f: (s: Surface) => void): void => surfaces.slice(n).forEach(f);

  // --- The rock ----------------------------------------------------------------------------------------------------------------
  // (The way through a door is all of the hall's, a finger's breadth before that of the room: so the room need not be drawn before one sees into it.)
  const door = (x: number, y: number): Way => ({ x, y, half: DOOR.half - 0.010, tall: DOOR.high - 0.008, tip: DOOR.tip, deep: 1.385, wide: 1.75, high: 2.95, way: HEWN });
  k.rock("east", EAST, N - 0.1, S + 0.1, L1 - 0.2, 17.5, { out: 0.40, shape: (x, y) => leans(y) + 0.25 * Math.sin(x * 0.55 + 1) * smooth(5, 9, y) + round_(6.3 - x, y), doors: [{ x: KITCHEN.z, y: L1, half: KITCHEN.half, tall: KITCHEN.tall, tip: 0.55, deep: KITCHEN.deep, wide: 1.75, high: 2.75 }, door(-3.3, L2), door(3.3, L2)], step: 0.9, rows: 1.15 });
  k.rock("north", NORTH, HATCH.x - 0.80, E + 0.1, L1 - 0.2, 18.6, { out: 0.38, shape: (x) => niche(x), doors: [{ x: HATCH.x, y: L3, half: HATCH.half, tall: HATCH.tall, tip: HATCH.tip, deep: 0.75, wide: 0.80, high: 2.55, way: ROCK, round: 32 }, { ...door(5.85, L2), wide: 1.25 }], step: 1.25, rows: 1.15 });
  // (On the way to the cave the beds run on as they lie in the wall.)
  for (const s of surfaces) if (s.name === "north way 0 0") s.lay = (p) => [p[0] * 0.97 + p[2] * 1.03, p[1]];
  k.rock("south", SOUTH, -E - 0.1, 8.25, L1 - 0.2, 17.5, { out: 0.38, shape: (x, y) => leans(y) * 0.8 + round_(x + 7.2, y), doors: [{ x: 0, y: L1, half: GATE.half, tall: GATE.tall, tip: 0.9, deep: GATE.deep, wide: 1.95, high: 3.55, way: HEWN }, { x: -LOOKOUT.x, y: LOOKOUT.sill, half: LOOKOUT.half, tall: LOOKOUT.high, tip: 1, deep: LOOKOUT.deep, wide: 1.1, high: 2.6, way: HEWN }], step: 0.9, rows: 1.15 });
  // (What is washed with lime below, canyon.glsl.ts, throws back more of the light.)
  for (const s of surfaces) if (/^(east 1 0|north 1 0|south 1 0|east round 0 0)$/.test(s.name)) s.stuff = { ...s.stuff, tint: [0.68, 0.575, 0.46] };
  // Before the loom the floor ends, and the rock goes on down: to the ledge on which the struts of the house stand, and behind that it draws back, so that one looks past a sharp edge into the air (the rest of the drop is worked out ray by ray: canyon.glsl.ts).
  /* (Its upper end lies a finger's breadth behind the foot of the wall above, and reaches up behind it.) */ const drops = (y: number): number => -0.09 * smooth(-0.5, -0.12, y) + 0.55 * smooth(-7.6, -9.4, y) - 5.5 * smooth(-9.6, -15.5, y) ** 1.3;
  k.rock("deep north", NORTH, -5.7, 4.1, -15.5, L1 + 0.45, { out: 0.38, shape: (x, y) => niche(x) + drops(y), rows: 1.0, step: 1.1 }); k.rock("deep east", (x, y, o) => [3.78 - o, y, x], -6.9, 9.4, -15.5, L1 - 0.06, { out: 0.42, shape: (_, y) => drops(y), rows: 1.0, step: 1.0 });
  // And beyond the end of the front the wall of the canyon goes on: one sees it past the last arch.
  { const ax = -5.28, az = N - 0.02, bx = -12.5, bz = -9.6, L = Math.hypot(ax - bx, az - bz), ux = (ax - bx) / L, uz = (az - bz) / L; /* (Nor may it come into the way to the cave.) */ k.rock("outer north", (x, y, o) => [Math.min(HATCH.x - HATCH.half - 0.06, bx + ux * x - uz * o * 1), y, bz + uz * x + ux * o], 0, L + 0.02, -15.5, 18.5, { out: 0.75, rows: 2.2, step: 2.3, /* (High up its end lies back: none of its beds may come through the front.) */ shape: (x, y) => -0.62 * smooth(L - 1.9, L - 0.1, x) * smooth(6.0, 9.0, y) + drops(y) }); }
  // The roof: an overhang of beds, each a little farther out than the one below it, and in it the crack.
  {
    const { x0, x1, z0, z1, y: top } = CRACK, wide = (z: number): [number, number] => [FRONT.x + (FRONT.z - z) * 0.2069 - 0.35, E + 0.1 - leans(14.6)];
    const y = (x: number, z: number): number => { const [a, b] = wide(z), t = clamp((x - a) / (b - a), 0, 1), bow = 12.55 + 3.6 * Math.sin(Math.PI * clamp(0.02 + t * 0.92, 0, 1)) ** 0.62 - 0.9 * smooth(2.5, 6.5, z) + 0.35 * noise(x * 0.5 + 4, z * 0.5, 411), n = Math.round(bedAt(bow)), q = bedTop(n); return mix(bow, q, 0.72) + 0.10 * noise(x * 1.7, z * 1.7, 412); };
    const left = (z: number): number => x0 + 0.35 * Math.sin(z * 2.1) + 0.22 * Math.sin(z * 5.3 + 1) - 0.35 * smooth(z1 - 0.9, z1, z) * -1, right = (z: number): number => x1 - 0.30 * Math.sin(z * 1.7 + 2) - 0.2 * Math.sin(z * 4.7) - 0.3 * smooth(z1 - 0.9, z1, z), lay: Surface["lay"] = (p) => [p[0] * 0.9 + 3, p[2] * 0.9 + p[1] * 0.4];
    m.add("roof", ROCK, 20, 14, (u, v) => { const z = mix(z1, S + 0.2, v), [a, b] = wide(z), x = mix(a, b, u); return [x, y(x, z), z]; }, lay); m.add("roof left", ROCK, 9, 7, (u, v) => { const z = mix(z0 - 0.4, z1, v), x = mix(wide(z)[0], left(z), u); return [x, y(x, z), z]; }, lay); m.add("roof right", ROCK, 9, 7, (u, v) => { const z = mix(z0 - 0.4, z1, v), x = mix(right(z), wide(z)[1], u); return [x, y(x, z), z]; }, lay);
    const up = (x: number, z: number, v: number): number => mix(y(x, z), top + 0.4, v); m.add("lip left", ROCK, 7, 4, (u, v) => { const z = mix(z1, z0 - 0.4, u), x = left(z); return [x - 0.25 * Math.sin(v * 3), up(x, z, v), z]; }, (p) => [p[2], p[1]]); m.add("lip right", ROCK, 7, 4, (u, v) => { const z = mix(z0 - 0.4, z1, u), x = right(z); return [x + 0.25 * Math.sin(v * 3), up(x, z, v), z]; }, (p) => [p[2], p[1]]);
    m.add("lip south", ROCK, 8, 4, (u, v) => { const x = mix(right(z1), left(z1), u); return [x, up(x, z1, v), z1 + 0.35 * v + 0.1 * Math.sin(x * 3) * v]; }, (p) => [p[0], p[1]]);
    for (const x of [-1.75, 1.35]) openings.push({ kind: "hole", at: [x, top, -4.85], n: [0, 1, 0], r: 1.12 });
  }
  { const z = S + GATE.deep; m.add("gate leaf", BOARDS, 3, 3, between([1.5, 0, z - 0.02], [-1.5, 0, z - 0.02], [1.5, 3.2, z - 0.02], [-1.5, 3.2, z - 0.02]), (p) => [p[1] + 0.3, p[0]]); k.boxes("gate bars", DARK, [0.5, 1.45, 2.3].map((y) => upright(0, y, z - 0.06, 1.33, 0.15, 0.045))); k.boxes("gate frame", TRUNK, [upright(-1.42, 0, S - 0.02, 0.10, 2.9, 0.10), upright(1.42, 0, S - 0.02, 0.10, 2.9, 0.10), upright(0, 2.96, S - 0.03, 1.78, 0.24, 0.13)], { ends: true, worn: 0.03 }); }

  // --- The front: trunks, between them wicker with mud on it, and the openings ------------------------------------------------------
  {
    const P = FRONT.posts, crook = (s: number, y: number, i: number): P3 => front(s + 0.05 * Math.sin(y * 0.9 + i * 2), y, -0.04 + 0.05 * Math.sin(y * 0.7 + i));
    k.logs("front posts", TRUNK, P.map((s, i) => [[-0.6, 2.4, 5.2, 8.2, 11, 13.3].map((y) => crook(s, y, i)), 0.19, 0.14] as const), { round: 8, step: 1.9 });
    // (And one in the corner, where front and rock meet.)
    k.logs("corner post", TRUNK, [[[front(12.30, L3 - 0.1, 0.09), front(12.33, 11.2, 0.11), front(12.28, 12.9, 0.10)], 0.125, 0.11]], { round: 8, step: 1.9 });
    const bar = (s0: number, s1: number, y: number, r = 0.10, o = 0): readonly [P3[], number, number] => [[front(s0, y + 0.02, o), front((s0 + s1) / 2, y - 0.03, o), front(s1, y, o)], r, r * 0.92];
    k.logs("front beams", TRUNK, [bar(0, 12.4, 8.12, 0.13, 0.06), bar(0, 12.4, 9.12, 0.12, 0.08), bar(0, 6.3, L2 - 0.2, 0.12, 0.05), bar(0, 12.4, 12.78, 0.15, 0.05)], { round: 7, step: 2.1 });
    // (Thin poles across the openings, tied on as they came: something to hold on to, and to hang things on.)
    k.logs("front bars", POLE, [[4.72, 3.05, 0.06], [4.70, 5.35, -0.05], [7.78, 2.65, -0.04], [7.80, 5.0, 0.07], [10.8, 3.2, 0.05], [7.78, 11.0, 0.03], [10.8, 11.05, -0.04], [4.72, 10.75, 0.03]].map(([s, y, d]) => [[front(s - 1.36, y - d, 0.10), front(s, y - 0.02, 0.09), front(s + 1.36, y + d, 0.10)], 0.030, 0.026] as const), { round: 5, step: 3.2 });
    const wall = (name: string, stuff: Stuff, s0: number, s1: number, y0: number, y1: number): void => m.add(name, stuff, Math.ceil((s1 - s0) / 0.75), Math.max(1, Math.ceil((y1 - y0) / 0.75)), (u, v) => { const s = mix(s0, s1, u), y = mix(y0, y1, v); return front(s, y, 0.05 * noise(s * 0.8, y * 0.8, 421) + 0.03); }, (_, u, v) => [mix(s0, s1, u), mix(y0, y1, v)]);
    // Between the trunks the front is mud on wicker, as thick as an arm is long, and every opening in it is an arch that somebody has smoothed with their hands.
    const ways: Way[] = BAYS.map((b, i) => ({ x: b.s, y: b.y0, half: b.half, tall: b.tall, tip: b.tip, deep: 0.34, wide: b.half < 0.6 ? 0.95 : i % 3 === 2 ? 1.58 : 1.525, high: b.tall + (b.half < 0.6 ? 0.45 : 0.32), way: MUD, lip: 0.13, round: b.tall > 4 ? 32 : 20 })), more = { out: 0.05, stuff: MUD, step: 0.8, rows: 1.6 };
    wall("front a low", MUD, 0, P[1], -0.2, L2); k.rock("front a", FACE, 0, P[1], L2 - 0.1, 12.9, { ...more, doors: [ways[6]] }); k.rock("front b", FACE, P[1], P[2], -0.2, 12.77, { ...more, doors: [ways[0], ways[3]] }); k.rock("front c", FACE, P[2], P[3], -0.2, 12.77, { ...more, doors: [ways[1], ways[4]] }); k.rock("front d", FACE, P[3], 12.46, -0.2, 12.77, { ...more, doors: [ways[2], ways[5]] });
    k.boxes("front sills", POLE, BAYS.map((b) => beam(front(b.s - b.half - 0.10, b.y0, -0.18), front(b.s + b.half + 0.10, b.y0, -0.18), 0.06, 0.60)), { ends: true, worn: 0.02 });
    for (const b of BAYS) openings.push({ kind: "window", turn: FRONT.turn, near: FRONT.far, far: FRONT.far + 0.52, wide: 2 * b.half, low: b.y0, high: b.y0 + b.tall, aside: b.s - FRONT.foot });
    // The light that comes up from below, past the edge of the floor.
    openings.push({ kind: "window", turn: FRONT.turn, near: FRONT.far, far: FRONT.far + 0.12, wide: 12, low: -9.5, high: -0.5, aside: 6.2 - FRONT.foot });
    // Cloths that somebody has drawn before them, against the sun: thin, and it shines through.
    VEILS.forEach(({ s0, s1, y0, y1 }, i) => { const n = surfaces.length, dye = ([[0.80, 0.72, 0.58], [0.72, 0.42, 0.14], [0.74, 0.60, 0.44]] as P3[])[i]; const folds = (s1 - s0) * 1.7, w = s1 - s0, h = y1 - y0; m.add("veil " + i + " cloth", { skin: WOVEN, size: i === 0 ? 0.55 : 0, tint: dye, shine: 0, rough: 1 }, Math.ceil(folds * 6), 8, (u, v) => front(mix(s0, s1, u), mix(y0 + 0.10 * Math.sin(u * 9), y1, v), 0.20 + (0.085 * Math.sin(u * TAU * folds + i + 0.5 * Math.sin(v * 3)) + 0.04 * Math.sin(u * TAU * folds * 0.37 + i * 2)) * (1.25 - 0.7 * v) + 0.10 * (1 - v) ** 2), (_, u, v) => [u * w, v * h], 0.45); since(n, (s) => { s.lets = [dye[0] * 0.17, dye[1] * 0.16, dye[2] * 0.14]; }); });
    k.logs("veil poles", POLE, VEILS.map(({ s0, s1, y1 }) => [[front(s0 - 0.12, y1 + 0.03, 0.2), front(s1 + (s1 > 10 ? 0.05 : 1.6), y1 + 0.03, 0.2)], 0.022] as const), { round: 6, step: 3 });
  }

  // --- The floors ------------------------------------------------------------------------------------------------------------------
  {
    const { x0, x1, z0, z1 } = HOLE, lay: Surface["lay"] = (p) => [p[2], p[0]], F = (name: string, a: number | null, b: number, c: number, d: number): void => m.add(name, BOARDS, Math.max(1, Math.ceil((b - (a ?? -6.9)) / 0.95)), Math.max(1, Math.ceil((d - c) / 0.95)), (u, v) => { const z = mix(d, c, v), from = a ?? front((S - z) / Math.cos(0.204), 0, -0.05)[0]; return [mix(from, b, u), L1, z]; }, lay);
    F("floor west", null, x0, N - 0.05, S + 0.02); F("floor a", x0, x1, z1, S + 0.02); F("floor b", x0, LOOM.left - 0.25, N - 0.05, LOOM.edge); F("floor c", x0, x1, LOOM.edge, z0); F("floor d", x1, LOOM.right + 0.3, LOOM.edge, S + 0.02); F("floor e", LOOM.right + 0.3, E + 0.05, N - 0.05, S + 0.02); m.add("gate floor", BOARDS, 3, 2, (u, v) => [mix(-1.36, 1.36, u), L1, mix(S + GATE.deep, S, v)], lay);
    // What it lies on: two long beams, joists across, and below the hole the struts that hold it all up against the rock.
    const y = -0.17, J = [-3.98, -2.6, -1.1, z0 - 0.06, z1 + 0.06, 4.4, 5.6]; k.boxes("joists", DARK, [...J.map((z) => beam([front((S - z) / 0.9793, 0, 0.05)[0], y, z], [3.2, y, z], 0.24, 0.12)), beam([x0 - 0.06, y, z0], [x0 - 0.06, y, z1], 0.24, 0.12), beam([x1 + 0.06, y, z0], [x1 + 0.06, y, z1], 0.24, 0.12), /* (And along the edges before the loom: nobody sees the sky under a floor.) */ beam([LOOM.right + 0.34, -0.125, N - 0.7], [LOOM.right + 0.34, -0.125, LOOM.edge], 0.24, 0.08), beam([LOOM.left - 0.29, -0.125, LOOM.edge], [LOOM.left - 0.29, -0.125, N - 0.7], 0.24, 0.08), beam([LOOM.left - 0.29, -0.125, LOOM.edge + 0.04], [LOOM.right + 0.34, -0.125, LOOM.edge + 0.04], 0.24, 0.08)], { worn: 0.02 });
    k.logs("struts", TRUNK, [[[[-5.3, -0.42, 3.35], [-1.2, -4.8, 3.45], [3.1, -9.5, 3.4]], 0.15, 0.17], [[[-5.3, -0.42, 0.15], [-1.3, -4.7, 0.05], [3.1, -9.5, 0.1]], 0.16, 0.17], [[[-6.2, -0.42, 3.4], [3.0, -0.42, 3.35]], 0.14], [[[-6.0, -0.42, 0.12], [3.0, -0.42, 0.15]], 0.14]], { round: 8, step: 3 });
  }
  const G = GALLERY, [wx, wz0, wz1] = G.well;
  k.deck("landing", G.west, E + 0.05, N - 0.05, wz0, L2, "x", { edges: "w" }); k.deck("inner", G.west, wx, wz0, wz1, L2, "x", { edges: "we" }); k.deck("corner", G.west, E + 0.05, wz1, S + 0.05, L2, "x", { edges: "wn" }); k.deck("landing edge", wx, E, wz0 - 0.001, wz0, L2, "x", { edges: "s", under: false });
  { const z = G.north, lay: Surface["lay"] = (p) => [p[2], p[0]], at = (up: boolean) => (u: number, v: number): P3 => { const q = up ? mix(S + 0.05, z, v) : mix(z, S + 0.05, v); return [mix(front((S - q) / 0.9793, 0, -0.02)[0], G.west, u), up ? L2 : L2 - 0.05, q]; }; m.add("bridge", BOARDS, 11, 2, at(true), lay); m.add("bridge under", DARK_BOARDS, 11, 2, at(false), lay); m.add("bridge edge", DARK, 9, 2, (u, v) => [mix(G.west, -7.45, u), L2 - 0.055 + 0.058 * v, z - 0.014 * Math.sin(Math.PI * v)], (_, u, v) => [u * 10.5, v * 0.06]); }
  { // High up along the front: broad where the stair comes up, narrow at its end.
    const s0 = STAIR2.s1, s1 = FRONT.long, s2 = G.till; for (const [i, a, b, o] of [[0, s0, s2, G.broad], [1, s2, s1, G.top]] as const) { const lay: Surface["lay"] = (_, u, v) => [(i ? v : v) * o, u * (b - a) + a]; m.add("top " + i, BOARDS, 4, 3, (u, v) => front(mix(a, b, u), L3, mix(o, -0.02, v)), lay); m.add("top under " + i, DARK_BOARDS, 4, 3, (u, v) => front(mix(a, b, u), L3 - 0.05, mix(-0.02, o, v)), lay); m.add("top edge " + i, DARK, 4, 2, (u, v) => front(mix(b, a, u), L3 - 0.055 + 0.058 * v, o + 0.014 * Math.sin(Math.PI * v)), (_, u, v) => [u * 5, v * 0.06]); }
    m.add("top end", DARK, 2, 1, (u, v) => front(s0, L3 - 0.055 + 0.058 * v, mix(0, G.broad, u)), (_, u, v) => [u * 2.5, v * 0.06]); m.add("top end 2", DARK, 1, 1, (u, v) => front(s2, L3 - 0.055 + 0.058 * v, mix(G.broad, G.top, u)), (_, u, v) => [u, v * 0.06]);
    m.add("hatch floor", BOARDS, 2, 1, (u, v) => [mix(HATCH.x - 0.62, HATCH.x + 0.62, u), L3, mix(N + 0.06, N - 0.8, v)], (p) => [p[0], p[2]]); for (const [i, d] of DOORS.entries()) { const c = Math.cos(d.turn), q = Math.sin(d.turn); m.add("sill " + i, BOARDS, 2, 1, (u, v) => { const x = mix(0.95, -0.95, u), z = mix(12.5, 13.99, v); return [d.x + c * x + q * z, L2 + 0.002, d.z - q * x + c * z]; }, (_, u, v) => [u * 1.9, v * 1.49]); }
  }
  // What the galleries lie on.
  {
    const y = L2 - 0.17, B: Box[] = []; for (const z of [-4.8, -3.4, -2.1]) B.push(beam([G.west + 0.05, y, z], [E, y, z], 0.22, 0.13)); for (const z of [0.4]) B.push(beam([G.west + 0.05, y, z], [wx, y, z], 0.20, 0.12)); for (const z of [2.7, 3.6, 5.3]) B.push(beam([G.west + 0.05, y, z], [E, y, z], 0.22, 0.13)); for (const x of [2.1, 0.5, -1.1, -2.7, -4.3, -5.9]) B.push(beam([x, y, G.north + 0.05], [x, y, S], 0.22, 0.13)); for (const s of [7.6, 8.7, 9.9, 11.2]) B.push(beam(front(s, L3 - 0.17, 0), front(s, L3 - 0.17, (s < G.till ? G.broad : G.top) + 0.08), 0.20, 0.12));
    k.boxes("beams", DARK, B, { ends: true, worn: 0.02 });
    k.logs("gallery beams", TRUNK, [[[[G.west + 0.1, y - 0.21, N], [G.west + 0.07, y - 0.25, -1.2], [G.west + 0.12, y - 0.22, S]], 0.15, 0.14], [[[G.west, y - 0.20, G.north + 0.15], [-1.5, y - 0.24, G.north + 0.12], [-7.2, y - 0.2, G.north + 0.15]], 0.14, 0.13], [[[wx + 0.02, y - 0.2, wz1 + 0.1], [E, y - 0.2, wz1 + 0.1]], 0.12], [[[wx + 0.02, y - 0.2, wz0 - 0.1], [E, y - 0.2, wz0 - 0.1]], 0.12], [[[3.98, -0.1, -1.0], [4.02, 2.2, -1.03], [3.96, L2 - 0.4, -1.0]], 0.15, 0.13], [[[3.98, -0.1, 1.9], [3.95, 2.2, 1.93], [3.98, L2 - 0.4, 1.9]], 0.14, 0.12], [[[3.98, -0.1, 4.4], [4.01, 2.3, 4.38], [3.98, L2 - 0.4, 4.42]], 0.15, 0.13],
      // (Braces from the rock; so nothing stands in the way below.)
      ...[1.95, -1.95, -4.9].map((x) => [[[x, 2.75, S - 0.12], [x, L2 - 0.45, G.north + 0.22]], 0.085, 0.075] as const), ...[7.7, 9.85].map((s) => [[front(s, L3 - 2.3, 0.1), front(s, L3 - 0.3, G.broad - 0.35)], 0.080, 0.070] as const)], { round: 7, step: 2.4 });
  }

  // --- The stairs: boards between two strings, open behind ----------------------------------------------------------------------------
  {
    const n1 = 20, n2 = 20, treads: Box[] = [], strings: Box[] = [], { x0, x1, z0, z1 } = STAIR1, run1 = (z0 - z1) / n1, run2 = (STAIR2.s1 - STAIR2.s0) / n2;
    for (let i = 0; i < n1; i++) treads.push(upright((x0 + x1) / 2, climb1(z0 - run1 * i) + L2 / n1 - 0.05, z0 - run1 * (i + 0.42), (x1 - x0) / 2 - 0.03, 0.05, run1 * 0.56)); for (let i = 0; i < n2; i++) { const s = STAIR2.s0 + run2 * (i + 0.42), p = front(s, climb2(STAIR2.s0 + run2 * i) + (L3 - L2) / n2 - 0.05, STAIR2.o / 2 + 0.03); treads.push(upright(p[0], p[1], p[2], STAIR2.o / 2 - 0.07, 0.05, run2 * 0.56, -0.204)); }
    k.boxes("treads", { ...BOARDS, tint: [0.46, 0.35, 0.245] }, treads, { worn: 0.014 });
    for (const x of [x0 + 0.02, x1 + 0.02]) strings.push(beam([x, -0.12, z0 + 0.16], [x, L2 - 0.10, z1 + 0.02], 0.30, 0.055)); for (const o of [0.1, STAIR2.o]) strings.push(beam(front(STAIR2.s0 - 0.10, L2 - 0.10, o), front(STAIR2.s1, L3 - 0.10, o), 0.30, 0.055)); k.boxes("strings", DARK, strings, { ends: true, worn: 0.012, nu: 2 });
  }

  // --- Rails: posts, a bar on top worn smooth by hands, one below it --------------------------------------------------------------------
  {
    const posts: [P3[], number, number][] = [], tops: [P3[], number, number][] = [], rail = (h: number, ...p: P3[]): void => {
      for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / 1.7)); for (let q = i === 1 ? 0 : 1; q <= n; q++) { const t = q / n, x = mix(a[0], b[0], t), y = mix(a[1], b[1], t), z = mix(a[2], b[2], t), w = 0.02 * Math.sin(q * 7 + x * 3); posts.push([[[x, y - 0.12, z], [x + w, y + h + 0.05, z - w]], 0.042, 0.034]); }
        const mid = (d: number): P3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + d, (a[2] + b[2]) / 2]; tops.push([[[a[0], a[1] + h, a[2]], mid(h - 0.025), [b[0], b[1] + h, b[2]]], 0.043, 0.038], [[[a[0], a[1] + h * 0.52, a[2]], mid(h * 0.52 + 0.015), [b[0], b[1] + h * 0.52, b[2]]], 0.026, 0.022]); }
    };
    rail(1.0, [HOLE.x1, 0, HOLE.z1], [HOLE.x0, 0, HOLE.z1], [HOLE.x0, 0, HOLE.z0], [HOLE.x1, 0, HOLE.z0]); rail(0.98, [LOOM.left - 0.2, 0, LOOM.edge - 0.05], [-2.75, 0, LOOM.edge - 0.05]); rail(0.98, [-0.95, 0, LOOM.edge - 0.05], [LOOM.right + 0.25, 0, LOOM.edge - 0.05]);
    rail(1.0, [G.west + 0.05, L2, N + 0.2], [G.west + 0.05, L2, G.north + 0.05]); { const p = front(STAIR2.s0, L2, STAIR2.o); rail(1.0, [G.west + 0.05, L2, G.north + 0.05], [p[0], L2, p[2]]); rail(0.98, p, front(STAIR2.s1, L3, STAIR2.o)); rail(1.0, front(STAIR2.s1, L3, STAIR2.o + 0.05), front(STAIR2.s1, L3, G.broad - 0.05), front(G.till, L3, G.broad - 0.05), front(G.till, L3, G.top - 0.05), front(FRONT.long - 0.15, L3, G.top - 0.05)); }
    rail(1.0, [wx - 0.03, L2, wz0], [wx - 0.03, L2, wz1 + 0.05], [E - 0.25, L2, wz1 + 0.05]); rail(0.98, [STAIR1.x0 + 0.02, 0, STAIR1.z0 + 0.1], [STAIR1.x0 + 0.02, L2, STAIR1.z1]);
    k.logs("rail posts", POLE, posts, { round: 5, step: 3 }); k.logs("rails", POLE, tops, { round: 5, step: 2.6 });
  }

  // --- The loom ----------------------------------------------------------------------------------------------------------------------
  {
    const { left, right, z, x0, x1, top, foot } = LOOM;
    k.logs("loom posts", TRUNK, [[[[left, -0.6, z], [left + 0.03, 3.5, z - 0.02], [left - 0.03, 8, z + 0.02], [left + 0.02, 14.5, z]], 0.23, 0.17], [[[right, -0.6, z], [right - 0.04, 4, z + 0.02], [right + 0.03, 9, z - 0.02], [right, 14.6, z]], 0.24, 0.17]], { round: 11, step: 1.7 });
    k.logs("loom beams", TRUNK, [[[[left - 0.45, top, z], [right + 0.45, top, z]], 0.21], [[[left - 0.35, 14.25, z + 0.05], [right + 0.4, 14.3, z + 0.05]], 0.13], [[[left - 0.2, 0.62, z + 0.26], [right + 0.2, 0.62, z + 0.26]], 0.12], [[[left - 0.3, 9.6, z - 0.24], [right + 0.3, 9.62, z - 0.24]], 0.11], [[[left, 8.9, z + 0.24], [right, 8.95, z + 0.24]], 0.055], [[[left, 8.35, z + 0.30], [right, 8.38, z + 0.30]], 0.05], [[[left - 0.5, 1.6, z + 0.02], [left + 0.05, 3.2, z + 0.02]], 0.07], [[[right + 0.5, 1.6, z + 0.02], [right - 0.05, 3.2, z + 0.02]], 0.07]], { round: 9, step: 2.4 });
    // The cloth, in pieces as large as the pictures are; its upper edge is where the work goes on.
    const wide = x1 - x0, each = wide / 2, hangs = (x: number, y: number): number => z + 0.030 * Math.sin(x * 1.4 + y * 0.45) + 0.014 * Math.sin(x * 4.1 - y * 0.8) * smooth(3, -4, y), base = 4.0;
    for (let i = 3; i >= -1; i--) { const y0 = Math.max(foot, base + (i - 3) * each), y1 = base + (i - 2) * each, n = i < 0 ? i + 4 : i, up = i === 3; m.add("cloth " + (i + 1), tapestry(n), up ? 38 : 15, up ? 6 : 6, (u, v) => { const x = mix(x0, x1, u), y = mix(y0, up ? woven(x) : y1, v); return [x, y, hangs(x, y)]; }, (p) => [(p[0] - x0) / wide, (p[1] - (base + (i - 3) * each)) / each]); }
    // Where they sit to weave: a bridge of boards over the gap, and another one that hangs on ropes, a floor higher.
    k.boxes("weavers' boards", BOARDS, [upright(-1.85, L1 - 0.05, -4.16, 0.92, 0.055, 0.115), upright(-1.85, L1 - 0.05, -4.40, 0.94, 0.055, 0.115), upright(-1.85, L1 - 0.05, -4.64, 0.90, 0.055, 0.11), upright(1.55, L2 - 0.04, -4.02, 2.40, 0.055, 0.12), upright(1.52, L2 - 0.045, -4.28, 2.42, 0.055, 0.12), upright(1.56, L2 - 0.04, -4.54, 2.38, 0.055, 0.12)], { ends: true });
    k.boxes("weavers' benches", DARK, [upright(-1.85, 0.40, -4.08, 0.62, 0.05, 0.15), upright(-2.35, 0, -4.08, 0.03, 0.40, 0.12), upright(-1.35, 0, -4.08, 0.03, 0.40, 0.12), upright(0.75, L2 + 0.40, -4.05, 0.60, 0.05, 0.15), upright(0.27, L2 + 0.01, -4.05, 0.03, 0.40, 0.12), upright(1.23, L2 + 0.01, -4.05, 0.03, 0.40, 0.12), upright(-0.76, L2 - 0.12, -4.28, 0.05, 0.08, 0.42), upright(3.78, L2 - 0.12, -4.28, 0.05, 0.08, 0.42)], {});
    k.logs("weavers' ropes", ROPE, ([[-0.76, -4.02], [-0.76, -4.66], [2.0, -4.02]] as const).map(([x, q]) => [[[x, L2 - 0.1, q], [x, top + 0.2, z + (q > -4.3 ? 0.18 : -0.1)]], 0.013] as const), { round: 5, step: 3 });
    // Bobbins hang from the edge of the work, each on its own thread.
    const by: [number, number, number, number, number][][] = DYES.map(() => []); for (let i = 0; i < 24; i++) { const x = x0 + 0.1 + (wide - 0.2) * ((i * 0.618 + 0.05) % 1), y = woven(x) - 0.12 - 0.34 * ((i * 0.377) % 1); by[(i * 7 + Math.floor((x + 4) * 1.7)) % DYES.length].push([x, y, hangs(x, y) + 0.042, 1, i]); }
    by.forEach((list, i) => { if (list.length) k.pots("bobbins " + i, wound(DYES[i]), [[0, 0], [0.011, 0.02], [0.025, 0.058], [0.024, 0.09], [0.009, 0.150], [0, 0.158]], list, { round: 6 }); });
  }

  // --- The winch beside the hole, and the wheels under the roof (what turns of it: winch.ts) -----------------------------------------------
  { const { x, y, z } = WINCH; k.boxes("winch frame", TRUNK, [upright(x, 0, z - 0.52, 0.09, y + 0.16, 0.08), upright(x, 0, z + 0.52, 0.09, y + 0.16, 0.08), upright(x, 0, z, 0.24, 0.12, 0.62), beam([x - 0.42, 0.05, z - 0.52], [x - 0.02, y - 0.12, z - 0.52], 0.09, 0.07), beam([x - 0.42, 0.05, z + 0.52], [x - 0.02, y - 0.12, z + 0.52], 0.09, 0.07)], { ends: true, worn: 0.02 });
    k.logs("roof beams", TRUNK, [[[[-7.6, 13.05, 1.45], [-2.6, 13.12, 1.45], [E - 1.0, 13.0, 1.45]], 0.19, 0.17], [[[-7.6, 13.05, 2.05], [-2.6, 13.10, 2.05], [E - 1.0, 13.0, 2.05]], 0.18, 0.17], [[[-7.4, 13.1, STONES.z + 0.42], [-1, 13.2, STONES.z + 0.42], [E - 1.1, 13.05, STONES.z + 0.42]], 0.17, 0.15], [[[-7.2, 13.1, -2.2], [-1, 13.2, -2.2], [E - 1.1, 13.05, -2.2]], 0.16, 0.15]], { round: 7, step: 3 }); }

  // --- The hearth in the rock --------------------------------------------------------------------------------------------------------------
  {
    const n = surfaces.length, x = E + KITCHEN.deep, z = KITCHEN.z, soot = (p: P3): number => mix(1, 0.13, clamp(1.35 - Math.hypot((p[0] - E - 0.55) * 0.9, p[2] - z) / 1.7, 0, 1) * smooth(0.5, 1.9, p[1]) + 0.35 * smooth(0.9, 0.2, Math.hypot(p[0] - E - 0.6, p[2] - z)));
    m.add("hearth back", HEWN, 6, 5, (u, v) => { const a = mix(-1, 1, u); return [x - 0.02 + 0.05 * Math.sin(a * 4 + v * 5), 2.35 * v, z + a * 1.42]; }, (p) => [p[2], p[1]]); m.box("hearth", HEWN, E + 0.66, 0, z, 0.52, 0.42, 1.24, 0, { worn: 0.05 }); m.add("hearth floor", HEWN, 3, 5, (u, v) => [mix(E - 0.02, x, u), 0.004, mix(z + 1.40, z - 1.40, v)], onFloor); since(n, (s) => { s.soiled = soot; }); for (const s of surfaces) if (s.name.startsWith("east way 0 0") || s.name === "east round 0 0" || s.name === "east 0 1") s.soiled = (p) => mix(1, 0.16, clamp(1.25 - Math.hypot(p[2] - z, (p[1] - 2.0) * 0.7) / 1.5, 0, 1) * smooth(1.2, 2.3, p[1]) * smooth(4.6, 3.6, p[1]));
    for (const [i, a, b, r] of [[0, [E + 0.35, 0.47, z - 0.42], [E + 0.72, 0.50, z + 0.34], 0.07], [1, [E + 0.75, 0.47, z - 0.36], [E + 0.40, 0.50, z + 0.40], 0.06], [2, [E + 0.45, 0.56, z - 0.24], [E + 0.70, 0.66, z + 0.14], 0.05]] as const) m.log("burning log " + i, CHAR, a, b, r, r * 0.85);
    m.turned("cauldron", IRON, E + 0.52, 0.86, z + 0.02, [[0.05, 0], [0.17, 0.03], [0.23, 0.13], [0.21, 0.24], [0.18, 0.29], [0.205, 0.32]], { round: 16 }); m.turned("stew", of(WORN, [0.36, 0.17, 0.05], 0.4, 0.4), E + 0.52, 1.11, z + 0.02, [[0.19, 0], [0.1, 0.008], [0.001, 0.01]], { round: 12, fine: 1 }); k.logs("cauldron hook", IRON, [[[[E + 0.52, 1.14, z - 0.19], [E + 0.52, 1.36, z - 0.10], [E + 0.52, 1.36, z + 0.14], [E + 0.52, 1.14, z + 0.23]], 0.008], [[[E + 0.52, 1.36, z + 0.02], [E + 0.52, 2.1, z + 0.02]], 0.009]], { round: 5, step: 0.4 });
    lamps.push({ at: [E + 0.50, 0.68, z - 0.02], size: 0.15, light: [4.6, 2.5, 1.0], fire: 0.52 });
    // A shelf cut into the rock beside it, a low table, bread.
    k.boxes("kitchen boards", DARK, [upright(6.72, 1.32, -0.35, 0.16, 0.045, 0.95), upright(6.72, 1.78, -0.35, 0.15, 0.04, 0.95), upright(5.15, 0.60, -5.25, 0.80, 0.05, 0.30), upright(4.45, 0, -5.42, 0.04, 0.60, 0.05), upright(5.85, 0, -5.42, 0.04, 0.60, 0.05), upright(4.45, 0, -5.06, 0.04, 0.60, 0.05), upright(5.85, 0, -5.06, 0.04, 0.60, 0.05)], { ends: true });
    k.pots("kitchen pots", CLAY, [[0.055, 0], [0.095, 0.06], [0.10, 0.13], [0.06, 0.19], [0.072, 0.215], [0, 0.17]], [[6.74, 1.365, -1.05], [6.75, 1.365, -0.05, 1.1], [6.71, 1.82, -0.9, 0.9], [6.74, 1.82, 0.2, 1.05], [4.75, 0.65, -5.3, 1.1], [E + 0.3, 0.42, z + 0.95, 1.2]], { round: 9 }); k.pots("kitchen bowls", GLAZED, [[0.05, 0], [0.09, 0.045], [0.105, 0.07], [0.098, 0.068], [0, 0.010]], [[6.7, 1.365, -0.4], [6.7, 1.82, -0.35, 0.9], [5.5, 0.65, -5.2, 1.3]], { round: 8 });
    m.turned("loaf", of(WORN, [0.56, 0.36, 0.18], 1.1), 5.32, 0.65, -5.36, [[0.10, 0], [0.135, 0.025], [0.12, 0.07], [0.06, 0.098], [0.001, 0.103]], { round: 14, squash: 0.8 }); k.pots("water jar", CLAY, [[0.14, 0], [0.27, 0.2], [0.32, 0.46], [0.26, 0.72], [0.15, 0.86], [0.17, 0.93]], [[6.4, 0, -5.15]], { round: 16 }); m.turned("water jar in", of(WORN, [0.05, 0.04, 0.035], 0.3), 6.4, 0.84, -5.15, [[0.155, 0.08], [0.001, 0]], { round: 12, fine: 1 });
  }

  // --- Wool: skeins that dry in rows, baskets, dye pots, a rack of bobbins ------------------------------------------------------------------
  {
    const rows: [P3, [number, number, number, number, number, number][]][] = DYES.map((d) => [d, []]), hang = (x: number, y: number, z: number, long: number, wide: number, turn: number, dye: number): void => { rows[dye][1].push([x, y, z, long, wide, turn]); };
    // Under the edge of the gallery, on the pole over the gate, along the rail.
    const order = [4, 4, 1, 1, 1, 0, 0, 5, 5, 3, 3, 3, 9, 2, 2, 8, 8, 6, 6, 7]; for (let i = 0; i < 20; i++) hang(3.62, 3.92, -0.72 + i * 0.255, 0.80 + 0.10 * Math.sin(i * 2.3), 0.10, Math.PI / 2, order[i]); for (let i = 0; i < 9; i++) hang(-6.6 + i * 0.27, L2 - 0.62, G.north - 0.18, 0.74 + 0.08 * Math.sin(i * 1.9), 0.10, 0, [2, 2, 8, 6, 6, 4, 4, 1, 0][i]);
    // High up along the front, where the air dries them.
    for (let i = 0; i < 4; i++) { const p = front(9.10 + i * 0.26, L3 - 0.16, G.broad + 0.16); hang(p[0], p[1], p[2], 0.92 + 0.1 * Math.sin(i * 1.7), 0.105, -(Math.PI / 2 - 0.204), [5, 1, 4, 2][i]); }
    rows.forEach(([dye, list], i) => { if (list.length) k.skeins("skeins " + i, dye, list); });
    k.logs("drying poles", POLE, [[[[3.62, 3.93, -1.1], [3.61, 3.90, 1.6], [3.62, 3.94, 4.5]], 0.024], [[[-7.0, L2 - 0.60, G.north - 0.18], [-3.9, L2 - 0.62, G.north - 0.18]], 0.022], [[front(BANNER.s - BANNER.half - 0.2, BANNER.top + 0.015, BANNER.o), front(10.0, L3 - 0.15, G.broad + 0.16)], 0.026], [[[3.62, 3.95, -0.98], [3.80, L2 - 0.2, -0.98]], 0.012], [[[3.62, 3.95, 4.3], [3.80, L2 - 0.2, 4.3]], 0.012]], { round: 5, step: 2.4 });
    // Baskets full of wool.
    const basket = [[0.17, 0], [0.235, 0.10], [0.265, 0.24], [0.262, 0.33], [0.278, 0.352], [0.252, 0.350], [0.235, 0.24], [0, 0.14]] as const, B: [number, number, number, number, number][] = [[-4.62, 0, -3.95, 1.05, 0], [4.9, 0, 3.2, 1.22, 0.4], [4.85, 0, 2.35, 1.1, 1.3], [6.6, L2, 5.85, 1.0, 0.6], [4.3, L2, -5.3, 1.0, 0.2]]; k.pots("baskets", wicker([0.45, 0.31, 0.18], 0.019), basket, B, { round: 12 });
    const balls: [number, number, number, number, number][][] = DYES.map(() => []); B.forEach(([x, y, z, s], j) => { for (let i = 0; i < 5; i++) { const a = i * 2.4 + j, r = i ? 0.135 * s : 0; balls[(j * 3 + (i >> 1)) % DYES.length].push([x + Math.sin(a) * r, y + (0.20 + (i ? 0.03 * (i % 2) : 0.09)) * s, z + Math.cos(a) * r, 0.95 + 0.15 * Math.sin(i * 3), a]); } }); balls.forEach((l, i) => { if (l.length) k.pots("balls " + i, wound(DYES[i]), [[0.03, 0.01], [0.078, 0.055], [0.066, 0.118], [0, 0.150]], l, { round: 7 }); });
    // Vats and jars of colour, in the light of the last opening.
    k.pots("dye jars", CLAY, [[0.20, 0], [0.32, 0.16], [0.36, 0.40], [0.31, 0.60], [0.335, 0.655], [0.295, 0.665], [0.27, 0.56]], [[-4.75, 0, -4.95, 1.1, 0], [-6.95, 0, 4.9, 1.05, 1], [-6.25, 0, 5.6, 1.0, 2]], { round: 14 }); for (const [i, x, z, dye, s] of [[0, -4.75, -4.95, WOAD, 1.1], [1, -6.95, 4.9, RUST, 1.05], [2, -6.25, 5.6, SAFFRON, 1]] as const) m.turned("dye " + i, of(WORN, [dye[0] * 0.75, dye[1] * 0.75, dye[2] * 0.95], 0.05, 0.5), x, 0.615 * s, z, [[0.285 * s, 0], [0.14, 0.002], [0.001, 0.003]], { round: 22, fine: 1 });
    // Shelves with cones of thread, on both sides of the gate.
    k.boxes("wall shelf", DARK, [upright(-5.6, 1.55, S - 0.30, 0.85, 0.045, 0.16), upright(-5.6, 2.0, S - 0.30, 0.85, 0.045, 0.16), upright(2.6, 1.5, S - 0.30, 0.75, 0.045, 0.15), upright(2.6, 1.95, S - 0.30, 0.75, 0.045, 0.15)], { ends: true });
    const cones: [number, number, number, number, number][][] = DYES.map(() => []); for (let i = 0; i < 18; i++) { const row = i % 2, low = i < 10, x = low ? -6.3 + (i >> 1) * 0.225 : 1.98 + ((i - 10) >> 1) * 0.24, y = (low ? 1.595 : 1.545) + row * 0.45; cones[(i * 3 + (i >> 2)) % DYES.length].push([x + 0.02 * Math.sin(i * 5), y, S - 0.30, 0.95 + 0.12 * Math.sin(i * 2.1), i]); } cones.forEach((l, i) => { if (l.length) k.pots("cones " + i, wound(DYES[i]), [[0.076, 0], [0.080, 0.03], [0.052, 0.18], [0.026, 0.245], [0, 0.25]], l, { round: 6 }); });
  }

  // --- What lies and hangs about: mats, a runner, lengths of cloth from the last loom -------------------------------------------------------------
  {
    m.rug("mat by the gate", wicker([0.47, 0.36, 0.21], 0.030), 0.12, 5.05, 1.9, 1.25, 0.05, 0.012); m.rug("carpet", picture(4), 2.05, 0.55, 2.9, 2.15, 1.50, 0.012); m.rug("rug on the landing", { skin: WOVEN, size: 0.24, tint: WOAD, shine: 0, rough: 1 }, 5.25, -3.35, 1.5, 2.2, -0.04, L2 + 0.012); m.rug("mat before the hearth", wicker([0.40, 0.29, 0.17], 0.026), 5.75, -3.3, 1.0, 1.7, 0.03, 0.013);
    const length = (i: number, x: number, z: number, top: number, low: number, wide: number, turn: number, dye: P3, stripes: number): void => { const c = Math.cos(turn), q = Math.sin(turn), h = top - low; m.add(`length ${i} cloth`, { skin: WOVEN, size: stripes, tint: dye, shine: 0, rough: 1 }, 10, 9, (u, v) => { const px = (u - 0.5) * wide * (1 - 0.06 * Math.sin(v * 3)), pz = 0.07 * Math.sin(u * 7 + i * 2 + v * 1.5) * (1.1 - 0.7 * v) + 0.05 * Math.sin(v * 5 + i) * (1 - v); return [x + c * px + q * pz, mix(low + 0.05 * Math.sin(u * 8 + i), top, v), z - q * px + c * pz]; }, (_, u, v) => [u * wide, v * h], 0.22); };
    length(0, 1.35, 1.45, 13.1, 7.3, 1.15, 0.04, SAFFRON, 0); length(1, 2.75, 1.45, 13.1, 8.2, 1.05, -0.05, TERRA, 0.85); length(2, 0.15, 2.05, 13.1, 9.0, 1.0, 0.02, WOAD, 0); length(3, 3.55, -2.2, 13.0, 8.9, 1.1, 0.05, ROSE, 0);
    // Over the rail of the gallery, to dry.
    for (const [i, z, w, a, b, dye, st] of [[0, 0.35, 1.1, 1.55, 0.7, CREAM, 0.42], [1, 3.35, 0.9, 1.2, 0.75, RUST, 0]] as const) m.add(`drying ${i} cloth`, { skin: WOVEN, size: st, tint: dye as P3, shine: 0, rough: 1 }, 9, 10, (u, v) => { const y1 = L2 + 1.045, x = G.west + 0.05, t = v * (a + b), over_ = 0.055, z_ = z + (u - 0.5) * w; return t < a ? [x - over_ - 0.02 * Math.sin(u * 9 + i) * (1 - t / a), y1 - (a - t) + 0.02 * Math.sin(u * 5), z_] : [x + over_ + 0.02 * Math.sin(u * 8 + i) * ((t - a) / b), y1 - (t - a) + (t - a < 0.001 ? 0.01 : 0), z_]; }, (_, u, v) => [u * w, v * (a + b)], 0.0);
  }

  // --- The window to one's aircraft, and the bench before it ---------------------------------------------------------------------------------
  openings.push({ kind: "window", turn: 0, near: S, far: S + LOOKOUT.deep + 0.3, wide: LOOKOUT.half * 2, low: LOOKOUT.sill, high: LOOKOUT.sill + LOOKOUT.high - 0.12, aside: -LOOKOUT.x });
  { const x = LOOKOUT.x, h = LOOKOUT.half + 0.02; m.add("window sill", HEWN, 2, 3, (u, v) => [mix(x + h, x - h, u), LOOKOUT.sill, mix(S - 0.06, S + LOOKOUT.deep, v)], onFloor); }
  k.boxes("bench by the window", POLE, [upright(LOOKOUT.x, L2 + 0.41, LOOKOUT.bench, 0.75, 0.05, 0.17), upright(LOOKOUT.x - 0.6, L2, LOOKOUT.bench, 0.035, 0.41, 0.14), upright(LOOKOUT.x + 0.6, L2, LOOKOUT.bench, 0.035, 0.41, 0.14)], { ends: true });

  // Two more: under the shelves beside the gate, and high up, where one looks out over the canyon.
  { const [a, b] = BENCH.south, x = (a + b) / 2, z = S - BENCH.deep / 2 - 0.02; k.boxes("benches", DARK, [upright(x, BENCH.high - 0.05, z, (b - a) / 2, 0.05, BENCH.deep / 2 - 0.02), ...[a + 0.2, x, b - 0.2].map((q) => upright(q, 0, z, 0.035, BENCH.high - 0.05, 0.17)), (() => { const [c, d] = BENCH.top, p = front((c + d) / 2, L3 + BENCH.high - 0.05, BENCH.o); return upright(p[0], p[1], p[2], 0.17, 0.05, (d - c) / 2, -0.204); })(), ...[BENCH.top[0] + 0.12, BENCH.top[1] - 0.12].map((q) => { const p = front(q, L3, BENCH.o); return upright(p[0], p[1], p[2], 0.14, BENCH.high - 0.05, 0.035, -0.204); })], { ends: true }); k.pad("bench cushion", wool(TERRA, 0.10), 3.12, BENCH.high, z, 0.34, 0.09, 0.19, 0.02, 0.4); }
  // The ropes that always hang: from the winch up to its wheel, from there over a second one to the net of stones, and a thin one on to the hanging.
  { const y = WHEEL.y; k.logs("standing ropes", ROPE, [[[[WINCH.x - 0.15, WINCH.y + 0.05, WINCH.z + 0.1], [WHEEL.x + WHEEL.r, y, WHEEL.z]], 0.017], [[[HOLE.x + 0.1, y + 0.36, WHEEL.z - 0.05], [STONES.x - 0.1, y + 0.30, STONES.z + 0.25]], 0.015], [[[STONES.x, y + 0.27, STONES.z - 0.2], [HATCH.x + 0.62, y - 0.2, N + 0.45], [HATCH.x + 0.62, y - 0.32, N + 0.20]], 0.010], [[[HATCH.x + 0.62, y - 0.2, N + 0.40], [HATCH.x - 0.62, y - 0.25, N + 0.40], [HATCH.x - 0.62, y - 0.34, N + 0.20]], 0.010]], { round: 5, step: 2.5 });
    pulley(m, k); for (const s of surfaces) if (s.name.startsWith("wheel ")) s.hangs = 5; m.add("second wheel", DARK, 16, 6, (u, v) => { const a = TAU * u, w = TAU * v, q = 0.24 + 0.03 * Math.cos(w); return [STONES.x + Math.sin(w) * 0.04 * -1, y + 0.05 + Math.sin(a) * q, STONES.z + Math.cos(a) * q]; }); k.logs("posts of the wheels", TRUNK, [[[[WHEEL.x, y, 1.45], [WHEEL.x, y, 2.05]], 0.05], [[[STONES.x - 0.5, y + 0.02, STONES.z], [STONES.x + 0.5, y + 0.02, STONES.z]], 0.045], [[[HATCH.x - 0.95, y - 0.22, N + 0.42], [HATCH.x + 0.95, y - 0.22, N + 0.42]], 0.055]], { round: 7, step: 3 }); }

  // --- The doors, each with its curtain drawn aside --------------------------------------------------------------------------------------------
  DOORS.forEach((d, j) => {
    const s = Math.sin(d.turn), c = Math.cos(d.turn), at = (x: number, y: number, q: number): P3 => [d.x + s * q + c * x, L2 + y, d.z + c * q - s * x], { x: cx, half: ch, z: cz } = CURTAIN, top = 2.74;
    m.add(`door ${j} cloth`, { skin: WOVEN, size: [0.42, 0, 0.30][j], tint: [SAFFRON, RUST, WOAD][j], shine: 0, rough: 1 }, 36, 4, (u, v) => { const w = u * TAU * 5.5, x = mix(cx + ch, cx - ch, u) + 0.05 * (1 - v) * (0.5 - u) + 0.012 * Math.sin(u * 23 + v * 3), q = cz + (0.074 * Math.sin(w) + 0.018 * Math.sin(w * 0.37 + v * 2.5)) * (0.72 + 0.36 * (1 - v)); return at(x, mix(0.05, top - 0.035, v), q); }, (_, u, v) => [u * CLOTH, v * 2.7], 2 + j);
    beyond.push(behind(at, 14.03, -1, 0.42)); k.logs(`door ${j} pole`, POLE, [[[at(cx + ch + 0.16, top, cz), at(-1.30, top, cz)], 0.022], ...[cx + ch + 0.08, -1.22].map((x) => [[at(x, top - 0.03, cz - 0.02), at(x, top - 0.03, 12.75)], 0.016] as const)], { round: 7, step: 1.5 });
  });
  // (And high up: dark behind the hanging. The hanging itself moves: hanging.ts.)
  beyond.push({ sheet: [[HATCH.x + 0.8, L3 - 0.1, N - 0.7], [HATCH.x - 0.8, L3 - 0.1, N - 0.7], [HATCH.x + 0.8, L3 + 2.3, N - 0.7], [HATCH.x - 0.8, L3 + 2.3, N - 0.7]], glow: { at: [HATCH.x, L3 + 1.2, N - 0.55], size: 0.3, light: [0.06, 0.07, 0.08] } });

  tiny(surfaces, /^(bobbins|balls|cones|kitchen (pots|bowls)|lamp|loaf|cauldron hook)/);

  // Where everybody walks the boards are worn and pale, along the walls they are dark: also up to the old hanging, where nobody seems to have any business.
  {
    const ways: [number, (readonly [number, number])[]][] = [[L1, [[0, 7], [0.2, 4.5], [0.4, 0.5], [0.3, -3.2]]], [L1, [[0.2, 4.7], [2.6, 5.0], [6.0, 5.1], [6.0, 4.3]]], [L1, [[0.4, 0.3], [3.0, -1.8], [6.2, -3.3]]], [L1, [[0.0, 2.0], [WINCH.stand, WINCH.z]]], [L1, [[0.2, -2.6], [-2.8, -1.6], [-5.2, -1.2], [-6.0, 1.7], [-5.6, 3.9], [-2.6, 4.3], [0, 4.6]]], [L2, [[6.0, -1.0], [5.9, -3.3], [7.4, -3.3]]], [L2, [[5.9, -3.2], [5.85, -6.2]]], [L2, [[5.8, -2.0], [4.6, -1.5], [4.6, 2.6], [5.8, 3.3], [7.4, 3.3]]], [L2, [[4.6, 2.6], [4.4, 5.2], [0, 5.4], [-3.2, 5.75], [-6.2, 5.3]]], [L3, [[0, 0], [0, 0]]]];
    { const a = front(STAIR2.s1, 0, 0.75), b = front(10, 0, 0.8); ways[ways.length - 1][1] = [[a[0], a[2]], [b[0], b[2]], [HATCH.x, N + 0.6], [HATCH.x, N - 0.8]]; }
    for (const s of surfaces) if (/^(floor [a-e]|floor west|gate floor|landing|inner|corner|bridge|top [01]|hatch floor|sill \d)$/.test(s.name)) s.soiled = (p) => { let d = 9; for (const [y, w] of ways) if (Math.abs(p[1] - y) < 0.1) for (let i = 1; i < w.length; i++) { const [ax, az] = w[i - 1], dx = w[i][0] - ax, dz = w[i][1] - az, t = clamp(((p[0] - ax) * dx + (p[2] - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, Math.hypot(p[0] - ax - dx * t, p[2] - az - dz * t)); } return mix(1.18, 0.74, smooth(0.35, 1.7, d)) * (0.94 + 0.12 * noise(p[0] * 0.9, p[2] * 0.9, 441)); };
  }

  // --- Lamps ------------------------------------------------------------------------------------------------------------------------------------
  k.lamps(lamps, [[[-1.12, 2.35, S + 0.25], 0.7], [[1.12, 2.35, S + 0.25], 0.7], [[4.6, 2.75, -2.4], 1.5, 1.6], [[4.75, 2.72, 1.7], 1.3, 1.6], [[E - 0.52, 1.95, 5.35], 1.2], [[4.75, L2 + 2.25, -5.35], 0.7], [[6.7, L2 + 2.15, -1.45], 0.8], [[6.7, L2 + 2.15, 5.05], 0.8], [[-0.6, L2 + 2.2, S - 0.35], 0.7], [[3.95, 2.25, S - 0.42], 0.9], [[LOOM.left + 0.05, 3.3, LOOM.z + 0.45], 0.9], [[LOOM.right - 0.1, 7.7, LOOM.z + 0.45], 0.8], [front(11.9, L3 + 2.05, 0.35), 0.6]]);

  return {
    name: "canyon-hall", beyond, surfaces, lamps, openings, gate: { x: 0, z: S + 0.75, yaw: -0.05 }, side: 1024, eyes: [7.0, 7.4], burn: [0.17, 0.38], white: [0.90, 1.0, 1.20], probes: { from: [-7.4, 0.5, -5.2], to: [6.6, 11.7, 7.6], step: 1.3, up: 1.6 },
    floor: floorAt, solid: (at, y) => fenced(at, y, () => false),
  };
}
